from uuid import UUID

from fastapi import HTTPException, status

from app.models import Lobby, Team, TeamStep


async def game_has_started_route(game_id: UUID) -> bool:
    if await TeamStep.filter(team__lobby__game_id=game_id).exists():
        return True
    # Also guard older partial records where the route JSON was saved but
    # the step records were not created or were lost during a manual repair.
    routes = await Team.filter(lobby__game_id=game_id).values_list("route", flat=True)
    return any(routes)


async def raise_if_game_archived(game_id: UUID) -> None:
    if await game_has_started_route(game_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "game_archived",
                    "message": "Gra ma rozpoczętą lub historyczną trasę. Treść i punktacja są zachowane do sprawozdania. Utwórz kopię gry, aby wprowadzić zmiany.",
                }
            },
        )


async def raise_if_lobby_active(game_id: UUID) -> None:
    await raise_if_game_archived(game_id)
    if await Lobby.filter(game_id=game_id, status="active").exists():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "lobby_active",
                    "message": "Gra ma aktywne lobby — edycja treści jest zablokowana. Możesz utworzyć kopię gry.",
                }
            },
        )
