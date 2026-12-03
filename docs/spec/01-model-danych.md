# Model danych

Encje Tortoise. Identyfikatory UUID. Znaczniki czasu `created_at` i `updated_at` w UTC, o ile przy polu nie napisano inaczej. Powiązania opisane polami `*_id` są kluczami obcymi.

Konwencje API i stany: [00-zakres-i-zalozenia.md](00-zakres-i-zalozenia.md).

## Game

| Pole | Typ | Reguły |
| --- | --- | --- |
| `id` | UUID | |
| `title` | string | 1–120 znaków |
| `description` | string | 0–4000 znaków |
| `welcome_text` | string | 0–8000 znaków, ekran powitalny |
| `rules_text` | string | 0–8000 znaków, zasady |
| `status` | enum | `draft`, `published` |
| `scoring` | JSON | patrz niżej |
| `created_at` | datetime | |
| `updated_at` | datetime | |

`scoring`, wartości domyślne zgodne z briefem:

```json
{
  "discovery_base": 5,
  "task_base": 5,
  "clue_1_cost": 1,
  "clue_2_cost": 2,
  "task_skip_cost": 4
}
```

Wszystkie liczby są całkowite, `>= 0`. Panel może je zmienić, dopóki gra nie ma lobby `active`.

## Checkpoint

Punkt na mapie. Kolejność w panelu (`sort_order`) nie jest trasą drużyny.

| Pole | Typ | Reguły |
| --- | --- | --- |
| `id` | UUID | |
| `game_id` | UUID | |
| `sort_order` | int | od 1, unikalne w grze, tylko lista w panelu |
| `place_name` | string | 1–160 znaków, tajne do odsłonięcia |
| `clue_text` | string | 1–4000 znaków, wskazówka przed dojściem |
| `story_text` | string | 0–8000 znaków, notatka po zamknięciu zadań |
| `extra_clue_text` | string | 0–2000 znaków, treść podpowiedzi 3 |
| `letter_mask` | string | 0–200 znaków, puste = policz z `place_name` |
| `confirm_by` | enum | `gps`, `name`, `either` |
| `reveal_as` | enum | `route`, `name` |
| `lat` | float | −90…90 |
| `lng` | float | −180…180 |
| `radius_m` | int | 1–5000 |
| `created_at` | datetime | |
| `updated_at` | datetime | |

### Maska liter

Gdy `letter_mask` jest puste, serwer i telefon liczą ją tak samo z `place_name`:

1. Podziel po białych znakach, odrzuć puste fragmenty.
2. Pierwsze słowo: dwie pierwsze litery (albo całe słowo, gdy jest krótsze).
3. Drugie i każde kolejne słowo: pierwsza litera.
4. Złącz fragmenty pojedynczą spacją. Zachowaj wielkość liter z nazwy.

Przykład: „Brama Starego Miasta” → „Br S M”.

Autor może wpisać własną maskę. Wtedy podpowiedź 1 pokazuje ten tekst i nie przelicza nazwy.

### Potwierdzenie miejsca

Odległość: haversine. Trafienie, gdy odległość `<= radius_m`.

- `gps` — liczą się tylko współrzędne z żądania.
- `name` — liczy się `place_name` po `trim` i bez względu na wielkość liter. Białe znaki w środku zwijane do jednej spacji.
- `either` — wystarczy jeden z warunków.

`reveal_as` mówi, co widać po podpowiedzi 2 albo od razu u gościa:

- `route` — cel na mapie (współrzędne). Offline: odcinek od bieżącej pozycji do punktu. Przy sieci aplikacja może oddać cel do map systemu.
- `name` — pełna `place_name`. Mapy z celem nie ma, dopóki drużyna sama nie dotrze.

Gość dostaje to odsłonięcie na starcie kroku, bez kupowania podpowiedzi i bez kar.

## CheckpointTask

| Pole | Typ | Reguły |
| --- | --- | --- |
| `id` | UUID | |
| `checkpoint_id` | UUID | |
| `order` | int | od 1, unikalne w punkcie |
| `prompt` | string | 1–4000 znaków |
| `task_type` | enum | niżej |
| `task_config` | JSON | kształt zależy od typu |
| `created_at` | datetime | |
| `updated_at` | datetime | |

