# Zakres i założenia

Kontrakt gry terenowej: drużyny chodzą po punktach, odkrywają miejsca ze wskazówek i rozwiązują zadania. Treść punktów (nazwy, zagadki, notatki) wpisuje autor w panelu. Specyfikacja nie zawiera listy miejsc ani gotowych pytań.

Ta seria dokumentów opisuje kontrakt działających części `api/`, `admin/` i `mobile/`. Zmiany wdrożone podczas audytu opisano w [raporcie](../audyt/README.md).

## Dokumenty

- [01-model-danych.md](01-model-danych.md) — encje, konfiguracja zadań, punktacja.
- [02-api-rest.md](02-api-rest.md) — endpointy admina i drużyny.
- [03-realtime.md](03-realtime.md) — WebSocket.
- [04-panel-admina.md](04-panel-admina.md) — ekrany panelu.
- [05-aplikacja-mobilna.md](05-aplikacja-mobilna.md) — Expo, offline, zakończenie online.
- [06-wytyczne-ui.md](06-wytyczne-ui.md) — paleta, spacing, kontrakt UI.

## Monorepo

```text
api/          FastAPI, Tortoise ORM
admin/        Vite, React, TypeScript, Orval
mobile/       React Native, Expo (iOS i Android)
docs/spec/    ta specyfikacja
```

### API

- FastAPI serwuje REST, pliki zdjęć, WebSocket i schemat `/openapi.json`.
- Modele danych to modele Tortoise ORM.
- Schemat bazy jest aktualizowany migracjami Tortoise w `api/src/app/migrations/`, uruchamianymi przy starcie API. `generate_schemas` nie jest mechanizmem produkcyjnym.
- Migracji nie prowadzi Aerich ani Alembic.

### Panel admina

- Vite i React.
- Kształty DTO i klient HTTP generuje Orval z `openapi.json`.
- Wyjście generatora: `admin/src/api/model` oraz klient obok.
- Ekrany importują wygenerowane typy. Ręcznych kopii interfejsów odpowiedzi API w panelu nie ma.
- Po zmianie schematu FastAPI panel uruchamia Orvala ponownie.

### Aplikacja kliencka

- React Native i Expo.
- Cel: iOS, Android i przeglądarka (eksport Expo web).
- Jedno urządzenie to jedna drużyna.
- Po zapisaniu paczki trasy rozgrywka działa bez sieci.
- Oficjalne zakończenie wymaga udanego pushu.

## Konwencje API

- Prefiks `/api/v1`.
- Nazwy zasobów: liczba mnoga, kebab-case.
- Akcje spoza CRUD: `POST` na podzasobie (`/publish`, `/start`, `/kick`).
- Identyfikatory: UUID.
- Czas: ISO-8601 w UTC.
- Paginacja offsetowa (`page`, `per_page`) na listach gier i zgłoszeń. Domyślnie `page=1`, `per_page=20`, maksimum `per_page=100`.

Sukces:

```json
{ "data": {}, "meta": { "page": 1, "per_page": 20, "total": 0, "total_pages": 0 } }
```

`meta` jest tylko przy listach stronicowanych.

Błąd:

```json
{
  "error": {
    "code": "validation_error",
    "message": "Request validation failed",
    "details": [{ "field": "team_name", "message": "Must be 2–24 characters", "code": "invalid_format" }]
  }
}
```

Kody HTTP:

- `200` odczyt, aktualizacja, akcja z ciałem odpowiedzi.
- `201` utworzenie, nagłówek `Location`.
- `204` usunięcie bez ciała.
- `400` złe JSON albo składnia.
- `401` brak albo zły token.
- `403` token jest, operacja niedozwolona (kick, blokada, gość kupuje podpowiedź).
- `404` brak zasobu.
- `409` konflikt stanu.
- `422` JSON poprawny, treść niespełniająca reguł (promień, zły typ zadania, zła kolejność podpowiedzi).

## Role

- Admin: `Authorization: Bearer <admin_token>` na REST. Na WebSocket token idzie w query `admin_token`, bo przeglądarka nie ustawia nagłówka przy sockecie. Sposób wydania tokenu admina jest poza tą wersją.
- Drużyna: `access_token` z `POST /api/v1/teams/join`, dalej `Authorization: Bearer`. Na WebSocket query `access_token`. Token jawny wraca tylko w odpowiedzi join. W bazie leży skrót.

## Stany

### Gra

- `draft` — edycja treści.
- `published` — wolno założyć lobby.
- Publikacja wymaga co najmniej jednego punktu i co najmniej jednego zadania na każdym punkcie oraz poprawnego `task_config`.
- Cofnięcie do `draft` jest dozwolone, dopóki żadna drużyna nie zapisała trasy (`409 game_archived` po pierwszym starcie trasy).

### Lobby

- `waiting` — drużyny wchodzą kodem. Gry jeszcze nie ma.
- `active` — admin wystartował. Drużyny czytają powitanie i mogą wylosować trasę.
- `finished` — admin zamknął lobby. Nowe dołączenia i nowe starty drużyn stoją. Push trasy zrobionej offline nadal wchodzi, dopóki drużyna nie jest `kicked` ani `blocked`.

