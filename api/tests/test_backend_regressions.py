"""Regresje rzeczywistych usterek audytu z 2 grudnia 2026 r."""

from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from types import SimpleNamespace
from uuid import uuid4

import pytest
from PIL import Image
from fastapi import HTTPException
from starlette.websockets import WebSocketDisconnect

from app.models import CheckpointTask, Submission, Team, TeamStep
from app.routers import uploads
from app.services import file_store
from app.services.geo import distance_m
from app.services.task_config import validate_task_config
from app.services.team_play import evaluate_discovery, grade_task
from mutation_helpers import checkpoint_mutation_body, task_mutation_body

ADMIN = {"Authorization": "Bearer dev"}
TEXT_TASK = {"prompt": "Hasło", "task_type": "text_input", "task_config": {"accepted_answers": ["test"]}}
PHOTO_TASK = {"prompt": "Zdjęcie", "task_type": "photo_upload", "task_config": {"requires_admin_approval": True}}


def payload(**changes):
    return {"client_submission_id": str(uuid4()), "captured_at": "2026-12-02T10:00:00Z", "client_lat": 52.0, "client_lng": 19.7, **changes}


def headers(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def game_factory(client):
    def create(tasks=None, checkpoints=1, origin="resident", game_fields=None, checkpoint_fields=None):
        tasks = tasks or [TEXT_TASK]
        game = client.post("/api/v1/games", headers=ADMIN, json={"title": "Test regresji", **(game_fields or {})}).json()
        for index in range(checkpoints):
            cp = client.post(f"/api/v1/games/{game['id']}/checkpoints", headers=ADMIN, json={
                "place_name": f"Punkt {index + 1}", "clue_text": "Znajdź punkt", "confirm_by": "either", "lat": 52.0, "lng": 19.7, "radius_m": 50, **(checkpoint_fields or {}),
            })
            assert cp.status_code == 201, cp.text
            for task in tasks:
                cp_body = cp.json()
                result = client.post(
                    f"/api/v1/checkpoints/{checkpoint_mutation_body(cp_body)['id']}/tasks",
                    headers=ADMIN,
                    json=task,
                )
                assert result.status_code == 201, result.text
        assert client.post(f"/api/v1/games/{game['id']}/publish", headers=ADMIN).status_code == 200
        lobby = client.post(f"/api/v1/games/{game['id']}/lobbies", headers=ADMIN).json()
        tokens = []
        for name in ("Alfa", "Beta"):
            joined = client.post("/api/v1/teams/join", json={"join_code": lobby["join_code"], "team_name": name, "origin": origin})
            assert joined.status_code == 201, joined.text
            tokens.append(joined.json()["data"]["access_token"])
        assert client.post(f"/api/v1/lobbies/{lobby['id']}/start", headers=ADMIN).status_code == 200
        packs = []
        for token in tokens:
            started = client.post("/api/v1/teams/start", headers=headers(token))
            assert started.status_code == 200, started.text
            packs.append(started.json()["data"])
        return SimpleNamespace(game=game, lobby=lobby, tokens=tokens, packs=packs)

    return create


def discover(client, token, checkpoint_id, body=None):
    return client.post(f"/api/v1/teams/checkpoints/{checkpoint_id}/discover", headers=headers(token), json=body or payload())


def submit(client, token, step, body=None, task_index=0):
    return client.post(f"/api/v1/teams/checkpoints/{step['checkpoint_id']}/tasks/{step['tasks'][task_index]['id']}/submissions", headers=headers(token), json=body or payload(answer_text="test"))


def test_idempotency_cannot_read_another_team_submission(client, game_factory):
    game = game_factory()
    cp = game.packs[0]["steps"][0]["checkpoint_id"]
    body = payload()
    original = discover(client, game.tokens[0], cp, body)
    assert original.status_code == 200
    replay = discover(client, game.tokens[1], cp, body)
    assert replay.status_code == 409
    assert replay.json()["error"]["code"] == "client_submission_conflict"
    assert original.json()["data"]["submission_id"] not in replay.text
    assert client.get("/api/v1/teams/session", headers=headers(game.tokens[1])).json()["team"]["score"] == 0


def test_idempotency_rejects_reuse_for_different_action(client, game_factory):
    game = game_factory()
    step = game.packs[0]["steps"][0]
    body = payload()
    assert discover(client, game.tokens[0], step["checkpoint_id"], body).status_code == 200
    replay = submit(client, game.tokens[0], step, {**body, "answer_text": "test"})
    assert replay.status_code == 409
    assert replay.json()["error"]["code"] == "client_submission_conflict"


def test_idempotency_returns_original_result_after_state_changes(client, game_factory):
    game = game_factory()
    cp = game.packs[0]["steps"][0]["checkpoint_id"]
    wrong = payload(client_lat=0, client_lng=0)
    original = discover(client, game.tokens[0], cp, wrong)
    assert original.json()["data"]["discovery_confirmed"] is False
    assert discover(client, game.tokens[0], cp).json()["data"]["score"] == 5
    replay = discover(client, game.tokens[0], cp, wrong)
    assert replay.json() == original.json()


def test_concurrent_retries_award_discovery_only_once(client, game_factory):
    game = game_factory()
    cp = game.packs[0]["steps"][0]["checkpoint_id"]
    body = payload()
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda _: discover(client, game.tokens[0], cp, body), range(2)))
    assert [response.status_code for response in responses] == [200, 200]
    assert responses[0].json() == responses[1].json()
    session = client.get("/api/v1/teams/session", headers=headers(game.tokens[0])).json()
    assert session["team"]["score"] == 5
    assert len(client.get("/api/v1/teams/submissions", headers=headers(game.tokens[0])).json()["data"]) == 1


