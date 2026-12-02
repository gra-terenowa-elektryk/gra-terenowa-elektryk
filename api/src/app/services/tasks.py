from uuid import UUID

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