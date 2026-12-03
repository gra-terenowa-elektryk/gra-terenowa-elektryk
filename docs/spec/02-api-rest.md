# API REST

Prefiks `/api/v1`. Koperta, kody i role: [00-zakres-i-zalozenia.md](00-zakres-i-zalozenia.md). Pola encji: [01-model-danych.md](01-model-danych.md).

FastAPI publikuje ten kontrakt jako `/openapi.json`. Panel generuje z niego modele Orvala (`admin/src/api/model`) i klienta. Nazwy schematów poniżej są nazwami modeli.

Wspólne błędy, niepowtarzane przy każdym wywołaniu:

- `401 unauthorized` — brak albo zły token.
- `404 not_found` — zły identyfikator w ścieżce.
- `400 validation_error` — JSON niezgodny ze schematem (typ, brak pola).
- `422` — JSON zgodny ze schematem, reguła domenowa nie trzyma (zły `task_config`, promień, kolejność).

`points_awarded` w odpowiedziach drużyny to naliczenie tego zgłoszenia. Aktualny oficjalny wynik drużyny wraca jako `score`, gdy push zmienia wynik.

## Admin

Nagłówek: `Authorization: Bearer <admin_token>`.

### Gry

`GET /api/v1/games`

Query: `status` (`draft` | `published`), `q` (fragment tytułu), `page`, `per_page`.

`200` `GameList`. Element: `id`, `title`, `status`, `checkpoint_count`, `created_at`, `updated_at`. `meta` paginacji.

`POST /api/v1/games`

Body `GameCreate`: `title`, `description`, `welcome_text`, `rules_text`, opcjonalne `scoring` (brak = wartości domyślne z modelu).

`201` `Game` i nagłówek `Location: /api/v1/games/{id}`. Status `draft`.

`GET /api/v1/games/{game_id}`

`200` `GameDetail`: pola gry, `scoring`, checkpointy po `sort_order`. Każdy checkpoint ma zadania po `order` i pełny `task_config`, łącznie z poprawnymi odpowiedziami.

`PATCH /api/v1/games/{game_id}`

Body `GameUpdate`: dowolne z `title`, `description`, `welcome_text`, `rules_text`, `scoring`.

`200` `Game`.

`DELETE /api/v1/games/{game_id}`

`204`. `409 game_has_lobbies`.

`POST /api/v1/games/{game_id}/publish`

`200` `Game` ze statusem `published`.

`409 game_not_publishable` — brak punktów, punkt bez zadania albo `task_config` niezgodny z typem. `details` wskazują `checkpoint_id` i pole.

`POST /api/v1/games/{game_id}/revert-to-draft`

`200` `Game` ze statusem `draft`.

`409 game_archived` — po zapisaniu pierwszej trasy drużyny (jak przy edycji treści).

### Punkty

`GET /api/v1/games/{game_id}/checkpoints`

`200` lista `Checkpoint` po `sort_order`, bez opakowania paginacji (lista krótka, `data` jest tablicą). Zadania w środku.

`POST /api/v1/games/{game_id}/checkpoints`

Body `CheckpointCreate`: `place_name`, `clue_text`, `story_text`, `extra_clue_text`, `letter_mask`, `confirm_by`, `reveal_as`, `lat`, `lng`, `radius_m`. `sort_order` opcjonalny; brak = max + 1.

`201` `Checkpoint`. `409 game_archived`. `422` przy współrzędnych albo promieniu poza zakresem.

`GET /api/v1/games/{game_id}/checkpoints/{checkpoint_id}`

`200` `Checkpoint` z zadaniami.

`PATCH /api/v1/games/{game_id}/checkpoints/{checkpoint_id}`

Body `CheckpointUpdate`: dowolne pole z create oraz `sort_order`.

`200` `Checkpoint`. `409 game_archived`.

`DELETE /api/v1/games/{game_id}/checkpoints/{checkpoint_id}`

`204`. Potem serwer domyka dziury w `sort_order`. `409 game_archived`.

### Zadania punktu