def test_failed_submission_rolls_back_discovery_and_score(client, game_factory, monkeypatch):
    game = game_factory()
    cp = game.packs[0]["steps"][0]["checkpoint_id"]

    async def fail_create(*_args, **_kwargs):
        raise RuntimeError("Kontrolowana awaria zapisu")

    monkeypatch.setattr(Submission, "create", fail_create)
    with pytest.raises(RuntimeError, match="Kontrolowana"):
        discover(client, game.tokens[0], cp)
    pack = client.get("/api/v1/teams/game", headers=headers(game.tokens[0])).json()["data"]
    assert pack["team"]["score"] == 0
    assert pack["steps"][0]["discovery_confirmed"] is False


@pytest.mark.parametrize("answer", [{}, {"answer_text": "test", "selected_option_ids": ["a"]}])
def test_task_rejects_missing_or_extraneous_answer_fields(client, game_factory, answer):
    game = game_factory()
    step = game.packs[0]["steps"][0]
    assert discover(client, game.tokens[0], step["checkpoint_id"]).status_code == 200
    response = submit(client, game.tokens[0], step, payload(**answer))
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "wrong_task_payload"


def test_tasks_must_be_completed_in_order(client, game_factory):
    game = game_factory(tasks=[TEXT_TASK, TEXT_TASK])
    step = game.packs[0]["steps"][0]
    assert discover(client, game.tokens[0], step["checkpoint_id"]).status_code == 200
    assert submit(client, game.tokens[0], step, task_index=1).json()["error"]["code"] == "task_locked"
    assert submit(client, game.tokens[0], step).status_code == 200
    assert submit(client, game.tokens[0], step, task_index=1).status_code == 200


@pytest.mark.parametrize("choices", [["a", "b"], ["a", "a"], ["unknown"], []])
def test_single_choice_rejects_invalid_option_sets(client, game_factory, choices):
    task = {"prompt": "Wybierz", "task_type": "single_choice", "task_config": {"options": [{"id": "a", "label": "A"}, {"id": "b", "label": "B"}], "correct_option_id": "a"}}
    game = game_factory(tasks=[task])
    step = game.packs[0]["steps"][0]
    discover(client, game.tokens[0], step["checkpoint_id"])
    assert submit(client, game.tokens[0], step, payload(selected_option_ids=choices)).status_code == 422


@pytest.mark.parametrize("answer", [
    [{"left_id": "b", "right_id": "b"}, {"left_id": "a", "right_id": "a"}],
    [{"id": "b", "right": "Dwa"}, {"id": "a", "right": "Jeden"}],
])
def test_matching_accepts_contract_and_legacy_offline_payloads(client, game_factory, answer):
    task = {"prompt": "Połącz", "task_type": "matching", "task_config": {"pairs": [{"id": "a", "left": "A", "right": "Jeden"}, {"id": "b", "left": "B", "right": "Dwa"}]}}
    game = game_factory(tasks=[task])
    step = game.packs[0]["steps"][0]
    discover(client, game.tokens[0], step["checkpoint_id"])
    response = submit(client, game.tokens[0], step, payload(matches=answer))
    assert response.status_code == 200
    assert response.json()["data"]["verification_status"] == "auto_accepted"