Start lobby: gra `published`, lobby `waiting`, co najmniej jedna drużyna `active`. Start nie losuje tras. Losowanie jest przy „Rozpocznij grę” i bierze listę punktów gry z tej chwili. Edycja treści i cofnięcie publikacji są dozwolone, dopóki żadna drużyna nie zapisała trasy. Po zapisaniu dowolnej trasy treść i punktacja pozostają zamrożone także po zakończeniu lub wykluczeniu drużyn (`409 game_archived`). Nowe wydarzenie z inną treścią przygotowuje się przez utworzenie kopii gry.

### Drużyna

`status` (moderacja):

- `active`
- `kicked` — socket w dół, ponowne wejście tą nazwą zwraca `403 team_name_not_allowed`.
- `blocked` — to samo, osobny powód po stronie admina.

`play_status` (rozgrywka):

- `lobby` — w poczekalni, lobby jeszcze `waiting`.
- `ready` — lobby `active`, trasa jeszcze nie wylosowana. Długość trasy jest już ustalona przez organizatora.
- `playing` — trasa zamrożona.
- `finished` — `POST /teams/finish` zwrócił 200.

Przejście `lobby` → `ready` dzieje się przy `lobby.started` (zdarzenie albo najbliższy `GET /teams/session`).

### Krok trasy

Kolejność faz na punkcie:

1. Wskazówka (`clues_used` 0–3, odkrycie niepotwierdzone).
2. Miejsce potwierdzone (`discovery_confirmed`).
3. Zadania rozwiązane albo punkt pominięty (`tasks_skipped`).
4. Notatka odblokowana (`story_unlocked`) i dostępna wskazówka następnego kroku.

Gość (`visitor`) zaczyna krok z odsłoniętym celem. Podpowiedzi są dla niego `403 origin_has_no_clues`. Odkrycie i zadania działają tak samo.

## Pętla drużyny

1. Rejestracja online: kod lobby, nazwa, `origin` (`resident` albo `visitor`). `points_to_visit` pochodzi z lobby, nie z telefonu.
2. Tekst powitalny i zasady z pól gry. W poczekalni widać je jako zapowiedź, start trasy jest zablokowany do `ready`.
3. „Rozpocznij grę” losuje podzbiór o długości `points_to_visit` i jego permutację. Zapis na drużynie jest niezmienny.
4. UI pokazuje tylko bieżącą wskazówkę. Mieszkaniec nie widzi pinezki. Gość widzi współrzędne i odcinek od własnej pozycji do celu.
5. Potwierdzenie miejsca według `confirm_by`: `gps`, `name` albo `either`. Zła nazwa albo pozycja poza promieniem nie otwiera zadań.
6. Mieszkaniec może kupić podpowiedzi 1, potem 2, potem 3. Po potwierdzeniu otwierają się zadania. Punkt może mieć ich kilka.
7. Po zamknięciu zadań widać notatkę historyczną i wskazówkę kolejnego miejsca.
8. Gdy zamkniętych kroków jest tyle, ile `points_to_visit`, drużyna może kończyć. Ekran oficjalnego wyniku czeka na sieć i odpowiedź 200 z `POST /teams/finish`.

Każda drużyna dostaje inną kolejność. Autor układa punkty w panelu tylko po to, żeby mieć stabilną listę. Ta kolejność nie jest trasą drużyny.

## Offline i zakończenie

Online jest wymagane do: dołączenia, poczekalni, odbioru startu lobby, „Rozpocznij grę” i pobrania paczki.

Paczka z `POST /teams/start` albo `GET /teams/game` zawiera całą wylosowaną trasę, klucz odpowiedzi, maski liter i notatki. UI i tak odsłania tylko bieżący krok oraz to, co drużyna już kupiła. Paczka jest lokalnie, bo w terenie nie ma skąd dociągnąć kolejnego punktu. Odczyt lokalnej bazy poza aplikacją jest świadomym ograniczeniem tej wersji.

Przy zasięgu klient wysyła skrzynkę od najstarszego wpisu `pending` i potem pobiera sesję. Powtórka tego samego `client_submission_id` zwraca pierwotny wynik.

`POST /teams/finish` wołane jest tylko online, po opróżnieniu skrzynki. `200` ustawia `play_status: finished` i zwraca oficjalny wynik. `409 outbox_not_acked` zostawia drużynę na ekranie wysyłki. Bez odpowiedzi 200 wynik na telefonie zostaje lokalny.

Punktacja, maska liter i kary: [01-model-danych.md](01-model-danych.md).

## Poza zakresem

- Wydawanie i rotacja tokenu admina, konta osób wewnątrz drużyny.
- Czat.
- Własna nawigacja zakręt po zakręcie. Offline: odcinek prostej. Przy sieci: link do map systemu.
- Pełna paczka kafelków mapy.
- Częściowe punkty przy wielokrotnym wyborze.
- Aerich i Alembic.
