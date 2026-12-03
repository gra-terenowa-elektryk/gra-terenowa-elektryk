from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.deps import require_admin
from app.models import Checkpoint, Game, Lobby, Submission, Team, TeamStep
from app.schemas import (
    LobbyDetailSchema,
    LobbyListResponse,
    LobbyPointsUpdate,
    LobbySchema,
    LeaderboardResponse,
    TeamAdminListResponse,
    TeamAdminSchema,
)
from app.services.join_code import generate_join_code
from app.services.leaderboard import leaderboard_payload
from app.services.publish import validate_game_publishable
from app.services.transactions import AtomicRoute
from app.services.realtime import (
    on_lobby_finished,
    on_lobby_started,
    on_team_blocked,
    on_team_kicked,
    on_team_removed,
)
from app.services.lobby_admin import (
    _utc_now,
    lobby_detail,
    lobby_list_item,
    lobby_to_schema,
    team_to_admin,
)

games_router = APIRouter(prefix="/games", tags=["lobbies"], route_class=AtomicRoute)
lobby_router = APIRouter(prefix="/lobbies", tags=["lobbies"], route_class=AtomicRoute)


async def _get_game(game_id: UUID) -> Game:
    game = await Game.get_or_none(id=game_id)
    if game is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": {"code": "not_found", "message": "Nie znaleziono gry."}},
        )
    return game


async def _get_lobby(lobby_id: UUID) -> Lobby:
    lobby = await Lobby.get_or_none(id=lobby_id)
    if lobby is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": {"code": "not_found", "message": "Nie znaleziono lobby."}},
        )
    return lobby


@games_router.post(
    "/{game_id}/lobbies",
    response_model=LobbySchema,
    status_code=status.HTTP_201_CREATED,
)
async def create_lobby(
    game_id: UUID,
    _: None = Depends(require_admin),
) -> LobbySchema:
    game = await _get_game(game_id)
    if game.status != "published":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "game_not_published",
                    "message": "Lobby można utworzyć tylko dla opublikowanej gry.",
                }
            },
        )
    await validate_game_publishable(game)
    join_code = await generate_join_code()
    checkpoint_count = await Checkpoint.filter(game_id=game.id).count()
    lobby = await Lobby.create(
        game_id=game.id,
        join_code=join_code,
        status="waiting",
        points_to_visit=checkpoint_count,
    )
    return await lobby_to_schema(lobby)


@games_router.get("/{game_id}/lobbies", response_model=LobbyListResponse)
async def list_game_lobbies(
    game_id: UUID,
    _: None = Depends(require_admin),
    status: Literal["waiting", "active", "finished"] | None = None,
) -> LobbyListResponse:
    await _get_game(game_id)
    query = Lobby.filter(game_id=game_id).order_by("-created_at")
    if status:
        query = query.filter(status=status)
    rows = await query
    return LobbyListResponse(data=[await lobby_list_item(row) for row in rows])


@lobby_router.get("/{lobby_id}", response_model=LobbyDetailSchema)
async def get_lobby(
    lobby_id: UUID,
    _: None = Depends(require_admin),
) -> LobbyDetailSchema:
    lobby = await _get_lobby(lobby_id)
    return await lobby_detail(lobby)


@lobby_router.patch("/{lobby_id}", response_model=LobbyDetailSchema)
async def update_lobby_points(
    lobby_id: UUID,
    body: LobbyPointsUpdate,
    _: None = Depends(require_admin),
) -> LobbyDetailSchema:
    lobby = await _get_lobby(lobby_id)
    if lobby.status != "waiting":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "lobby_not_editable",
                    "message": "Długość trasy można zmienić tylko przed startem lobby.",
                }
            },
        )
    checkpoint_count = await Checkpoint.filter(game_id=lobby.game_id).count()
    if body.points_to_visit > checkpoint_count:
        raise HTTPException(
            status_code=422,
            detail={
                "error": {
                    "code": "points_to_visit_out_of_range",
                    "message": "Liczba punktów do odwiedzenia jest poza zakresem gry.",
                }
            },
        )
    lobby.points_to_visit = body.points_to_visit
    await lobby.save()
    await Team.filter(lobby_id=lobby.id, status="active", play_status="lobby").update(
        points_to_visit=body.points_to_visit,
    )
    return await lobby_detail(lobby)


