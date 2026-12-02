from uuid import UUID

from app.models import Team
from app.services.team_finish import count_closed_steps


async def leaderboard_payload(lobby_id: UUID) -> list[dict]:
    rows = await Team.filter(lobby_id=lobby_id, status="active")
    entries: list[dict] = []
    for row in rows:
        closed = await count_closed_steps(row.id)
        entries.append(
            {
                "team_id": str(row.id),
                "team_name": row.team_name,
                "score": row.score,
                "closed_steps": closed,
                "joined_at": row.joined_at.isoformat(),
            }
        )
    entries.sort(
        key=lambda e: (
            -e["score"],
            -e["closed_steps"],
            e["joined_at"],
        )
    )
    return entries