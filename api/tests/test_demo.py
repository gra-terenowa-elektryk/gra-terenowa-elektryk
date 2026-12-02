"""Gra prezentacyjna musi przechodzić rzeczywisty kontrakt i dać się ukończyć."""

import importlib.util
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlparse
from uuid import uuid4


def test_demonstration_script_and_all_three_stations_work(client, monkeypatch, capsys):
    path = Path(__file__).resolve().parents[2] / "scripts" / "create_demo.py"
    spec = importlib.util.spec_from_file_location("create_demo", path)
    demo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(demo)

    def local_transport(request, timeout):
        # Zmieniamy wyłącznie transport na TestClient. Obsługa endpointów,
        # migracje i zapisy to rzeczywiste API na izolowanej bazie testowej.
        response = client.request(request.method, urlparse(request.full_url).path,
                                  headers=dict(request.header_items()), content=request.data)
        if response.status_code >= 400:
            raise HTTPError(request.full_url, response.status_code, "Błąd API", {}, BytesIO(response.content))
        return BytesIO(response.content)

    monkeypatch.setattr(demo, "urlopen", local_transport)
    monkeypatch.setattr("sys.argv", [str(path)])
    monkeypatch.setenv("ADMIN_TOKEN", "dev")
    assert demo.main() == 0
    output = capsys.readouterr().out
    assert "Kod dołączenia:" in output
    admin = {"Authorization": "Bearer dev"}
    game = client.get("/api/v1/games", headers=admin).json()["data"][0]
    lobby = client.get(f"/api/v1/games/{game['id']}/lobbies", headers=admin).json()["data"][0]
    joined = client.post("/api/v1/teams/join", json={"join_code": lobby["join_code"],
                         "team_name": "Patrol treningowy", "origin": "resident"}).json()["data"]
    team = {"Authorization": f"Bearer {joined['access_token']}"}
    assert client.post(f"/api/v1/lobbies/{lobby['id']}/start", headers=admin).status_code == 200
    pack = client.post("/api/v1/teams/start", headers=team).json()["data"]
    assert len(pack["steps"]) == 3
    for step in pack["steps"]:
        common = {"captured_at": datetime.now(timezone.utc).isoformat(), "client_lat": 0, "client_lng": 0}
        response = client.post(f"/api/v1/teams/checkpoints/{step['checkpoint_id']}/discover", headers=team,
            json={**common, "client_submission_id": str(uuid4()), "place_name": step["place_name"]})
        assert response.status_code == 200
        task = step["tasks"][0]
        config = task["task_config"]
        answer = {"answer_text": "Erasmus+"} if task["task_type"] == "text_input" else {
            "selected_option_ids": config.get("correct_option_ids", [config.get("correct_option_id")])}
        response = client.post(f"/api/v1/teams/checkpoints/{step['checkpoint_id']}/tasks/{task['id']}/submissions",
            headers=team, json={**common, "client_submission_id": str(uuid4()), **answer})
        assert response.status_code == 200, response.text
        assert response.json()["data"]["verification_status"] == "auto_accepted"
    finish = client.post("/api/v1/teams/finish", headers=team)
    assert finish.status_code == 200, finish.text
    assert finish.json()["data"]["score"] == 30
    report = client.get(f"/api/v1/lobbies/{lobby['id']}/report", headers=admin).json()
    assert report["teams"]["finished"] == 1
    assert report["activity"]["accepted_tasks"] == 3