Punkt przy publikacji gry ma co najmniej jedno zadanie. Na punkcie wolno ich mieć kilka. Drużyna robi je po `order`. Notatka (`story_text`) odblokowuje się, gdy każde zadanie jest rozwiązane albo cały punkt został pominięty.

### task_type i task_config

`text_input`:

```json
{
  "accepted_answers": ["1180"],
  "case_sensitive": false,
  "trim": true
}
```

`accepted_answers` ma co najmniej jeden niepusty ciąg. Przy `trim: true` obcina się końce. Przy `case_sensitive: false` porównanie jest bez wielkości liter.

`single_choice`:

```json
{
  "options": [
    { "id": "a", "label": "pierwsza" },
    { "id": "b", "label": "druga" }
  ],
  "correct_option_id": "b"
}
```

Od 2 do 12 opcji. `id` unikalne w zadaniu. `correct_option_id` musi wskazywać opcję.

`multi_choice`:

```json
{
  "options": [{ "id": "a", "label": "..." }],
  "correct_option_ids": ["a"],
  "scoring": "all_or_nothing"
}
```

Od 2 do 12 opcji. `correct_option_ids` jest niepuste i jest podzbiorem opcji. W tej wersji tylko `all_or_nothing`: zestaw musi być identyczny.

`matching`:

```json
{
  "pairs": [
    { "id": "p1", "left": "nazwa elementu", "right": "opis elementu" }
  ]
}
```

Od 2 do 8 par. Telefon dostaje lewe i prawe strony potasowane osobno. Poprawne zestawienie to pary `id`. Odpowiedź drużyny: lista `{ "left_id", "right_id" }` pokrywająca każde `id` dokładnie raz. W paczce dla telefonu pary idą wprost, razem z kluczem, tak jak reszta odpowiedzi.

`photo_upload`:

```json
{
  "requires_admin_approval": true,
  "allow_gallery": true,
  "hint": ""
}
```

Plik: `image/jpeg`, `image/png` albo `image/webp`, do 8 MB. `requires_admin_approval: true` daje status `pending` po przyjęciu bajtów. `false` daje `auto_accepted` i punkty zadania od razu. Do zakończenia gry wystarczy `pending`.

`gps_only`:

```json
{ "auto_complete_on_enter": true }
```

Osobne od potwierdzenia dojścia (`discover`). Zaliczenie przy `auto_complete_on_enter: true`, gdy współrzędne zgłoszenia są w promieniu punktu. Przy `false` drużyna i tak wysyła współrzędne, a serwer stosuje ten sam promień.

## Lobby

| Pole | Typ | Reguły |
| --- | --- | --- |
| `id` | UUID | |
| `game_id` | UUID | |
| `join_code` | string | 6 znaków, unikalny wśród lobby `waiting` i `active` |
| `status` | enum | `waiting`, `active`, `finished` |
| `created_at` | datetime | |
| `started_at` | datetime albo null | |
| `finished_at` | datetime albo null | |
| `points_to_visit` | int albo null | 1…liczba punktów gry; null w starym lobby znaczy „wszystkie punkty” |

