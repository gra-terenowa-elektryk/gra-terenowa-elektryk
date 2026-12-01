import math
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from tortoise.expressions import Q

from app.config import DEFAULT_SCORING
from app.deps import require_admin
from app.models import Game
from app.schemas import GameCreate, GameListItem, GameListResponse, GameSchema, PaginationMeta

router = APIRouter(prefix="/games", tags=["games"])


def _game_to_list_item(game: Game, checkpoint_count: int) -> GameListItem:
    return GameListItem(
        id=game.id,
        title=game.title,
        status=game.status,  # type: ignore[arg-type]
        checkpoint_count=checkpoint_count,
        created_at=game.created_at,
        updated_at=game.updated_at,
    )


def _game_to_detail(game: Game, checkpoint_count: int) -> GameSchema:
    base = _game_to_list_item(game, checkpoint_count)
    return GameSchema(
        **base.model_dump(),
        description=game.description,
        welcome_text=game.welcome_text,
        rules_text=game.rules_text,
        scoring=game.scoring,
    )


@router.get("", response_model=GameListResponse)
async def list_games(
    _: None = Depends(require_admin),
    status: Literal["draft", "published"] | None = None,
    q: str | None = None,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
) -> GameListResponse:
    filters = Q()
    if status:
        filters &= Q(status=status)
    if q:
        filters &= Q(title__icontains=q.strip())

    query = Game.filter(filters).order_by("-updated_at")
    total = await query.count()
    total_pages = max(1, math.ceil(total / per_page)) if total else 0
    offset = (page - 1) * per_page
    games = await query.offset(offset).limit(per_page)

    data: list[GameListItem] = []
    for game in games:
        count = await game.checkpoints.all().count()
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
    return _game_to_detail(game, 0)


@router.get("/{game_id}", response_model=GameSchema)
async def get_game(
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
    count = await game.checkpoints.all().count()
    return _game_to_detail(game, count)