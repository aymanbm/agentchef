from typing import Any, Literal

from typing_extensions import TypedDict


class CookingState(TypedDict, total=False):
    stage: Literal["ingredient_review", "recipe_selection", "cooking", "completed"]
    detected_ingredients: list[dict[str, Any]]
    validated_ingredients: list[dict[str, Any]]
    recipes: list[dict[str, Any]]
    search_results: list[dict[str, Any]]
    selected_recipe_id: str | None
    selected_recipe: dict[str, Any]
    current_step_index: int
    completed_steps: list[int]

