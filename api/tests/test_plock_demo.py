"""Miejska gra testowa przechodzi przez API od utworzenia do końca trasy."""

import importlib.util
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlparse
from uuid import uuid4

import pytest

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
            urlparse(request.full_url).path + ("?" + urlparse(request.full_url).query if urlparse(request.full_url).query else ""),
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
    assert finished.json()["data"]["score"] == 150

    # Import po zakończonej grze nie powiela pytań ani nie kasuje wyników.
    monkeypatch.setattr("sys.argv", [str(path), "--ensure"])
    assert demo.main() == 0
    output = capsys.readouterr().out
    assert "już zapisana w bazie" in output
    assert game["id"] in output
    assert client.get("/api/v1/games", headers=admin).json()["meta"]["total"] == 1
    lobbies = client.get(f"/api/v1/games/{game['id']}/lobbies", headers=admin).json()["data"]
    assert len(lobbies) == 2
    assert len([item for item in lobbies if item["status"] == "waiting"]) == 1
    assert demo.main() == 0
    assert client.get(f"/api/v1/games/{game['id']}/lobbies", headers=admin).json()["data"] == lobbies
    assert client.get(f"/api/v1/games/{game['id']}", headers=admin).json()["checkpoints"] == checkpoints
    teams = client.get(f"/api/v1/lobbies/{lobby['id']}/teams", headers=admin).json()["data"]
    assert teams[0]["play_status"] == "finished"
    assert teams[0]["score"] == 150


@pytest.mark.parametrize("edit", ["answer", "letter_mask"])
def test_ensure_preserves_edited_questions_and_imports_matching_game(client, monkeypatch, edit):
    path = Path(__file__).resolve().parents[2] / "scripts" / "create_plock_demo.py"
    spec = importlib.util.spec_from_file_location("plock_seed", path)
    demo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(demo)

    def transport(request, timeout):
        parsed = urlparse(request.full_url)
        response = client.request(
            request.method, parsed.path + ("?" + parsed.query if parsed.query else ""),
            headers=dict(request.header_items()), content=request.data,
        )
        assert response.status_code < 400, response.text
        return BytesIO(response.content)

    monkeypatch.setattr(demo, "urlopen", transport)
    monkeypatch.setattr("sys.argv", [str(path), "--ensure"])
    monkeypatch.setenv("ADMIN_TOKEN", "dev")
    assert demo.main() == 0
    admin = {"Authorization": "Bearer dev"}
    game_id = client.get("/api/v1/games", headers=admin).json()["data"][0]["id"]
    detail = client.get(f"/api/v1/games/{game_id}", headers=admin).json()
    task = detail["checkpoints"][0]["tasks"][0]
    checkpoint_url = f"/api/v1/checkpoints/{detail['checkpoints'][0]['id']}"
    if edit == "answer":
        response = client.patch(
            f"{checkpoint_url}/tasks/{task['id']}", headers=admin,
            json={"task_config": {"accepted_answers": ["własna odpowiedź organizatora"]}},
        )
    else:
        response = client.patch(
            f"/api/v1/games/{game_id}/checkpoints/{detail['checkpoints'][0]['id']}",
            headers=admin, json={"letter_mask": "własna maska"},
        )
    assert response.status_code == 200, response.text
    assert demo.main() == 0
    games = client.get("/api/v1/games", headers=admin).json()["data"]
    assert len(games) == 2
    edited = client.get(f"/api/v1/games/{game_id}", headers=admin).json()
    if edit == "answer":
        assert edited["checkpoints"][0]["tasks"][0]["task_config"]["accepted_answers"] == ["własna odpowiedź organizatora"]
    else:
        assert edited["checkpoints"][0]["letter_mask"] == "własna maska"
    imported = client.get(f"/api/v1/games/{next(g['id'] for g in games if g['id'] != game_id)}", headers=admin).json()
    assert demo.matches_demo(imported)
    assert demo.main() == 0
    assert client.get("/api/v1/games", headers=admin).json()["meta"]["total"] == 2
