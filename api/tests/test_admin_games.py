from test_game_fork import _played_game

ADMIN_HEADERS = {"Authorization": "Bearer dev"}


def test_create_and_get_game(client):
    created = client.post(
        "/api/v1/games",
        headers=ADMIN_HEADERS,
        json={
            "title": "Gra testowa",
            "description": "Opis integracyjny",
            "welcome_text": "",
            "rules_text": "",
        },
    )
    assert created.status_code == 201
    game = created.json()
    assert game["title"] == "Gra testowa"
    assert game["status"] == "draft"

    fetched = client.get(
        f"/api/v1/games/{game['id']}",
        headers=ADMIN_HEADERS,
    )
    assert fetched.status_code == 200
    assert fetched.json()["id"] == game["id"]


def test_publish_requires_checkpoint(client):
    created = client.post(
        "/api/v1/games",
        headers=ADMIN_HEADERS,
        json={"title": "Bez punktów", "description": "x"},
    )
    game_id = created.json()["id"]
    publish = client.post(
        f"/api/v1/games/{game_id}/publish",
        headers=ADMIN_HEADERS,
        json={},
    )
    assert publish.status_code == 409
    assert publish.json()["error"]["code"] == "game_not_publishable"


def test_delete_draft_game(client):
    created = client.post(
        "/api/v1/games",
        headers=ADMIN_HEADERS,
        json={"title": "Do usunięcia", "description": ""},
    )
    game_id = created.json()["id"]
    deleted = client.delete(
        f"/api/v1/games/{game_id}",
        headers=ADMIN_HEADERS,
    )
    assert deleted.status_code == 204
    assert (
        client.get(
            f"/api/v1/games/{game_id}",
            headers=ADMIN_HEADERS,
        ).status_code
        == 404
    )


def test_delete_game_with_play_history_blocked(client):
    game_id, _, _, _ = _played_game(client)
    blocked = client.delete(
        f"/api/v1/games/{game_id}",
        headers=ADMIN_HEADERS,
    )
    assert blocked.status_code == 409
    assert blocked.json()["error"]["code"] == "game_has_play_history"