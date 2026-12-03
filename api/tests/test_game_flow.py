"""Integracja: publikacja gry, lobby i dołączenie drużyny."""

from mutation_helpers import checkpoint_mutation_body

ADMIN_HEADERS = {"Authorization": "Bearer dev"}

_CHECKPOINT = {
    "place_name": "Plac testowy",
    "clue_text": "Idź na współrzędne",
    "lat": 52.0,
    "lng": 21.0,
    "radius_m": 50,
}

_TEXT_TASK = {
    "prompt": "Wpisz hasło",
    "task_type": "text_input",
    "task_config": {"accepted_answers": ["test"]},
}


def _create_draft_game(client, title: str = "Gra flow") -> str:
    created = client.post(
        "/api/v1/games",
        headers=ADMIN_HEADERS,
        json={"title": title, "description": "Opis testowy"},
    )
    assert created.status_code == 201
    return created.json()["id"]


def _add_checkpoint_and_task(client, game_id: str) -> None:
    cp = client.post(
        f"/api/v1/games/{game_id}/checkpoints",
        headers=ADMIN_HEADERS,
        json=_CHECKPOINT,
    )
    assert cp.status_code == 201
    checkpoint_id = checkpoint_mutation_body(cp.json())["id"]

    task = client.post(
        f"/api/v1/checkpoints/{checkpoint_id}/tasks",
        headers=ADMIN_HEADERS,
        json=_TEXT_TASK,
    )
    assert task.status_code == 201


def test_publish_succeeds_with_checkpoint_and_task(client):
    game_id = _create_draft_game(client, "Do publikacji")
    _add_checkpoint_and_task(client, game_id)

    publish = client.post(
        f"/api/v1/games/{game_id}/publish",
        headers=ADMIN_HEADERS,
    )
    assert publish.status_code == 200
    assert publish.json()["status"] == "published"


def test_publish_still_blocked_without_task(client):
    game_id = _create_draft_game(client, "Bez zadania")
    cp = client.post(
        f"/api/v1/games/{game_id}/checkpoints",
        headers=ADMIN_HEADERS,
        json=_CHECKPOINT,
    )
    assert cp.status_code == 201

    publish = client.post(
        f"/api/v1/games/{game_id}/publish",
        headers=ADMIN_HEADERS,
    )
    assert publish.status_code == 409
    assert publish.json()["error"]["code"] == "game_not_publishable"


def test_lobby_requires_published_game(client):
    game_id = _create_draft_game(client, "Szkic")
    lobby = client.post(
        f"/api/v1/games/{game_id}/lobbies",
        headers=ADMIN_HEADERS,
    )
    assert lobby.status_code == 409
    assert lobby.json()["error"]["code"] == "game_not_published"


def test_create_lobby_and_join_team(client):
    game_id = _create_draft_game(client, "Join flow")
    _add_checkpoint_and_task(client, game_id)
    publish = client.post(
        f"/api/v1/games/{game_id}/publish",
        headers=ADMIN_HEADERS,
    )
    assert publish.status_code == 200

    lobby = client.post(
        f"/api/v1/games/{game_id}/lobbies",
        headers=ADMIN_HEADERS,
    )
    assert lobby.status_code == 201
    join_code = lobby.json()["join_code"]
    assert len(join_code) == 6

    join = client.post(
        "/api/v1/teams/join",
        json={
            "join_code": join_code,
            "team_name": "Alfa",
            "origin": "resident",
        },
    )
    assert join.status_code == 201
    body = join.json()["data"]
    assert body["team"]["team_name"] == "Alfa"
    assert body["team"]["points_to_visit"] == 1
    assert body["access_token"]

    session = client.get(
        "/api/v1/teams/session",
        headers={"Authorization": f"Bearer {body['access_token']}"},
    )
    assert session.status_code == 200
    assert session.json()["team"]["team_name"] == "Alfa"
    assert lobby.json()["points_to_visit"] == 1


def test_organizer_sets_route_length(client):
    game_id = _create_draft_game(client, "Długość trasy")
    _add_checkpoint_and_task(client, game_id)
    second = client.post(
        f"/api/v1/games/{game_id}/checkpoints",
        headers=ADMIN_HEADERS,
        json={**_CHECKPOINT, "place_name": "Drugi plac"},
    )
    assert second.status_code == 201
    task = client.post(
        f"/api/v1/checkpoints/{checkpoint_mutation_body(second.json())['id']}/tasks",
        headers=ADMIN_HEADERS,
        json=_TEXT_TASK,
    )
    assert task.status_code == 201
    publish = client.post(
        f"/api/v1/games/{game_id}/publish",
        headers=ADMIN_HEADERS,
    )
    assert publish.status_code == 200
    lobby = client.post(
        f"/api/v1/games/{game_id}/lobbies",
        headers=ADMIN_HEADERS,
    )
    assert lobby.status_code == 201
    lobby_id = lobby.json()["id"]
    assert lobby.json()["points_to_visit"] == 2

    updated = client.patch(
        f"/api/v1/lobbies/{lobby_id}",
        headers=ADMIN_HEADERS,
        json={"points_to_visit": 1},
    )
    assert updated.status_code == 200
    assert updated.json()["points_to_visit"] == 1
    assert updated.json()["checkpoint_count"] == 2

    join = client.post(
        "/api/v1/teams/join",
        json={
            "join_code": lobby.json()["join_code"],
            "team_name": "Beta",
            "origin": "resident",
            "points_to_visit": 2,
        },
    )
    assert join.status_code == 201
    assert join.json()["data"]["team"]["points_to_visit"] == 1

    token = join.json()["data"]["access_token"]
    rejected = client.patch(
        "/api/v1/teams/registration",
        headers={"Authorization": f"Bearer {token}"},
        json={"points_to_visit": 2},
    )
    assert rejected.status_code == 422
    assert rejected.json()["error"]["code"] == "points_set_by_organizer"