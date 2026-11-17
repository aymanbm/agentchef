from pydantic import BaseModel, Field


class HistorySession(BaseModel):
    id: str
    created_at: str
    updated_at: str
    stage: str | None = None
    title: str | None = None


class HistoryMessage(BaseModel):
    role: str
    text: str
    source: str | None = None
    created_at: str


class HistoryResponse(BaseModel):
    sessions: list[HistorySession] = Field(default_factory=list)
