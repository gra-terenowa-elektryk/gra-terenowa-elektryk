import csv
import io
from uuid import uuid4
from datetime import datetime, timezone

from test_game_flow import ADMIN_HEADERS, _add_checkpoint_and_task, _create_draft_game


def _lobby(client, title="Sprawozdanie"):
    game_id = _create_draft_game(client, title)
    _add_checkpoint_and_task(client, game_id)
    assert client.post(f"/api/v1/games/{game_id}/publish", headers=ADMIN_HEADERS).status_code == 200
    return client.post(f"/api/v1/games/{game_id}/lobbies", headers=ADMIN_HEADERS).json()


def test_report_requires_admin_and_missing_lobby_is_404(client):
    for suffix in ("report", "report.csv"):
        url = f"/api/v1/lobbies/{uuid4()}/{suffix}"
        assert client.get(url).status_code == 401
        assert client.get(url, headers=ADMIN_HEADERS).status_code == 404


def test_report_counts_registered_teams_without_disclosing_names_or_tokens(client):
    lobby = _lobby(client)
    session = client.post("/api/v1/teams/join", json={
        "join_code": lobby["join_code"], "team_name": "Prywatna nazwa", "origin": "visitor"
    }).json()["data"]
    response = client.get(f"/api/v1/lobbies/{lobby['id']}/report", headers=ADMIN_HEADERS)
    assert response.status_code == 200
    report = response.json()
    assert report["teams"] == {"registered": 1, "active": 1, "finished": 0, "resident": 0, "visitor": 1}
    assert report["activity"]["task_submissions"] == 0
    assert report["checkpoint_count"] == 1
    assert "Prywatna nazwa" not in response.text
    assert session["access_token"] not in response.text
    assert client.get(f"/api/v1/lobbies/{lobby['id']}/report", headers={
        "Authorization": f"Bearer {session['access_token']}"
    }).status_code == 401


def test_csv_has_polish_encoding_and_escapes_formula_injection(client):
    lobby = _lobby(client, "=HYPERLINK(\"https://example.org\")")
    response = client.get(f"/api/v1/lobbies/{lobby['id']}/report.csv", headers=ADMIN_HEADERS)
    assert response.status_code == 200
    assert response.content.startswith(b"\xef\xbb\xbf")
    rows = dict(csv.reader(io.StringIO(response.content.decode("utf-8-sig")), delimiter=";"))
    assert rows["Gra"].startswith("'=HYPERLINK")
    assert rows["Zarejestrowane drużyny"] == "0"
    assert "attachment" in response.headers["content-disposition"]


def test_report_counts_real_completed_activity(client):
    lobby = _lobby(client)
    joined = client.post("/api/v1/teams/join", json={
        "join_code": lobby["join_code"], "team_name": "Patrol raportu", "origin": "resident",
    }).json()["data"]
    team_headers = {"Authorization": f"Bearer {joined['access_token']}"}
    assert client.post(f"/api/v1/lobbies/{lobby['id']}/start", headers=ADMIN_HEADERS).status_code == 200
    step = client.post("/api/v1/teams/start", headers=team_headers).json()["data"]["steps"][0]
    base = {"captured_at": datetime.now(timezone.utc).isoformat(), "client_lat": 52, "client_lng": 21}
    assert client.post(f"/api/v1/teams/checkpoints/{step['checkpoint_id']}/discover", headers=team_headers,
                       json={**base, "client_submission_id": str(uuid4())}).status_code == 200
    assert client.post(f"/api/v1/teams/checkpoints/{step['checkpoint_id']}/tasks/{step['tasks'][0]['id']}/submissions",
                       headers=team_headers, json={**base, "client_submission_id": str(uuid4()), "answer_text": "test"}).status_code == 200
    assert client.post("/api/v1/teams/finish", headers=team_headers).status_code == 200
    report = client.get(f"/api/v1/lobbies/{lobby['id']}/report", headers=ADMIN_HEADERS).json()
    assert report["teams"]["finished"] == 1
    assert report["activity"] == {"discovered_steps": 1, "closed_steps": 1, "skipped_steps": 0,
        "clues_used": 0, "task_submissions": 1, "accepted_tasks": 1, "rejected_tasks": 0, "pending_photos": 0}
