# Audyt panelu organizatora — 2 grudnia 2026

## Zakres i metoda

Punkt wyjścia: commit `c63b40b`. Przejrzano ręcznie napisane pliki w `admin/src`, konfigurację Vite/Playwright, manifest i plik blokady, istniejące testy oraz specyfikację panelu i UI. Kod generowany Orval jest kontraktem, nie miejscem ręcznych poprawek. Weryfikacja: instalacja `npm ci`, TypeScript/build Vite, oxlint, npm audit i Playwright z rzeczywistym API i bazą SQLite w pamięci. Część testów sieciowych celowo korzysta z kontrolowanych odpowiedzi — oznaczono je poniżej. Nie jest to gwarancja braku wszystkich możliwych usterek.

## Usterki i wdrożone poprawki

### P-01 · wysokie · token organizatora w publicznym kodzie aplikacji

`VITE_ADMIN_TOKEN` był odczytywany przez klienta HTTP, socket oraz URL zdjęcia, z domyślną wartością `dev` także w produkcji. Vite publikuje zmienne `VITE_*` w kodzie dostarczanym przeglądarce [S1]. Produkcyjny token wpisuje się teraz przy wejściu do panelu. Pozostaje tylko w pamięci karty; wylogowanie i odpowiedź 401 go usuwają. Wyjątek `dev` działa jedynie podczas uruchomienia deweloperskiego na localhost/127.0.0.1/IPv6 loopback.

Dowody i naprawa: [auth.ts](../../admin/src/api/auth.ts), [AdminAccess](../../admin/src/components/AdminAccess.tsx), [klient HTTP](../../admin/src/api/client.ts), [przykład konfiguracji](../../admin/.env.example). Nie wdrożono systemu kont ani rotacji tokenów — pozostają poza obecnym kontraktem.

### P-02 · wysokie · zdjęcia niosły token w adresie

`uploadImageUrl` dopisywał `admin_token` do każdego `src`. Obecnie zdjęcie pobiera `fetch` z Bearer, a komponent wyświetla lokalny Blob URL. Akceptowane są wyłącznie ścieżki `/api/v1/uploads/<UUID>`; token nie zostanie przekazany do obcej domeny. Żądanie można anulować, URL jest zwalniany przy demontażu komponentu [S3]. Dodano powiększanie zdjęcia oraz ponawianie pobrania.

Naprawa: [SubmissionPhoto](../../admin/src/components/SubmissionPhoto.tsx), [kolejka](../../admin/src/pages/PhotoQueuePage.tsx). Pozostałe ograniczenie: zgodnie z kontraktem przeglądarkowy WebSocket używa tokenu w query. Niezbędne HTTPS/WSS i maskowanie parametrów w logach serwera/proxy.

### P-03 · średnie · gry po pierwszej stronie były niedostępne

Lista ignorowała `meta` i nigdy nie wysyłała `page`. Przy ponad 20 grach część danych znikała z interfejsu. Dodano nawigację stron, liczbę wyników, zachowanie filtrów w URL, reset strony przy zmianie filtra, normalizację nieprawidłowego statusu i ochronę przed nadpisaniem aktualnych wyników przez starszą odpowiedź HTTP.

Naprawa: [GamesListPage](../../admin/src/pages/GamesListPage.tsx). Regresja sprawdza rzeczywiste utworzenie 21 gier i dostęp do drugiej strony.

### P-04 · średnie · kolejka ukrywała zgłoszenia po setnym i znikała po błędzie sieci

Wrapper pobierał tylko `per_page=100`, bez dalszych stron; błąd odświeżenia czyścił widoczne wiersze. Obecnie odczytywane są wszystkie strony, ostatnie poprawnie odczytane dane pozostają widoczne, a kolejka odświeża się także co 15 sekund. To zapasowa ścieżka przy problemie z WebSocket.

