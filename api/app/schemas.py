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


class GameSchema(GameListItem):
    description: str
    welcome_text: str
    rules_text: str
    scoring: dict[str, Any]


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