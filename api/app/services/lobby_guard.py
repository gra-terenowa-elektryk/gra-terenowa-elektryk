from uuid import UUID

from fastapi import HTTPException, status

from app.models import Lobby


async def raise_if_lobby_active(game_id: UUID) -> None:
    if await Lobby.filter(game_id=game_id, status="active").exists():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "lobby_active",
                    "message": "Gra ma aktywne lobby — edycja treści jest zablokowana.",
                }
            },
        )