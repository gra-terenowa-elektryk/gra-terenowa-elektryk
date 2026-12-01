from uuid import UUID

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect

from app.config import ADMIN_TOKEN
from app.models import Lobby, Team
from app.services.access_token import hash_access_token
from app.services.realtime import CLOSE_REMOVED, CLOSE_UNAUTHORIZED, hub

router = APIRouter(tags=["realtime"])


@router.websocket("/ws/teams")
async def websocket_team(
    websocket: WebSocket,
    access_token: str = Query(...),
) -> None:
    token_hash = hash_access_token(access_token)
    team = await Team.get_or_none(access_token_hash=token_hash)
    if team is None:
        await websocket.close(code=CLOSE_UNAUTHORIZED)
        return
    if team.status != "active":
        await websocket.close(code=CLOSE_REMOVED)
        return

    await websocket.accept()
    lobby = await Lobby.get(id=team.lobby_id)
    previous = await hub.register_team(team.id, lobby.id, websocket)
    if previous is not None:
        try:
            await previous.close(code=4409)
        except Exception:
            pass

    try:
        while True:
            message = await websocket.receive_text()
            if message == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        pass
    finally:
        await hub.unregister_team(team.id, websocket)


@router.websocket("/ws/admin/lobbies/{lobby_id}")
async def websocket_admin_lobby(
    websocket: WebSocket,
    lobby_id: UUID,
    admin_token: str = Query(...),
) -> None:
    if admin_token != ADMIN_TOKEN:
        await websocket.close(code=CLOSE_UNAUTHORIZED)
        return
    lobby = await Lobby.get_or_none(id=lobby_id)
    if lobby is None:
        await websocket.close(code=CLOSE_UNAUTHORIZED)
        return

    await websocket.accept()
    await hub.register_admin(lobby_id, websocket)
    try:
        while True:
            message = await websocket.receive_text()
            if message == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        pass
    finally:
        await hub.unregister_admin(lobby_id, websocket)