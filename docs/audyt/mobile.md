# Audyt aplikacji drużyny — 2 grudnia 2026

Zakres: ręczny kod `mobile/`, konfiguracja Expo, zależności, trwałość danych, zachowanie UI i działanie web. Punktem wyjścia jest commit `c63b40b`. Wyniki dotyczą kodu i sprawdzonych scenariuszy; nie stanowią zapewnienia braku wszystkich możliwych błędów ani potwierdzenia testów na fizycznym iOS/Androidzie.

## Wykryte problemy i wdrożone poprawki

### M01 — krytyczny: utrata wpisów przy współbieżnym zapisie

Pierwotne `appendOutbox` i `updateOutboxEntry` wykonywały niezależne read-modify-write. Odpowiedź HTTP i nowe zadanie mogły nadpisać wzajemnie swoje dane. Dodano serializowaną kolejkę operacji, deduplikację UUID i pojedynczą aktywną wysyłkę na sesję. Usunięto nadmiarowe nadpisanie całej skrzynki na końcu flush. Dowód i implementacja: [queue.ts](../../mobile/src/outbox/queue.ts), [store.ts](../../mobile/src/outbox/store.ts), [flush.ts](../../mobile/src/outbox/flush.ts). Regresje: testy równoległego zapisu, UUID i zachowania kolejności w [core.test.ts](../../mobile/tests/core.test.ts).

### M02 — wysoki: trwałe utknięcie `uploading` po ubiciu procesu

Wysyłka odczytywała tylko `pending`; wpis pozostawiony jako `uploading` nie był nigdy ponawiany. Start aplikacji przywraca takie wpisy do `pending` z tym samym UUID. Kolejność wynika z kolejności dopisania, nie z zegara telefonu, który może się cofnąć. Dowód: [App.tsx](../../mobile/App.tsx), [queue.ts](../../mobile/src/outbox/queue.ts).

### M03 — wysoki: niepoprawna punktacja i odtwarzanie postępu

Pierwotne `Math.max` w reload i odpowiedziach API mogło usuwać z widoku kary za podpowiedzi. Optymistyczne punkty, stan ekranu i wpis skrzynki zapisywano osobno, więc przerwanie procesu rozjeżdżało wynik ze zgłoszeniami. Teraz wpis jest zapisywany przed aktualizacją widoku, a [projectProgress](../../mobile/src/game/progress.ts) wylicza stan z paczki serwera, stanów zadań i dziennika niewysłanych działań. Usunięto nieużywany alternatywny magazyn wyniku. Nie dodaje się ponownie punktów za potwierdzone działania. Testy obejmują kary, ack i skip gościa.

### M04 — wysoki: zgłoszenie odrzucone z HTTP 200 traktowane jako zaliczone

Flush pomijał `verification_status`. Teraz zapisuje wynik weryfikacji i rozróżnia odrzucenie od potwierdzenia oraz od błędu transportu. 401/403 kończy używalną sesję zamiast być połykane wewnątrz synchronizacji. Trwałe błędy walidacji/konfliktu nie tworzą nieskończonej pętli tego samego ciała. Dowód: [flush.ts](../../mobile/src/outbox/flush.ts), [progress.ts](../../mobile/src/game/progress.ts).

### M05 — wysoki: odrzucone zdjęcie nie otwierało ponownie zadania

Pierwotny widok usuwał identyfikator oczekującego zdjęcia, ale nie cofał odblokowania historii. Powrót bez WebSocket nie odtwarzał moderacji. Teraz synchronizacja pobiera paczkę i zgłoszenia, a `task_states` ma pierwszeństwo nad starszym cache. Powód odrzucenia jest widoczny przy zadaniu. Rewizja po zakończeniu usuwa zapisany ekran wyniku i umożliwia poprawę. Dowód: [progress.ts](../../mobile/src/game/progress.ts), [PlayScreen.tsx](../../mobile/src/screens/PlayScreen.tsx). Regresje: testy projekcji i osobny scenariusz Playwright [offline.spec.ts](../../mobile/e2e/offline.spec.ts).

