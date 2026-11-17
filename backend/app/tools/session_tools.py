"""Narrow state-changing tools; authoritative cooking state will live here."""


def can_advance_step(current_step: int, requested_step: int) -> bool:
    return requested_step == current_step + 1


def complete_step(state: dict, step_id: int) -> dict:
    current = state.get("current_step_index", 0)
    if step_id != current or step_id in state.get("completed_steps", []):
        raise ValueError("Step is not the active step or was already completed")
    completed = [*state.get("completed_steps", []), step_id]
    return {**state, "completed_steps": completed, "current_step_index": current + 1}
