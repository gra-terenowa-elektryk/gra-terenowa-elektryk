from fastapi import HTTPException, status

from app.models import CheckpointTask, Team, TeamStep
from app.services.team_play import task_is_closed


async def count_closed_steps(team_id) -> int:
    steps = await TeamStep.filter(team_id=team_id)
    return sum(
        1
        for s in steps
        if s.discovery_confirmed and (s.story_unlocked or s.tasks_skipped)
    )


async def finish_place(team: Team) -> int:
    rows = await Team.filter(lobby_id=team.lobby_id, status="active")
    ranked = []
    for row in rows:
        ranked.append(
            (
                -row.score,
                -(await count_closed_steps(row.id)),
                row.joined_at,
                row.id,
            )
        )
    ranked.sort()
    for index, item in enumerate(ranked, start=1):
        if item[3] == team.id:
            return index
    return len(ranked)


async def assert_finishable(team: Team) -> None:
    steps = await TeamStep.filter(team_id=team.id).order_by("position")
    if (
        not steps
        or len(steps) != len(team.route)
        or [str(step.checkpoint_id) for step in steps] != [str(checkpoint_id) for checkpoint_id in team.route]
        or [step.position for step in steps] != list(range(len(team.route)))
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "outbox_not_acked",
                    "message": "Trasa nie została rozpoczęta.",
                    "details": [],
                }
            },
        )

    details: list[dict] = []
    for step in steps:
        if not step.discovery_confirmed:
            details.append(
                {
                    "field": "checkpoint_id",
                    "message": "Brak potwierdzenia odkrycia.",
                    "code": "discovery",
                    "checkpoint_id": str(step.checkpoint_id),
                }
            )
            continue
        if not (step.story_unlocked or step.tasks_skipped):
            details.append(
                {
                    "field": "checkpoint_id",
                    "message": "Zadania punktu nie są zamknięte.",
                    "code": "tasks",
                    "checkpoint_id": str(step.checkpoint_id),
                }
            )
            continue
        if step.tasks_skipped:
            continue

        tasks = await CheckpointTask.filter(checkpoint_id=step.checkpoint_id)
        for task in tasks:
            if not await task_is_closed(team.id, step.checkpoint_id, task.id):
                details.append(
                    {
                        "field": "checkpoint_id",
                        "message": "Zadanie wymaga zaliczenia.",
                        "code": "tasks",
                        "checkpoint_id": str(step.checkpoint_id),
                        "task_id": str(task.id),
                    }
                )

    if details:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "outbox_not_acked",
                    "message": "Gra nie może zostać zakończona.",
                    "details": details,
                }
            },
        )