def test_malformed_json_and_form_return_controlled_errors(client, game_factory):
    game = game_factory()
    step = game.packs[0]["steps"][0]
    url = f"/api/v1/teams/checkpoints/{step['checkpoint_id']}/tasks/{step['tasks'][0]['id']}/submissions"
    response = client.post(url, headers={**headers(game.tokens[0]), "Content-Type": "application/json"}, content="{broken")
    assert response.status_code == 400
    response = client.post(url, headers=headers(game.tokens[0]), files={"photo": ("x.png", b"x", "image/png")})
    assert response.status_code == 422


def photo_bytes():
    output = BytesIO()
    image = Image.new("RGB", (4, 4), color="green")
    exif = Image.Exif()
    exif[271] = "Metadata do usunięcia"
    image.save(output, format="JPEG", exif=exif)
    return output.getvalue()


def upload_photo(client, token, step, content=None, mime="image/jpeg"):
    return client.post(
        f"/api/v1/teams/checkpoints/{step['checkpoint_id']}/tasks/{step['tasks'][0]['id']}/submissions",
        headers=headers(token), data=payload(), files={"photo": ("phone.jpg", content if content is not None else photo_bytes(), mime)},
    )


@pytest.fixture
def isolated_uploads(monkeypatch, tmp_path):
    monkeypatch.setattr(file_store, "UPLOAD_DIR", tmp_path)
    monkeypatch.setattr(uploads, "UPLOAD_DIR", tmp_path)
    return tmp_path


def test_photo_upload_works_strips_metadata_and_checks_access(client, game_factory, isolated_uploads):
    game = game_factory(tasks=[PHOTO_TASK])
    step = game.packs[0]["steps"][0]
    discover(client, game.tokens[0], step["checkpoint_id"])
    uploaded = upload_photo(client, game.tokens[0], step)
    assert uploaded.status_code == 200, uploaded.text
    assert uploaded.json()["data"]["verification_status"] == "pending"
    assert upload_photo(client, game.tokens[0], step).json()["error"]["code"] == "submission_pending"
    submission = client.get(f"/api/v1/submissions/{uploaded.json()['data']['submission_id']}", headers=ADMIN).json()
    url = submission["photo_url"]
    assert client.get(url).status_code == 401
    assert client.get(url, headers=headers(game.tokens[1])).status_code == 403
    downloaded = client.get(url, headers=headers(game.tokens[0]))
    assert downloaded.status_code == 200
    assert "no-store" in downloaded.headers["cache-control"]
    with Image.open(BytesIO(downloaded.content)) as image:
        assert len(image.getexif()) == 0
    team_id = game.packs[0]["team"]["id"]
    assert client.post(f"/api/v1/lobbies/{game.lobby['id']}/teams/{team_id}/kick", headers=ADMIN).status_code == 200
    assert client.get(url, headers=headers(game.tokens[0])).status_code == 403
    assert client.get(url, headers=ADMIN).status_code == 200


@pytest.mark.parametrize("content,mime", [(b"<html>not a photo</html>", "image/jpeg"), (b"", "image/png"), (b"x" * (8 * 1024 * 1024 + 1), "image/jpeg"), (b"fake", "text/html")])
def test_fake_empty_oversized_or_wrong_type_photo_rejected(client, game_factory, isolated_uploads, content, mime):
    game = game_factory(tasks=[PHOTO_TASK])
    step = game.packs[0]["steps"][0]
    discover(client, game.tokens[0], step["checkpoint_id"])
    response = upload_photo(client, game.tokens[0], step, content, mime)
    assert response.status_code == 422
    assert list(isolated_uploads.iterdir()) == []


