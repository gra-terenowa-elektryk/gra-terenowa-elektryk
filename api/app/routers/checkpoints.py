from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status

from app.deps import require_admin
from app.models import Checkpoint, Game
from app.schemas import CheckpointListResponse
from app.services.game_detail import checkpoint_to_schema

router = APIRouter(prefix="/games", tags=["checkpoints"])


@router.get(
    "/{game_id}/checkpoints",
    response_model=CheckpointListResponse,
)
async def list_checkpoints(
    game_id: UUID,
    _: None = Depends(require_admin),
) -> CheckpointListResponse:
    game = await Game.get_or_none(id=game_id)
    if game is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": {
                    "code": "not_found",
                    "message": "Nie znaleziono gry.",
                }
            },
        )
    rows = await Checkpoint.filter(game_id=game.id).order_by("sort_order")
    data = [await checkpoint_to_schema(cp) for cp in rows]
    return CheckpointListResponse(data=data)