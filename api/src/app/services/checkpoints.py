from uuid import UUID

from fastapi import HTTPException

from app.models import Checkpoint


async def next_sort_order(game_id: UUID) -> int:
    latest = await Checkpoint.filter(game_id=game_id).order_by("-sort_order").first()
    if latest is None:
        return 1
    return latest.sort_order + 1


async def compact_sort_orders(game_id: UUID) -> None:
    rows = await Checkpoint.filter(game_id=game_id).order_by("sort_order")
    for index, cp in enumerate(rows, start=1):
        if cp.sort_order != index:
            cp.sort_order = index
            await cp.save(update_fields=["sort_order", "updated_at"])


async def assign_sort_order(game_id: UUID, position: int, current: Checkpoint | None = None) -> None:
    rows = await Checkpoint.filter(game_id=game_id).order_by("sort_order", "created_at", "id")
    if position < 1 or position > len(rows) + (0 if current else 1):
        raise HTTPException(status_code=422, detail={"error": {"code": "order_mismatch", "message": "Pozycja punktu jest poza zakresem listy."}})
    ordered = [row for row in rows if current is None or row.id != current.id]
    ordered.insert(position - 1, current)
    for index, row in enumerate(ordered, start=1):
        if row is not None and row.sort_order != index:
            await Checkpoint.filter(id=row.id).update(sort_order=index)
