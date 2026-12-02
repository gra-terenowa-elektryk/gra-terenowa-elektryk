# Audyt i naprawy backendu

Data: **2 grudnia 2026 r.** Zakres: `api/src/app/`, modele i migracje, routery REST i WebSocket, usługi gry, zapis zdjęć oraz testy. Raport opisuje rzeczywiste ustalenia z odczytu kodu i wykonanych testów; nie jest deklaracją znalezienia wszystkich możliwych błędów.

## Wynik

Backend otrzymał ochronę atomowych zapisów i idempotencji, kontrolę rzeczywistych formatów zdjęć, odtwarzanie ocen po powrocie do sieci i zabezpieczenie przed trwałym utknięciem drużyny. Zachowano FastAPI, Tortoise ORM, SQLite i dotychczasowy podział katalogów. Nie zastąpiono istniejącego systemu innym szkieletem ani atrapami.

Ostatnia wykonana pełna weryfikacja:

```powershell
api\.venv\Scripts\python.exe -m pytest -q -p no:cacheprovider --basetemp .cache/pytest-archive-final api/tests
```

**71 testów zakończonych powodzeniem** przy `uv run pytest -q`. Wynik obejmuje tworzenie i rozegranie 25 pytań Płocka oraz nowy test osobnego procesu uvicorn: start, migracje nowej bazy, kontrolę tożsamości OpenAPI, utworzenie i odczyt gry przez HTTP. Pełny `node scripts/check.mjs` sprawdza także aktualność OpenAPI, lint, build i testy przeglądarkowe obu aplikacji. Rozbieżność lokalnego HTTP z TestClient wynikała z kolizji portu 8000 z innym projektem; API gry i emulator zweryfikowano na porcie 8010. Szczegóły konfiguracji i diagnostyki opisuje [instrukcja uruchomienia](../URUCHOMIENIE.md).

## Naprawione ustalenia

### B-01 — wysoki: idempotencja przekraczała granice drużyn i operacji

Poprzednio wyszukanie zgłoszenia sprawdzało wyłącznie globalny `client_submission_id`. Wiedza o UUID cudzego zgłoszenia wystarczała do otrzymania jego identyfikatora i wyniku. Ten sam UUID mógł też zostać użyty przy innym punkcie, zadaniu lub akcji, co prowadziło do błędnych odpowiedzi albo błędu unikalności w bazie.

Teraz odtworzenie sprawdza właściciela, punkt, rodzaj operacji, zadanie, indeks podpowiedzi i rozróżnienie pominięcia. Konflikt zwraca `409 client_submission_conflict`, bez danych pierwotnego zgłoszenia. Odpowiedź pierwszego poprawnego wywołania jest utrwalana, więc retry odrzuconego odkrycia nie zaczyna nagle wyglądać na zaakceptowane po późniejszym postępie drużyny.

Dowody: `api/src/app/services/team_play.py:61`, `api/src/app/services/team_play.py:90`, `api/src/app/models.py:93`, `api/src/app/migrations/0002_submission_response.py:1`. Regresje: testy `test_idempotency_*` w `api/tests/test_backend_regressions.py`.

### B-02 — wysoki: częściowe zapisy i podwójne naliczanie przy równoległych żądaniach

Punkty, krok trasy i samo zgłoszenie zapisywano oddzielnie. Awaria po przyznaniu punktów, ale przed utworzeniem zgłoszenia zostawiała niespójny stan. Równoległe żądania mogły odczytać ten sam stan sprzed zmiany.

Wszystkie zmieniające stan endpointy gry przechodzą przez `AtomicRoute`. Transakcja obejmuje także zależności odczytujące token i stan drużyny. W obsługiwanej konfiguracji SQLite serializuje to sekwencję odczyt–zmiana–zapis. Powiązane pliki mają funkcję sprzątania po rollbacku. Komunikaty realtime są odkładane do zatwierdzenia transakcji; awaria socketu po zapisie nie zmienia udanego HTTP w błąd skłaniający telefon do powtórki.