### M06 — wysoki: notatka była automatycznie pomijana

`findCurrentStep` od razu pomijał `story_unlocked`, przez co historia znikała przed przeczytaniem. Wprowadzono osobny trwały znacznik `storyRead` oraz przycisk przejścia do następnego punktu/podsumowania. Dowód: [types.ts](../../mobile/src/game/types.ts), [PlayScreen.tsx](../../mobile/src/screens/PlayScreen.tsx), test notatki w [core.test.ts](../../mobile/tests/core.test.ts).

### M07 — wysoki: wynik znikał po ponownym uruchomieniu

Boot traktował `finished` jak brak rozgrywki i usuwał paczkę. Teraz obsługuje `playing` i `finished`, zachowuje wynik odpowiedzi finish i odtwarza go po restarcie, z weryfikacją statusu serwera po odzyskaniu sieci. Nie wysyła finish po nieudanej synchronizacji. Oczekujące zdjęcia blokują porzucenie tokenu przez rozpoczęcie nowej gry; wynik/miejsce opisano jako podlegające późniejszej aktualizacji. Dowód: [App.tsx](../../mobile/App.tsx), [PlayScreen.tsx](../../mobile/src/screens/PlayScreen.tsx), [FinishOfficialView.tsx](../../mobile/src/screens/play/FinishOfficialView.tsx).

### M08 — wysoki: brak działającej wersji przeglądarkowej

Brakowało `react-dom` i `react-native-web`, a SecureStore oraz FileSystem były używane bez wariantu web. Dodano paczki dobrane przez `expo install`, magazyn tokenu web i osobny magazyn zdjęć w IndexedDB. FormData wysyła w przeglądarce rzeczywisty Blob, a na urządzeniu obiekt pliku React Native. Zdjęcie przeżywa reload, nie jest nietrwałym blob URL. Limit wynosi 8 MB. Dowód: [package.json](../../mobile/package.json), [auth.ts](../../mobile/src/storage/auth.ts), [photos.web.ts](../../mobile/src/storage/photos.web.ts), [teams.ts](../../mobile/src/api/teams.ts).

### M09 — wysoki: web nie działał po odświeżeniu offline

Eksport produkcyjny otrzymał generowany service worker z hashem zawartości. Precache obejmuje wyłącznie pliki publicznej powłoki i lokalne fonty, stare wersje cache są usuwane. API, autoryzowane requesty i serwerowe zdjęcia nie są cache'owane. Wymagane jest pierwsze pomyślne uruchomienie online oraz HTTPS/localhost. Dowód: [build-service-worker.mjs](../../mobile/scripts/build-service-worker.mjs), [index.ts](../../mobile/index.ts). Playwright sprawdza reload offline oraz brak API/tokenów w Cache Storage.

### M10 — średni: błędna obsługa powrotu sieci w web i utraty WebSocket

NetInfo nie zawsze powiadamiał web o powrocie sieci. Dodano bezpośrednią obsługę zdarzeń `online`/`offline`. Natywnie sprawdzane jest lokalne połączenie, aby sonda zewnętrznego internetu nie blokowała API w LAN. REST okresowo uzgadnia stan również po utracie zdarzeń. Socket otrzymał heartbeat i ponawianie z odstępem rosnącym do 30 s; wykluczenie/nieautoryzowana sesja kończy ponawianie. Dowód: [PlayScreen.tsx](../../mobile/src/screens/PlayScreen.tsx), [teamSocket.ts](../../mobile/src/realtime/teamSocket.ts).

### M11 — średni: wymuszanie GPS przy potwierdzaniu nazwą

