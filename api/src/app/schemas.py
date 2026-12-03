from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.config import DEFAULT_SCORING


class ScoringSchema(BaseModel):
    discovery_base: int = Field(ge=0, default=DEFAULT_SCORING["discovery_base"])
    task_base: int = Field(ge=0, default=DEFAULT_SCORING["task_base"])
    clue_1_cost: int = Field(ge=0, default=DEFAULT_SCORING["clue_1_cost"])
    clue_2_cost: int = Field(ge=0, default=DEFAULT_SCORING["clue_2_cost"])
    task_skip_cost: int = Field(ge=0, default=DEFAULT_SCORING["task_skip_cost"])


class GameCreate(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=4000)
    welcome_text: str = Field(default="", max_length=8000)
    rules_text: str = Field(default="", max_length=8000)
    scoring: ScoringSchema | None = None

    @field_validator("title")
    @classmethod
    def nonblank_title(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Tytuł nie może składać się z samych spacji.")
        return value.strip()


class GameListItem(BaseModel):
    id: UUID
    title: str
    status: Literal["draft", "published", "archived"]
    checkpoint_count: int
    created_at: datetime
    updated_at: datetime


class GameUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=4000)
    welcome_text: str | None = Field(default=None, max_length=8000)
    rules_text: str | None = Field(default=None, max_length=8000)
    scoring: ScoringSchema | None = None
    fork_if_played: bool = False

    @field_validator("title")
    @classmethod
    def nonblank_title(cls, value: str | None) -> str | None:
        if value is not None and not value.strip():
            raise ValueError("Tytuł nie może składać się z samych spacji.")
        return value.strip() if value is not None else None


class GameSchema(GameListItem):
    description: str
    welcome_text: str
    rules_text: str
    scoring: dict[str, Any]
    has_play_history: bool = False


class GameMutationResponse(BaseModel):
    game_id: UUID
    forked: bool
    game: GameSchema


class CheckpointTaskSchema(BaseModel):
    id: UUID
    order: int
    prompt: str
    task_type: str
    task_config: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class CheckpointSchema(BaseModel):
    id: UUID
    sort_order: int
    place_name: str
    clue_text: str
    story_text: str
    extra_clue_text: str
    letter_mask: str
    confirm_by: Literal["gps", "name", "either"]
    reveal_as: Literal["route", "name"]
    lat: float
    lng: float
    radius_m: int
    created_at: datetime
    updated_at: datetime
    tasks: list[CheckpointTaskSchema]


class GameDetailSchema(GameSchema):
    checkpoints: list[CheckpointSchema]


class CheckpointListResponse(BaseModel):
    data: list[CheckpointSchema]