`GET /api/v1/checkpoints/{checkpoint_id}/tasks`

`200` lista `CheckpointTask` po `order`.

`POST /api/v1/checkpoints/{checkpoint_id}/tasks`

Body `CheckpointTaskCreate`: `prompt`, `task_type`, `task_config`, opcjonalny `order` (brak = max + 1).

`201` `CheckpointTask`. `409 game_archived`. `422 invalid_task_config` — kształt niezgodny z [modelem](01-model-danych.md).

`PATCH /api/v1/checkpoints/{checkpoint_id}/tasks/{task_id}`

Body `CheckpointTaskUpdate`: `prompt`, `task_type`, `task_config`, `order`.

`200`. `409 game_archived`. `422 invalid_task_config`.

`DELETE /api/v1/checkpoints/{checkpoint_id}/tasks/{task_id}`

`204`. Domknięcie `order`. `409 game_archived`. `409 last_task` gdy gra jest `published` i to ostatnie zadanie punktu. W `draft` wolno zostać przy pustym punkcie do czasu publikacji.

`PUT /api/v1/checkpoints/{checkpoint_id}/tasks/order`

Body: `{ "task_ids": ["uuid", "..."] }` — permutacja wszystkich zadań tego punktu.

`200` lista zadań z nowym `order`. `422 order_mismatch` gdy zbiór id się nie zgadza. `409 game_archived`.

### Lobby

`POST /api/v1/games/{game_id}/lobbies`

Tylko gra `published`. Body puste.

`201` `Lobby`: `id`, `game_id`, `join_code`, `status: waiting`, `points_to_visit` (liczba punktów gry), `created_at`. `409 game_not_published`.

`GET /api/v1/games/{game_id}/lobbies`

Query: `status`. `200` lista `Lobby` plus `team_count`.

`GET /api/v1/lobbies/{lobby_id}`

`200` `LobbyDetail`: lobby, `team_count`, `active_team_count`, skrót postępu (`finished_team_count`), `checkpoint_count`.

`PATCH /api/v1/lobbies/{lobby_id}`

Body: `{ "points_to_visit": 3 }`. Tylko lobby `waiting`. `200` `LobbyDetail`. Zapisuje długość trasy i kopiuje ją na drużyny `active` ze statusem `lobby`. `409 lobby_not_editable`. `422 points_to_visit_out_of_range`.

`POST /api/v1/lobbies/{lobby_id}/start`

`200` `Lobby` ze statusem `active` i `started_at`. Drużyny `active` przechodzą na `play_status: ready`. Zdarzenie `lobby.started`.

`409 lobby_not_startable` — zły status, gra nieopublikowana albo zero drużyn `active`.

`POST /api/v1/lobbies/{lobby_id}/finish`

Tylko z `active`. `200` `Lobby` ze statusem `finished` i `finished_at`. Zdarzenie `lobby.finished`. Nie kasuje zaległych zgłoszeń drużyn.

`409 lobby_not_active`.

### Drużyny w lobby

`GET /api/v1/lobbies/{lobby_id}/teams`

`200` lista `TeamAdmin`: `id`, `team_name`, `origin`, `points_to_visit`, `status`, `play_status`, `score`, `current_index`, `last_synced_at`, `joined_at`, `route` (id punktów), skrót kroków (`position`, `clues_used`, `discovery_confirmed`, `tasks_skipped`, `story_unlocked`).

`POST /api/v1/lobbies/{lobby_id}/teams/{team_id}/kick`

`200` `TeamAdmin` ze `status: kicked`. Zdarzenie `lobby.team_kicked` tylko do tej drużyny i adminów lobby. Drużyna już `kicked` albo `blocked`: `409 team_not_active`.

`POST /api/v1/lobbies/{lobby_id}/teams/{team_id}/block`

`200` ze `status: blocked`. Zdarzenie `lobby.team_blocked` tylko do tej drużyny i adminów lobby. `409 team_not_active`.

`DELETE /api/v1/lobbies/{lobby_id}/teams/{team_id}`