@lobby_router.post("/{lobby_id}/start", response_model=LobbySchema)
async def start_lobby(
    lobby_id: UUID,
    _: None = Depends(require_admin),
) -> LobbySchema:
    lobby = await _get_lobby(lobby_id)
    game = await Game.get(id=lobby.game_id)

    if lobby.status != "waiting" or game.status != "published":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "lobby_not_startable",
                    "message": "Lobby nie może zostać wystartowane w tym stanie.",
                }
            },
        )

    active_teams = await Team.filter(lobby_id=lobby.id, status="active").count()
    if active_teams < 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "lobby_not_startable",
                    "message": "Brak aktywnych drużyn w lobby.",
                }
            },
        )

    await validate_game_publishable(game)
    checkpoint_count = await Checkpoint.filter(game_id=game.id).count()
    invalid_registration = await Team.filter(
        lobby_id=lobby.id, status="active", points_to_visit__gt=checkpoint_count,
    ).exists()
    if invalid_registration:
        raise HTTPException(status_code=409, detail={"error": {
            "code": "lobby_not_startable",
            "message": "Po zmianie liczby punktów drużyny muszą zaktualizować rejestrację.",
        }})
    lobby.status = "active"
    lobby.started_at = _utc_now()
    await lobby.save()

    await Team.filter(lobby_id=lobby.id, status="active").update(play_status="ready")
    await on_lobby_started(lobby)
    return await lobby_to_schema(lobby)


@lobby_router.post("/{lobby_id}/finish", response_model=LobbySchema)
async def finish_lobby(
    lobby_id: UUID,
    _: None = Depends(require_admin),
) -> LobbySchema:
    lobby = await _get_lobby(lobby_id)
    if lobby.status != "active":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "lobby_not_active",
                    "message": "Zakończyć można tylko aktywne lobby.",
                }
            },
        )
    lobby.status = "finished"
    lobby.finished_at = _utc_now()
    await lobby.save()
    await on_lobby_finished(lobby)
    return await lobby_to_schema(lobby)


@lobby_router.get("/{lobby_id}/teams", response_model=TeamAdminListResponse)
async def list_teams(
    lobby_id: UUID,
    _: None = Depends(require_admin),
) -> TeamAdminListResponse:
    await _get_lobby(lobby_id)
    rows = await Team.filter(lobby_id=lobby_id).order_by("joined_at")
    return TeamAdminListResponse(data=[await team_to_admin(t) for t in rows])


@lobby_router.get("/{lobby_id}/leaderboard", response_model=LeaderboardResponse)
async def lobby_leaderboard(
    lobby_id: UUID,
    _: None = Depends(require_admin),
) -> LeaderboardResponse:
    await _get_lobby(lobby_id)
    return LeaderboardResponse(data=await leaderboard_payload(lobby_id))


async def _team_in_lobby(lobby_id: UUID, team_id: UUID) -> Team:
    team = await Team.get_or_none(id=team_id, lobby_id=lobby_id)
    if team is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": {"code": "not_found", "message": "Nie znaleziono drużyny."}},
        )
    return team


@lobby_router.post(
    "/{lobby_id}/teams/{team_id}/kick",
    response_model=TeamAdminSchema,
)
async def kick_team(
    lobby_id: UUID,
    team_id: UUID,
    _: None = Depends(require_admin),
) -> TeamAdminSchema:
    team = await _team_in_lobby(lobby_id, team_id)
    if team.status != "active":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "team_not_active",
                    "message": "Drużyna nie jest aktywna.",
                }
            },
        )
    team.status = "kicked"
    await team.save()
    await on_team_kicked(team.id, lobby_id)
    return await team_to_admin(team)


@lobby_router.post(
    "/{lobby_id}/teams/{team_id}/block",
    response_model=TeamAdminSchema,
)
async def block_team(
    lobby_id: UUID,
    team_id: UUID,
    _: None = Depends(require_admin),
) -> TeamAdminSchema:
    team = await _team_in_lobby(lobby_id, team_id)
    if team.status != "active":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "team_not_active",
                    "message": "Drużyna nie jest aktywna.",
                }
            },
        )
    team.status = "blocked"
    await team.save()
    await on_team_blocked(team.id, lobby_id)
    return await team_to_admin(team)


@lobby_router.delete(
    "/{lobby_id}/teams/{team_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def remove_team(
    lobby_id: UUID,
    team_id: UUID,
    _: None = Depends(require_admin),
) -> Response:
    team = await _team_in_lobby(lobby_id, team_id)
    has_submissions = await Submission.filter(team_id=team.id).exists()
    if has_submissions:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "team_has_submissions",
                    "message": "Drużyna ma zgłoszenia — użyj kick lub block.",
                }
            },
        )
    if team.route or await TeamStep.filter(team_id=team.id).exists():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"error": {
                "code": "team_route_started",
                "message": "Drużyna rozpoczęła trasę i należy do archiwum gry — użyj kick lub block zamiast usuwania.",
            }},
        )
    await on_team_removed(team.id, lobby_id)
    await team.delete()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
