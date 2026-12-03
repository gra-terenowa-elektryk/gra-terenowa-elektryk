"""Archive a played game and duplicate it for continued editing."""

from dataclasses import dataclass
from uuid import UUID

from fastapi import HTTPException, status

from app.models import Checkpoint, CheckpointTask, Game
from app.services.game_duplicate import duplicate_game


@dataclass
class ForkResult:
    source_id: UUID
    new_game: Game
    checkpoint_map: dict[UUID, UUID]
    task_map: dict[UUID, UUID]


async def fork_game_for_edit(source: Game) -> ForkResult:
    if source.status == "archived":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "game_archived",
                    "message": "Gra jest w archiwum. Otwórz kopię utworzoną przy ostatniej edycji.",
                }
            },
        )

    source_checkpoints = await Checkpoint.filter(game_id=source.id).order_by(
        "sort_order", "id"
    )
    source.status = "archived"
    await source.save(update_fields=["status", "updated_at"])

    duplicate = await duplicate_game(source)
    copy_checkpoints = await Checkpoint.filter(game_id=duplicate.id).order_by(
        "sort_order", "id"
    )

    if len(source_checkpoints) != len(copy_checkpoints):
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "error": {
                    "code": "fork_failed",
                    "message": "Nie udało się utworzyć kopii gry do edycji.",
                }
            },
        )

    checkpoint_map: dict[UUID, UUID] = {}
    for src_cp, copy_cp in zip(source_checkpoints, copy_checkpoints, strict=True):
        if src_cp.sort_order != copy_cp.sort_order:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={
                    "error": {
                        "code": "fork_failed",
                        "message": "Nie udało się utworzyć kopii gry do edycji.",
                    }
                },
            )
        checkpoint_map[src_cp.id] = copy_cp.id

    task_map: dict[UUID, UUID] = {}
    for src_cp in source_checkpoints:
        src_tasks = await CheckpointTask.filter(checkpoint_id=src_cp.id).order_by(
            "order", "id"
        )
        copy_cp_id = checkpoint_map[src_cp.id]
        copy_tasks = await CheckpointTask.filter(checkpoint_id=copy_cp_id).order_by(
            "order", "id"
        )
        if len(src_tasks) != len(copy_tasks):
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={
                    "error": {
                        "code": "fork_failed",
                        "message": "Nie udało się utworzyć kopii gry do edycji.",
                    }
                },
            )
        for src_task, copy_task in zip(src_tasks, copy_tasks, strict=True):
            task_map[src_task.id] = copy_task.id

    return ForkResult(
        source_id=source.id,
        new_game=duplicate,
        checkpoint_map=checkpoint_map,
        task_map=task_map,
    )