import random
from uuid import UUID

from app.models import Checkpoint, Team, TeamStep


async def generate_route_for_team(team: Team, game_id: UUID) -> list[UUID]:
    rows = await Checkpoint.filter(game_id=game_id).order_by("sort_order")
    ids = [cp.id for cp in rows]
    if not 1 <= team.points_to_visit <= len(ids):
        raise ValueError("points_to_visit_out_of_range")

    pick = random.sample(ids, team.points_to_visit)
    random.shuffle(pick)
    return pick


async def persist_route(team: Team, route: list[UUID]) -> None:
    team.route = [str(x) for x in route]
    team.current_index = 0
    team.play_status = "playing"
    await team.save()

    await TeamStep.filter(team_id=team.id).delete()
    for position, checkpoint_id in enumerate(route):
        await TeamStep.create(
            team_id=team.id,
            checkpoint_id=checkpoint_id,
            position=position,
        )
