from langchain_google_genai import ChatGoogleGenerativeAI

from app.config import settings
from app.schemas.chat import ChatRequest


def _content_to_text(content: object) -> str:
    if isinstance(content, str):
        return content.strip()
    if isinstance(content, list):
        parts = []
        for item in content:
            if isinstance(item, dict) and item.get("type") == "text":
                parts.append(str(item.get("text", "")))
            elif hasattr(item, "text"):
                parts.append(str(item.text))
        if parts:
            return "\n".join(parts).strip()
    return str(content).strip()


async def generate_reply(request: ChatRequest) -> str | None:
    if not settings.gemini_api_key or not settings.gemini_model:
        return None
    try:
        model = ChatGoogleGenerativeAI(model=settings.gemini_model, google_api_key=settings.gemini_api_key, temperature=0.2)
        prompt = (
            "You are a careful cooking assistant for Arabic-speaking users, especially Moroccan users. "
            "For Moroccan users, answer primarily in natural Moroccan Darija, not Modern Standard Arabic. "
            "Mirror the user's language when they use French or a language mix. "
            "Answer briefly and safely. "
            "Never advance a step unless the user explicitly confirms completion. "
            "At the end, add exactly STEP_INDEX: N where N is the next active recipe step number (1-based). "
            "Use the next step number only when the user clearly finished the current step; use the current step otherwise. "
            f"Recipe: {request.recipe_name}. Current step: {request.current_step}. "
            f"Current step number: {request.current_step_index + 1}. "
            f"Completed steps: {request.completed_step_instructions}. "
            f"All recipe instructions: {request.recipe_instructions}. User: {request.message}"
        )
        result = await model.ainvoke(prompt)
        return _content_to_text(result.content)
    except Exception:
        return None
