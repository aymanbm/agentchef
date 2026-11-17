from typing import Any

from pydantic import BaseModel, Field

from app.schemas.ingredient import DetectedIngredient


class SessionCreateRequest(BaseModel):
    ingredients: list[DetectedIngredient] = Field(min_length=1)


class IngredientApprovalRequest(BaseModel):
    ingredients: list[DetectedIngredient] = Field(min_length=1)


class RecipeSelectionRequest(BaseModel):
    recipe_id: str = Field(min_length=1)


class StepCompletionRequest(BaseModel):
    step_id: int = Field(ge=0)


class SessionChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


class SessionSnapshot(BaseModel):
    session_id: str
    stage: str | None = None
    detected_ingredients: list[dict[str, Any]] = Field(default_factory=list)
    validated_ingredients: list[dict[str, Any]] = Field(default_factory=list)
    recipes: list[dict[str, Any]] = Field(default_factory=list)
    selected_recipe: dict[str, Any] | None = None
    current_step_index: int = 0
    completed_steps: list[int] = Field(default_factory=list)
    interrupt: dict[str, Any] | None = None
