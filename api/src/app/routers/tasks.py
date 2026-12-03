from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.deps import require_admin
from app.models import Checkpoint, CheckpointTask, Game
from app.schemas import (
    CheckpointTaskCreate,
    CheckpointTaskDeleteResponse,
    CheckpointTaskListMutationResponse,
    CheckpointTaskListResponse,
    CheckpointTaskMutationResponse,
    CheckpointTaskSchema,
    CheckpointTaskUpdate,
    TaskOrderUpdate,
)
from app.services.content_edit import (
    map_checkpoint_id,
    map_task_ids,
    resolve_edit_context,
)
from app.services.task_config import validate_task_config
from app.services.tasks import assign_task_order, compact_task_orders, next_task_order
from app.services.transactions import AtomicRoute

router = APIRouter(prefix="/checkpoints", tags=["tasks"], route_class=AtomicRoute)


def _task_to_schema(task: CheckpointTask) -> CheckpointTaskSchema:
    return CheckpointTaskSchema(
        id=task.id,
        order=task.order,
        prompt=task.prompt,
        task_type=task.task_type,
        task_config=task.task_config,
        created_at=task.created_at,
        updated_at=task.updated_at,
    )


async def _checkpoint_and_game(
    checkpoint_id: UUID,
) -> tuple[Checkpoint, Game]:
    cp = await Checkpoint.get_or_none(id=checkpoint_id)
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
    game = await Game.get(id=cp.game_id)
    return cp, game


@router.get("/{checkpoint_id}/tasks", response_model=CheckpointTaskListResponse)
async def list_tasks(
    checkpoint_id: UUID,
    _: None = Depends(require_admin),
) -> CheckpointTaskListResponse:
    await _checkpoint_and_game(checkpoint_id)
    rows = await CheckpointTask.filter(checkpoint_id=checkpoint_id).order_by("order")
    return CheckpointTaskListResponse(data=[_task_to_schema(t) for t in rows])


@router.post(
    "/{checkpoint_id}/tasks",
    response_model=CheckpointTaskMutationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_task(
    checkpoint_id: UUID,
    body: CheckpointTaskCreate,
    _: None = Depends(require_admin),
) -> CheckpointTaskMutationResponse:
    _cp, game = await _checkpoint_and_game(checkpoint_id)
    ctx = await resolve_edit_context(game, fork_if_played=body.fork_if_played)
    target_cp_id = map_checkpoint_id(ctx, checkpoint_id)

    config = validate_task_config(body.task_type, body.task_config)
    order = body.order if body.order is not None else await next_task_order(target_cp_id)
    await assign_task_order(target_cp_id, order)

    task = await CheckpointTask.create(
        checkpoint_id=target_cp_id,
        order=order,
        prompt=body.prompt,
        task_type=body.task_type,
        task_config=config,
    )
    return CheckpointTaskMutationResponse(
        game_id=ctx.game.id,
        forked=ctx.forked,
        checkpoint_id=target_cp_id,
        task=_task_to_schema(task),
    )


@router.patch(
    "/{checkpoint_id}/tasks/{task_id}",
    response_model=CheckpointTaskMutationResponse,
)
async def update_task(
    checkpoint_id: UUID,
    task_id: UUID,
    body: CheckpointTaskUpdate,
    _: None = Depends(require_admin),
) -> CheckpointTaskMutationResponse:
    _cp, game = await _checkpoint_and_game(checkpoint_id)
    ctx = await resolve_edit_context(game, fork_if_played=body.fork_if_played)
    target_cp_id = map_checkpoint_id(ctx, checkpoint_id)
    target_task_id = map_task_ids(ctx, [task_id])[0]

    task = await CheckpointTask.get_or_none(id=target_task_id, checkpoint_id=target_cp_id)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": {
                    "code": "not_found",
                    "message": "Nie znaleziono zadania.",
                }
            },
        )

    task_type = body.task_type if body.task_type is not None else task.task_type
    if body.prompt is not None:
        task.prompt = body.prompt
    if body.task_type is not None:
        task.task_type = body.task_type
    if body.task_config is not None or body.task_type is not None:
        raw = body.task_config if body.task_config is not None else task.task_config
        task.task_config = validate_task_config(task_type, raw)
    if body.order is not None:
        await assign_task_order(target_cp_id, body.order, task)
        task.order = body.order

    await task.save()
    return CheckpointTaskMutationResponse(
        game_id=ctx.game.id,
        forked=ctx.forked,
        checkpoint_id=target_cp_id,
        task=_task_to_schema(task),
    )


