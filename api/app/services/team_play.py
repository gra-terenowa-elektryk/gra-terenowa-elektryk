from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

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
    expected = current_checkpoint_id(team)
    if expected is None or expected != checkpoint_id:
        from fastapi import HTTPException, status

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
        from fastapi import HTTPException, status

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


async def submission_by_client_id(client_submission_id: UUID) -> Submission | None:
    return await Submission.get_or_none(client_submission_id=client_submission_id)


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
            if chosen and str(chosen).strip() == correct:
                return "auto_accepted", 0
            return "rejected", 0
        case "multi_choice":
            correct = {str(x).strip() for x in config.get("correct_option_ids", [])}
            chosen = {str(x).strip() for x in (selected_option_ids or [])}
            if chosen == correct:
                return "auto_accepted", 0
            return "rejected", 0
        case "matching":
            pairs = config.get("pairs", [])
            correct = {str(p["id"]): str(p["right"]) for p in pairs if "id" in p}
            provided = {str(m.get("id", "")): str(m.get("right", "")) for m in (matches or [])}
            if provided == correct:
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
    for row in subs:
        if row.verification_status in ("accepted", "auto_accepted", "pending"):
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
        return place_name.strip().lower() == cp.place_name.strip().lower()
    if confirm == "gps":
        return distance_m(client_lat, client_lng, cp.lat, cp.lng) <= cp.radius_m
    # either
    if place_name and place_name.strip().lower() == cp.place_name.strip().lower():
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
    from fastapi import HTTPException, status

    task = await CheckpointTask.get_or_none(id=task_id, checkpoint_id=checkpoint_id)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": {"code": "not_found", "message": "Nie znaleziono zadania."}},
        )
    return task