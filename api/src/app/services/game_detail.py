from app.models import Checkpoint, CheckpointTask, Game
from app.schemas import CheckpointSchema, CheckpointTaskSchema, GameDetailSchema, GameListItem
from app.services.lobby_guard import game_has_started_route


async def checkpoint_count(game: Game) -> int:
    return await game.checkpoints.all().count()


async def checkpoint_to_schema(cp: Checkpoint) -> CheckpointSchema:
    task_models = await CheckpointTask.filter(checkpoint_id=cp.id).order_by("order")
    tasks = [
        CheckpointTaskSchema(
            id=t.id,
            order=t.order,
            prompt=t.prompt,
            task_type=t.task_type,
            task_config=t.task_config,
            created_at=t.created_at,
            updated_at=t.updated_at,
        )
        for t in task_models
    ]
    return CheckpointSchema(
        id=cp.id,
        sort_order=cp.sort_order,
        place_name=cp.place_name,
        clue_text=cp.clue_text,
        story_text=cp.story_text,
        extra_clue_text=cp.extra_clue_text,
        letter_mask=cp.letter_mask,
        confirm_by=cp.confirm_by,  # type: ignore[arg-type]
        reveal_as=cp.reveal_as,  # type: ignore[arg-type]
        lat=cp.lat,
        lng=cp.lng,
        radius_m=cp.radius_m,
        created_at=cp.created_at,
        updated_at=cp.updated_at,
        tasks=tasks,
    )


async def game_to_detail(game: Game) -> GameDetailSchema:
    count = await checkpoint_count(game)
    has_history = await game_has_started_route(game.id)
    base = GameListItem(
        id=game.id,
        title=game.title,
        status=game.status,  # type: ignore[arg-type]
        checkpoint_count=count,
        created_at=game.created_at,
        updated_at=game.updated_at,
    )
    checkpoint_models = await Checkpoint.filter(game_id=game.id).order_by("sort_order")
    checkpoints = [await checkpoint_to_schema(cp) for cp in checkpoint_models]

    return GameDetailSchema(
        **base.model_dump(),
        description=game.description,
        welcome_text=game.welcome_text,
        rules_text=game.rules_text,
        scoring=game.scoring,
        has_play_history=has_history,
        checkpoints=checkpoints,
    )