"""Copy the authored game without copying participants or historical results."""

from copy import deepcopy

from app.models import Checkpoint, CheckpointTask, Game


async def duplicate_game(source: Game) -> Game:
    # The calling AtomicRoute owns the transaction. A failed checkpoint/task
    # insert must roll back the new game as well as all previously copied rows.
    duplicate = await Game.create(
        title=f"Kopia: {source.title}"[:120],
        description=source.description,
        welcome_text=source.welcome_text,
        rules_text=source.rules_text,
        status="draft",
        scoring=deepcopy(source.scoring),
    )
    checkpoints = await Checkpoint.filter(game_id=source.id).order_by("sort_order", "id")
    for checkpoint in checkpoints:
        copied_checkpoint = await Checkpoint.create(
            game_id=duplicate.id,
            sort_order=checkpoint.sort_order,
            place_name=checkpoint.place_name,
            clue_text=checkpoint.clue_text,
            story_text=checkpoint.story_text,
            extra_clue_text=checkpoint.extra_clue_text,
            letter_mask=checkpoint.letter_mask,
            confirm_by=checkpoint.confirm_by,
            reveal_as=checkpoint.reveal_as,
            lat=checkpoint.lat,
            lng=checkpoint.lng,
            radius_m=checkpoint.radius_m,
        )
        tasks = await CheckpointTask.filter(checkpoint_id=checkpoint.id).order_by("order", "id")
        for task in tasks:
            await CheckpointTask.create(
                checkpoint_id=copied_checkpoint.id,
                order=task.order,
                prompt=task.prompt,
                task_type=task.task_type,
                task_config=deepcopy(task.task_config),
            )
    return duplicate