`204`. `409 team_has_submissions`. Zdarzenie `lobby.team_removed` tylko do tej drużyny i adminów lobby.

### Zgłoszenia i pliki

`GET /api/v1/lobbies/{lobby_id}/submissions`

Query: `verification_status`, `team_id`, `checkpoint_id`, `kind`, `page`, `per_page`.

`200` lista `SubmissionAdmin` z `meta`. Dla zdjęcia jest `photo_url` = `/api/v1/uploads/{file_id}`.

`GET /api/v1/submissions/{submission_id}`

`200` `SubmissionAdmin` z treścią odpowiedzi i `photo_url`.

`GET /api/v1/uploads/{file_id}`

`200` bajty pliku, `Content-Type` z zapisu. Admin albo drużyna-właściciel. Inna drużyna: `403`.

`POST /api/v1/submissions/{submission_id}/accept`

Tylko `kind: task`, `task_type: photo_upload`, status `pending`.

Body opcjonalne: `points_awarded` (`>= 0`, brak = `task_base` gry), `review_note`.

`200` zgłoszenie `accepted`, przeliczony `score` drużyny, krok przesunięty gdy to domyka punkt. Zdarzenie `submission.reviewed`.

`409 submission_not_pending`.

`POST /api/v1/submissions/{submission_id}/reject`

Body opcjonalne: `review_note`.

`200` status `rejected`, `points_awarded: 0`. Zdarzenie `submission.reviewed`. Drużyna może wysłać nowe zdjęcie. `409 submission_not_pending`.

## Drużyna

Nagłówek: `Authorization: Bearer <access_token>`, poza `join`.

Odpowiedzi drużyny nie zawierają `access_token_hash`. Klucz odpowiedzi jest tylko w paczce gry (`GET /teams/game` i `POST /teams/start`), nie w liście zgłoszeń.

### Dołączenie i rejestracja

`POST /api/v1/teams/join`

Bez tokenu. Body `TeamJoin`:

```json
{
  "join_code": "AB23CD",
  "team_name": "Drużyna",
  "origin": "resident"
}
```

`201` `TeamSessionCreated`:

```json
{
  "data": {
    "access_token": "jawny-tylko-tu",
    "team": {},
    "lobby": { "id": "", "status": "waiting", "game_title": "", "welcome_text": "", "rules_text": "" }
  }
}
```

`team` to `TeamPublic`: `id`, `team_name`, `origin`, `points_to_visit`, `status`, `play_status`, `score`, `current_index`. Bez `route`, dopóki drużyna nie wystartuje. Po starcie `route` też nie wychodzi w session — tylko w paczce.

`points_to_visit` w body jest ignorowane. Drużyna dostaje długość z lobby (`null` znaczy wszystkie punkty gry).

Błędy: `404 lobby_not_found`, `409 lobby_not_joinable` (lobby nie jest `waiting`), `409 team_name_taken`, `403 team_name_not_allowed` (nazwa ma już kick albo block), `422 points_to_visit_out_of_range`.

`GET /api/v1/teams/session`

`200` `TeamSession`: `team`, `lobby` (`id`, `status`, `game_title`, `welcome_text`, `rules_text`), `checkpoint_count` gry. Działa w poczekalni, w grze i po finishu.

`PATCH /api/v1/teams/registration`

Body: `origin`. Pole `points_to_visit` jest odrzucane.

`200` `TeamPublic`. `409 registration_closed` gdy `play_status` to `playing` albo `finished`. `422 points_set_by_organizer`, gdy body zawiera `points_to_visit`.

`POST /api/v1/teams/start`

Lobby `active`, drużyna `ready` i `status: active`. Losuje `route`, tworzy `TeamStep`, ustawia `playing`.

`200` `GamePack` (poniżej). Drugie wywołanie po sukcesie: `409 route_already_started` i nie losuje ponownie. Klient wtedy woła `GET /teams/game`.

`409 lobby_not_active`.

### Paczka gry

`GET /api/v1/teams/game`

`200` `GamePack`. `409 route_not_started`.

`GamePack`:

