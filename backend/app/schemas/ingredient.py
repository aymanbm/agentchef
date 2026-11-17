from pydantic import BaseModel, Field


class DetectedIngredient(BaseModel):
    name: str
    quantity: str | None = None
    unit: str | None = None
    confidence: float | None = Field(default=None, ge=0, le=1)
    note: str | None = None


class IngredientDetection(BaseModel):
    ingredients: list[DetectedIngredient]