Dowody: `api/src/app/services/transactions.py:24`, `api/src/app/services/transactions.py:36`. Testy równoległej powtórki i wymuszonej awarii tworzenia zgłoszenia potwierdzają odpowiednio jeden wpis/jedno naliczenie oraz wycofanie punktów i odkrycia.

### B-03 — wysoki: przesyłanie zdjęć było niesprawne i nie sprawdzało obrazu

Parser formularza zwraca `starlette.datastructures.UploadFile`, podczas gdy wcześniejszy kod sprawdzał podklasę FastAPI — poprawny plik mógł zostać uznany za brak zdjęcia. Brakowało jawnej zależności `python-multipart`. Błędny UUID, brak pola i niepoprawny JSON mogły wywołać nieobsłużony wyjątek. Wczytywano też cały plik przed sprawdzeniem rozmiaru, a sam MIME wystarczał do zaakceptowania dowolnych bajtów jako zdjęcia.

Poprawiono typ pliku i kontrolowane parsowanie. Odczyt zdjęcia jest ograniczony do 8 MiB + 1 bajtu. Pillow weryfikuje dekodowanie i zgodność JPEG/PNG/WebP z MIME; odrzuca puste pliki i obrazy przekraczające 32 megapiksele. Ponowny zapis uwzględnia obrót telefonu i usuwa EXIF, w tym lokalizację GPS. Obróbka i zapis bajtów odbywają się poza główną pętlą zdarzeń. Limit całego żądania jest dodatkowo realizowany przez middleware opisany w części wdrożeniowej audytu.

Dowody: `api/src/app/routers/teams.py:622`, `api/src/app/services/file_store.py:50`, `api/src/app/services/file_store.py:77`. Testy obejmują prawdziwy JPEG, metadane EXIF, fałszywe HTML, pusty plik, zły MIME i plik większy niż limit.

### B-04 — wysoki: odrzucone zdjęcie po przejściu dalej blokowało drużynę

Zdjęcie `pending` zamyka krok, ale po późniejszym odrzuceniu API wymagało, by ponowna próba dotyczyła bieżącego punktu. Nie dało się poprawić zdjęcia z poprzedniego punktu. Ponadto po `finished` nie można było już odczytać paczki gry, a ponowny finish ignorował odrzucenie.

Paczka jest dostępna również po finishu. `task_states` przekazuje ostatni status, punkty i uwagę organizatora osobno dla każdego zadania. Dozwolono ponowną próbę konkretnego odrzuconego zdjęcia z własnej trasy bez ponownego otwierania zaliczonych odpowiedzi. Odrzucenie odblokowanego zdjęciem kroku cofa jego zaliczenie; w razie potrzeby zmienia `finished` z powrotem na `playing`. Ponowny finish wymaga wysłania poprawy. Dotychczasowa kolejność trasy pozostaje zachowana.

Dowody: `api/src/app/services/team_play.py:148`, `api/src/app/schemas.py:391`, `api/src/app/services/team_views.py`, `api/src/app/routers/submissions.py:198`. Test przechodzi dwa punkty, kończy grę ze zdjęciami oczekującymi, odrzuca pierwsze, poprawia je po przejściu dalej i ponownie kończy grę.

### B-05 — wysoki: zamknięcie lobby pozwalało uszkodzić grę nadal rozgrywaną offline

Edycja punktów, zadań i punktacji była blokowana tylko przy `lobby.status == active`. Jednocześnie kontrakt pozwala dosyłać zapis offline po zakończeniu lobby. Organizator mógł więc zmienić odpowiedzi, usunąć punkt lub zmienić punktację przed powrotem drużyn do sieci.

Blokada jest teraz trwała po rozpoczęciu dowolnej trasy: obejmuje także ukończone i wyrzucone drużyny. Wszystkie zmiany metryki, punktacji, punktów i zadań wymagają utworzenia kopii gry (patrz B-16). Start lobby ponownie weryfikuje publikowalność gry i to, czy zarejestrowana liczba punktów nadal mieści się w grze. Utworzenie lobby nie ufa bezwarunkowo staremu znacznikowi `published`.