Naprawa: [submissions.ts](../../admin/src/api/submissions.ts), [PhotoQueuePage](../../admin/src/pages/PhotoQueuePage.tsx). Przy bardzo dużych wydarzeniach warto w przyszłości zastosować stronicowanie kolejki także w samym UI zamiast pobierać całość.

### P-05 · wysokie · zapis jednej sekcji usuwał niezapisane zmiany drugiej

Po zapisie metryki lub punktacji `load()` ponownie inicjalizował oba formularze. Autor mógł stracić niezapisany opis podczas zapisu punktów i odwrotnie. Teraz zapis aktualizuje stan serwerowy bez resetowania sąsiedniego formularza. Komunikat wskazuje niezapisane zmiany, a publikacja wymaga ich zapisania. Przejście między stronami i historia przeglądarki korzystają z `useBlocker` [S2], odświeżenie/zamknięcie karty z natywnego `beforeunload`.

Naprawa: [GameEditorPage](../../admin/src/pages/GameEditorPage.tsx), [useUnsavedChanges](../../admin/src/lib/useUnsavedChanges.ts), [routing](../../admin/src/App.tsx). Ochrona obejmuje także formularz punktu i otwarty edytor zadania.

### P-06 · średnie · niepełny i techniczny kreator zadań

Nie było dodawania/usuwania opcji ani par. Poprawne odpowiedzi trzeba było wpisywać ręcznie jako identyfikatory. Edytowalne identyfikatory pełniące rolę klucza React powodowały ponowne montowanie pól. Domyślne teksty „Opcja A”, „Lewo 1” mogły zostać omyłkowo opublikowane jako zadanie.

Dodano 2–12 odpowiedzi i 2–8 par, zaznaczanie poprawnych odpowiedzi radiem/checkboxami, automatyczne stabilne identyfikatory, walidację kompletnych treści i puste pola startowe. Zmiana typu zachowuje pytanie. Ochrona przed równoległymi operacjami zapisu/usuwania/zmiany kolejności zapobiega wielokrotnym mutacjom. Po `lobby_active` edytor blokuje zmiany i wyjaśnia przyczynę.

Naprawa: [CheckpointTasksPanel](../../admin/src/components/CheckpointTasksPanel.tsx), [domyślne konfiguracje](../../admin/src/utils/taskTypes.ts).

### P-07 · średnie · ranking różnił się od oficjalnego

Panel sam sortował po `current_index`, serwer po `closed_steps`. To inne wartości, szczególnie na ostatnim punkcie trasy. Teraz panel wyświetla kolejność zwróconą przez autoryzowany endpoint `/lobbies/{id}/leaderboard`, korzystający z tego samego serwisu co ranking drużyny.

Naprawa: [LobbyDetailPage](../../admin/src/pages/LobbyDetailPage.tsx), [endpoint API](../../api/src/app/routers/lobbies.py). Test z kontrolowaną odpowiedzią potwierdza użycie kolejności serwera, a nie własnego sortowania.

### P-08 · średnie · socket nie wracał po utracie łączności

Brakowało ponownego połączenia, a timer ping pozostawał po zamknięciu socketu. Dodano reconnect z ograniczonym wykładniczym opóźnieniem, usuwanie timerów, zakończenie prób po kodach błędów autoryzacji i odświeżenie danych po połączeniu. Odświeżanie HTTP co 15 sekund zapewnia dodatkowy mechanizm aktualizacji.

Naprawa: [socket.ts](../../admin/src/realtime/socket.ts), [LobbyDetailPage](../../admin/src/pages/LobbyDetailPage.tsx), [PhotoQueuePage](../../admin/src/pages/PhotoQueuePage.tsx).

### P-09 · średnie · błędy akcji znikały za modalem

Nieudana moderacja, cofnięcie publikacji i odrzucenie zdjęcia pokazywały błąd poza otwartym dialogiem. Dodano komunikat wewnątrz dialogu, blokadę zamykania w trakcie operacji i właściwe stany zajętości. Zakończenie lobby wymaga potwierdzenia i wyjaśnia konsekwencje dla drużyn offline.

