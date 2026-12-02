from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.deps import require_admin
from app.models import Checkpoint, CheckpointTask, Game
from app.schemas import (
    CheckpointTaskCreate,
    CheckpointTaskListResponse,
    CheckpointTaskSchema,
    CheckpointTaskUpdate,
    TaskOrderUpdate,
)
from app.services.lobby_guard import raise_if_lobby_active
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
    response_model=CheckpointTaskSchema,
    status_code=status.HTTP_201_CREATED,
)
async def create_task(
    checkpoint_id: UUID,
    body: CheckpointTaskCreate,
    _: None = Depends(require_admin),
) -> CheckpointTaskSchema:
    _cp, game = await _checkpoint_and_game(checkpoint_id)
    await raise_if_lobby_active(game.id)

    config = validate_task_config(body.task_type, body.task_config)
    order = body.order if body.order is not None else await next_task_order(checkpoint_id)
    await assign_task_order(checkpoint_id, order)

    task = await CheckpointTask.create(
        checkpoint_id=checkpoint_id,
        order=order,
        prompt=body.prompt,
        task_type=body.task_type,
        task_config=config,
    )
    return _task_to_schema(task)


@router.patch(
    "/{checkpoint_id}/tasks/{task_id}",
    response_model=CheckpointTaskSchema,
)
async def update_task(
    checkpoint_id: UUID,
    task_id: UUID,
    body: CheckpointTaskUpdate,
    _: None = Depends(require_admin),
) -> CheckpointTaskSchema:
    _cp, game = await _checkpoint_and_game(checkpoint_id)
    await raise_if_lobby_active(game.id)

    task = await CheckpointTask.get_or_none(id=task_id, checkpoint_id=checkpoint_id)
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
        await assign_task_order(checkpoint_id, body.order, task)
        task.order = body.order

    await task.save()
    return _task_to_schema(task)


@router.delete(
    "/{checkpoint_id}/tasks/{task_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_task(
    checkpoint_id: UUID,
    task_id: UUID,
    _: None = Depends(require_admin),
) -> Response:
    _cp, game = await _checkpoint_and_game(checkpoint_id)
    await raise_if_lobby_active(game.id)

    if game.status == "published":
        count = await CheckpointTask.filter(checkpoint_id=checkpoint_id).count()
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

    task = await CheckpointTask.get_or_none(id=task_id, checkpoint_id=checkpoint_id)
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
    await compact_task_orders(checkpoint_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put(
    "/{checkpoint_id}/tasks/order",
    response_model=CheckpointTaskListResponse,
)
async def reorder_tasks(
    checkpoint_id: UUID,
    body: TaskOrderUpdate,
    _: None = Depends(require_admin),
) -> CheckpointTaskListResponse:
    _cp, game = await _checkpoint_and_game(checkpoint_id)
    await raise_if_lobby_active(game.id)

    existing = await CheckpointTask.filter(checkpoint_id=checkpoint_id)
    existing_ids = {t.id for t in existing}
    body_ids = set(body.task_ids)

    if existing_ids != body_ids or len(body.task_ids) != len(existing_ids):
        raise HTTPException(
            status_code=422,
            detail={
                "error": {
                    "code": "order_mismatch",
                    "message": "task_ids musi zawierać dokładnie wszystkie zadania punktu.",
                }
            },
        )

    for index, task_id in enumerate(body.task_ids, start=1):
        await CheckpointTask.filter(id=task_id, checkpoint_id=checkpoint_id).update(
            order=index
        )

    rows = await CheckpointTask.filter(checkpoint_id=checkpoint_id).order_by("order")
    return CheckpointTaskListResponse(data=[_task_to_schema(t) for t in rows])
