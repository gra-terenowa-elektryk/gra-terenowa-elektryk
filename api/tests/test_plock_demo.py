"""Miejska gra testowa przechodzi przez API od utworzenia do końca trasy."""

import importlib.util
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlparse
from uuid import uuid4


def test_plock_demo_creates_and_completes_five_real_stations(
    client, monkeypatch, capsys
):
    path = Path(__file__).resolve().parents[2] / "scripts" / "create_plock_demo.py"
    spec = importlib.util.spec_from_file_location("create_plock_demo", path)
    demo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(demo)

    def local_transport(request, timeout):
        response = client.request(
            request.method,
            urlparse(request.full_url).path,
            headers=dict(request.header_items()),
            content=request.data,
        )
        if response.status_code >= 400:
            raise HTTPError(
                request.full_url,
                response.status_code,
                "Błąd API",
                {},
                BytesIO(response.content),
            )
        return BytesIO(response.content)

    monkeypatch.setattr(demo, "urlopen", local_transport)
    monkeypatch.setattr("sys.argv", [str(path)])
    monkeypatch.setenv("ADMIN_TOKEN", "dev")
    assert demo.main() == 0
    assert "Punkty: 5 | zadania: 25" in capsys.readouterr().out

    admin = {"Authorization": "Bearer dev"}
    game = client.get("/api/v1/games", headers=admin).json()["data"][0]
    detail = client.get(f"/api/v1/games/{game['id']}", headers=admin).json()
    checkpoints = detail["checkpoints"]
    assert game["title"] == "Płock w terenie — 25 pytań testowych"
    assert len(checkpoints) == 5
    assert all(len(checkpoint["tasks"]) == 5 for checkpoint in checkpoints)
    assert {
        task["task_type"] for checkpoint in checkpoints for task in checkpoint["tasks"]
    } == {"text_input", "single_choice", "multi_choice"}
    assert all(52.4 < checkpoint["lat"] < 52.7 for checkpoint in checkpoints)
    assert all(19.5 < checkpoint["lng"] < 19.9 for checkpoint in checkpoints)
    assert all(checkpoint["story_text"].startswith("Źródło informacji: https://") for checkpoint in checkpoints)

    lobby = client.get(f"/api/v1/games/{game['id']}/lobbies", headers=admin).json()["data"][0]
    joined = client.post(
        "/api/v1/teams/join",
        json={"join_code": lobby["join_code"], "team_name": "Patrol Płock", "origin": "visitor"},
    ).json()["data"]
    team_headers = {"Authorization": f"Bearer {joined['access_token']}"}
    assert client.post(f"/api/v1/lobbies/{lobby['id']}/start", headers=admin).status_code == 200
    pack = client.post("/api/v1/teams/start", headers=team_headers).json()["data"]
    assert len(pack["steps"]) == 5

    task_count = 0
    for step in pack["steps"]:
        common = {
            "captured_at": datetime.now(timezone.utc).isoformat(),
            "client_lat": step["lat"],
            "client_lng": step["lng"],
        }
        discovery = client.post(
            f"/api/v1/teams/checkpoints/{step['checkpoint_id']}/discover",
            headers=team_headers,
            json={**common, "client_submission_id": str(uuid4()), "place_name": step["place_name"]},
        )
        assert discovery.status_code == 200, discovery.text

        for task in step["tasks"]:
            config = task["task_config"]
            url = (
                f"/api/v1/teams/checkpoints/{step['checkpoint_id']}"
                f"/tasks/{task['id']}/submissions"
            )
            body = {**common, "client_submission_id": str(uuid4())}
            if task["task_type"] == "text_input":
                answer = config["accepted_answers"][0]
                response = client.post(
                    url, headers=team_headers, json={**body, "answer_text": answer}
                )
            else:
                selected = config.get(
                    "correct_option_ids", [config.get("correct_option_id")]
                )
                response = client.post(
                    url,
                    headers=team_headers,
                    json={**body, "selected_option_ids": selected},
                )
            assert response.status_code == 200, response.text
            assert response.json()["data"]["verification_status"] == "auto_accepted"
            task_count += 1

    assert task_count == 25
    finished = client.post("/api/v1/teams/finish", headers=team_headers)
    assert finished.status_code == 200, finished.text