class CheckpointCreate(BaseModel):
    place_name: str = Field(min_length=1, max_length=160)
    clue_text: str = Field(min_length=1, max_length=4000)
    story_text: str = Field(default="", max_length=8000)
    extra_clue_text: str = Field(default="", max_length=2000)
    letter_mask: str = Field(default="", max_length=200)
    confirm_by: Literal["gps", "name", "either"] = "gps"
    reveal_as: Literal["route", "name"] = "route"
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    radius_m: int = Field(ge=1, le=5000)
    sort_order: int | None = Field(default=None, ge=1)
    fork_if_played: bool = False

    @field_validator("place_name", "clue_text")
    @classmethod
    def nonblank_text(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Wymagana niepusta treść.")
        return value.strip()


class CheckpointTaskCreate(BaseModel):
    prompt: str = Field(min_length=1, max_length=4000)
    task_type: str = Field(min_length=1, max_length=32)
    task_config: dict[str, Any]
    order: int | None = Field(default=None, ge=1)
    fork_if_played: bool = False

    @field_validator("prompt")
    @classmethod
    def nonblank_prompt(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Wymagana treść zadania.")
        return value.strip()


class CheckpointTaskUpdate(BaseModel):
    prompt: str | None = Field(default=None, min_length=1, max_length=4000)
    task_type: str | None = Field(default=None, min_length=1, max_length=32)
    task_config: dict[str, Any] | None = None
    order: int | None = Field(default=None, ge=1)
    fork_if_played: bool = False

    @field_validator("prompt")
    @classmethod
    def nonblank_prompt(cls, value: str | None) -> str | None:
        if value is not None and not value.strip():
            raise ValueError("Wymagana treść zadania.")
        return value.strip() if value is not None else None


class TaskOrderUpdate(BaseModel):
    task_ids: list[UUID] = Field(min_length=1)
    fork_if_played: bool = False


class CheckpointMutationResponse(BaseModel):
    game_id: UUID
    forked: bool
    checkpoint: CheckpointSchema


class CheckpointDeleteResponse(BaseModel):
    game_id: UUID
    forked: bool


class CheckpointTaskMutationResponse(BaseModel):
    game_id: UUID
    forked: bool
    checkpoint_id: UUID
    task: CheckpointTaskSchema


class CheckpointTaskListMutationResponse(BaseModel):
    game_id: UUID
    forked: bool
    checkpoint_id: UUID
    data: list[CheckpointTaskSchema]


class CheckpointTaskDeleteResponse(BaseModel):
    game_id: UUID
    forked: bool
    checkpoint_id: UUID


class CheckpointTaskListResponse(BaseModel):
    data: list[CheckpointTaskSchema]


class CheckpointUpdate(BaseModel):
    place_name: str | None = Field(default=None, min_length=1, max_length=160)
    clue_text: str | None = Field(default=None, min_length=1, max_length=4000)
    story_text: str | None = Field(default=None, max_length=8000)
    extra_clue_text: str | None = Field(default=None, max_length=2000)
    letter_mask: str | None = Field(default=None, max_length=200)
    confirm_by: Literal["gps", "name", "either"] | None = None
    reveal_as: Literal["route", "name"] | None = None
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    radius_m: int | None = Field(default=None, ge=1, le=5000)
    sort_order: int | None = Field(default=None, ge=1)
    fork_if_played: bool = False

    @field_validator("place_name", "clue_text")
    @classmethod
    def nonblank_text(cls, value: str | None) -> str | None:
        if value is not None and not value.strip():
            raise ValueError("Wymagana niepusta treść.")
        return value.strip() if value is not None else None


class PaginationMeta(BaseModel):
    page: int
    per_page: int
    total: int
    total_pages: int


class GameListResponse(BaseModel):
    data: list[GameListItem]
    meta: PaginationMeta


class ErrorDetail(BaseModel):
    field: str
    message: str
    code: str
    checkpoint_id: UUID | None = None
    task_id: UUID | None = None


class ErrorBody(BaseModel):
    code: str
    message: str
    details: list[ErrorDetail] | None = None


class ErrorResponse(BaseModel):
    error: ErrorBody


class LobbySchema(BaseModel):
    id: UUID
    game_id: UUID
    join_code: str
    status: Literal["waiting", "active", "finished"]
    points_to_visit: int | None = None
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None


class LobbyListItem(LobbySchema):
    team_count: int


class LobbyListResponse(BaseModel):
    data: list[LobbyListItem]


class LobbyDetailSchema(LobbySchema):
    team_count: int
    active_team_count: int
    finished_team_count: int
    checkpoint_count: int


class LobbyPointsUpdate(BaseModel):
    points_to_visit: int = Field(ge=1)


class TeamStepSummary(BaseModel):
    position: int
    clues_used: int
    discovery_confirmed: bool
    tasks_skipped: bool
    story_unlocked: bool


class TeamAdminSchema(BaseModel):
    id: UUID
    team_name: str
    origin: Literal["resident", "visitor"]
    points_to_visit: int
    status: Literal["active", "kicked", "blocked"]
    play_status: Literal["lobby", "ready", "playing", "finished"]
    score: int
    current_index: int
    last_synced_at: datetime | None
    joined_at: datetime
    route: list[UUID]
    steps: list[TeamStepSummary]
    current_clues_used: int


class TeamAdminListResponse(BaseModel):
    data: list[TeamAdminSchema]


class SubmissionAdminSchema(BaseModel):
    id: UUID
    team_id: UUID
    team_name: str
    checkpoint_id: UUID
    checkpoint_name: str
    task_id: UUID | None
    task_prompt: str | None
    task_type: str | None
    kind: str
    verification_status: Literal[
        "pending", "accepted", "rejected", "auto_accepted"
    ]
    photo_url: str | None
    photo_content_type: str | None
    points_awarded: int
    review_note: str
    submitted_at: datetime
    reviewed_at: datetime | None
    client_submission_id: UUID
    captured_at: datetime
    answer_text: str | None
    selected_option_ids: list[str] | None
    matches: list[dict[str, str]] | None


class SubmissionListResponse(BaseModel):
    data: list[SubmissionAdminSchema]
    meta: PaginationMeta


class SubmissionReviewAccept(BaseModel):
    points_awarded: int | None = Field(default=None, ge=0)
    review_note: str = Field(default="", max_length=2000)


class SubmissionReviewReject(BaseModel):
    review_note: str = Field(default="", max_length=2000)


class TeamJoin(BaseModel):
    join_code: str = Field(min_length=6, max_length=6)
    team_name: str = Field(min_length=2, max_length=24)
    origin: Literal["resident", "visitor"]
    points_to_visit: int | None = Field(
        default=None,
        ge=1,
        description="Ignorowane. Liczbę punktów ustala organizator na lobby.",
    )

    @field_validator("team_name", mode="before")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        return " ".join(value.split()) if isinstance(value, str) else value

    @field_validator("join_code", mode="before")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        return value.strip().upper() if isinstance(value, str) else value


class TeamPublic(BaseModel):
    id: UUID
    team_name: str
    origin: Literal["resident", "visitor"]
    points_to_visit: int
    status: Literal["active", "kicked", "blocked"]
    play_status: Literal["lobby", "ready", "playing", "finished"]
    score: int
    current_index: int


class LobbyTeamView(BaseModel):
    id: UUID
    status: Literal["waiting", "active", "finished"]
    game_title: str
    welcome_text: str
    rules_text: str


class TeamSessionCreatedData(BaseModel):
    access_token: str
    team: TeamPublic
    lobby: LobbyTeamView


class TeamSessionCreatedResponse(BaseModel):
    data: TeamSessionCreatedData


class TeamSession(BaseModel):
    team: TeamPublic
    lobby: LobbyTeamView
    checkpoint_count: int


class TeamRegistrationPatch(BaseModel):
    origin: Literal["resident", "visitor"] | None = None
    points_to_visit: int | None = Field(default=None, ge=1)


class GamePackTask(BaseModel):
    id: UUID
    order: int
    prompt: str
    task_type: str
    task_config: dict[str, Any]


class GamePackStep(BaseModel):
    position: int
    checkpoint_id: UUID
    place_name: str
    clue_text: str
    story_text: str
    extra_clue_text: str
    letter_mask: str
    confirm_by: Literal["gps", "name", "either"]
    reveal_as: Literal["route", "name"]
    lat: float
    lng: float
    radius_m: int
    clues_used: int
    discovery_confirmed: bool
    discovery_points: int
    tasks_skipped: bool
    story_unlocked: bool
    tasks: list[GamePackTask]
    task_states: list["GamePackTaskState"] = Field(default_factory=list)


class GamePackTaskState(BaseModel):
    task_id: UUID
    verification_status: Literal["pending", "accepted", "rejected", "auto_accepted"]
    points_awarded: int
    review_note: str


class GamePackData(BaseModel):
    team: TeamPublic
    scoring: dict[str, Any]
    steps: list[GamePackStep]


class GamePackResponse(BaseModel):
    data: GamePackData


class LeaderboardEntry(BaseModel):
    team_id: UUID
    team_name: str
    score: int
    closed_steps: int
    joined_at: datetime


class LeaderboardResponse(BaseModel):
    data: list[LeaderboardEntry]


class DiscoverRequest(BaseModel):
    client_submission_id: UUID
    captured_at: datetime
    client_lat: float = Field(ge=-90, le=90, allow_inf_nan=False)
    client_lng: float = Field(ge=-180, le=180, allow_inf_nan=False)
    place_name: str | None = Field(default=None, max_length=160)


class DiscoverResultData(BaseModel):
    submission_id: UUID
    client_submission_id: UUID
    discovery_confirmed: bool
    verification_status: Literal[
        "pending", "accepted", "rejected", "auto_accepted"
    ]
    discovery_points: int
    score: int


class DiscoverResultResponse(BaseModel):
    data: DiscoverResultData


class ClueRequest(BaseModel):
    client_submission_id: UUID
    captured_at: datetime
    clue_index: Literal[1, 2, 3]


class ClueResultData(BaseModel):
    clues_used: int
    points_awarded: int
    score: int
    letter_mask: str | None = None
    lat: float | None = None
    lng: float | None = None
    radius_m: int | None = None
    place_name: str | None = None
    extra_clue_text: str | None = None


class ClueResultResponse(BaseModel):
    data: ClueResultData


class TaskSubmissionJson(BaseModel):
    client_submission_id: UUID
    captured_at: datetime
    client_lat: float = Field(ge=-90, le=90, allow_inf_nan=False)
    client_lng: float = Field(ge=-180, le=180, allow_inf_nan=False)
    answer_text: str | None = Field(default=None, max_length=8000)
    selected_option_ids: list[str] | None = Field(default=None, max_length=12)
    matches: list[dict[str, str]] | None = Field(default=None, max_length=8)


class TaskResultData(BaseModel):
    submission_id: UUID
    client_submission_id: UUID
    verification_status: Literal[
        "pending", "accepted", "rejected", "auto_accepted"
    ]
    points_awarded: int
    score: int
    story_unlocked: bool


class TaskResultResponse(BaseModel):
    data: TaskResultData


class TeamSubmissionItem(BaseModel):
    id: UUID
    kind: str
    checkpoint_id: UUID
    task_id: UUID | None
    client_submission_id: UUID
    verification_status: str
    points_awarded: int
    submitted_at: datetime


class TeamSubmissionListResponse(BaseModel):
    data: list[TeamSubmissionItem]


class SkipTasksRequest(BaseModel):
    client_submission_id: UUID
    captured_at: datetime


class SkipTasksResultData(BaseModel):
    score: int
    tasks_skipped: bool
    story_unlocked: bool
    points_awarded: int


class SkipTasksResultResponse(BaseModel):
    data: SkipTasksResultData


class FinishResultData(BaseModel):
    play_status: Literal["finished"]
    score: int
    place: int
    closed_steps: int


class FinishResultResponse(BaseModel):
    data: FinishResultData