Naprawa: [ConfirmDialog](../../admin/src/components/ConfirmDialog.tsx) i korzystające z niego ekrany. Test 409 sprawdza widoczny komunikat wewnątrz aktywnego `alertdialog`.

### P-10 · średnie · ułamkowe punkty były po cichu obcinane

`parseInt('1.5')` przy akceptacji zdjęcia przyznawał 1 punkt. Teraz panel wymaga nieujemnej bezpiecznej liczby całkowitej i pokazuje błąd przy danym zdjęciu. Dodano opcjonalny powód odrzucenia, przesyłany do API.

Naprawa: [PhotoQueuePage](../../admin/src/pages/PhotoQueuePage.tsx).

### P-11 · średnie · edycja współrzędnych i mapy

Czyszczenie pola współrzędnych natychmiast podmieniało wartość na 0, utrudniając wpisywanie liczb. Brakowało ograniczeń lat/lng w formularzu. Współrzędne mają teraz tekstowy stan edycji oraz walidację HTML, mapie przekazywane są poprawne wartości. Jawne 0 jest zachowane. Dodano komunikat awarii kafelków i możliwość dalszej pracy przez pola liczbowe. `isolation: isolate` zapobiega zasłanianiu dialogów przez warstwy Leaflet.

Naprawa: [CheckpointFormPage](../../admin/src/pages/CheckpointFormPage.tsx), [CheckpointMap](../../admin/src/components/CheckpointMap.tsx), [style mapy](../../admin/src/components/CheckpointMap.module.css).

### P-12 · średnie · dostępność i obsługa na wąskim ekranie

Oryginalne białe etykiety na `#f2462e` miały kontrast 3,69:1, poniżej 4,5:1 dla zwykłego tekstu [S4]. Dla powierzchni primary/destructive zastosowano ciemniejszy `#bc341f` (5,75:1); hover `#c73622` ma 5,28:1. Kolor marki pozostał w akcentach. Błędy tekstowe używają czytelnego forest zamiast tomato. Dodano skip link, cele checkboxów, opisy selectów, ograniczenie wysokości/przewijanie modali i skracanie długich nazw w nawigacji. Przejrzano zrzuty strony punktu dla szerokości 360 i 1280 px, a test wykrywa przewijanie całej strony w poziomie.

Dowody: [tokens.css](../../admin/src/styles/tokens.css), [global.css](../../admin/src/styles/global.css), [PanelLayout](../../admin/src/components/PanelLayout.tsx), [komponenty UI](../../admin/src/components/ui).

### P-13 · niskie · puste i zbędne elementy szablonu

Usunięto nieużywany `PlaceholderPage` z zapowiedzią „kolejny krok implementacji” oraz nieużywane grafiki startowe Vite/React. Nieznany adres ma polski ekran 404 z powrotem. Obsługa wyjątków React/routera pokazuje drogę odzyskania zamiast pustego ekranu. Ładowanie ekranów i mapy na żądanie obniżyło startowy chunk JS z ok. 632 kB do ok. 464 kB (wartości produkcyjnego buildu przed gzip).

Naprawa: [App](../../admin/src/App.tsx), [ErrorBoundary](../../admin/src/components/ErrorBoundary.tsx).

## Rozbudowa dla organizatora i sprawozdania

W kreatorze dostępne jest „Utwórz kopię gry”: pełna kopia zapisanej treści i punktacji trafia do nowego szkicu z niezależnymi identyfikatorami punktów i zadań. Lobby, uczestnicy i wyniki pozostają wyłącznie w oryginale. To ścieżka ponownego wykorzystania gry, której treść API zamraża po pierwszej rozpoczętej trasie — także po zakończeniu wydarzenia lub wykluczeniu drużyn. Przycisk wymaga wcześniejszego zapisania lub świadomego odrzucenia zmian formularza, aby nie utworzyć kopii bez tych zmian. Po odpowiedzi `game_archived` panel wyjaśnia trwałą blokadę; nie radzi odświeżać strony po zakończeniu lobby. Regresje E2E sprawdzają skopiowanie opublikowanej gry, status szkicu, nowe identyfikatory, brak lobby, niezależność dalszej edycji punktu i skopiowanie rzeczywiście rozegranej gry po obsłudze błędu edycji.

