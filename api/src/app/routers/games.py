import math
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from tortoise.expressions import Q

from app.config import DEFAULT_SCORING
from app.deps import require_admin
from app.models import Game
from app.schemas import (
    GameCreate,
    GameDetailSchema,
    GameListItem,
    GameListResponse,
    GameMutationResponse,
    GameSchema,
    GameUpdate,
    PaginationMeta,
)
from app.services.content_edit import resolve_edit_context
from app.services.game_detail import checkpoint_count, game_to_detail
from app.services.game_duplicate import duplicate_game
from app.services.publish import validate_game_publishable
from app.services.lobby_guard import game_has_started_route, raise_if_game_archived
from app.services.transactions import AtomicRoute

router = APIRouter(prefix="/games", tags=["games"], route_class=AtomicRoute)


def _game_to_list_item(game: Game, cp_count: int) -> GameListItem:
    return GameListItem(
        id=game.id,
        title=game.title,
        status=game.status,  # type: ignore[arg-type]
        checkpoint_count=cp_count,
        created_at=game.created_at,
        updated_at=game.updated_at,
    )


async def _game_to_detail(game: Game, cp_count: int) -> GameSchema:
    base = _game_to_list_item(game, cp_count)
    has_history = await game_has_started_route(game.id)
    return GameSchema(
        **base.model_dump(),
        description=game.description,
        welcome_text=game.welcome_text,
        rules_text=game.rules_text,
        scoring=game.scoring,
        has_play_history=has_history,
    )


@router.get("", response_model=GameListResponse)
async def list_games(
    _: None = Depends(require_admin),
    status: Literal["draft", "published", "archived"] | None = None,
    q: str | None = None,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
) -> GameListResponse:
    filters = Q()
    if status:
        filters &= Q(status=status)
    else:
        filters &= Q(status__in=["draft", "published"])
    if q:
        filters &= Q(title__icontains=q.strip())

    query = Game.filter(filters).order_by("-updated_at")
    total = await query.count()
    total_pages = max(1, math.ceil(total / per_page)) if total else 0
    offset = (page - 1) * per_page
    games = await query.offset(offset).limit(per_page)

    data: list[GameListItem] = []
    for game in games:
        count = await checkpoint_count(game)
        data.append(_game_to_list_item(game, count))

    return GameListResponse(
        data=data,
        meta=PaginationMeta(
            page=page,
            per_page=per_page,
            total=total,
            total_pages=total_pages if total else 0,
        ),
    )


@router.post("", response_model=GameSchema, status_code=status.HTTP_201_CREATED)
async def create_game(
    body: GameCreate,
    response: Response,
    _: None = Depends(require_admin),
) -> GameSchema:
    scoring = (
        body.scoring.model_dump() if body.scoring else dict(DEFAULT_SCORING)
    )
    game = await Game.create(
        title=body.title.strip(),
        description=body.description,
        welcome_text=body.welcome_text,
        rules_text=body.rules_text,
        status="draft",
        scoring=scoring,
    )
    response.headers["Location"] = f"/api/v1/games/{game.id}"
    return await _game_to_detail(game, 0)


@router.get("/{game_id}", response_model=GameDetailSchema)
async def get_game(
    game_id: UUID,
    _: None = Depends(require_admin),
) -> GameDetailSchema:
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
    return await game_to_detail(game)


@router.patch("/{game_id}", response_model=GameMutationResponse)
async def update_game(
    game_id: UUID,
    body: GameUpdate,
    _: None = Depends(require_admin),
) -> GameMutationResponse:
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

    ctx = await resolve_edit_context(game, fork_if_played=body.fork_if_played)
    target = ctx.game
    if body.scoring is not None:
        target.scoring = body.scoring.model_dump()

    if body.title is not None:
        target.title = body.title.strip()
    if body.description is not None:
        target.description = body.description
    if body.welcome_text is not None:
        target.welcome_text = body.welcome_text
    if body.rules_text is not None:
        target.rules_text = body.rules_text

    await target.save()
    count = await checkpoint_count(target)
    return GameMutationResponse(
        game_id=target.id,
        forked=ctx.forked,
        game=await _game_to_detail(target, count),
    )


@router.post("/{game_id}/publish", response_model=GameSchema)
async def publish_game(
    game_id: UUID,
    _: None = Depends(require_admin),
) -> GameSchema:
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

    if game.status == "published":
        count = await checkpoint_count(game)
        return await _game_to_detail(game, count)

    if game.status == "archived":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "game_archived",
                    "message": "Gry z archiwum nie można ponownie opublikować.",
                }
            },
        )

    await raise_if_game_archived(game_id)
    await validate_game_publishable(game)
    game.status = "published"
    await game.save(update_fields=["status", "updated_at"])
    count = await checkpoint_count(game)
    return await _game_to_detail(game, count)


@router.post("/{game_id}/revert-to-draft", response_model=GameSchema)
async def revert_game_to_draft(
    game_id: UUID,
    _: None = Depends(require_admin),
) -> GameSchema:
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

    if game.status == "archived":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "game_archived",
                    "message": "Gry z archiwum nie można cofnąć do szkicu.",
                }
            },
        )

    await raise_if_game_archived(game_id)
    if game.status == "draft":
        count = await checkpoint_count(game)
        return await _game_to_detail(game, count)

    game.status = "draft"
    await game.save(update_fields=["status", "updated_at"])
    count = await checkpoint_count(game)
    return await _game_to_detail(game, count)


@router.post(
    "/{game_id}/duplicate",
    response_model=GameSchema,
    status_code=status.HTTP_201_CREATED,
)
async def copy_game(
    game_id: UUID,
    response: Response,
    _: None = Depends(require_admin),
) -> GameSchema:
    source = await Game.get_or_none(id=game_id)
    if source is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": {"code": "not_found", "message": "Nie znaleziono gry."}},
        )
    duplicate = await duplicate_game(source)
    response.headers["Location"] = f"/api/v1/games/{duplicate.id}"
    return await _game_to_detail(duplicate, await checkpoint_count(duplicate))


@router.delete(
    "/{game_id}",
    response_model=None,
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_game(
    game_id: UUID,
    _: None = Depends(require_admin),
) -> Response:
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

    if await game_has_started_route(game_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "game_has_play_history",
                    "message": (
                        "Gry z historią rozgrywki nie można usunąć. "
                        "Wyniki pozostają przy oryginalnej grze — użyj kopii "
                        "do kolejnego wydarzenia."
                    ),
                }
            },
        )

    await game.delete()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