Dowody: `api/src/app/services/lobby_guard.py:8`, `api/src/app/routers/games.py`, `api/src/app/routers/lobbies.py`. Regresja sprawdza blokadę edycji po zamknięciu lobby i prawidłowe dosłanie rozgrywki offline.

### B-06 — średni: poprawny skład odpowiedzi nie był sprawdzany

Przy pojedynczym wyborze brano pierwszą zaznaczoną opcję, ignorując kolejne. Inne rodzaje zadań mogły otrzymywać niepasujące pola. Duplikaty identyfikatorów i nieznane opcje nie były odrzucane, a wcześniejsza kolejność zadań nie była egzekwowana.

Dodano walidację dokładnego zestawu pól dla typu zadania, znanych opcji, braku powtórzeń i wymaganej liczby wyborów. Zadanie późniejsze jest zablokowane do zamknięcia wcześniejszych zadań tego punktu. Dane GPS mają granice geograficzne i nie mogą być NaN ani nieskończonością. Nadmiernie długie odpowiedzi i listy są ograniczone przez schemat.

Dowody: `api/src/app/services/team_play.py:104`, `api/src/app/routers/teams.py:622`, `api/src/app/schemas.py:420`, `api/src/app/schemas.py:465`.

### B-07 — średni: format łączenia par różnił się od specyfikacji

Specyfikacja wymagała par `left_id`/`right_id`, natomiast backend i pierwsza aplikacja używały `id`/`right` z etykietą prawej strony. Sprowadzenie odpowiedzi do słownika zacierało też powtórzenia.

Backend obsługuje format specyfikacji i zgodny wstecznie format zapisanych skrzynek offline. Walidacja wymaga pełnego pokrycia par; wersja identyfikatorowa wymaga bijekcji. Ocena nie zależy od kolejności elementów. Zgodność wsteczna jest celowa, nie jest drugim niezależnym modelem zadania.

Dowody: `api/src/app/services/team_play.py:104`, `api/src/app/services/team_play.py:165`. Oba formaty mają test integracyjny.

### B-08 — średni: pominięcie zadania było niedostępne właśnie wtedy, gdy było potrzebne

Poprzedni wymóg trzech kupionych podpowiedzi był niemożliwy do spełnienia po samodzielnym odkryciu miejsca, bo po odkryciu zakupy są blokowane. Gość nigdy nie mógł pominąć zadania. W praktyce nierozwiązane zadanie mogło trwale zatrzymać patrol.

Zaakceptowane podczas integracji ulepszenie: obie kategorie drużyn mogą raz pominąć pozostałe zadania po potwierdzeniu miejsca, za `task_skip_cost`, bez obowiązku wcześniejszego zakupu podpowiedzi. Nie można pomijać przed odkryciem ani ponownie pobierać kary. Zmiana jest koordynowana ze specyfikacją i aplikacją mobilną.

Dowody: `api/src/app/routers/teams.py:845`. Regresje osobno sprawdzają mieszkańca z zerem podpowiedzi i gościa, blokadę przed odkryciem, odpowiedź idempotentną i wynik po finishu.

### B-09 — średni: `discovery_points` nie uwzględniało już pobranych kar

Łączny wynik odejmował koszt podpowiedzi, ale pole kroku zwracało pełne `discovery_base`, sprzecznie ze wzorem specyfikacji. Konsument paczki mógł ponownie odjąć karę albo pokazać błędną pulę odkrycia.

Pole kroku zapisuje teraz bazę powiększoną o faktycznie naliczone ujemne zgłoszenia podpowiedzi. Do `Team.score` przy odkryciu dodawana jest sama baza, ponieważ kara została pobrana wcześniej. Regresja sprawdza dokładnie: po dwóch podpowiedziach −3, po odkryciu 2, po zadaniu 7; pula odkrycia w paczce wynosi 2.