```json
{
  "data": {
    "team": {},
    "scoring": {},
    "steps": [
      {
        "position": 0,
        "checkpoint_id": "",
        "place_name": "",
        "clue_text": "",
        "story_text": "",
        "extra_clue_text": "",
        "letter_mask": "Br S M",
        "confirm_by": "either",
        "reveal_as": "route",
        "lat": 0,
        "lng": 0,
        "radius_m": 40,
        "clues_used": 0,
        "discovery_confirmed": false,
        "discovery_points": 0,
        "tasks_skipped": false,
        "story_unlocked": false,
        "tasks": [
          {
            "id": "",
            "order": 1,
            "prompt": "",
            "task_type": "text_input",
            "task_config": {}
          }
        ]
      }
    ]
  }
}
```

`task_config` w paczce zawiera klucz (`accepted_answers`, `correct_option_id`, `correct_option_ids`, pary `matching`). To jest świadome: telefon ocenia offline. `letter_mask` jest już policzona, także gdy w bazie pole było puste.

UI pokazuje tylko bieżący krok i odsłonięcia, które drużyna już kupiła albo które należą się gościowi. Serwer i tak przysyła całość.

### Ranking

`GET /api/v1/teams/leaderboard`

`200` lista: `team_id`, `team_name`, `score`, `closed_steps`, `joined_at`. Tylko drużyny `status: active`. Sortowanie: `score` malejąco, `closed_steps` malejąco, `joined_at` rosnąco. Wynik z ostatniego zapisu serwera, nie ze skrzynki telefonu.

### Odkrycie miejsca

`POST /api/v1/teams/checkpoints/{checkpoint_id}/discover`

Body `DiscoverRequest`:

```json
{
  "client_submission_id": "uuid",
  "captured_at": "2026-01-01T12:00:00Z",
  "client_lat": 52.5,
  "client_lng": 19.7,
  "place_name": "opcjonalnie"
}
```

Warunki: drużyna `active`, `playing` albo lobby już `finished` przy drużynie nadal `playing`, punkt jest bieżącym krokiem (`story_unlocked` fałsz i poprzednie kroki zamknięte), odkrycie jeszcze niepotwierdzone.

`confirm_by: name` bez `place_name`: `422 wrong_task_payload`. `confirm_by: gps` ignoruje `place_name`.

`200` `DiscoverResult`:

```json
{
  "data": {
    "submission_id": "",
    "client_submission_id": "",
    "discovery_confirmed": true,
    "verification_status": "auto_accepted",
    "discovery_points": 5,
    "score": 5
  }
}
```

Nietrafione miejsce: też `200`, `discovery_confirmed: false`, `verification_status: rejected`, `points_awarded: 0`. Zadania pozostają zamknięte.

To samo `client_submission_id`: `200` i pierwotny wynik, bez drugiego naliczenia.

`409 checkpoint_locked` — to nie jest bieżący krok. `403 team_not_allowed`.

### Podpowiedzi

`POST /api/v1/teams/checkpoints/{checkpoint_id}/clues`

Body `ClueRequest`: `client_submission_id`, `captured_at`, `clue_index` (1, 2 albo 3).

Tylko `origin: resident`. Gość: `403 origin_has_no_clues`.

`clue_index` musi być równy `clues_used + 1`. Inaczej `409 clue_out_of_order`. Po odkryciu miejsca: `409 discovery_already_confirmed` (podpowiedzi służą szukaniu).

`200` `ClueResult`: `clues_used`, `points_awarded` (ujemny koszt albo 0 dla indeksu 3), `score`, oraz odsłonięcie:

- indeks 1: `letter_mask`,
- indeks 2: przy `reveal_as: route` pola `lat`, `lng`, `radius_m`; przy `reveal_as: name` pole `place_name`,
- indeks 3: `extra_clue_text`.

Idempotencja po `client_submission_id`.

### Zadania

`POST /api/v1/teams/checkpoints/{checkpoint_id}/tasks/{task_id}/submissions`