def test_rejected_photo_can_be_retried_after_advancing_and_finishing(client, game_factory, isolated_uploads):
    game = game_factory(tasks=[PHOTO_TASK], checkpoints=2)
    token = game.tokens[0]
    submissions = []
    for step in game.packs[0]["steps"]:
        assert discover(client, token, step["checkpoint_id"]).status_code == 200
        response = upload_photo(client, token, step)
        assert response.status_code == 200, response.text
        submissions.append(response.json()["data"]["submission_id"])
    assert client.post("/api/v1/teams/finish", headers=headers(token)).status_code == 200
    assert client.get("/api/v1/teams/game", headers=headers(token)).status_code == 200
    rejected = client.post(f"/api/v1/submissions/{submissions[0]}/reject", headers=ADMIN, json={"review_note": "Zrób wyraźniejsze"})
    assert rejected.status_code == 200, rejected.text
    pack = client.get("/api/v1/teams/game", headers=headers(token)).json()["data"]
    assert pack["team"]["play_status"] == "playing"
    assert pack["steps"][0]["task_states"][0]["verification_status"] == "rejected"
    assert client.post("/api/v1/teams/finish", headers=headers(token)).status_code == 409
    retry = upload_photo(client, token, pack["steps"][0])
    assert retry.status_code == 200, retry.text
    accepted = client.post(f"/api/v1/submissions/{retry.json()['data']['submission_id']}/accept", headers=ADMIN)
    assert accepted.status_code == 200, accepted.text
    assert client.post(f"/api/v1/submissions/{retry.json()['data']['submission_id']}/accept", headers=ADMIN).status_code == 409
    assert client.post("/api/v1/teams/finish", headers=headers(token)).json()["data"]["score"] == 15


def test_finished_lobby_preserves_offline_sync_and_locks_content(client, game_factory):
    game = game_factory()
    step = game.packs[0]["steps"][0]
    assert client.post(f"/api/v1/lobbies/{game.lobby['id']}/finish", headers=ADMIN).status_code == 200
    changed = client.patch(f"/api/v1/games/{game.game['id']}/checkpoints/{step['checkpoint_id']}", headers=ADMIN, json={"place_name": "Zmieniony"})
    assert changed.status_code == 409
    changed = client.patch(f"/api/v1/games/{game.game['id']}", headers=ADMIN, json={"scoring": {"task_base": 999}})
    assert changed.status_code == 409
    assert discover(client, game.tokens[0], step["checkpoint_id"]).status_code == 200
    assert submit(client, game.tokens[0], step).status_code == 200
    assert client.post("/api/v1/teams/finish", headers=headers(game.tokens[0])).status_code == 200


def test_team_and_admin_use_same_leaderboard(client, game_factory):
    game = game_factory()
    actual = client.get(f"/api/v1/lobbies/{game.lobby['id']}/leaderboard", headers=ADMIN)
    assert actual.status_code == 200
    assert actual.json() == client.get("/api/v1/teams/leaderboard", headers=headers(game.tokens[0])).json()
    assert client.get(f"/api/v1/lobbies/{game.lobby['id']}/leaderboard").status_code == 401


def test_order_updates_remain_dense_and_reject_duplicate_permutations(client):
    game = client.post("/api/v1/games", headers=ADMIN, json={"title": "Kolejność"}).json()
    checkpoints = []
    for index in range(3):
        cp = client.post(f"/api/v1/games/{game['id']}/checkpoints", headers=ADMIN, json={"place_name": f"Punkt {index}", "clue_text": "X", "lat": 0, "lng": 0, "radius_m": 50, "sort_order": 1})
        assert cp.status_code == 201
        checkpoints.append(checkpoint_mutation_body(cp.json()))
    rows = client.get(f"/api/v1/games/{game['id']}/checkpoints", headers=ADMIN).json()["data"]
    assert [row["sort_order"] for row in rows] == [1, 2, 3]
    cp_id = checkpoints[0]["id"]
    task_ids = []
    for _ in range(2):
        task = client.post(f"/api/v1/checkpoints/{cp_id}/tasks", headers=ADMIN, json={**TEXT_TASK, "order": 1})
        assert task.status_code == 201
        task_ids.append(task_mutation_body(task.json())["id"])
    rows = client.get(f"/api/v1/checkpoints/{cp_id}/tasks", headers=ADMIN).json()["data"]
    assert [row["order"] for row in rows] == [1, 2]
    response = client.put(f"/api/v1/checkpoints/{cp_id}/tasks/order", headers=ADMIN, json={"task_ids": task_ids + [task_ids[0]]})
    assert response.status_code == 422


def test_whitespace_names_and_invalid_config_rejected(client):
    assert client.post("/api/v1/games", headers=ADMIN, json={"title": "   "}).status_code == 422
    assert client.post("/api/v1/teams/join", json={"join_code": "ABCDEF", "team_name": "   ", "origin": "resident"}).status_code == 422
    with pytest.raises(HTTPException) as invalid:
        validate_task_config("multi_choice", {"options": [{"id": "a", "label": "A"}, {"id": "b", "label": "B"}], "correct_option_ids": [" "]})
    assert invalid.value.status_code == 422
    with pytest.raises(HTTPException):
        validate_task_config("photo_upload", {"requires_admin_approval": "false"})


