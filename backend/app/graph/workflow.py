from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import interrupt

from app.graph.state import CookingState
from app.services.recipe_service import generate_recipe_candidates, search_recipe_sources


def review_ingredients(state: CookingState) -> CookingState:
    answer = interrupt({"type": "ingredient_review", "ingredients": state.get("detected_ingredients", [])})
    ingredients = answer.get("ingredients", [])
    if not ingredients:
        raise ValueError("At least one validated ingredient is required")
    return {"validated_ingredients": ingredients, "stage": "recipe_selection"}


def select_recipe(state: CookingState) -> CookingState:
    answer = interrupt({"type": "recipe_selection", "recipes": state.get("recipes", [])})
    recipe_id = answer.get("recipe_id")
    recipe = next((item for item in state.get("recipes", []) if item.get("id") == recipe_id), None)
    if recipe is None:
        raise ValueError("The selected recipe does not exist")
    return {"selected_recipe_id": recipe_id, "selected_recipe": recipe, "stage": "cooking", "current_step_index": 0, "completed_steps": []}


async def search_sources(state: CookingState) -> CookingState:
    import asyncio

    results = await asyncio.to_thread(search_recipe_sources, state.get("validated_ingredients", []))
    return {"search_results": results}


async def generate_recipes(state: CookingState) -> CookingState:
    recipes = await generate_recipe_candidates(state.get("validated_ingredients", []), state.get("search_results", []))
    return {"recipes": recipes, "stage": "recipe_selection"}


def build_workflow():
    graph = StateGraph(CookingState)
    graph.add_node("review_ingredients", review_ingredients)
    graph.add_node("select_recipe", select_recipe)
    graph.add_node("search_sources", search_sources)
    graph.add_node("generate_recipes", generate_recipes)
    graph.add_edge(START, "review_ingredients")
    graph.add_edge("review_ingredients", "search_sources")
    graph.add_edge("search_sources", "generate_recipes")
    graph.add_edge("generate_recipes", "select_recipe")
    graph.add_edge("select_recipe", END)
    return graph.compile(checkpointer=InMemorySaver())

