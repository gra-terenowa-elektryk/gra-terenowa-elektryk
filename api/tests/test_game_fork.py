"""Fork przy edycji gry z historią rozgrywki."""

from test_game_flow import ADMIN_HEADERS, _add_checkpoint_and_task, _create_draft_game

ADMIN = ADMIN_HEADERS


def _played_game(client):
    game_id = _create_draft_game(client, "Gra z historią")
    _add_checkpoint_and_task(client, game_id)
    assert client.post(f"/api/v1/games/{game_id}/publish", headers=ADMIN).status_code == 200
    lobby = client.post(f"/api/v1/games/{game_id}/lobbies", headers=ADMIN).json()
    joined = client.post(
        "/api/v1/teams/join",
        json={"join_code": lobby["join_code"], "team_name": "Ekipa", "origin": "resident"},
    )
    assert joined.status_code == 201
    token = joined.json()["data"]["access_token"]
    assert client.post(f"/api/v1/lobbies/{lobby['id']}/start", headers=ADMIN).status_code == 200
    assert client.post("/api/v1/teams/start", headers={"Authorization": f"Bearer {token}"}).status_code == 200
    original = client.get(f"/api/v1/games/{game_id}", headers=ADMIN).json()
    checkpoint_id = original["checkpoints"][0]["id"]
    return game_id, lobby["id"], checkpoint_id, original


def test_fork_checkpoint_archives_source(client):
    game_id, lobby_id, checkpoint_id, original = _played_game(client)

    blocked = client.patch(
        f"/api/v1/games/{game_id}/checkpoints/{checkpoint_id}",
        headers=ADMIN,
        json={"radius_m": 80},
    )
    assert blocked.status_code == 409
    assert blocked.json()["error"]["code"] == "game_archived"

    updated = client.patch(
        f"/api/v1/games/{game_id}/checkpoints/{checkpoint_id}",
        headers=ADMIN,
        json={"radius_m": 80, "fork_if_played": True},
    )
    assert updated.status_code == 200, updated.text
    body = updated.json()
    assert body["forked"] is True
    assert body["game_id"] != game_id
    assert body["checkpoint"]["radius_m"] == 80

    source = client.get(f"/api/v1/games/{game_id}", headers=ADMIN).json()
    assert source["status"] == "archived"
    assert source["checkpoints"][0]["radius_m"] == original["checkpoints"][0]["radius_m"]

    copy = client.get(f"/api/v1/games/{body['game_id']}", headers=ADMIN).json()
    assert copy["status"] == "draft"
    assert copy["checkpoints"][0]["radius_m"] == 80
    assert client.get(f"/api/v1/lobbies/{lobby_id}", headers=ADMIN).json()["status"] == "active"


def test_list_games_excludes_archived_by_default(client):
    game_id, _, checkpoint_id, _ = _played_game(client)
    client.patch(
        f"/api/v1/games/{game_id}/checkpoints/{checkpoint_id}",
        headers=ADMIN,
        json={"radius_m": 90, "fork_if_played": True},
    )

    default_list = client.get("/api/v1/games", headers=ADMIN).json()
    assert not any(item["id"] == game_id for item in default_list["data"])

    archived_list = client.get("/api/v1/games", headers=ADMIN, params={"status": "archived"}).json()
    assert any(item["id"] == game_id and item["status"] == "archived" for item in archived_list["data"])


def test_game_detail_exposes_has_play_history(client):
    game_id, _, _, _ = _played_game(client)
    detail = client.get(f"/api/v1/games/{game_id}", headers=ADMIN).json()
    assert detail["has_play_history"] is True