def test_name_confirmation_collapses_internal_whitespace():
    cp = SimpleNamespace(confirm_by="name", place_name="Brama Starego Miasta")
    assert evaluate_discovery(cp, place_name=" brama  STAREGO\tmiasta ", client_lat=0, client_lng=0)


def test_text_config_keeps_whitespace_when_trim_is_false():
    config = validate_task_config("text_input", {"accepted_answers": [" hasło "], "trim": False})
    assert config["accepted_answers"] == [" hasło "]
    status, _ = grade_task("text_input", config, answer_text=" hasło ", selected_option_ids=None, matches=None, client_lat=0, client_lng=0, cp_lat=0, cp_lng=0, cp_radius_m=50)
    assert status == "auto_accepted"


def test_antipodal_distance_is_finite():
    assert distance_m(52.0, 19.7, -52.0, -160.3) == pytest.approx(20_015_086.8, rel=1e-6)


def test_websocket_missing_or_wrong_tokens_use_contract_close_code(client):
    for path in ("/api/v1/ws/teams", "/api/v1/ws/teams?access_token=wrong", f"/api/v1/ws/admin/lobbies/{uuid4()}"):
        with pytest.raises(WebSocketDisconnect) as closed:
            with client.websocket_connect(path):
                pass
        assert closed.value.code == 4401


def test_websocket_replaces_previous_socket_and_ignores_binary(client, game_factory):
    game = game_factory()
    path = f"/api/v1/ws/teams?access_token={game.tokens[0]}"
    with client.websocket_connect(path) as previous:
        previous.send_text("ping")
        assert previous.receive_text() == "pong"
        with client.websocket_connect(path) as current:
            assert previous.receive()["code"] == 4409
            current.send_bytes(b"unsupported")
            current.send_text("ping")
            assert current.receive_text() == "pong"


def test_kick_closes_team_socket_and_blocks_further_push(client, game_factory):
    game = game_factory()
    token = game.tokens[0]
    with client.websocket_connect(f"/api/v1/ws/teams?access_token={token}") as websocket:
        team_id = game.packs[0]["team"]["id"]
        assert client.post(f"/api/v1/lobbies/{game.lobby['id']}/teams/{team_id}/kick", headers=ADMIN).status_code == 200
        assert websocket.receive_json()["event"] == "lobby.team_kicked"
        assert websocket.receive()["code"] == 4403
    assert discover(client, token, game.packs[0]["steps"][0]["checkpoint_id"]).status_code == 403


def _other_team_events_until_leaderboard(websocket):
    events = []
    for _ in range(4):
        envelope = websocket.receive_json()
        events.append(envelope["event"])
        if envelope["event"] == "leaderboard.updated":
            return events
    return events


def test_kick_does_not_exclude_other_team_sessions(client, game_factory):
    game = game_factory()
    kicked_id = game.packs[0]["team"]["id"]
    other_token = game.tokens[1]
    other_checkpoint = game.packs[1]["steps"][0]["checkpoint_id"]
    with client.websocket_connect(f"/api/v1/ws/teams?access_token={game.tokens[0]}") as kicked_ws:
        with client.websocket_connect(f"/api/v1/ws/teams?access_token={other_token}") as other_ws:
            assert client.post(
                f"/api/v1/lobbies/{game.lobby['id']}/teams/{kicked_id}/kick",
                headers=ADMIN,
            ).status_code == 200
            kicked = kicked_ws.receive_json()
            assert kicked["event"] == "lobby.team_kicked"
            assert kicked["data"]["team_id"] == kicked_id
            assert kicked_ws.receive()["code"] == 4403
            other_events = _other_team_events_until_leaderboard(other_ws)
            assert "lobby.team_kicked" not in other_events
            assert "lobby.team_blocked" not in other_events
            assert "lobby.team_removed" not in other_events
            assert "leaderboard.updated" in other_events
    session = client.get("/api/v1/teams/session", headers=headers(other_token))
    assert session.status_code == 200
    assert session.json()["team"]["status"] == "active"
    assert discover(client, other_token, other_checkpoint).status_code == 200


