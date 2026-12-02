from uuid import UUID

from fastapi import HTTPException

from app.models import CheckpointTask


async def next_task_order(checkpoint_id: UUID) -> int:
    latest = await CheckpointTask.filter(checkpoint_id=checkpoint_id).order_by(
        "-order"
    ).first()
    if latest is None:
        return 1
    return latest.order + 1


async def compact_task_orders(checkpoint_id: UUID) -> None:
    rows = await CheckpointTask.filter(checkpoint_id=checkpoint_id).order_by("order")
    for index, task in enumerate(rows, start=1):
        if task.order != index:
            task.order = index
            await task.save(update_fields=["order", "updated_at"])


async def assign_task_order(checkpoint_id: UUID, position: int, current: CheckpointTask | None = None) -> None:
    rows = await CheckpointTask.filter(checkpoint_id=checkpoint_id).order_by("order", "created_at", "id")
    if position < 1 or position > len(rows) + (0 if current else 1):
        raise HTTPException(status_code=422, detail={"error": {"code": "order_mismatch", "message": "Pozycja zadania jest poza zakresem listy."}})
    ordered = [row for row in rows if current is None or row.id != current.id]
    ordered.insert(position - 1, current)
    for index, row in enumerate(ordered, start=1):
        if row is not None and row.order != index:
            await CheckpointTask.filter(id=row.id).update(order=index)
