from pydantic import BaseModel, Field


class RecipeIngredient(BaseModel):
    name: str
    quantity: str | None = None
    available: bool = False


class RecipeCandidate(BaseModel):
    id: str
    name: str
    description: str
    total_time_minutes: int = Field(gt=0)
    ingredients: list[RecipeIngredient]
    instructions: list[str]
    source_url: str | None = None


class RecipeSet(BaseModel):
    recipes: list[RecipeCandidate] = Field(min_length=3, max_length=3)
