from uuid import uuid4

from langgraph.types import Command

from app.graph.state import CookingState
from app.graph.workflow import build_workflow
from app.db.database import delete_session_record, get_snapshot, save_snapshot
from app.schemas.session import SessionSnapshot
from app.tools.session_tools import complete_step


graph = build_workflow()


def _config(session_id: str) -> dict:
    return {"configurable": {"thread_id": session_id}}


def _interrupt_value(result: dict | None) -> dict | None:
    if not result:
        return None
    interrupts = result.get("__interrupt__", ())
    if not interrupts:
        return None
    interrupt = interrupts[0]
    value = getattr(interrupt, "value", interrupt)
    return value if isinstance(value, dict) else {"value": value}


def _values(session_id: str) -> CookingState:
    checkpoint = graph.get_state(_config(session_id))
    if checkpoint is None or not checkpoint.values:
        raise KeyError(session_id)
    return dict(checkpoint.values)


def _values_or_saved(session_id: str) -> CookingState:
    try:
        return _values(session_id)
    except KeyError:
        saved = get_snapshot(session_id)
        if saved is None:
            raise
        return dict(saved)


def _save_values(session_id: str, values: CookingState) -> SessionSnapshot:
    try:
        graph.update_state(_config(session_id), values)
        return _snapshot(session_id)
    except (KeyError, ValueError):
        snapshot = SessionSnapshot(
            session_id=session_id,
            stage=values.get("stage"),
            detected_ingredients=values.get("detected_ingredients", []),
            validated_ingredients=values.get("validated_ingredients", []),
            recipes=values.get("recipes", []),
            selected_recipe=values.get("selected_recipe"),
            current_step_index=values.get("current_step_index", 0),
            completed_steps=values.get("completed_steps", []),
        )
        save_snapshot(snapshot.model_dump())
        return snapshot


def _snapshot(session_id: str, result: dict | None = None) -> SessionSnapshot:
    values = _values(session_id)
    snapshot = SessionSnapshot(
        session_id=session_id,
        stage=values.get("stage"),
        detected_ingredients=values.get("detected_ingredients", []),
        validated_ingredients=values.get("validated_ingredients", []),
        recipes=values.get("recipes", []),
        selected_recipe=values.get("selected_recipe"),
        current_step_index=values.get("current_step_index", 0),
        completed_steps=values.get("completed_steps", []),
        interrupt=_interrupt_value(result),
    )
    save_snapshot(snapshot.model_dump())
    return snapshot


async def create_session(ingredients: list[dict]) -> SessionSnapshot:
    session_id = str(uuid4())
    result = await graph.ainvoke(
        {"stage": "ingredient_review", "detected_ingredients": ingredients},
        config=_config(session_id),
    )
    return _snapshot(session_id, result)


async def approve_ingredients(session_id: str, ingredients: list[dict]) -> SessionSnapshot:
    result = await graph.ainvoke(
        Command(resume={"ingredients": ingredients}),
        config=_config(session_id),
    )
    return _snapshot(session_id, result)


async def select_recipe(session_id: str, recipe_id: str) -> SessionSnapshot:
    result = await graph.ainvoke(
        Command(resume={"recipe_id": recipe_id}),
        config=_config(session_id),
    )
    return _snapshot(session_id, result)


def get_session(session_id: str) -> SessionSnapshot:
    try:
        return _snapshot(session_id)
    except KeyError:
        saved = get_snapshot(session_id)
        if saved is None:
            raise
        return SessionSnapshot(**saved)


def delete_session(session_id: str) -> None:
    if get_snapshot(session_id) is None:
        raise KeyError(session_id)
    graph.checkpointer.delete_thread(session_id)
    delete_session_record(session_id)


def complete_cooking_step(session_id: str, step_id: int) -> SessionSnapshot:
    values = _values_or_saved(session_id)
    recipe = values.get("selected_recipe") or {}
    instructions = recipe.get("instructions", [])
    if values.get("stage") != "cooking":
        raise ValueError("Cooking has not started")
    if step_id >= len(instructions):
        raise ValueError("This cooking step does not exist")
    updated = complete_step(values, step_id)
    if updated.get("current_step_index", 0) >= len(instructions):
        updated["stage"] = "completed"
    return _save_values(session_id, updated)


def advance_to_step(session_id: str, step_number: int) -> SessionSnapshot:
    values = _values_or_saved(session_id)
    recipe = values.get("selected_recipe") or {}
    instructions = recipe.get("instructions", [])
    if values.get("stage") not in {"cooking", "completed"}:
        raise ValueError("Cooking has not started")
    if not instructions or step_number < 1 or step_number > len(instructions) + 1:
        raise ValueError("Invalid step signal")
    target_index = min(step_number - 1, len(instructions))
    current_index = values.get("current_step_index", 0)
    if target_index < current_index:
        return _snapshot(session_id)
    updated = {
        **values,
        "completed_steps": list(range(target_index)),
        "current_step_index": target_index,
        "stage": "completed" if target_index >= len(instructions) else "cooking",
    }
    return _save_values(session_id, updated)
