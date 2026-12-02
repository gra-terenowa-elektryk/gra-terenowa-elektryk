from uuid import UUID

from fastapi import HTTPException, status

from app.models import Checkpoint, CheckpointTask, Game, Lobby
from app.schemas import ErrorDetail
from app.services.task_config import validate_task_config


def _publish_error(
    message: str,
    *,
    field: str,
    code: str = "game_not_publishable",
    checkpoint_id: UUID | None = None,
    task_id: UUID | None = None,
) -> HTTPException:
    detail = ErrorDetail(
        field=field,
        message=message,
        code=code,
        checkpoint_id=checkpoint_id,
        task_id=task_id,
    )
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={
            "error": {
                "code": "game_not_publishable",
                "message": message,
                "details": [detail.model_dump(mode="json", exclude_none=True)],
            }
        },
    )


async def validate_game_publishable(game: Game) -> None:
    checkpoints = await Checkpoint.filter(game_id=game.id).order_by("sort_order")
    if not checkpoints:
        raise _publish_error(
            "Gra musi mieć co najmniej jeden punkt.",
            field="checkpoints",
        )

    all_details: list[dict] = []

    for cp in checkpoints:
        tasks = await CheckpointTask.filter(checkpoint_id=cp.id).order_by("order")
        if not tasks:
            all_details.append(
                ErrorDetail(
                    field="tasks",
                    message="Punkt musi mieć co najmniej jedno zadanie.",
                    code="game_not_publishable",
                    checkpoint_id=cp.id,
                ).model_dump(mode="json", exclude_none=True)
            )
            continue

        for task in tasks:
            try:
                validate_task_config(task.task_type, task.task_config)
            except HTTPException as exc:
                err_body = exc.detail if isinstance(exc.detail, dict) else {}
                inner = err_body.get("error", {})
                msg = inner.get("message", "Niepoprawna konfiguracja zadania.")
                all_details.append(
                    ErrorDetail(
                        field="task_config",
                        message=msg,
                        code="game_not_publishable",
                        checkpoint_id=cp.id,
                        task_id=task.id,
                    ).model_dump(mode="json", exclude_none=True)
                )

    if all_details:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "game_not_publishable",
                    "message": "Gra nie spełnia warunków publikacji.",
                    "details": all_details,
                }
            },
        )


async def raise_if_game_in_use(game_id: UUID) -> None:
    if await Lobby.filter(
        game_id=game_id,
        status__in=["waiting", "active"],
    ).exists():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "game_in_use",
                    "message": "Istnieje lobby waiting lub active — nie można cofnąć do szkicu.",
                }
            },
        )