"""Edycja gry przed pierwszym zapisem trasy drużyny."""

from mutation_helpers import checkpoint_mutation_body
from test_game_flow import ADMIN_HEADERS, _add_checkpoint_and_task, _create_draft_game

_CHECKPOINT = {
    "place_name": "Drugie miejsce",
    "clue_text": "Drugi punkt",
    "lat": 52.1,
    "lng": 21.1,
    "radius_m": 50,
}


def _published_game_with_active_lobby(client, title: str = "Edycja przed startem"):
    game_id = _create_draft_game(client, title)
    _add_checkpoint_and_task(client, game_id)
    assert client.post(
        f"/api/v1/games/{game_id}/publish",
        headers=ADMIN_HEADERS,
    ).status_code == 200
    lobby = client.post(
        f"/api/v1/games/{game_id}/lobbies",
        headers=ADMIN_HEADERS,
    ).json()
    join = client.post(
        "/api/v1/teams/join",
        json={
            "join_code": lobby["join_code"],
            "team_name": "Ekipa",
            "origin": "resident",
        },
    )
    assert join.status_code == 201
    assert client.post(
        f"/api/v1/lobbies/{lobby['id']}/start",
        headers=ADMIN_HEADERS,
    ).status_code == 200
    return game_id, lobby


def test_add_checkpoint_while_lobby_active_before_any_route(client):
    game_id, _lobby = _published_game_with_active_lobby(client)
    response = client.post(
        f"/api/v1/games/{game_id}/checkpoints",
        headers=ADMIN_HEADERS,
        json=_CHECKPOINT,
    )
    assert response.status_code == 201, response.text
    assert checkpoint_mutation_body(response.json())["place_name"] == "Drugie miejsce"


def test_revert_to_draft_with_waiting_lobby_before_any_route(client):
    game_id = _create_draft_game(client, "Cofnięcie")
    _add_checkpoint_and_task(client, game_id)
    assert client.post(
        f"/api/v1/games/{game_id}/publish",
        headers=ADMIN_HEADERS,
    ).status_code == 200
    assert client.post(
        f"/api/v1/games/{game_id}/lobbies",
        headers=ADMIN_HEADERS,
    ).status_code == 201
    reverted = client.post(
        f"/api/v1/games/{game_id}/revert-to-draft",
        headers=ADMIN_HEADERS,
    )
    assert reverted.status_code == 200, reverted.text
    assert reverted.json()["status"] == "draft"


def test_revert_to_draft_with_active_lobby_before_any_route(client):
    game_id, _lobby = _published_game_with_active_lobby(client)
    reverted = client.post(
        f"/api/v1/games/{game_id}/revert-to-draft",
        headers=ADMIN_HEADERS,
    )
    assert reverted.status_code == 200, reverted.text
    assert reverted.json()["status"] == "draft"