Wariant `either` odrzucał gracza bez GPS mimo poprawnej nazwy, a zwykłe zadania pytały o lokalizację bez potrzeby. Teraz GPS jest pobierany tylko do zadań GPS i odkrycia wymagającego lokalizacji; nazwa działa bez tego uprawnienia. Odczyt pozycji ma limit 20 s i czytelny komunikat. Usunięto współrzędne z logów urządzenia. Dowód: [PlayScreen.tsx](../../mobile/src/screens/PlayScreen.tsx), [deviceCoords.ts](../../mobile/src/game/deviceCoords.ts).

### M12 — średni: rozbieżności oceny odpowiedzi

Łączenie par porównywało JSON-y zależne od kolejności kluczy. Naprawiono porównanie mapy, odrzucanie duplikatów, dokładną liczbę odpowiedzi jednokrotnego wyboru i pusty klucz wielokrotnego wyboru. Haversine ogranicza błąd zaokrągleń przy punktach antypodycznych. Dowód: [gradeTask.ts](../../mobile/src/game/gradeTask.ts), [geo.ts](../../mobile/src/game/geo.ts), regresje w [core.test.ts](../../mobile/tests/core.test.ts). Starsze payloady par `{id,right}` pozostają obsługiwane przez serwer dla istniejących skrzynek offline.

### M13 — średni: niepoprawne odczytywanie kodu z QR/URL

Cały URL był zamieniany na wielkie litery, więc `searchParams.get('join_code')` nie znajdowało parametru. Luźny regex brał też sześć znaków ze środka dłuższego słowa. Naprawiono rozdzielenie URL od normalizacji kodu i granice dopasowania. Dowód: [parseJoinCode.ts](../../mobile/src/utils/parseJoinCode.ts), test regresyjny.

### M14 — średni: formularz poczekalni nadpisywany przez polling

Polling co 5 s nadpisywał wybór pochodzenia i po 15 s pokazywał fałszywy błąd nawet po poprawnym odczycie. Dodano ochronę edytowanych danych i równoległych odczytów. Przywrócono wybór liczby punktów z walidacją zakresu. Poprawiono nieprawdziwy tekst, że długość ustala wyłącznie serwer. Dowód: [LobbyScreen.tsx](../../mobile/src/screens/LobbyScreen.tsx).

### M15 — średni: ryzyko pomieszania sesji i kasowanie przy błędzie magazynu

Po wykluczeniu/zmianie drużyny trwający request mógł później zapisać dane starej sesji. Znacznik epoki unieważnia takie zapisy, czyszczenie kolejki jest serializowane i usuwa też fotografie. Błąd odczytu przy starcie nie usuwa już automatycznie tokenu i niewysłanych zadań — wyświetla próbę ponowienia. Dowód: [sessionEpoch.ts](../../mobile/src/storage/sessionEpoch.ts), [auth.ts](../../mobile/src/storage/auth.ts), [App.tsx](../../mobile/App.tsx).

### M16 — średni: dostępność i czytelność interfejsu

`style` przekazywany do PrimaryButton nadpisywał wszystkie style bazowe. Poprawiono scalanie stylów, etykietę dostępną w stanie loadera i `disabled/busy`. Zaznaczenia są widoczne, przyciski mają cele 48/56 dp, primary używa ciemniejszego akcentu z białym tekstem. Komunikaty używają kontrastowego tekstu zamiast małego tomato. Dodano maksymalną szerokość treści na PC, przewijanie zakończenia, nazwę aplikacji, instrukcję działania offline i koszt przed zakupem podpowiedzi. Wykluczenie nie obiecuje już nieistniejącego zachowania danych. Dowód: [PrimaryButton.tsx](../../mobile/src/components/PrimaryButton.tsx), [JoinScreen.tsx](../../mobile/src/screens/JoinScreen.tsx), [DiscoveryView.tsx](../../mobile/src/screens/play/DiscoveryView.tsx), [ExcludedScreen.tsx](../../mobile/src/screens/ExcludedScreen.tsx).

### M17 — średni: zależności, rozmiar paczki i brak weryfikacji mobile

