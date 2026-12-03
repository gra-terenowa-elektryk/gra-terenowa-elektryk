from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import HTTPException, status
from pydantic import BaseModel

from app.config import DEFAULT_SCORING
from app.models import Checkpoint, CheckpointTask, Game, Lobby, Submission, Team, TeamStep
from app.services.geo import distance_m


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


async def get_step(team: Team, checkpoint_id: UUID) -> TeamStep | None:
    return await TeamStep.get_or_none(
        team_id=team.id,
        checkpoint_id=checkpoint_id,
    )


def current_checkpoint_id(team: Team) -> UUID | None:
    if not team.route or team.current_index >= len(team.route):
        return None
    return UUID(str(team.route[team.current_index]))


async def assert_current_checkpoint(team: Team, checkpoint_id: UUID) -> TeamStep:
    if team.play_status != "playing":
        raise HTTPException(
            status_code=409,
            detail={"error": {"code": "route_not_playing", "message": "Rozgrywka nie jest w toku."}},
        )
    expected = current_checkpoint_id(team)
    if expected is None or expected != checkpoint_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "checkpoint_locked",
                    "message": "To nie jest bieżący punkt trasy.",
                }
            },
        )
    step = await get_step(team, checkpoint_id)
    if step is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "checkpoint_locked",
                    "message": "Brak kroku trasy dla punktu.",
                }
            },
        )
    return step


async def submission_by_client_id(
    client_submission_id: UUID,
    *,
    team_id: UUID,
    checkpoint_id: UUID,
    kind: str,
    task_id: UUID | None = None,
    clue_index: int | None = None,
    skip: bool = False,
) -> Submission | None:
    row = await Submission.get_or_none(client_submission_id=client_submission_id)
    if row is not None and (
        row.team_id != team_id
        or row.checkpoint_id != checkpoint_id
        or row.kind != kind
        or row.task_id != task_id
        or row.clue_index != clue_index
        or (row.task_id is None and row.kind == "task" and row.answer_text == "__skip_tasks__") != skip
    ):
        raise HTTPException(
            status_code=409,
            detail={"error": {
                "code": "client_submission_conflict",
                "message": "Identyfikator zgłoszenia został już wykorzystany do innej operacji.",
            }},
        )
    return row


async def save_submission_result(submission: Submission, response: BaseModel):
    submission.response_data = response.model_dump(mode="json")
    await submission.save(update_fields=["response_data"])
    await Team.filter(id=submission.team_id).update(last_synced_at=utc_now())
    return response


def wrong_task_payload(message: str = "Pola odpowiedzi nie odpowiadają typowi zadania.") -> None:
    raise HTTPException(
        status_code=422,
        detail={"error": {"code": "wrong_task_payload", "message": message}},
    )


def validate_task_payload(task: CheckpointTask, payload, *, has_photo: bool) -> None:
    supplied = {
        name for name in ("answer_text", "selected_option_ids", "matches")
        if getattr(payload, name) is not None
    }
    required = {
        "text_input": {"answer_text"},
        "single_choice": {"selected_option_ids"},
        "multi_choice": {"selected_option_ids"},
        "matching": {"matches"},
        "photo_upload": set(),
        "gps_only": set(),
    }
    if supplied != required.get(task.task_type) or has_photo != (task.task_type == "photo_upload"):
        wrong_task_payload()
    if task.task_type in ("single_choice", "multi_choice"):
        ids = payload.selected_option_ids
        known = {option["id"] for option in task.task_config["options"]}
        if not ids or len(ids) != len(set(ids)) or not set(ids) <= known:
            wrong_task_payload("Wybierz istniejące opcje bez powtórzeń.")
        if task.task_type == "single_choice" and len(ids) != 1:
            wrong_task_payload("Zadanie wymaga dokładnie jednej opcji.")
    if task.task_type == "matching":
        pairs = task.task_config["pairs"]
        matches = payload.matches
        if not matches or len(matches) != len(pairs):
            wrong_task_payload("Połącz każdą parę dokładnie raz.")
        ids = {pair["id"] for pair in pairs}
        if all(set(item) == {"left_id", "right_id"} for item in matches):
            left = [item["left_id"] for item in matches]
            right = [item["right_id"] for item in matches]
            if set(left) != ids or set(right) != ids or len(set(left)) != len(left) or len(set(right)) != len(right):
                wrong_task_payload("Połączenia muszą pokrywać wszystkie identyfikatory dokładnie raz.")
        elif all(set(item) == {"id", "right"} for item in matches):
            # Compatibility with outboxes saved by the first mobile release.
            left = [item["id"] for item in matches]
            right = [item["right"] for item in matches]
            expected_right = sorted(pair["right"] for pair in pairs)
            if set(left) != ids or len(set(left)) != len(left) or sorted(right) != expected_right:
                wrong_task_payload("Połączenia muszą pokrywać wszystkie pary dokładnie raz.")
        else:
            wrong_task_payload("Nieprawidłowy format połączeń.")


async def task_checkpoint(team: Team, checkpoint_id: UUID, task_id: UUID) -> TeamStep:
    # A pending photo may have let the team advance before an admin rejected it.
    # Permit that specific retry without reopening other completed answers.
    step = await get_step(team, checkpoint_id)
    if (
        team.play_status in ("playing", "finished")
        and step is not None
        and not step.tasks_skipped
        and await Submission.filter(
            team_id=team.id, checkpoint_id=checkpoint_id, task_id=task_id,
            verification_status="rejected", photo_file_id__isnull=False,
        ).exists()
    ):
        return step
    return await assert_current_checkpoint(team, checkpoint_id)