@router.delete(
    "/{checkpoint_id}/tasks/{task_id}",
    response_model=None,
    responses={
        status.HTTP_204_NO_CONTENT: {"description": "Zadanie usunięte bez forku."},
        status.HTTP_200_OK: {
            "description": "Zadanie usunięte po forku.",
            "model": CheckpointTaskDeleteResponse,
        },
    },
)
async def delete_task(
    checkpoint_id: UUID,
    task_id: UUID,
    fork_if_played: bool = False,
    _: None = Depends(require_admin),
) -> Response | CheckpointTaskDeleteResponse:
    _cp, game = await _checkpoint_and_game(checkpoint_id)
    ctx = await resolve_edit_context(game, fork_if_played=fork_if_played)
    target_cp_id = map_checkpoint_id(ctx, checkpoint_id)
    target_task_id = map_task_ids(ctx, [task_id])[0]

    if ctx.game.status == "published":
        count = await CheckpointTask.filter(checkpoint_id=target_cp_id).count()
        if count <= 1:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "error": {
                        "code": "last_task",
                        "message": "Opublikowana gra wymaga co najmniej jednego zadania na punkcie.",
                    }
                },
            )

    task = await CheckpointTask.get_or_none(id=target_task_id, checkpoint_id=target_cp_id)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": {
                    "code": "not_found",
                    "message": "Nie znaleziono zadania.",
                }
            },
        )

    await task.delete()
    await compact_task_orders(target_cp_id)
    if ctx.forked:
        return CheckpointTaskDeleteResponse(
            game_id=ctx.game.id,
            forked=True,
            checkpoint_id=target_cp_id,
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put(
    "/{checkpoint_id}/tasks/order",
    response_model=CheckpointTaskListMutationResponse,
)
async def reorder_tasks(
    checkpoint_id: UUID,
    body: TaskOrderUpdate,
    _: None = Depends(require_admin),
) -> CheckpointTaskListMutationResponse:
    _cp, game = await _checkpoint_and_game(checkpoint_id)
    ctx = await resolve_edit_context(game, fork_if_played=body.fork_if_played)
    target_cp_id = map_checkpoint_id(ctx, checkpoint_id)

    existing = await CheckpointTask.filter(checkpoint_id=target_cp_id)
    existing_ids = {t.id for t in existing}
    mapped_ids = map_task_ids(ctx, body.task_ids)
    body_ids = set(mapped_ids)

    if existing_ids != body_ids or len(mapped_ids) != len(existing_ids):
        raise HTTPException(
            status_code=422,
            detail={
                "error": {
                    "code": "order_mismatch",
                    "message": "task_ids musi zawierać dokładnie wszystkie zadania punktu.",
                }
            },
        )

    for index, task_id in enumerate(mapped_ids, start=1):
        await CheckpointTask.filter(id=task_id, checkpoint_id=target_cp_id).update(
            order=index
        )

    rows = await CheckpointTask.filter(checkpoint_id=target_cp_id).order_by("order")
    return CheckpointTaskListMutationResponse(
        game_id=ctx.game.id,
        forked=ctx.forked,
        checkpoint_id=target_cp_id,
        data=[_task_to_schema(t) for t in rows],
    )