Dodano lint, testy core, typecheck, eksport web i Playwright. `expo-doctor` wykrył niezgodne wersje poprawek; `expo install --fix` dobrał Expo 58.1.1, FileSystem 58.0.16 i Location 58.0.24. Audyt npm wykrył moderate w `minimatch` używanym przez `@expo/fingerprint`; zamiast sugerowanego downgrade'u Expo 52 zastosowano scoped override na `minimatch ^11.0.10` i zweryfikowano build oraz doctor. Import fontów tylko z używanych wariantów zmniejszył eksport z 28 do 5 plików fontów. Dowód: [package.json](../../mobile/package.json), [useAppFonts.ts](../../mobile/src/theme/useAppFonts.ts), [core.test.ts](../../mobile/tests/core.test.ts), [playwright.config.ts](../../mobile/playwright.config.ts).

## Wyniki weryfikacji

- `npm ci`: instalacja projektu zakończona powodzeniem.
- `npm test`: 15 testów core zakończonych powodzeniem.
- `npm run typecheck`: bez błędów po aktualizacji schematu API i generatora.
- `npm run lint`: bez błędów; końcowy przebieg usuwa też BOM z nowo zapisanych plików.
- `npx expo-doctor`: 20/20 kontroli poprawnych.
- `npm audit --omit=dev`: 0 podatności w badanym drzewie zależności.
- `npm run build:web`: produkcyjny eksport z 5 fontami i wersjonowanym cache 10 zasobów.
- `npm run e2e`: 4 przechodzące scenariusze (2 przypadki × telefon/komputer). API jest kontrolowane w tych testach; pełny kontrakt i autoryzacja są sprawdzane oddzielnie w testach API.

Pierwszy przypadek Playwright: dołączenie → start → brak sieci → reload offline → odkrycie nazwą → odpowiedź tekstowa → wybór prawdziwego pliku PNG → zapis w IndexedDB → historia → podsumowanie → reload offline → powrót sieci → wysyłka multipart → oficjalny wynik → reload wyniku. Sprawdza brak błędów JavaScript, brak poziomego overflow i brak danych API/tokenów w Cache Storage. Oczekujące zdjęcie blokuje porzucenie sesji.

Drugi przypadek: zapisany wynik finished → serwer playing z odrzuconym zdjęciem → usunięcie starego wyniku → powód poprawy przy zadaniu → pominięcie przez gościa bez kupowania podpowiedzi, po potwierdzeniu kary.

## Ograniczenia i próba terenowa

Nie wykonano kompilacji podpisanych aplikacji sklepowych, instalacji na fizycznym iPhonie/Androidzie, pomiaru dokładności GPS w Płocku ani realnego testu aparatu/skanera QR. Przed wydarzeniem należy sprawdzić te elementy na docelowych urządzeniach, HTTPS i rzeczywistej sieci organizatora. Przeglądarka może usunąć magazyn witryny przy braku miejsca; wyczyszczenie danych lub zmiana originu usuwa możliwość wznowienia lokalnej drużyny. Paczka offline świadomie zawiera klucze odpowiedzi, co jest ograniczeniem przyjętym w specyfikacji. Cache service workera nie jest pełną paczką map.

## Źródła sprawdzone podczas prac

Dokumentację Expo pobrano bezpośrednio z oficjalnego serwera dla SDK 58, zgodnie z `mobile/AGENTS.md`:

- [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/)
- [SecureStore](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/)
- [FileSystem legacy](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem-legacy/)
- [ImagePicker](https://docs.expo.dev/versions/v58.0.0/sdk/imagepicker/)
- [Location](https://docs.expo.dev/versions/v58.0.0/sdk/location/)
- [Camera](https://docs.expo.dev/versions/v58.0.0/sdk/camera/)
- [Web](https://docs.expo.dev/workflow/web/)
- [GHSA-g3hv-75wg-m249 — minimatch](https://github.com/advisories/GHSA-g3hv-75wg-m249)
- [GHSA-c859-jr93-m5j4 — minimatch](https://github.com/advisories/GHSA-c859-jr93-m5j4)