def grade_task(
    task_type: str,
    config: dict,
    *,
    answer_text: str | None,
    selected_option_ids: list[str] | None,
    matches: list[dict[str, str]] | None,
    client_lat: float,
    client_lng: float,
    cp_lat: float,
    cp_lng: float,
    cp_radius_m: int,
) -> tuple[Literal["auto_accepted", "rejected", "pending"], int]:
    match task_type:
        case "text_input":
            answers = config.get("accepted_answers", [])
            case_sensitive = bool(config.get("case_sensitive", False))
            trim = bool(config.get("trim", True))
            raw = answer_text or ""
            candidate = raw.strip() if trim else raw
            for ans in answers:
                expected = ans if not trim else str(ans).strip()
                if case_sensitive:
                    if candidate == expected:
                        return "auto_accepted", 0
                else:
                    if candidate.lower() == expected.lower():
                        return "auto_accepted", 0
            return "rejected", 0
        case "single_choice":
            correct = str(config.get("correct_option_id", "")).strip()
            chosen = (selected_option_ids or [None])[0] if selected_option_ids else None
            if len(selected_option_ids or []) == 1 and chosen and str(chosen).strip() == correct:
                return "auto_accepted", 0
            return "rejected", 0
        case "multi_choice":
            correct = {str(x).strip() for x in config.get("correct_option_ids", [])}
            chosen = {str(x).strip() for x in (selected_option_ids or [])}
            if chosen == correct and len(chosen) == len(selected_option_ids or []):
                return "auto_accepted", 0
            return "rejected", 0
        case "matching":
            pairs = config.get("pairs", [])
            items = matches or []
            if len(items) != len(pairs):
                return "rejected", 0
            if all(set(item) == {"left_id", "right_id"} for item in items):
                correct_ids = {str(pair["id"]) for pair in pairs}
                if {item["left_id"] for item in items} == correct_ids and all(item["left_id"] == item["right_id"] for item in items):
                    return "auto_accepted", 0
                return "rejected", 0
            correct = {str(p["id"]): str(p["right"]) for p in pairs}
            provided = {str(m.get("id", "")): str(m.get("right", "")) for m in items}
            if len(provided) == len(items) and provided == correct:
                return "auto_accepted", 0
            return "rejected", 0
        case "gps_only":
            dist = distance_m(client_lat, client_lng, cp_lat, cp_lng)
            if dist <= cp_radius_m:
                return "auto_accepted", 0
            return "rejected", 0
        case "photo_upload":
            if config.get("requires_admin_approval", True):
                return "pending", 0
            return "auto_accepted", 0
        case _:
            return "rejected", 0


async def task_is_closed(
    team_id: UUID,
    checkpoint_id: UUID,
    task_id: UUID,
) -> bool:
    subs = await Submission.filter(
        team_id=team_id,
        checkpoint_id=checkpoint_id,
        task_id=task_id,
        kind="task",
    )
    task = await CheckpointTask.get_or_none(id=task_id)
    task_type = task.task_type if task else ""
    for row in subs:
        if row.verification_status in ("accepted", "auto_accepted", "pending"):
            return True
        if row.verification_status == "rejected" and task_type != "photo_upload":
            return True
    return False


async def recompute_story_unlocked(team: Team, step: TeamStep) -> bool:
    if step.tasks_skipped or step.story_unlocked:
        return step.story_unlocked

    cp = await Checkpoint.get(id=step.checkpoint_id)
    tasks = await cp.tasks.all()
    if not tasks:
        step.story_unlocked = True
        await step.save()
        await _maybe_advance_index(team, step)
        return True

    for task in tasks:
        if not await task_is_closed(team.id, step.checkpoint_id, task.id):
            return False

    step.story_unlocked = True
    await step.save()
    await _maybe_advance_index(team, step)
    return True


async def _maybe_advance_index(team: Team, step: TeamStep) -> None:
    if step.position != team.current_index:
        return
    if team.current_index < len(team.route) - 1:
        team.current_index += 1
        await team.save()


async def game_task_base(team: Team) -> int:
    lobby = await Lobby.get(id=team.lobby_id)
    game = await Game.get(id=lobby.game_id)
    return int(game.scoring.get("task_base", DEFAULT_SCORING["task_base"]))


async def discovery_base(team: Team) -> int:
    lobby = await Lobby.get(id=team.lobby_id)
    game = await Game.get(id=lobby.game_id)
    return int(game.scoring.get("discovery_base", DEFAULT_SCORING["discovery_base"]))


def evaluate_discovery(
    cp: Checkpoint,
    *,
    place_name: str | None,
    client_lat: float,
    client_lng: float,
) -> bool:
    confirm = cp.confirm_by
    if confirm == "name":
        if not place_name:
            return False
        return " ".join(place_name.split()).casefold() == " ".join(cp.place_name.split()).casefold()
    if confirm == "gps":
        return distance_m(client_lat, client_lng, cp.lat, cp.lng) <= cp.radius_m
    # either
    if place_name and " ".join(place_name.split()).casefold() == " ".join(cp.place_name.split()).casefold():
        return True
    return distance_m(client_lat, client_lng, cp.lat, cp.lng) <= cp.radius_m


async def has_pending_task_photo(
    team_id: UUID,
    checkpoint_id: UUID,
    task_id: UUID,
) -> bool:
    return await Submission.filter(
        team_id=team_id,
        checkpoint_id=checkpoint_id,
        task_id=task_id,
        kind="task",
        verification_status="pending",
    ).exists()


async def load_task(checkpoint_id: UUID, task_id: UUID) -> CheckpointTask:
    task = await CheckpointTask.get_or_none(id=task_id, checkpoint_id=checkpoint_id)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": {"code": "not_found", "message": "Nie znaleziono zadania."}},
        )
    return task