JSON `TaskSubmission` albo `multipart/form-data`, gdy zadanie to `photo_upload`.

JSON:

```json
{
  "client_submission_id": "uuid",
  "captured_at": "2026-01-01T12:00:00Z",
  "client_lat": 52.5,
  "client_lng": 19.7,
  "answer_text": null,
  "selected_option_ids": null,
  "matches": null
}
```

Multipart: te same pola jako formularz plus plik `photo`.

Warunki: `discovery_confirmed`, zadanie należy do punktu, punkt jest bieżący, zadanie nie jest już `accepted` / `auto_accepted` / `pending`. Po `tasks_skipped`: `409 tasks_already_skipped`.

Ładunek według typu:

- `text_input` — `answer_text`,
- `single_choice` — jedno id w `selected_option_ids`,
- `multi_choice` — lista id,
- `matching` — `matches`,
- `photo_upload` — plik,
- `gps_only` — same współrzędne.

Inny zestaw pól: `422 wrong_task_payload`. Plik zły typem albo powyżej 8 MB: `422 invalid_photo`.

`200` `TaskResult`: `submission_id`, `client_submission_id`, `verification_status`, `points_awarded`, `score`, `story_unlocked`.

Ocena tekstu, wyboru, łączenia i GPS: `auto_accepted` albo `rejected`. Zdjęcie z `requires_admin_approval: false`: `auto_accepted`. Z `true`: `pending`, `points_awarded: 0`, plik już na serwerze. `story_unlocked` staje się true, gdy wszystkie zadania punktu są zamknięte (`accepted`, `auto_accepted` albo `pending`) albo punkt pominięty.

`rejected` nie zamyka zadania. Nowa próba = nowe `client_submission_id`.

`409 checkpoint_locked`, `409 discovery_required`, `409 submission_pending` (zdjęcie czeka na admina).

### Pominięcie zadań

`POST /api/v1/teams/checkpoints/{checkpoint_id}/skip-tasks`

Body: `client_submission_id`, `captured_at`.

`200` po `discovery_confirmed`, gdy jest choć jedno niezamknięte zadanie i `tasks_skipped` było false. Dostępne obu `origin`, bez wymogu trzech podpowiedzi. Ustawia `tasks_skipped`, `story_unlocked`, `points_awarded: -task_skip_cost`, zwraca `score`.

`409 skip_not_available` — wszystko już rozwiązane. `409 discovery_required` — niepotwierdzone miejsce. `409 tasks_already_skipped` — pominięto wcześniej. Powtórzenie tego samego `client_submission_id` zwraca pierwotny wynik, bez ponownej kary.

### Historia i zakończenie

`GET /api/v1/teams/submissions`

`200` zgłoszenia tej drużyny przyjęte przez serwer: `id`, `kind`, `checkpoint_id`, `task_id`, `client_submission_id`, `verification_status`, `points_awarded`, `submitted_at`. Bez klucza odpowiedzi i bez cudzych drużyn.

`POST /api/v1/teams/finish`

Body puste. Tylko przy sieci, wołane przez aplikację gdy lokalna skrzynka jest już pusta.

`200` `FinishResult`: `play_status: finished`, `score`, `place` (pozycja w rankingu lobby), `closed_steps`.

Warunek 200: każdy krok `route` ma `discovery_confirmed` oraz (`story_unlocked` przez zadania `accepted` / `auto_accepted` / `pending` albo przez `tasks_skipped`).

`409 outbox_not_acked` — któregoś kroku brakuje albo ostatnie zadanie jest `rejected` bez nowego zaliczenia. `details` zawierają `checkpoint_id` i powód (`discovery`, `tasks`). `403 team_not_allowed`. Powtórne finish po sukcesie zwraca `200` z tym samym `FinishResult`.

## Zdarzenia po zapisie

Udane join, kick, block, delete, start lobby, finish lobby, start trasy, nowe zgłoszenie i recenzja zdjęcia emitują zdarzenia z [03-realtime.md](03-realtime.md). Brak socketu u drużyny nie cofa zapisu HTTP.
