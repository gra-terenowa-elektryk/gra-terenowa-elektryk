from datetime import datetime, timezone
from uuid import UUID

from app.models import Checkpoint, Lobby, Team, TeamStep
from app.schemas import (
    LobbyDetailSchema,
    LobbyListItem,
    LobbySchema,
    TeamAdminSchema,
    TeamStepSummary,
)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


async def lobby_to_schema(lobby: Lobby) -> LobbySchema:
    return LobbySchema(
        id=lobby.id,
        game_id=lobby.game_id,
        join_code=lobby.join_code,
        status=lobby.status,  # type: ignore[arg-type]
        points_to_visit=lobby.points_to_visit,
        created_at=lobby.created_at,
        started_at=lobby.started_at,
        finished_at=lobby.finished_at,
    )


async def lobby_list_item(lobby: Lobby) -> LobbyListItem:
    base = await lobby_to_schema(lobby)
    team_count = await Team.filter(lobby_id=lobby.id).count()
    return LobbyListItem(**base.model_dump(), team_count=team_count)


async def lobby_detail(lobby: Lobby) -> LobbyDetailSchema:
    base = await lobby_to_schema(lobby)
    teams = await Team.filter(lobby_id=lobby.id)
    team_count = len(teams)
    active_team_count = sum(1 for t in teams if t.status == "active")
    finished_team_count = sum(1 for t in teams if t.play_status == "finished")
    checkpoint_count = await Checkpoint.filter(game_id=lobby.game_id).count()
    return LobbyDetailSchema(
        **base.model_dump(),
        team_count=team_count,
        active_team_count=active_team_count,
        finished_team_count=finished_team_count,
        checkpoint_count=checkpoint_count,
    )


async def team_to_admin(team: Team) -> TeamAdminSchema:
    step_rows = await TeamStep.filter(team_id=team.id).order_by("position")
    steps = [
        TeamStepSummary(
            position=s.position,
            clues_used=s.clues_used,
            discovery_confirmed=s.discovery_confirmed,
            tasks_skipped=s.tasks_skipped,
            story_unlocked=s.story_unlocked,
        )
        for s in step_rows
    ]
    route = [UUID(str(x)) for x in (team.route or [])]
    step_at = await TeamStep.filter(
        team_id=team.id,
        position=team.current_index,
    ).first()
    current_clues = step_at.clues_used if step_at else 0

    return TeamAdminSchema(
        id=team.id,
        team_name=team.team_name,
        origin=team.origin,  # type: ignore[arg-type]
        points_to_visit=team.points_to_visit,
        status=team.status,  # type: ignore[arg-type]
        play_status=team.play_status,  # type: ignore[arg-type]
        score=team.score,
        current_index=team.current_index,
        last_synced_at=team.last_synced_at,
        joined_at=team.joined_at,
        route=route,
        steps=steps,
        current_clues_used=current_clues,
    )