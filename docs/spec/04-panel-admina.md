# Panel admina

Vite, React, TypeScript. Typy odpowiedzi i funkcje HTTP pochodzą z Orvala. Wejście generatora: `openapi.json` serwera FastAPI (`/openapi.json`). Wyjście: `admin/src/api/model` oraz klient obok tego katalogu.

Ekrany importują te typy. Ręcznych interfejsów DTO, które powielają schemat, w panelu nie ma. Po zmianie API uruchamiany jest Orval, zanim ekran zacznie używać nowego pola.

Mapa kreatora: Leaflet na kafelkach OpenStreetMap. Pinezka i okrąg promienia ustawiają `lat`, `lng`, `radius_m`.

Wywołania poniżej są tymi z [02-api-rest.md](02-api-rest.md).

## Lista gier

- Wejście: `GET /games` z filtrem `status` (`draft`, `published`, `archived`) i szukaniem `q`. Domyślna lista pomija gry w archiwum.
- Nowy rekord: formularz tytułu i opisu, `POST /games`, przejście do kreatora.
- Wiersz prowadzi do kreatora albo do lobby tej gry (`GET /games/{id}/lobbies`).

Pusty wynik filtra zostaje na tej stronie, bez przekierowania.

## Kreator gry

Sekcje jednej gry (`GET /games/{game_id}`):

- Metryka: tytuł, opis, `welcome_text`, `rules_text`. Zapis `PATCH /games/{id}`.
- Punktacja: `discovery_base`, `task_base`, `clue_1_cost`, `clue_2_cost`, `task_skip_cost`. Zapis punktacji idzie osobnym `PATCH` (te same reguły co reszta treści — blokada dopiero po starcie pierwszej trasy drużyny).
- Lista punktów po `sort_order`. Wybór punktu otwiera formularz i centruje mapę.

Formularz punktu:

- `place_name`, `clue_text`, `story_text`, `extra_clue_text`,
- `confirm_by` (`gps`, `name`, `either`), `reveal_as` (`route`, `name`),
- `letter_mask` — puste pole znaczy „policz z nazwy”; podgląd maski pokazuje regułę z [modelu](01-model-danych.md),
- mapa: przesuwanie pinezki i promienia, obok liczby `lat`, `lng`, `radius_m`.

Zapis: `POST` albo `PATCH` checkpointu. Usunięcie: `DELETE`. Komunikat `409 lobby_active` zostawia formularz otwarty i blokuje kolejne zapisy treści, dopóki lobby tej gry jest `active`.

Zadania punktu, lista po `order`:

- typ: tekst, jeden wybór, wiele odpowiedzi, łączenie par, zdjęcie, samo GPS,
- `prompt` i pola `task_config` zgodne z modelem (w tym poprawne odpowiedzi, pary `matching`, flaga akceptacji zdjęcia),
- więcej niż jedno zadanie na punkt,
- zmiana kolejności woła `PUT .../tasks/order`,
- usunięcie ostatniego zadania opublikowanej gry pokazuje `409 last_task`.

Publikacja: `POST .../publish`. Błąd `409 game_not_publishable` pokazuje `details` (który punkt, które pole). Cofnięcie: `POST .../revert-to-draft`. Gdy `has_play_history`, zapis treści wymaga potwierdzenia i `fork_if_played: true` — API archiwizuje oryginał (`status=archived`), tworzy szkic i stosuje zmianę w kopii. Ręczne **Utwórz kopię gry** nie archiwizuje oryginału.

Widok admina pokazuje poprawne odpowiedzi. To nie jest widok drużyny.

## Lobby

Wejście z listy lobby gry albo utworzenie: `POST /games/{id}/lobbies`. Na ekranie widać `join_code` oraz ten sam ciąg jako treść pod kod QR (obrazek QR składa przeglądarka z kodu, serwer pliku QR nie zwraca).

Lista drużyn: pierwszy raz `GET /lobbies/{id}/teams`, dalej zdarzenia z [03-realtime.md](03-realtime.md) (`lobby.team_joined`, `removed`, `kicked`, `blocked`, `team.route_started`, `leaderboard.updated`). Socket admina: `/api/v1/ws/admin/lobbies/{lobby_id}?admin_token=`.

Na wierszu drużyny: nazwa, `resident` albo `visitor`, `points_to_visit`, `play_status`, `score`, `current_index`, `last_synced_at`, liczba użytych podpowiedzi na bieżącym kroku. `last_synced_at` puste znaczy, że telefon jeszcze nic nie wypchnął. Panel nie pokazuje lokalnej skrzynki urządzenia.

Długość trasy (`points_to_visit`) organizator ustawia na lobby przed startem. Zapis kopiuje ją na drużyny w poczekalni. Po starcie lobby pola nie da się zmienić.

Akcje wiersza:

- wyrzucenie `POST .../kick`,
- blokada `POST .../block`,
- usunięcie `DELETE`. Przy `409 team_has_submissions` zostają kick i block.

`POST .../start` jest aktywny, gdy lobby jest `waiting`, gra opublikowana i jest choć jedna drużyna `active`. Po `200` drużyny po swojej stronie widzą zasady i „Rozpocznij grę”. Ten przycisk nie losuje tras.

`POST .../finish` zamyka lobby. Podpis przy przycisku mówi, że drużyny bez zasięgu nadal mogą później wypchnąć trasę.

## Kolejka zdjęć

Filtr `GET /lobbies/{id}/submissions?verification_status=pending&kind=task`.

Wiersz: drużyna, punkt, miniatura z `GET /uploads/{file_id}`. Akceptacja `POST .../accept` (opcjonalne punkty i notatka). Odrzucenie `POST .../reject` z notatką. Po zdarzeniu `submission.reviewed` wiersz schodzi z kolejki.

Błąd sieci zostawia wiersz i pokazuje komunikat. Drugie kliknięcie na już recenzowanym zgłoszeniu dostaje `409 submission_not_pending` i odświeża listę.