Na liście gier jest prosty przewodnik: przygotowanie → zaproszenie → prowadzenie. Po utworzeniu lobby panel przechodzi bezpośrednio do kodu QR. Można skopiować kod lub przepisać go, gdy schowek wymaga HTTPS. W lobby dodano autoryzowane pobranie raportu CSV. Eksport pochodzi z serwera i jest zagregowany; nie zawiera nazw drużyn, zdjęć ani współrzędnych. Nie należy utożsamiać liczby drużyn z liczbą uczestników ani serwerowych wyników z jeszcze niewysłanymi danymi offline.

## Weryfikacja

- `npm ci`: powodzenie; audyt zależności w chwili sprawdzenia: 0 wykrytych podatności. `npm audit --omit=dev`: także 0. To wynik bazy advisory z danego dnia, nie gwarancja bezpieczeństwa.
- `npm run build`: TypeScript i produkcyjny Vite.
- `npm run lint`: brak błędów; pozostają ostrzeżenia reguł React o ustawianiu stanów ładowania w efektach oraz eksporcie wariantów komponentów dla Fast Refresh. Nie wyłączano reguł, aby ukryć ostrzeżenia.
- `npm run e2e`: 13 scenariuszy Chromium — lista/tworzenie, 21. gra, niezależność zapisów i anulowanie opuszczenia formularza, trzeci wybór, trzecia para, kolejność rankingu i pobranie CSV, niezależna kopia opublikowanej gry, blokada i kopia historycznej gry, widoczny błąd moderacji, pamięciowy login, Bearer zdjęcia/cała kolejka/notatka odrzucenia, viewport 360/1280 i 404.
- W teście zdjęć plik PNG i dwie strony kolejki są kontrolowaną odpowiedzią HTTP; test dowodzi zachowania klienta i nagłówków, nie zastępuje próby prawdziwego zdjęcia z telefonu. Test kolejności rankingu stosuje kontrolowaną listę serwera. Pozostałe przygotowanie gier/lobby i pobranie CSV korzystają z rzeczywistego API.

## Granice weryfikacji

Nie wykonano pełnego audytu czytnikiem ekranu ani testów na prawdziwym iPhonie, Androidzie, Safari i Firefoxie. Test Chromium z viewportem telefonu nie emuluje całego urządzenia. Zewnętrzne kafelki OpenStreetMap i Google Fonts wymagają sieci; formularze działają bez kafelków, fonty mają systemowy fallback. Do odbioru terenowego potrzebna jest rzeczywista próba utraty zasięgu, powrotu połączenia i współpracy kilku drużyn z panelem. Przed publiczną prezentacją wymagane mocny `ADMIN_TOKEN`, HTTPS i właściwa konfiguracja proxy.

## Źródła

- [S1 — Vite: zmienne środowiskowe i tryby](https://vite.dev/guide/env-and-mode), odczyt 2026-12-02.
- [S2 — React Router: useBlocker](https://reactrouter.com/api/hooks/useBlocker), odczyt 2026-12-02.
- [S3 — MDN: URL.revokeObjectURL](https://developer.mozilla.org/en-US/docs/Web/API/URL/revokeObjectURL_static), odczyt 2026-12-02.
- [S4 — W3C: WCAG 2.2, Contrast Minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), odczyt 2026-12-02.
- Specyfikacja repozytorium: [panel](../spec/04-panel-admina.md), [UI](../spec/06-wytyczne-ui.md), [realtime](../spec/03-realtime.md).
