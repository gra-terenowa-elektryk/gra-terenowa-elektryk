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


class ErrorBody(BaseModel):
    code: str
    message: str
    details: list[ErrorDetail] | None = None


class ErrorResponse(BaseModel):
    error: ErrorBody