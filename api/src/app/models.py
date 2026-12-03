from tortoise import fields
from tortoise.models import Model


class Game(Model):
    id = fields.UUIDField(primary_key=True)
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
    id = fields.UUIDField(primary_key=True)
    game = fields.ForeignKeyField("models.Game", related_name="lobbies")
    join_code = fields.CharField(max_length=6)
    status = fields.CharField(max_length=16, default="waiting")
    points_to_visit = fields.IntField(null=True)
    created_at = fields.DatetimeField(auto_now_add=True)
    started_at = fields.DatetimeField(null=True)
    finished_at = fields.DatetimeField(null=True)

    teams: fields.ReverseRelation["Team"]


class Team(Model):
    id = fields.UUIDField(primary_key=True)
    lobby = fields.ForeignKeyField("models.Lobby", related_name="teams")
    team_name = fields.CharField(max_length=24)
    origin = fields.CharField(max_length=16, default="resident")
    points_to_visit = fields.IntField(default=1)
    status = fields.CharField(max_length=16, default="active")
    play_status = fields.CharField(max_length=16, default="lobby")
    route = fields.JSONField(default=list)
    score = fields.IntField(default=0)
    current_index = fields.IntField(default=0)
    last_synced_at = fields.DatetimeField(null=True)
    access_token_hash = fields.CharField(max_length=128, default="")
    joined_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)

    steps: fields.ReverseRelation["TeamStep"]


class TeamStep(Model):
    id = fields.UUIDField(primary_key=True)
    team = fields.ForeignKeyField("models.Team", related_name="steps")
    checkpoint_id = fields.UUIDField()
    position = fields.IntField()
    clues_used = fields.IntField(default=0)
    discovery_confirmed = fields.BooleanField(default=False)
    discovery_points = fields.IntField(default=0)
    tasks_skipped = fields.BooleanField(default=False)
    story_unlocked = fields.BooleanField(default=False)
    updated_at = fields.DatetimeField(auto_now=True)


class UploadedFile(Model):
    id = fields.UUIDField(primary_key=True)
    content_type = fields.CharField(max_length=128)
    storage_name = fields.CharField(max_length=256)
    byte_size = fields.IntField(default=0)
    created_at = fields.DatetimeField(auto_now_add=True)


class Submission(Model):
    id = fields.UUIDField(primary_key=True)
    team = fields.ForeignKeyField("models.Team", related_name="submissions")
    checkpoint_id = fields.UUIDField()
    task_id = fields.UUIDField(null=True)
    kind = fields.CharField(max_length=16, default="task")
    client_submission_id = fields.UUIDField(unique=True)
    captured_at = fields.DatetimeField()
    answer_text = fields.TextField(null=True)
    selected_option_ids = fields.JSONField(null=True)
    matches = fields.JSONField(null=True)
    clue_index = fields.IntField(null=True)
    photo_file_id = fields.UUIDField(null=True)
    photo_content_type = fields.CharField(max_length=128, null=True)
    photo_byte_size = fields.IntField(null=True)
    client_lat = fields.FloatField(default=0.0)
    client_lng = fields.FloatField(default=0.0)
    verification_status = fields.CharField(max_length=16, default="pending")
    points_awarded = fields.IntField(default=0)
    review_note = fields.TextField(default="")
    submitted_at = fields.DatetimeField(auto_now_add=True)
    reviewed_at = fields.DatetimeField(null=True)
    response_data = fields.JSONField(null=True)


class Checkpoint(Model):
    id = fields.UUIDField(primary_key=True)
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
    id = fields.UUIDField(primary_key=True)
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