Dowód: `api/src/app/routers/teams.py:421`.

### B-10 — średni: duplikaty i luki w kolejności punktów i zadań

Ręczne ustawienie `sort_order`/`order` nie przesuwało pozostałych elementów. Lista zadań do przestawienia była sprawdzana jako zbiór, więc dopisany powtórny UUID mógł przejść walidację i utworzyć lukę.

Wstawienie i przesunięcie utrzymują ciągłą kolejność, z kontrolą zakresu. Permutacja musi mieć dokładnie tę samą liczbę elementów co zestaw zadań. Opublikowanej gry nie można pozbawić ostatniego punktu. Domknięcie po usunięciu nadal korzysta z dotychczasowych usług porządkowania.

Dowody: `api/src/app/services/checkpoints.py:23`, `api/src/app/services/tasks.py:25`, `api/src/app/routers/tasks.py`, `api/src/app/routers/checkpoints.py`.

### B-11 — średni: konfiguracja zadań ukrywała błędne dane przez konwersję

`bool("false")` dawało `True`, pusta poprawna odpowiedź wielokrotnego wyboru mogła przejść walidację po usunięciu spacji, `None` stawało się tekstem `"None"`, a konfiguracja `trim: false` i tak obcinała odpowiedzi.

Walidacja rozróżnia faktyczne wartości logiczne i teksty, wymaga niepustych prawidłowych identyfikatorów, odrzuca puste i powtórzone poprawne opcje oraz zachowuje białe znaki, gdy autor świadomie wyłączył trim. Pola nazwy drużyny, tytułu, wskazówki i treści zadania nie mogą składać się z samych spacji.

Dowód: `api/src/app/services/task_config.py:32`, walidatory w `api/src/app/schemas.py`.

### B-12 — średni: recenzje i pliki wymagały dodatkowej ochrony

Zablokowana lub wyrzucona drużyna mogła nadal pobierać własne pliki. Recenzje wymagały ciała, mimo że kontrakt dopuszcza akceptację z wartościami domyślnymi. Odpowiedź dla organizatora nie zawierała przesłanej odpowiedzi tekstowej ani wyborów.

Odczyt zdjęć wymaga aktywnej drużyny-właściciela albo administratora. Pliki otrzymują `no-store` i `nosniff`. Porównanie tokenu admina wykorzystuje `secrets.compare_digest`, także przez WS i odczyt pliku. Recenzje mogą mieć puste body, są atomowe, a drugi accept nie nalicza punktów ponownie. Widok zgłoszenia zawiera odpowiedź, wybory, pary, czas wykonania i identyfikator klienta.

Dowody: `api/src/app/deps.py:14`, `api/src/app/routers/uploads.py:14`, `api/src/app/routers/uploads.py:56`, `api/src/app/routers/submissions.py:153`, `api/src/app/services/submission_admin.py`.

### B-13 — średni: ranking panelu i rankingi realtime wymagały jednego źródła

Dodano autoryzowany `GET /api/v1/lobbies/{lobby_id}/leaderboard`, używający tej samej usługi co zdarzenia realtime. Obejmuje on właściwy tie-break `closed_steps`, a nie samo `current_index`. Wiadomość rankingu jest emitowana także przy zerowym przyroście punktów, ponieważ zamknięcie kroku może zmienić kolejność. Zmiana składu drużyn również odświeża ranking.

Dowody: `api/src/app/routers/lobbies.py:196`, `api/src/app/services/realtime.py:235`. Test potwierdza tożsamość rankingu drużyny i organizatora oraz wymóg autoryzacji.

### B-14 — średni: niestabilna obsługa socketów

Brak tokenu dawał walidacyjne zamknięcie zamiast kontraktowego `4401`. Ramka binarna wywoływała błąd `receive_text`. Nieudane wysłanie wiadomości pozostawiało martwe sockety w rejestrze.