def test_block_does_not_exclude_other_team_sessions(client, game_factory):
    game = game_factory()
    blocked_id = game.packs[0]["team"]["id"]
    other_token = game.tokens[1]
    with client.websocket_connect(f"/api/v1/ws/teams?access_token={game.tokens[0]}") as blocked_ws:
        with client.websocket_connect(f"/api/v1/ws/teams?access_token={other_token}") as other_ws:
            assert client.post(
                f"/api/v1/lobbies/{game.lobby['id']}/teams/{blocked_id}/block",
                headers=ADMIN,
            ).status_code == 200
            blocked = blocked_ws.receive_json()
            assert blocked["event"] == "lobby.team_blocked"
            assert blocked["data"]["team_id"] == blocked_id
            assert blocked_ws.receive()["code"] == 4403
            other_events = _other_team_events_until_leaderboard(other_ws)
            assert "lobby.team_blocked" not in other_events
            assert "lobby.team_kicked" not in other_events
    session = client.get("/api/v1/teams/session", headers=headers(other_token))
    assert session.status_code == 200
    assert session.json()["team"]["status"] == "active"


def test_wrong_auto_graded_answer_advances_story(client, game_factory):
    game = game_factory()
    token = game.tokens[0]
    step = game.packs[0]["steps"][0]
    discover(client, token, step["checkpoint_id"])
    wrong = submit(client, token, step, payload(answer_text="błędne"))
    data = wrong.json()["data"]
    assert data["verification_status"] == "rejected"
    assert data["story_unlocked"] is True
    assert data["points_awarded"] == 0
    pack_step = client.get("/api/v1/teams/game", headers=headers(token)).json()["data"]["steps"][0]
    assert pack_step["story_unlocked"] is True
    assert pack_step["task_states"] == [
        {
            "task_id": step["tasks"][0]["id"],
            "verification_status": "rejected",
            "points_awarded": 0,
            "review_note": "",
        }
    ]
    retry = submit(client, token, step)
    assert retry.status_code == 409
    assert retry.json()["error"]["code"] == "task_already_completed"


def test_latest_task_state_and_admin_answer_are_available_after_sync(client, game_factory):
    game = game_factory()
    token = game.tokens[0]
    step = game.packs[0]["steps"][0]
    discover(client, token, step["checkpoint_id"])
    correct = submit(client, token, step)
    state = client.get("/api/v1/teams/game", headers=headers(token)).json()["data"]["steps"][0]["task_states"]
    assert state == [{"task_id": step["tasks"][0]["id"], "verification_status": "auto_accepted", "points_awarded": 5, "review_note": ""}]
    reviewed = client.get(f"/api/v1/submissions/{correct.json()['data']['submission_id']}", headers=ADMIN).json()
    assert reviewed["answer_text"] == "test"


def test_nonfinite_or_out_of_range_submission_coordinates_rejected(client, game_factory):
    game = game_factory()
    step = game.packs[0]["steps"][0]
    response = discover(client, game.tokens[0], step["checkpoint_id"], payload(client_lat=91))
    assert response.status_code == 422
    assert client.get("/api/v1/teams/session", headers=headers(game.tokens[0])).json()["team"]["score"] == 0


@pytest.mark.parametrize("origin", ["resident", "visitor"])
def test_any_team_can_skip_after_discovery_without_buying_clues(client, game_factory, origin):
    game = game_factory(origin=origin)
    token = game.tokens[0]
    step = game.packs[0]["steps"][0]
    url = f"/api/v1/teams/checkpoints/{step['checkpoint_id']}/skip-tasks"
    body = {"client_submission_id": str(uuid4()), "captured_at": "2026-12-02T10:00:00Z"}
    assert client.post(url, headers=headers(token), json=body).status_code == 409
    assert discover(client, token, step["checkpoint_id"]).status_code == 200
    skipped = client.post(url, headers=headers(token), json=body)
    assert skipped.status_code == 200
    assert skipped.json()["data"] == {"score": 1, "tasks_skipped": True, "story_unlocked": True, "points_awarded": -4}
    replay = client.post(url, headers=headers(token), json=body)
    assert replay.json() == skipped.json()
    assert client.post(url, headers=headers(token), json={**body, "client_submission_id": str(uuid4())}).status_code == 409
    assert client.post("/api/v1/teams/finish", headers=headers(token)).json()["data"]["score"] == 1