Alfabet kodu: `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (bez 0, O, 1, I). Przy kolizji serwer losuje ponownie.

Start lobby nie kopiuje punktów na lobby. Trasa drużyny trzyma identyfikatory checkpointów. Edycja treści jest zablokowana przy lobby `active`, a po zapisaniu jakiejkolwiek trasy lub kroku pozostaje zablokowana na stałe — także po ukończeniu i wykluczeniu drużyn. Chroni to synchronizację offline i historię do sprawozdania. Edytowalna kopia gry otrzymuje nowe identyfikatory i nie zawiera dawnych lobby, drużyn ani zgłoszeń.

## Team

Jedno urządzenie, jedna drużyna. Osób wewnątrz drużyny model nie rozbija.

| Pole | Typ | Reguły |
| --- | --- | --- |
| `id` | UUID | |
| `lobby_id` | UUID | |
| `team_name` | string | 2–24, unikalna w lobby bez względu na wielkość liter |
| `origin` | enum | `resident`, `visitor` |
| `points_to_visit` | int | kopia długości trasy z lobby w chwili dołączenia albo zapisu organizatora |
| `status` | enum | `active`, `kicked`, `blocked` |
| `play_status` | enum | `lobby`, `ready`, `playing`, `finished` |
| `route` | JSON | lista UUID checkpointów, pusta do startu drużyny |
| `score` | int | suma oficjalna, po pushu |
| `current_index` | int | od 0, indeks bieżącego kroku w `route` |
| `last_synced_at` | datetime albo null | |
| `access_token_hash` | string | nie wychodzi w API |
| `joined_at` | datetime | |
| `updated_at` | datetime | |

`route` powstaje przy `POST /teams/start`: losowy podzbiór o długości `points_to_visit`, potem losowa permutacja. Zapis jest niezmienny.

Drużyna nie zmienia `points_to_visit`. Organizator ustawia długość na lobby, dopóki lobby jest `waiting`; zapis kopiuje ją na drużyny jeszcze w poczekalni. `origin` drużyna może zmienić przy `play_status` `lobby` albo `ready`.

## TeamStep

Jeden wiersz na element `route`, tworzony razem z losowaniem.

| Pole | Typ | Reguły |
| --- | --- | --- |
| `id` | UUID | |
| `team_id` | UUID | |
| `checkpoint_id` | UUID | |
| `position` | int | od 0, zgodne z indeksem w `route` |
| `clues_used` | int | 0–3 |
| `discovery_confirmed` | bool | |
| `discovery_points` | int | naliczone po potwierdzeniu, z karami |
| `tasks_skipped` | bool | jednorazowe pominięcie zadań punktu |
| `story_unlocked` | bool | |
| `updated_at` | datetime | |

## Submission

| Pole | Typ | Reguły |
| --- | --- | --- |
| `id` | UUID | |
| `team_id` | UUID | |
| `checkpoint_id` | UUID | |
| `task_id` | UUID albo null | null dla `discovery` i `clue` |
| `kind` | enum | `discovery`, `clue`, `task` |
| `client_submission_id` | UUID | unikalne globalnie, z telefonu |
| `captured_at` | datetime | czas urządzenia |
| `answer_text` | string albo null | |
| `selected_option_ids` | JSON albo null | |
| `matches` | JSON albo null | dla `matching` |
| `clue_index` | int albo null | 1, 2 albo 3 |
| `photo_file_id` | UUID albo null | |
| `photo_content_type` | string albo null | |
| `photo_byte_size` | int albo null | |
| `client_lat` | float | |
| `client_lng` | float | |
| `verification_status` | enum | `pending`, `accepted`, `rejected`, `auto_accepted` |
| `points_awarded` | int | może być ujemne przy karze podpowiedzi i przy skipie |
| `review_note` | string | 0–2000, puste gdy brak recenzji |
| `submitted_at` | datetime | czas serwera przy pierwszym zapisie |
| `reviewed_at` | datetime albo null | |

Powtórne żądanie z tym samym `client_submission_id` zwraca istniejący wiersz i nie zmienia punktów.

Zdjęcie należy do zgłoszenia. `GET /api/v1/uploads/{file_id}` oddaje bajty adminowi albo drużynie-właścicielowi.

## Stan na telefonie

Poza bazą serwera aplikacja trzyma:

- `access_token`,
- paczkę trasy (odpowiedź startu albo `GET /teams/game`),
- skrzynkę wpisów `pending`, `uploading`, `acked`, `rejected`,
- pliki zdjęć do czasu przyjęcia przez serwer.

Lokalny wynik jest sumą naliczeń na urządzeniu. Oficjalny `Team.score` pochodzi z serwera.

## Punktacja

Bazy i kary biorą się z `Game.scoring`.

Odkrycie miejsca, naliczane w momencie `discovery_confirmed`:

```text
discovery_points = discovery_base
                   − clue_1_cost   (gdy clues_used ≥ 1)
                   − clue_2_cost   (gdy clues_used ≥ 2)
