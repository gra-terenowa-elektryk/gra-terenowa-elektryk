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