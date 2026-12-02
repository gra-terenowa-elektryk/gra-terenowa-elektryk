from uuid import UUID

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