def test_clue_penalties_apply_once_and_net_discovery_points_match_pack(client, game_factory):
    game = game_factory()
    token = game.tokens[0]
    step = game.packs[0]["steps"][0]
    url = f"/api/v1/teams/checkpoints/{step['checkpoint_id']}/clues"
    for index, score in ((1, -1), (2, -3)):
        result = client.post(url, headers=headers(token), json={"client_submission_id": str(uuid4()), "captured_at": "2026-12-02T10:00:00Z", "clue_index": index})
        assert result.status_code == 200
        assert result.json()["data"]["score"] == score
    discovery = discover(client, token, step["checkpoint_id"]).json()["data"]
    assert discovery["discovery_points"] == 2
    assert discovery["score"] == 2
    assert submit(client, token, step).json()["data"]["score"] == 7
    pack = client.get("/api/v1/teams/game", headers=headers(token)).json()["data"]
    assert pack["steps"][0]["discovery_points"] == 2


def test_completed_game_content_and_scoring_are_immutable(client, game_factory):
    game = game_factory()
    for token, pack in zip(game.tokens, game.packs, strict=True):
        step = pack["steps"][0]
        assert discover(client, token, step["checkpoint_id"]).status_code == 200
        assert submit(client, token, step).status_code == 200
        assert client.post("/api/v1/teams/finish", headers=headers(token)).status_code == 200
    assert client.post(f"/api/v1/lobbies/{game.lobby['id']}/finish", headers=ADMIN).status_code == 200
    url = f"/api/v1/games/{game.game['id']}"
    original = client.get(url, headers=ADMIN).json()
    checkpoint_id = original["checkpoints"][0]["id"]
    task_id = original["checkpoints"][0]["tasks"][0]["id"]
    attempts = [
        ("PATCH", url, {"title": "Inny tytuł"}),
        ("PATCH", url, {"description": "Inny opis"}),
        ("PATCH", url, {"welcome_text": "Inne powitanie", "rules_text": "Inne zasady"}),
        ("PATCH", url, {"scoring": {"discovery_base": 999}}),
        ("PATCH", f"{url}/checkpoints/{checkpoint_id}", {"place_name": "Inny punkt", "sort_order": 1}),
        ("DELETE", f"{url}/checkpoints/{checkpoint_id}", None),
        ("POST", f"{url}/checkpoints", {"place_name": "Nowy punkt", "clue_text": "X", "lat": 0, "lng": 0, "radius_m": 50}),
        ("PATCH", f"/api/v1/checkpoints/{checkpoint_id}/tasks/{task_id}", {"prompt": "Inna treść", "order": 1}),
        ("DELETE", f"/api/v1/checkpoints/{checkpoint_id}/tasks/{task_id}", None),
        ("POST", f"/api/v1/checkpoints/{checkpoint_id}/tasks", TEXT_TASK),
        ("PUT", f"/api/v1/checkpoints/{checkpoint_id}/tasks/order", {"task_ids": [task_id]}),
        ("POST", f"{url}/revert-to-draft", None),
    ]
    for method, target, body in attempts:
        response = client.request(method, target, headers=ADMIN, json=body)
        assert response.status_code == 409, (method, target, response.text)
        assert response.json()["error"]["code"] == "game_archived"
        assert "kopi" in response.json()["error"]["message"].lower()
    assert client.get(url, headers=ADMIN).json() == original
    for token in game.tokens:
        session = client.get("/api/v1/teams/session", headers=headers(token)).json()
        assert session["team"]["score"] == 10
        assert session["lobby"]["game_title"] == original["title"]


def test_kicked_started_teams_cannot_be_removed_to_unfreeze_a_game(client, game_factory):
    game = game_factory()
    for pack in game.packs:
        team_id = pack["team"]["id"]
        team_url = f"/api/v1/lobbies/{game.lobby['id']}/teams/{team_id}"
        assert client.post(f"{team_url}/kick", headers=ADMIN).status_code == 200
        removed = client.delete(team_url, headers=ADMIN)
        assert removed.status_code == 409
        assert removed.json()["error"]["code"] == "team_route_started"
    assert client.post(f"/api/v1/lobbies/{game.lobby['id']}/finish", headers=ADMIN).status_code == 200
    changed = client.patch(f"/api/v1/games/{game.game['id']}", headers=ADMIN, json={"title": "Nie wolno"})
    assert changed.status_code == 409
    assert changed.json()["error"]["code"] == "game_archived"


