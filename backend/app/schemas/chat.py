from typing import Literal

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    current_step: str = Field(min_length=1, max_length=500)
    recipe_name: str = Field(min_length=1, max_length=300)
    recipe_instructions: list[str] = Field(default_factory=list, max_length=50)
    completed_step_instructions: list[str] = Field(default_factory=list, max_length=50)
    current_step_index: int = Field(default=0, ge=0)


class ChatResponse(BaseModel):
    reply: str
    source: Literal["gemini", "local_fallback"]
    current_step_index: int | None = None