```

Podpowiedź 3 nie zmienia `discovery_points`. Gość ma `clues_used = 0`, więc po dojściu dostaje pełne `discovery_base`.

Kupno podpowiedzi zapisuje zgłoszenie `kind: clue` z `points_awarded` równym minus koszt (podpowiedź 3: `0`). `Team.score` i tak trzyma stan po odkryciu i zadaniach, nie sumę surowych kar w oderwaniu od baz. Wzór powyżej jest źródłem prawdy dla puli odkrycia. Zgłoszenia `clue` służą idempotencji i podglądowi w panelu.

Zadanie rozwiązane (`auto_accepted` albo `accepted`): `+ task_base` (domyślnie 5).

Zdjęcie `pending` ma `points_awarded = 0` do recenzji. Accept przyznaje `task_base`, chyba że admin poda inne `points_awarded >= 0`. Reject zostawia 0 i pozwala wysłać nowe `client_submission_id`.

Pominięcie zadań punktu (`skip-tasks`): jeden raz po potwierdzeniu odkrycia, dla mieszkańca i gościa, gdy zostało choć jedno nierozwiązane zadanie. Nie wymaga zakupu podpowiedzi. `points_awarded = − task_skip_cost`. Zadania już zaliczone zostają przy swoich punktach. Niezaliczone nie dostają `task_base`. `tasks_skipped` i `story_unlocked` ustawione na true. Drugi skip tego punktu: `409 tasks_already_skipped`. Przed wykonaniem UI wymaga potwierdzenia i pokazuje karę.

`Team.score` = suma `discovery_points` kroków potwierdzonych + suma `points_awarded` zgłoszeń `task` w statusach `accepted` i `auto_accepted` + (`− task_skip_cost` za każdy krok z `tasks_skipped`). Kary podpowiedzi nie wchodzą drugi raz, bo siedzą już w `discovery_points`.

Przykład przy domyślnych liczbach, jeden punkt, dwa zadania, mieszkaniec:

- sam znalazł miejsce i rozwiązał oba: `5 + 5 + 5 = 15`,
- podpowiedź 1 i 2, potem oba zadania: `5 − 1 − 2 + 5 + 5 = 12`,
- trzy podpowiedzi, zero zadań, skip: `5 − 1 − 2 − 4 = −2`,
- trzy podpowiedzi, pierwsze zadanie rozwiązane, potem skip: `5 − 1 − 2 + 5 − 4 = 3`.

Gość, który doszedł i rozwiązał jedno zadanie: `5 + 5 = 10`.

## Reguły przejść

- Publikacja: każdy punkt ma kompletny `task_config` swojego typu i co najmniej jedno zadanie.
- Cofnięcie do `draft`: dozwolone, dopóki nie ma zapisanej trasy drużyny; po starcie pierwszej trasy `409 game_archived`.
- Edycja treści, punktacji i kolejności oraz cofnięcie publikacji po jakiejkolwiek zapisanej trasie/kroku: `409 game_archived`, niezależnie od statusu drużyny i lobby. Rozpoczętej drużyny nie usuwa się fizycznie (`409 team_route_started`); moderacja odbywa się przez kick/block.
- Usunięcie gry: `409 game_has_lobbies`, gdy istnieje jakiekolwiek lobby.
- Start lobby: gra `published`, status `waiting`, co najmniej jedna drużyna `status: active`.
- Start drużyny: lobby `active`, `play_status: ready`, `points_to_visit` w zakresie.
- Odkrycie i zadania przyjmują się dla drużyny `active` także gdy lobby jest już `finished`.
- `kicked` i `blocked`: `403 team_not_allowed` na push i finish.
- Usunięcie drużyny: tylko gdy nie ma zgłoszeń. Inaczej `409 team_has_submissions`. Kick i block zostają w bazie i blokują tę samą nazwę. Nazwa po usunięciu może wrócić, póki lobby jest `waiting`.
- Zadanie wolno wysłać dopiero przy `discovery_confirmed` na tym kroku i gdy poprzednie kroki mają `story_unlocked`.
- Bieżący krok to najmniejszy `position` bez `story_unlocked`.
- Zła odpowiedź zadania: `rejected`, punkty 0, drużyna może wysłać nową próbę. Nietrafione odkrycie zwraca `200` z `discovery_confirmed: false`, zapisem `rejected` i punktami 0, bez otwierania zadań. `422` przy odkryciu jest tylko za zły kształt body (na przykład brak nazwy, gdy punkt wymaga nazwy). Powtórka tego samego `client_submission_id` zwraca pierwotny wynik.
