import asyncio
from datetime import datetime, timezone
from uuid import UUID

from fastapi import WebSocket

from app.models import Game, Lobby, Submission, Team
from app.services.leaderboard import leaderboard_payload
from app.services.transactions import after_commit

CLOSE_UNAUTHORIZED = 4401
CLOSE_REMOVED = 4403
CLOSE_REPLACED = 4409


class RealtimeHub:
    def __init__(self) -> None:
        self._lock = asyncio.Lock()
        self._team_socket: dict[UUID, WebSocket] = {}
        self._team_lobby: dict[UUID, UUID] = {}
        self._admin_sockets: dict[UUID, set[WebSocket]] = {}

    async def register_team(
        self,
        team_id: UUID,
        lobby_id: UUID,
        websocket: WebSocket,
    ) -> WebSocket | None:
        async with self._lock:
            previous = self._team_socket.get(team_id)
            self._team_socket[team_id] = websocket
            self._team_lobby[team_id] = lobby_id
            return previous

    async def unregister_team(self, team_id: UUID, websocket: WebSocket) -> None:
        async with self._lock:
            if self._team_socket.get(team_id) is websocket:
                del self._team_socket[team_id]
                self._team_lobby.pop(team_id, None)

    async def register_admin(self, lobby_id: UUID, websocket: WebSocket) -> None:
        async with self._lock:
            self._admin_sockets.setdefault(lobby_id, set()).add(websocket)

    async def unregister_admin(self, lobby_id: UUID, websocket: WebSocket) -> None:
        async with self._lock:
            bucket = self._admin_sockets.get(lobby_id)
            if bucket:
                bucket.discard(websocket)
                if not bucket:
                    del self._admin_sockets[lobby_id]

    async def team_ids_in_lobby(self, lobby_id: UUID) -> list[UUID]:
        async with self._lock:
            return [
                team_id
                for team_id, lid in self._team_lobby.items()
                if lid == lobby_id and team_id in self._team_socket
            ]


hub = RealtimeHub()


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


async def _send(ws: WebSocket, event: str, lobby_id: UUID, data: dict) -> None:
    await asyncio.wait_for(ws.send_json(
        {
            "event": event,
            "lobby_id": str(lobby_id),
            "sent_at": _utc_now().isoformat(),
            "data": data,
        }
    ), timeout=2)


async def _admin_sockets(lobby_id: UUID) -> list[WebSocket]:
    async with hub._lock:
        return list(hub._admin_sockets.get(lobby_id, set()))


async def _team_socket(team_id: UUID) -> WebSocket | None:
    async with hub._lock:
        return hub._team_socket.get(team_id)


async def broadcast_admins(lobby_id: UUID, event: str, data: dict) -> None:
    for ws in await _admin_sockets(lobby_id):
        try:
            await _send(ws, event, lobby_id, data)
        except Exception:
            await hub.unregister_admin(lobby_id, ws)


async def send_team_event(
    team_id: UUID,
    lobby_id: UUID,
    event: str,
    data: dict,
    *,
    close_code: int | None = None,
) -> None:
    ws = await _team_socket(team_id)
    if ws is None:
        return
    try:
        await _send(ws, event, lobby_id, data)
        if close_code is not None:
            await ws.close(code=close_code)
            await hub.unregister_team(team_id, ws)
    except Exception:
        await hub.unregister_team(team_id, ws)


async def broadcast_lobby_teams(
    lobby_id: UUID,
    event: str,
    data: dict,
    *,
    exclude_team_id: UUID | None = None,
) -> None:
    for team_id in await hub.team_ids_in_lobby(lobby_id):
        if team_id != exclude_team_id:
            await send_team_event(team_id, lobby_id, event, data)


@after_commit
async def emit_leaderboard_updated(lobby_id: UUID) -> None:
    rows = await leaderboard_payload(lobby_id)
    data = {"leaderboard": rows}
    await broadcast_admins(lobby_id, "leaderboard.updated", data)
    await broadcast_lobby_teams(lobby_id, "leaderboard.updated", data)


@after_commit
async def on_team_joined(team: Team, lobby: Lobby) -> None:
    payload = {
        "team_id": str(team.id),
        "team_name": team.team_name,
        "origin": team.origin,
        "points_to_visit": team.points_to_visit,
        "play_status": team.play_status,
    }
    await broadcast_admins(lobby.id, "lobby.team_joined", payload)
    await broadcast_lobby_teams(lobby.id, "lobby.team_joined", payload)
    await emit_leaderboard_updated(lobby.id)


