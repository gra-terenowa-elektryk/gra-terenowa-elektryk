# Aplikacja mobilna

React Native i Expo. Cel: iOS i Android. Jedno urządzenie to jedna drużyna.

Stan lokalny przeżywa ubicie procesu: token, paczka trasy, skrzynka, pliki zdjęć. Kontrakt serwera: [02-api-rest.md](02-api-rest.md) i [03-realtime.md](03-realtime.md). Punktacja i maska: [01-model-danych.md](01-model-danych.md).

## Co wymaga sieci

Online:

- dołączenie,
- poczekalnia i odbiór startu lobby,
- „Rozpocznij grę” oraz pierwszy zapis paczki,
- opróżnianie skrzynki,
- „Zakończ i wyślij”.

Offline, po zapisanej paczce:

- wskazówka, podpowiedzi, potwierdzenie miejsca, zadania, notatka, następny krok,
- lokalny wynik,
- zdjęcie trzymane w pliku do czasu pushu.

Kafelki mapy są podkładem, gdy są w cache. Lista kroku, tekst i współrzędne działają bez kafelków.

## Ekran dołączenia

Pola: kod lobby i nazwa drużyny. Telefon nie wybiera pochodzenia ani liczby punktów. Nowa drużyna dołącza jako `resident`, a `points_to_visit` ustawia organizator na lobby.

Kod lobby wpisuje się ręcznie albo skanuje z kodu QR. Treść QR to ten sam `join_code` co w panelu (6 znaków alfabetu z modelu). Skaner wypełnia pole kodu; dołączenie nadal zbiera nazwę, origin i liczbę punktów, potem `POST /teams/join`.

`POST /teams/join`. Token ląduje w magazynie urządzenia. Błędy z API (`lobby_not_found`, `lobby_not_joinable`, `team_name_taken`, `team_name_not_allowed`, `points_to_visit_out_of_range`) zostają przy formularzu.

## Poczekalnia i zasady

`GET /teams/session` plus socket `/api/v1/ws/teams?access_token=`.

Przy `play_status: lobby` widać tytuł, tekst powitalny, zasady i informację, że gra jeszcze nie wystartowała. Zmiana `origin` i liczby punktów: `PATCH /teams/registration`, dopóki status to `lobby` albo `ready`.

`lobby.started` albo sesja ze statusem lobby `active` i drużyną `ready` otwiera panel główny: zasady jeszcze raz i przycisk „Rozpocznij grę”.

Bez zdarzenia, po odzyskaniu sieci, ten sam skutek daje sam `GET /teams/session`.

Kick, block albo usunięcie (`4403`, zdarzenie **tej** drużyny, albo `403` przy najbliższym REST) kasuje używalny token na ekranie wykluczenia. Zdarzenie `lobby.team_kicked` / `blocked` / `removed` innej drużyny jest ignorowane. Dalej nie ma ani trasy, ani finishu.

## Start trasy

„Rozpocznij grę” woła `POST /teams/start` i zapisuje `GamePack`. Przy `409 route_already_started` bierze `GET /teams/game` i też zapisuje. Bez paczki na dysku ekran rozgrywki się nie otwiera.

## Rozgrywka z paczki

Telefon czyta zapis, nie sieć. Na ekranie jest jeden bieżący krok: najniższy `position` bez `story_unlocked`. Dalszych nazw i pinezek nie ma. Widok gościa i mieszkańca różni się odsłonięciem, nie zadaniami.

### Mieszkaniec

Widać `clue_text`. Potwierdzenie według `confirm_by`:

- `gps` — przycisk „Lokalizuj”, współrzędne urządzenia,
- `name` — pole nazwy,
- `either` — oba.

Trafienie lokalne (haversine albo nazwa jak w modelu) ustawia krok jako odkryty w skrzynce i otwiera zadania. Pudło zostaje na wskazówce.

Podpowiedzi, po kolei, tylko zanim miejsce zostanie potwierdzone:

1. Maska liter. Lokalny wynik odkrycia spada o `clue_1_cost`.
2. Odsłonięcie. Przy `reveal_as: route` widać cel i odcinek od bieżącej pozycji do punktu. Przy `reveal_as: name` widać pełną nazwę. Koszt `clue_2_cost`.
3. `extra_clue_text`. Kosztu odkrycia nie zmienia. Od tej chwili wolno pominąć nierozwiązane zadania tego punktu.

Każde kupno dopisuje wpis skrzynki. Kara widać od razu na lokalnym wyniku.

Odcinek na mapie jest prostą. Przy sieci przycisk „Nawiguj” oddaje cel do map systemu. Własnego liczenia zakrętów nie ma.

### Gość

Cel i odcinek (albo nazwa, według `reveal_as`) są od wejścia w krok. Przycisków podpowiedzi nie ma. Odkrycie po dojściu albo po wpisaniu nazwy daje pełne `discovery_base`, bez kar. Zadania te same.

### Zadania

Po lokalnym odkryciu, po `order`:

- tekst,
- jeden wybór,
- wiele odpowiedzi, zestaw musi się zgadzać w całości,
- łączenie par,
- aparat, a gdy `allow_gallery` — także galeria,
- samo GPS w promieniu punktu.

Zgodna odpowiedź zamyka zadanie i dodaje `task_base` do wyniku lokalnego. Zła zostaje przy tym zadaniu i nie idzie do skrzynki jako zaliczenie. Zdjęcie zapisane w pliku zamyka zadanie lokalnie jako „wysłane do oceny”, punkty zadania dochodzą dopiero gdy serwer zwróci `accepted` albo `auto_accepted`.

Po potwierdzeniu odkrycia, gdy zostało zadanie, jest „Pomiń zadania” — zarówno dla mieszkańca, jak i gościa, bez wymogu zakupu podpowiedzi. Potwierdzenie z widoczną karą zamyka resztę zadań punktu kosztem `task_skip_cost` i otwiera notatkę. Zaliczone wcześniej zadania punktu zostają przy swoich punktach. Dzięki temu drużyna nie utknie na zadaniu niemożliwym do wykonania na danym urządzeniu.

### Notatka i następny krok

`story_text` widać po zamknięciu zadań. Potem bieżącym krokiem staje się następny element paczki. Po ostatnim zadeklarowanym punkcie jest ekran końca, jeszcze nieoficjalny.

## Skrzynka

Wpis: `client_submission_id`, rodzaj (`discovery`, `clue`, `task`, `skip`), identyfikatory punktu i zadania, `captured_at`, współrzędne, treść albo ścieżka pliku, stan `pending` / `uploading` / `acked` / `rejected`.

Przy sieci klient wysyła od najstarszego `pending` na właściwy endpoint (`discover`, `clues`, `submissions`, `skip-tasks`). `200` z tym samym wynikiem oznacza `acked`. `rejected` z serwera (odkrycie nietrafione, zła odpowiedź, zdjęcie odrzucone przez admina po późniejszym syncu) cofa lokalne zaliczenie tego kroku, jeśli serwer nie uznał tego, co telefon uznał. `409` konflikt stanu odświeża paczkę przez `GET /teams/game` i nie ponawia w kółko tego samego ciała.

Potem `GET /teams/session` i, gdy trasa istnieje, `GET /teams/game`. Socket jest uzupełnieniem, nie pierwszym źródłem po powrocie z offline.

Ranking z `GET /teams/leaderboard` albo `leaderboard.updated` pokazuje się jako oficjalny. Obok zostaje podpis, że wynik na tym telefonie jest lokalny, dopóki finish nie zwróci 200.

## Zakończenie

Przycisk „Zakończ i wyślij” jest wstrzymany bez sieci. Tekst mówi, że do końca gry potrzebny jest internet.

Online:

1. Dopchnąć skrzynkę, łącznie z bajtami zdjęć.
2. `POST /teams/finish`.

`200` zapisuje `play_status: finished` i pokazuje oficjalne `score` oraz `place`. Do tej odpowiedzi ekran końca nie jest oficjalny.

`409 outbox_not_acked` wraca do kroku z `details`. Przerwane połączenie zostawia skrzynkę i pozwala nacisnąć przycisk ponownie. Powtórne `200` po już zamkniętej grze pokazuje ten sam wynik.