def test_duplicate_archived_game_copies_content_with_independent_ids(client, game_factory):
    source = game_factory(
        tasks=[TEXT_TASK, {"prompt": "Połącz elementy", "task_type": "matching", "task_config": {"pairs": [{"id": "a", "left": "A", "right": "Pierwszy"}, {"id": "b", "left": "B", "right": "Drugi"}]}}],
        checkpoints=2,
        game_fields={"title": "D" * 120, "description": "Opis źródłowy", "welcome_text": "Powitanie źródłowe", "rules_text": "Zasady źródłowe", "scoring": {"discovery_base": 8, "task_base": 12, "clue_1_cost": 2, "clue_2_cost": 3, "task_skip_cost": 4}},
        checkpoint_fields={"story_text": "Historia miejsca", "extra_clue_text": "Dodatkowa wskazówka", "letter_mask": "Moja maska", "reveal_as": "name"},
    )
    source_url = f"/api/v1/games/{source.game['id']}"
    original = client.get(source_url, headers=ADMIN).json()
    duplicated = client.post(f"{source_url}/duplicate", headers=ADMIN)
    assert duplicated.status_code == 201, duplicated.text
    copied = duplicated.json()
    copied_url = f"/api/v1/games/{copied['id']}"
    assert duplicated.headers["location"] == copied_url
    assert copied["id"] != original["id"]
    assert copied["status"] == "draft"
    assert copied["title"] == ("Kopia: " + original["title"])[:120]
    assert copied["checkpoint_count"] == 2
    for field in ("description", "welcome_text", "rules_text", "scoring"):
        assert copied[field] == original[field]
    details = client.get(copied_url, headers=ADMIN).json()
    for old_cp, new_cp in zip(original["checkpoints"], details["checkpoints"], strict=True):
        assert old_cp["id"] != new_cp["id"]
        assert {key: value for key, value in old_cp.items() if key not in {"id", "tasks", "created_at", "updated_at"}} == {
            key: value for key, value in new_cp.items() if key not in {"id", "tasks", "created_at", "updated_at"}
        }
        for old_task, new_task in zip(old_cp["tasks"], new_cp["tasks"], strict=True):
            assert old_task["id"] != new_task["id"]
            assert {key: value for key, value in old_task.items() if key not in {"id", "created_at", "updated_at"}} == {
                key: value for key, value in new_task.items() if key not in {"id", "created_at", "updated_at"}
            }
    assert client.get(f"{copied_url}/lobbies", headers=ADMIN).json()["data"] == []
    assert client.patch(copied_url, headers=ADMIN, json={"title": "Nowa edycja", "scoring": {"task_base": 99}}).status_code == 200
    first_cp = details["checkpoints"][0]
    first_task = first_cp["tasks"][0]
    assert client.patch(f"/api/v1/checkpoints/{first_cp['id']}/tasks/{first_task['id']}", headers=ADMIN, json={"task_config": {"accepted_answers": ["nowa odpowiedź"]}}).status_code == 200
    assert client.get(source_url, headers=ADMIN).json() == original


def test_duplicate_requires_admin_and_handles_unknown_source(client, game_factory):
    game = game_factory()
    url = f"/api/v1/games/{game.game['id']}/duplicate"
    assert client.post(url).status_code == 401
    assert client.post(url, headers=headers(game.tokens[0])).status_code == 401
    assert client.post(f"/api/v1/games/{uuid4()}/duplicate", headers=ADMIN).status_code == 404


def test_duplicate_rolls_back_entire_copy_when_a_task_cannot_be_saved(client, game_factory, monkeypatch):
    game = game_factory()
    before = client.get("/api/v1/games", headers=ADMIN).json()["meta"]["total"]

    async def fail_create(*_args, **_kwargs):
        raise RuntimeError("Kontrolowana awaria kopiowania zadania")

    monkeypatch.setattr(CheckpointTask, "create", fail_create)
    with pytest.raises(RuntimeError, match="kopiowania"):
        client.post(f"/api/v1/games/{game.game['id']}/duplicate", headers=ADMIN)
    assert client.get("/api/v1/games", headers=ADMIN).json()["meta"]["total"] == before


@pytest.mark.parametrize("preserved_evidence", ["route_only", "steps_only"])
def test_archival_guard_recognizes_route_or_steps_independently(client, game_factory, preserved_evidence):
    game = game_factory()

    async def simulate_old_partial_record():
        if preserved_evidence == "route_only":
            await TeamStep.filter(team__lobby__game_id=game.game["id"]).delete()
        else:
            await Team.filter(lobby__game_id=game.game["id"]).update(route=[])

    client.portal.call(simulate_old_partial_record)
    changed = client.patch(f"/api/v1/games/{game.game['id']}", headers=ADMIN, json={"title": "Nie wolno zmieniać historii"})
    assert changed.status_code == 409
    assert changed.json()["error"]["code"] == "game_archived"
