# Realtime

Kanał pomocniczy przy zasięgu. Rozgrywka offline i zakończenie gry opierają się na REST z [02-api-rest.md](02-api-rest.md). Brak socketu nie cofa zapisu HTTP i nie blokuje trasy zapisanej na telefonie.

## Połączenia

- Drużyna: `GET /api/v1/ws/teams?access_token=`
- Admin lobby: `GET /api/v1/ws/admin/lobbies/{lobby_id}?admin_token=`

Token w query, bo klienci WebSocket nie ustawiają tu nagłówka `Authorization`. Zły token zamyka socket kodem `4401` bez wiadomości aplikacji. Drużyna `kicked` albo `blocked` w trakcie połączenia dostaje zdarzenie (niżej) i zamknięcie kodem `4403`.

Jedna drużyna może mieć jeden aktywny socket. Nowe połączenie z tym samym tokenem zamyka poprzednie kodem `4409`.

## Koperta

```json
{
  "event": "lobby.started",
  "lobby_id": "uuid",
  "sent_at": "2026-01-01T12:00:00Z",
  "data": {}
}
```

Klient ignoruje nieznane `event`. Serwer nie przyjmuje od klienta poleceń gry po sockecie. Wyjątek: ramka tekstowa `ping`, odpowiedź `pong`, żeby łącze nie usypiało. Stan gry zmienia tylko REST.

## Zdarzenia

Adresaci: admin oglądający to lobby oraz drużyny tego lobby, o ile przy zdarzeniu nie zapisano węziej.

### lobby.team_joined

Po `POST /teams/join`.

`data`: `team_id`, `team_name`, `origin`, `points_to_visit`, `play_status`.

### lobby.team_removed

Po usunięciu drużyny bez zgłoszeń.

Adresaci: admin lobby oraz **tylko ta drużyna**. `data`: `team_id`. Usunięta drużyna, jeśli jeszcze ma socket, dostaje zdarzenie i zamknięcie `4403`. Pozostałe drużyny dostają wyłącznie `leaderboard.updated`.

### lobby.team_kicked

Adresaci: admin lobby oraz **tylko ta drużyna**. `data`: `team_id`. Adresat zamyka socket kodem `4403`. Dalszy push REST dostaje `403 team_not_allowed`. Pozostałe drużyny nie dostają `lobby.team_kicked` — ranking idzie osobnym `leaderboard.updated`.

### lobby.team_blocked

Jak kick. `data` zawiera `team_id`. Zamknięcie `4403`.

### lobby.started

Po `POST /lobbies/{lobby_id}/start`.

Do drużyn: `lobby_status: active`, `welcome_text`, `rules_text`, `game_title`. Bez paczki trasy. Trasa powstaje dopiero przy `POST /teams/start`.

Do admina: `lobby_status: active`, `team_count`.

Aplikacja przechodzi z poczekalni do ekranu zasad. `play_status` lokalnie staje się `ready`.

### lobby.finished

Po `POST /lobbies/{lobby_id}/finish`.

`data`: `lobby_status: finished`. Drużyna w terenie dopycha skrzynkę później. Nowego `POST /teams/start` serwer już nie przyjmie.

### team.route_started

Po udanym `POST /teams/start`.

Do admina: `team_id`, `route` (lista id), `points_to_visit`.

Do tej drużyny zdarzenie nie niesie drugiej kopii paczki. Paczka jest ciałem odpowiedzi HTTP. Inne drużyny tego zdarzenia nie dostają.

### submission.created

Po odkryciu, podpowiedzi, zadaniu albo skipie zapisanym na serwerze.

Do admina: `submission_id`, `team_id`, `team_name`, `checkpoint_id`, `task_id`, `kind`, `verification_status`.

Do drużyny-autora: `client_submission_id`, `verification_status`, `points_awarded`, `score`, `story_unlocked`. Pozostałe drużyny tego nie dostają. Ranking idzie osobnym zdarzeniem.

### submission.reviewed

Po accept albo reject zdjęcia.

`data`: `submission_id`, `team_id`, `verification_status`, `points_awarded`, `score`, `current_index`, `review_note`.

Drużyna online aktualizuje lokalny status zadania. Offline dociąga to najbliższym `GET /teams/game` po powrocie sieci.

### leaderboard.updated

Po każdej zmianie oficjalnego `score` albo składu drużyn `active`.

`data`: lista jak `GET /teams/leaderboard`.

## Powrót na sieć

Kolejność po stronie telefonu:

1. Opróżnić skrzynkę wywołaniami REST, od najstarszego `pending`.
2. `GET /teams/session`.
3. `GET /teams/game`, jeśli trasa już wystartowała.
4. Dopiero wtedy uznać socket za uzupełnienie, nie za źródło stanu.

Kick wykryty przy REST (`403`) przerywa dalszy push, kasuje token operacyjny na ekranie wykluczenia i zostawia lokalne wpisy niewysłane. Nie wchodzą już do oficjalnego wyniku.

`submission.reviewed` przy otwartym sockecie aktualizuje zadanie `pending`. Gdy socket spał, to samo widać w paczce z kroku 3.