Brak lub zły token daje `4401`, zastąpienie połączenia `4409`, a wykluczenie `4403`. Ramki binarne i nieznane polecenia nie zmieniają stanu gry. Wysyłka ma limit czasu i usuwa niedziałające połączenie z hubu. Zdarzenia zmian składu są rozsyłane również do pozostałych drużyn zgodnie z kontraktem.

Dowody: `api/src/app/routers/ws.py:14`, `api/src/app/routers/ws.py:50`, `api/src/app/services/realtime.py`. Te trzy kody zamknięcia i kontynuacja po ramce binarnej mają testy integracyjne.

### B-15 — pozostałe poprawki integralności

- Kodu starego lobby nie wykorzystuje się ponownie: wcześniejsze filtrowanie tylko `waiting/active` pozwalało utworzyć niejednoznaczny kod dla zachowanego lobby `finished` (`api/src/app/services/join_code.py:12`).
- Potwierdzanie nazwy zwija wewnętrzne białe znaki i nie zależy od wielkości liter (`api/src/app/services/team_play.py:293`).
- Haversine ogranicza wynik pośredni do [0, 1], zapobiegając błędowi pierwiastka dla numerycznie granicznych punktów antypodalnych (`api/src/app/services/geo.py`).
- Finish sprawdza nie tylko stan istniejących kroków, ale także pełną zgodność ich liczby, kolejności i identyfikatorów z zamrożoną trasą (`api/src/app/services/team_finish.py:35`).
- `last_synced_at` aktualizuje się również dla podpowiedzi, prób odrzuconych i zdjęć oczekujących, a nie tylko dla dodatnich punktów (`api/src/app/services/team_play.py:90`).
- Testy jawnie wymuszają bazę pamięciową i token testowy, aby ustawione na komputerze `DATABASE_URL` nie mogło przypadkiem skierować testów do prawdziwej gry (`api/tests/conftest.py`).

### B-16 — wysoki: historia gry mogła zmieniać się po zakończeniu wszystkich drużyn

Pierwsza wersja blokady chroniła trasy w toku i oczekujące recenzje. Po zamknięciu wszystkich tras organizator nadal mógł jednak zmienić tytuł, zasady, pytania lub punktację, przez co raport późniejszej edycji mógł inaczej opisywać tę samą rozegraną grę. Do sprawozdania potrzebna jest trwałość treści historycznej.

Wprowadzono prostą zasadę bez kopiowania danych uczestników i bez pełnego systemu wersjonowania: od chwili pierwszego zapisania trasy treść gry staje się archiwalna. Guard sprawdza niezależnie niepuste `Team.route` i istnienie `TeamStep`, również przy stanie `finished`, `kicked` i `blocked`. Blokuje `GameUpdate` (także tytuł, opis, powitanie i zasady), punktację, zmiany/dodawanie/usuwanie punktów i zadań, ich kolejność oraz cofnięcie publikacji. Zwraca `409 game_archived` z poradą utworzenia kopii. Drużyny z rozpoczętą trasą nie można usunąć, nawet gdy nie zdążyła wysłać zgłoszenia: `409 team_route_started`, z zaleceniem kick/block. To zapobiega skasowaniu jedynego dowodu historii i obejściu blokady.

`POST /api/v1/games/{game_id}/duplicate` wymaga admina i zwraca `201 GameSchema` z `Location`. Atomowo kopiuje wszystkie pola autorskie, scoring, checkpointy i ich zadania do nowego szkicu `Kopia: <tytuł>` (maks. 120 znaków). Gra, punkty i zadania otrzymują nowe UUID. Lobby, tokeny, drużyny, zdjęcia i zgłoszenia nie są kopiowane. Kopię można edytować niezależnie; oryginał pozostaje czytelny i archiwalny.

