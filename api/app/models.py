from tortoise import fields
from tortoise.models import Model


class Game(Model):
    id = fields.UUIDField(pk=True)
    title = fields.CharField(max_length=120)
    description = fields.TextField(default="")
    welcome_text = fields.TextField(default="")
    rules_text = fields.TextField(default="")
    status = fields.CharField(max_length=16, default="draft")
    scoring = fields.JSONField()
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)

    checkpoints: fields.ReverseRelation["Checkpoint"]


class Lobby(Model):
    id = fields.UUIDField(pk=True)
    game = fields.ForeignKeyField("models.Game", related_name="lobbies")
    join_code = fields.CharField(max_length=6)
    status = fields.CharField(max_length=16, default="waiting")
    created_at = fields.DatetimeField(auto_now_add=True)
    started_at = fields.DatetimeField(null=True)
    finished_at = fields.DatetimeField(null=True)


class Checkpoint(Model):
    id = fields.UUIDField(pk=True)
    game = fields.ForeignKeyField("models.Game", related_name="checkpoints")
    sort_order = fields.IntField()
    place_name = fields.CharField(max_length=160)
    clue_text = fields.TextField()
    story_text = fields.TextField(default="")
    extra_clue_text = fields.TextField(default="")
    letter_mask = fields.CharField(max_length=200, default="")
    confirm_by = fields.CharField(max_length=16, default="gps")
    reveal_as = fields.CharField(max_length=16, default="route")
    lat = fields.FloatField(default=0.0)
    lng = fields.FloatField(default=0.0)
    radius_m = fields.IntField(default=50)
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)

    tasks: fields.ReverseRelation["CheckpointTask"]


class CheckpointTask(Model):
    id = fields.UUIDField(pk=True)
    checkpoint = fields.ForeignKeyField(
        "models.Checkpoint",
        related_name="tasks",
    )
    order = fields.IntField()
    prompt = fields.TextField()
    task_type = fields.CharField(max_length=32)
    task_config = fields.JSONField()
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)