def test_openapi_available(client):
    response = client.get("/openapi.json")
    assert response.status_code == 200
    payload = response.json()
    assert "/api/v1/games" in payload["paths"]
    assert "/api/v1/teams/join" in payload["paths"]


def test_admin_games_requires_auth(client):
    response = client.get("/api/v1/games")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "unauthorized"


def test_admin_games_list_with_token(client):
    response = client.get(
        "/api/v1/games",
        headers={"Authorization": "Bearer dev"},
    )
    assert response.status_code == 200
    body = response.json()
    assert "data" in body
    assert "meta" in body


def test_teams_join_unknown_lobby(client):
    response = client.post(
        "/api/v1/teams/join",
        json={
            "join_code": "ZZZZZZ",
            "team_name": "Testowa",
            "origin": "resident",
            "points_to_visit": 3,
        },
    )
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "lobby_not_found"