Dowody: `api/src/app/services/lobby_guard.py:8`, `api/src/app/services/lobby_guard.py:17`, `api/src/app/services/game_duplicate.py:8`, `api/src/app/routers/games.py:238`, `api/src/app/routers/lobbies.py:291`. Osiem dodatkowych regresji obejmuje wszystkie typy mutacji po ukończeniu gry, wykluczone drużyny, oba niezależne dowody rozpoczęcia trasy, pełne kopiowanie konfiguracji i treści z nowymi ID, brak uczestników w kopii, niezależną edycję kopii, 401/404 i rollback całej kopii przy błędzie zapisu zadania.

## Migracja i zgodność

`0002_submission_response` dodaje wyłącznie nullable JSON `Submission.response_data`. Nie kasuje tabel ani zgłoszeń i nie wymaga ręcznego resetowania bazy. Stare rekordy bez snapshotu zachowują dostępny dotąd sposób odtworzenia odpowiedzi, nadal pod nową kontrolą właściciela i rodzaju akcji. Dokładny historyczny snapshot nie może zostać odtworzony dla danych, których stara wersja nigdy nie zapisała.

`api/tests/test_migrations.py` tworzy prawdziwą bazę SQLite wyłącznie na migracji `0001`, zapisuje grę, drużynę z wynikiem 17 i stare zgłoszenie, uruchamia aktualizację do `0002` dwukrotnie i potwierdza zachowanie rekordów oraz wartości. Oprócz tego każdy test klienta HTTP uruchamia bieżące migracje na pustej bazie.

## Granice i wymagania dalszej weryfikacji

1. **Jeden proces API.** Hub WebSocket jest lokalny dla procesu. Wdrożenie z kilkoma workerami wymaga wspólnego brokera/adaptera i ponownego projektu współbieżności zapisów. Testy równoległości dotyczą obecnej konfiguracji SQLite i jednego procesu API; nie stanowią deklaracji poprawności PostgreSQL ani rozproszonego wdrożenia.
2. **Uczciwość gry offline.** Paczka musi zawierać klucz odpowiedzi, a GPS pochodzi z urządzenia. To świadome ograniczenie istniejącej specyfikacji: nie ma technicznej gwarancji, że uczestnik nie odczyta danych lokalnych albo nie poda fałszywej lokalizacji. Podczas oceny projektu nie należy przedstawiać tego jako systemu odpornego na oszustwa.
3. **Archiwizacja i wynik.** Treść raz rozpoczętej gry jest trwale zamrożona, a następna edycja korzysta z niezależnej kopii (B-16). Sam wynik może nadal zmieniać się w prawidłowy sposób, gdy organizator rozpatruje oczekujące zdjęcia lub gdy drużyna dosyła zapis offline. Raport końcowy należy sporządzić po zamknięciu tych czynności i zachować razem z kopią bazy/pliku eksportu. Znacznik czasu wygenerowania raportu opisuje wykonanie eksportu, nie jest niezmiennym polem treści gry. Panel zarządzania retencją nie powstał w tej zmianie.
4. **Eksploatacja.** Potrzebne są HTTPS, bezpieczny token admina, kopie zapasowe SQLite i zdjęć oraz ustalona przez organizatora retencja danych. Samo usunięcie EXIF nie anonimizuje osób widocznych na fotografii. To wymagania organizacyjne i wdrożeniowe, a nie zastępstwo za sprawdzenie konfiguracji faktycznego serwera.
5. **Telefony i teren.** Zestaw automatyczny nie potwierdza odczytu GPS pod konkretną zabudową Płocka, uprawnień aparatu na rzeczywistym iOS/Androidzie, jakości sieci ani czytelności w słońcu. Potrzebna pozostaje próba trasy na urządzeniach docelowych, najlepiej z utratą sieci, wznowieniem aplikacji i późną recenzją zdjęcia.

Wnioski dotyczące panelu, aplikacji mobilnej, ich kompilacji i wyglądu są dokumentowane w pozostałych częściach audytu. Ten raport nie przypisuje backendowi testów urządzeń ani wyników, których nie wykonano.