@after_commit
async def on_team_removed(team_id: UUID, lobby_id: UUID) -> None:
    payload = {"team_id": str(team_id)}
    await broadcast_admins(lobby_id, "lobby.team_removed", payload)
    await broadcast_lobby_teams(lobby_id, "lobby.team_removed", payload, exclude_team_id=team_id)
    await send_team_event(
        team_id,
        lobby_id,
        "lobby.team_removed",
        payload,
        close_code=CLOSE_REMOVED,
    )
    await emit_leaderboard_updated(lobby_id)


@after_commit
async def on_team_kicked(team_id: UUID, lobby_id: UUID) -> None:
    payload = {"team_id": str(team_id)}
    await broadcast_admins(lobby_id, "lobby.team_kicked", payload)
    await broadcast_lobby_teams(lobby_id, "lobby.team_kicked", payload, exclude_team_id=team_id)
    await send_team_event(
        team_id,
        lobby_id,
        "lobby.team_kicked",
        payload,
        close_code=CLOSE_REMOVED,
    )
    await emit_leaderboard_updated(lobby_id)


@after_commit
async def on_team_blocked(team_id: UUID, lobby_id: UUID) -> None:
    payload = {"team_id": str(team_id)}
    await broadcast_admins(lobby_id, "lobby.team_blocked", payload)
    await broadcast_lobby_teams(lobby_id, "lobby.team_blocked", payload, exclude_team_id=team_id)
    await send_team_event(
        team_id,
        lobby_id,
        "lobby.team_blocked",
        payload,
        close_code=CLOSE_REMOVED,
    )
    await emit_leaderboard_updated(lobby_id)


@after_commit
async def on_lobby_started(lobby: Lobby) -> None:
    game = await Game.get(id=lobby.game_id)
    admin_data = {
        "lobby_status": "active",
        "team_count": await Team.filter(lobby_id=lobby.id, status="active").count(),
    }
    team_data = {
        "lobby_status": "active",
        "welcome_text": game.welcome_text,
        "rules_text": game.rules_text,
        "game_title": game.title,
    }
    await broadcast_admins(lobby.id, "lobby.started", admin_data)
    await broadcast_lobby_teams(lobby.id, "lobby.started", team_data)


@after_commit
async def on_lobby_finished(lobby: Lobby) -> None:
    data = {"lobby_status": "finished"}
    await broadcast_admins(lobby.id, "lobby.finished", data)
    await broadcast_lobby_teams(lobby.id, "lobby.finished", data)


@after_commit
async def on_route_started(team: Team, lobby_id: UUID) -> None:
    await broadcast_admins(
        lobby_id,
        "team.route_started",
        {
            "team_id": str(team.id),
            "route": list(team.route),
            "points_to_visit": team.points_to_visit,
        },
    )


@after_commit
async def on_submission_created(
    submission: Submission,
    team: Team,
    *,
    story_unlocked: bool = False,
) -> None:
    lobby_id = team.lobby_id
    await broadcast_admins(
        lobby_id,
        "submission.created",
        {
            "submission_id": str(submission.id),
            "team_id": str(team.id),
            "team_name": team.team_name,
            "checkpoint_id": str(submission.checkpoint_id),
            "task_id": str(submission.task_id) if submission.task_id else None,
            "kind": submission.kind,
            "verification_status": submission.verification_status,
        },
    )
    await send_team_event(
        team.id,
        lobby_id,
        "submission.created",
        {
            "client_submission_id": str(submission.client_submission_id),
            "verification_status": submission.verification_status,
            "points_awarded": submission.points_awarded,
            "score": team.score,
            "story_unlocked": story_unlocked,
        },
    )
    # closed_steps is a ranking tiebreaker even when task_base is zero.
    await emit_leaderboard_updated(lobby_id)


@after_commit
async def on_submission_reviewed(
    submission: Submission,
    team: Team,
    *,
    story_unlocked: bool,
    review_note: str,
) -> None:
    lobby_id = team.lobby_id
    data = {
        "submission_id": str(submission.id),
        "team_id": str(team.id),
        "verification_status": submission.verification_status,
        "points_awarded": submission.points_awarded,
        "score": team.score,
        "current_index": team.current_index,
        "review_note": review_note,
    }
    await broadcast_admins(lobby_id, "submission.reviewed", data)
    await send_team_event(team.id, lobby_id, "submission.reviewed", data)
    await emit_leaderboard_updated(lobby_id)
