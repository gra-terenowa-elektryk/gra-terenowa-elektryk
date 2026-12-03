from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.deps import require_admin
from app.models import Checkpoint, Game
from app.schemas import (
    CheckpointCreate,
    CheckpointDeleteResponse,
    CheckpointListResponse,
    CheckpointMutationResponse,
    CheckpointSchema,
    CheckpointUpdate,
)
from app.services.checkpoints import assign_sort_order, compact_sort_orders, next_sort_order
from app.services.content_edit import map_checkpoint_id, resolve_edit_context
from app.services.game_detail import checkpoint_to_schema
from app.services.transactions import AtomicRoute

router = APIRouter(prefix="/games", tags=["checkpoints"], route_class=AtomicRoute)


async def _get_game_or_404(game_id: UUID) -> Game:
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
    return game


async def _get_checkpoint_or_404(
    game_id: UUID,
    checkpoint_id: UUID,
) -> Checkpoint:
    cp = await Checkpoint.get_or_none(id=checkpoint_id, game_id=game_id)
    if cp is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": {
                    "code": "not_found",
                    "message": "Nie znaleziono punktu.",
                }
            },
        )
    return cp


@router.get(
    "/{game_id}/checkpoints",
    response_model=CheckpointListResponse,
)
async def list_checkpoints(
    game_id: UUID,
    _: None = Depends(require_admin),
) -> CheckpointListResponse:
    await _get_game_or_404(game_id)
    rows = await Checkpoint.filter(game_id=game_id).order_by("sort_order")
    data = [await checkpoint_to_schema(cp) for cp in rows]
    return CheckpointListResponse(data=data)


@router.post(
    "/{game_id}/checkpoints",
    response_model=CheckpointMutationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_checkpoint(
    game_id: UUID,
    body: CheckpointCreate,
    response: Response,
    _: None = Depends(require_admin),
) -> CheckpointMutationResponse:
    game = await _get_game_or_404(game_id)
    ctx = await resolve_edit_context(game, fork_if_played=body.fork_if_played)
    target_game_id = ctx.game.id

    sort_order = body.sort_order
    if sort_order is None:
        sort_order = await next_sort_order(target_game_id)
    await assign_sort_order(target_game_id, sort_order)

    cp = await Checkpoint.create(
        game_id=target_game_id,
        sort_order=sort_order,
        place_name=body.place_name.strip(),
        clue_text=body.clue_text,
        story_text=body.story_text,
        extra_clue_text=body.extra_clue_text,
        letter_mask=body.letter_mask,
        confirm_by=body.confirm_by,
        reveal_as=body.reveal_as,
        lat=body.lat,
        lng=body.lng,
        radius_m=body.radius_m,
    )
    response.headers["Location"] = (
        f"/api/v1/games/{target_game_id}/checkpoints/{cp.id}"
    )
    return CheckpointMutationResponse(
        game_id=target_game_id,
        forked=ctx.forked,
        checkpoint=await checkpoint_to_schema(cp),
    )


@router.get(
    "/{game_id}/checkpoints/{checkpoint_id}",
    response_model=CheckpointSchema,
)
async def get_checkpoint(
    game_id: UUID,
    checkpoint_id: UUID,
    _: None = Depends(require_admin),
) -> CheckpointSchema:
    cp = await _get_checkpoint_or_404(game_id, checkpoint_id)
    return await checkpoint_to_schema(cp)


@router.patch(
    "/{game_id}/checkpoints/{checkpoint_id}",
    response_model=CheckpointMutationResponse,
)
async def update_checkpoint(
    game_id: UUID,
    checkpoint_id: UUID,
    body: CheckpointUpdate,
    _: None = Depends(require_admin),
) -> CheckpointMutationResponse:
    game = await _get_game_or_404(game_id)
    ctx = await resolve_edit_context(game, fork_if_played=body.fork_if_played)
    target_cp_id = map_checkpoint_id(ctx, checkpoint_id)
    cp = await _get_checkpoint_or_404(ctx.game.id, target_cp_id)

    if body.place_name is not None:
        cp.place_name = body.place_name.strip()
    if body.clue_text is not None:
        cp.clue_text = body.clue_text
    if body.story_text is not None:
        cp.story_text = body.story_text
    if body.extra_clue_text is not None:
        cp.extra_clue_text = body.extra_clue_text
    if body.letter_mask is not None:
        cp.letter_mask = body.letter_mask
    if body.confirm_by is not None:
        cp.confirm_by = body.confirm_by
    if body.reveal_as is not None:
        cp.reveal_as = body.reveal_as
    if body.lat is not None:
        cp.lat = body.lat
    if body.lng is not None:
        cp.lng = body.lng
    if body.radius_m is not None:
        cp.radius_m = body.radius_m
    if body.sort_order is not None:
        await assign_sort_order(ctx.game.id, body.sort_order, cp)
        cp.sort_order = body.sort_order

    await cp.save()
    return CheckpointMutationResponse(
        game_id=ctx.game.id,
        forked=ctx.forked,
        checkpoint=await checkpoint_to_schema(cp),
    )


@router.delete(
    "/{game_id}/checkpoints/{checkpoint_id}",
    response_model=None,
    responses={
        status.HTTP_204_NO_CONTENT: {"description": "Punkt usunięty bez forku."},
        status.HTTP_200_OK: {
            "description": "Punkt usunięty po forku.",
            "model": CheckpointDeleteResponse,
        },
    },
)
async def delete_checkpoint(
    game_id: UUID,
    checkpoint_id: UUID,
    fork_if_played: bool = False,
    _: None = Depends(require_admin),
) -> Response | CheckpointDeleteResponse:
    game = await _get_game_or_404(game_id)
    ctx = await resolve_edit_context(game, fork_if_played=fork_if_played)
    target_cp_id = map_checkpoint_id(ctx, checkpoint_id)
    cp = await _get_checkpoint_or_404(ctx.game.id, target_cp_id)

    if ctx.game.status == "published" and await Checkpoint.filter(game_id=ctx.game.id).count() <= 1:
        raise HTTPException(
            status_code=409,
            detail={"error": {"code": "last_checkpoint", "message": "Opublikowana gra wymaga przynajmniej jednego punktu."}},
        )
    await cp.delete()
    await compact_sort_orders(ctx.game.id)
    if ctx.forked:
        return CheckpointDeleteResponse(game_id=ctx.game.id, forked=True)
    return Response(status_code=status.HTTP_204_NO_CONTENT)