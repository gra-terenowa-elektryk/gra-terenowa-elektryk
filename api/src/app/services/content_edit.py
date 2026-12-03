"""Resolve whether content edits apply in place or after forking a played game."""

from dataclasses import dataclass
from uuid import UUID

from fastapi import HTTPException, status

from app.models import Game
from app.services.game_fork import ForkResult, fork_game_for_edit
from app.services.lobby_guard import game_has_started_route


@dataclass
class EditContext:
    game: Game
    forked: bool
    source_game_id: UUID | None
    checkpoint_map: dict[UUID, UUID]
    task_map: dict[UUID, UUID]


async def resolve_edit_context(
    game: Game,
    *,
    fork_if_played: bool,
) -> EditContext:
    if game.status == "archived":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "game_archived",
                    "message": "Gra jest w archiwum. Otwórz kopię utworzoną przy ostatniej edycji.",
                }
            },
        )

    if not await game_has_started_route(game.id):
        return EditContext(
            game=game,
            forked=False,
            source_game_id=None,
            checkpoint_map={},
            task_map={},
        )

    if not fork_if_played:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "game_archived",
                    "message": "Gra ma rozpoczętą lub historyczną trasę. Treść i punktacja są zachowane do sprawozdania. Utwórz kopię gry, aby wprowadzić zmiany.",
                }
            },
        )

    fork: ForkResult = await fork_game_for_edit(game)
    return EditContext(
        game=fork.new_game,
        forked=True,
        source_game_id=fork.source_id,
        checkpoint_map=fork.checkpoint_map,
        task_map=fork.task_map,
    )


def map_checkpoint_id(ctx: EditContext, checkpoint_id: UUID) -> UUID:
    if not ctx.forked:
        return checkpoint_id
    mapped = ctx.checkpoint_map.get(checkpoint_id)
    if mapped is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": {
                    "code": "not_found",
                    "message": "Nie znaleziono punktu.",
                }
            },
        )
    return mapped


def map_task_ids(ctx: EditContext, task_ids: list[UUID]) -> list[UUID]:
    if not ctx.forked:
        return task_ids
    mapped: list[UUID] = []
    for task_id in task_ids:
        copy_id = ctx.task_map.get(task_id)
        if copy_id is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={
                    "error": {
                        "code": "not_found",
                        "message": "Nie znaleziono zadania.",
                    }
                },
            )
        mapped.append(copy_id)
    return mapped