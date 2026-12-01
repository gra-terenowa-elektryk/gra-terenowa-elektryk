from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field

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


class GameListItem(BaseModel):
    id: UUID
    title: str
    status: Literal["draft", "published"]
    checkpoint_count: int
    created_at: datetime
    updated_at: datetime


class GameUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=4000)
    welcome_text: str | None = Field(default=None, max_length=8000)
    rules_text: str | None = Field(default=None, max_length=8000)
    scoring: ScoringSchema | None = None


class GameSchema(GameListItem):
    description: str
    welcome_text: str
    rules_text: str
    scoring: dict[str, Any]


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


class CheckpointTaskCreate(BaseModel):
    prompt: str = Field(min_length=1, max_length=4000)
    task_type: str = Field(min_length=1, max_length=32)
    task_config: dict[str, Any]
    order: int | None = Field(default=None, ge=1)


class CheckpointTaskUpdate(BaseModel):
    prompt: str | None = Field(default=None, min_length=1, max_length=4000)
    task_type: str | None = Field(default=None, min_length=1, max_length=32)
    task_config: dict[str, Any] | None = None
    order: int | None = Field(default=None, ge=1)


class TaskOrderUpdate(BaseModel):
    task_ids: list[UUID] = Field(min_length=1)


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