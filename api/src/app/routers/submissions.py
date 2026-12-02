import math
from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.config import DEFAULT_SCORING
from app.deps import require_admin
from app.models import CheckpointTask, Game, Lobby, Submission, Team, TeamStep
from app.schemas import (
    PaginationMeta,
    SubmissionAdminSchema,
    SubmissionListResponse,
    SubmissionReviewAccept,
    SubmissionReviewReject,
)
from app.services.submission_admin import submission_to_admin, team_ids_for_lobby
from app.services.realtime import on_submission_reviewed
from app.services.team_play import recompute_story_unlocked
from app.services.transactions import AtomicRoute

lobby_submissions_router = APIRouter(prefix="/lobbies", tags=["submissions"], route_class=AtomicRoute)
submission_actions_router = APIRouter(prefix="/submissions", tags=["submissions"], route_class=AtomicRoute)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


async def _get_lobby(lobby_id: UUID) -> Lobby:
    lobby = await Lobby.get_or_none(id=lobby_id)
    if lobby is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": {"code": "not_found", "message": "Nie znaleziono lobby."}},
        )
    return lobby


async def _get_submission(submission_id: UUID) -> Submission:
    row = await Submission.get_or_none(id=submission_id)
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": {"code": "not_found", "message": "Nie znaleziono zgłoszenia."}},
        )
    return row


async def _require_pending_photo_task(row: Submission) -> None:
    if row.verification_status != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "submission_not_pending",
                    "message": "Zgłoszenie nie oczekuje na recenzję.",
                }
            },
        )
    if row.kind != "task" or row.task_id is None:
        raise HTTPException(
            status_code=422,
            detail={
                "error": {
                    "code": "invalid_submission",
                    "message": "Recenzja dotyczy tylko zadań typu zdjęcie.",
                }
            },
        )
    task = await CheckpointTask.get_or_none(id=row.task_id)
    if task is None or task.task_type != "photo_upload":
        raise HTTPException(
            status_code=422,
            detail={
                "error": {
                    "code": "invalid_submission",
                    "message": "Zadanie nie jest photo_upload.",
                }
            },
        )


@lobby_submissions_router.get(
    "/{lobby_id}/submissions",
    response_model=SubmissionListResponse,
)
async def list_lobby_submissions(
    lobby_id: UUID,
    _: None = Depends(require_admin),
    verification_status: Literal[
        "pending", "accepted", "rejected", "auto_accepted"
    ]
    | None = None,
    kind: Literal["discovery", "clue", "task"] | None = None,
    team_id: UUID | None = None,
    checkpoint_id: UUID | None = None,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
) -> SubmissionListResponse:
    await _get_lobby(lobby_id)
    team_ids = await team_ids_for_lobby(lobby_id)
    if not team_ids:
        return SubmissionListResponse(
            data=[],
            meta=PaginationMeta(page=page, per_page=per_page, total=0, total_pages=0),
        )

    filters = {"team_id__in": team_ids}
    if verification_status:
        filters["verification_status"] = verification_status
    if kind:
        filters["kind"] = kind
    if team_id:
        filters["team_id"] = team_id
    if checkpoint_id:
        filters["checkpoint_id"] = checkpoint_id

    query = Submission.filter(**filters).order_by("submitted_at")
    total = await query.count()
    total_pages = math.ceil(total / per_page) if total else 0
    offset = (page - 1) * per_page
    rows = await query.offset(offset).limit(per_page)
    data = [await submission_to_admin(r) for r in rows]
    return SubmissionListResponse(
        data=data,
        meta=PaginationMeta(
            page=page,
            per_page=per_page,
            total=total,
            total_pages=total_pages,
        ),
    )


@submission_actions_router.get(
    "/{submission_id}",
    response_model=SubmissionAdminSchema,
)
async def get_submission(
    submission_id: UUID,
    _: None = Depends(require_admin),
) -> SubmissionAdminSchema:
    row = await _get_submission(submission_id)
    return await submission_to_admin(row)


@submission_actions_router.post(
    "/{submission_id}/accept",
    response_model=SubmissionAdminSchema,
)
async def accept_submission(
    submission_id: UUID,
    body: SubmissionReviewAccept = SubmissionReviewAccept(),
    _: None = Depends(require_admin),
) -> SubmissionAdminSchema:
    row = await _get_submission(submission_id)
    await _require_pending_photo_task(row)

    team = await Team.get(id=row.team_id)
    lobby = await Lobby.get(id=team.lobby_id)
    game = await Game.get(id=lobby.game_id)
    task_base = int(game.scoring.get("task_base", DEFAULT_SCORING["task_base"]))
    points = body.points_awarded if body.points_awarded is not None else task_base

    row.verification_status = "accepted"
    row.points_awarded = points
    row.review_note = body.review_note
    row.reviewed_at = _utc_now()
    await row.save()

    team.score += points
    await team.save()

    step = await TeamStep.get_or_none(
        team_id=team.id,
        checkpoint_id=row.checkpoint_id,
    )
    story_unlocked = False
    if step is not None:
        story_unlocked = await recompute_story_unlocked(team, step)

    await on_submission_reviewed(
        row,
        team,
        story_unlocked=story_unlocked,
        review_note=body.review_note,
    )

    return await submission_to_admin(row)


@submission_actions_router.post(
    "/{submission_id}/reject",
    response_model=SubmissionAdminSchema,
)
async def reject_submission(
    submission_id: UUID,
    body: SubmissionReviewReject = SubmissionReviewReject(),
    _: None = Depends(require_admin),
) -> SubmissionAdminSchema:
    row = await _get_submission(submission_id)
    await _require_pending_photo_task(row)

    row.verification_status = "rejected"
    row.points_awarded = 0
    row.review_note = body.review_note
    row.reviewed_at = _utc_now()
    await row.save()

    team = await Team.get(id=row.team_id)
    step = await TeamStep.get_or_none(team_id=team.id, checkpoint_id=row.checkpoint_id)
    if step is not None and not step.tasks_skipped:
        step.story_unlocked = False
        await step.save(update_fields=["story_unlocked", "updated_at"])
        if team.play_status == "finished":
            team.play_status = "playing"
            await team.save(update_fields=["play_status", "updated_at"])
    await on_submission_reviewed(
        row,
        team,
        story_unlocked=False,
        review_note=body.review_note,
    )

    return await submission_to_admin(row)
