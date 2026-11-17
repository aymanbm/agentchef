import base64
import json
import re

from langchain_core.messages import HumanMessage
from langchain_google_genai import ChatGoogleGenerativeAI

from app.config import settings
from app.schemas.ingredient import IngredientDetection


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
        return "\n".join(parts).strip()
    return str(content).strip()


def _parse_detection(content: object) -> IngredientDetection:
    text = _content_to_text(content)
    json_match = re.search(r"\{.*\}", text, re.DOTALL)
    if not json_match:
        raise ValueError("Gemini did not return ingredient JSON")
    return IngredientDetection.model_validate(json.loads(json_match.group(0)))


async def analyze_image(image_bytes: bytes, mime_type: str) -> IngredientDetection | None:
    if not settings.gemini_api_key or not settings.gemini_model:
        return None
    model = ChatGoogleGenerativeAI(
        model=settings.gemini_model,
        google_api_key=settings.gemini_api_key,
        temperature=0,
    )
    prompt = (
        "Identify visible cooking ingredients. Answer in Arabic, with Moroccan-friendly names where natural. "
        "Do not invent exact quantities. Use null when unknown. Mark uncertain items with a note and confidence. "
        'Return only valid JSON matching {"ingredients":[{"name":"...","quantity":null,"unit":null,"confidence":0.0,"note":"..."}]}. '
        "Do not include Markdown fences."
    )
    image_data_url = f"data:{mime_type};base64,{base64.b64encode(image_bytes).decode()}"
    message = HumanMessage(content=[{"type": "text", "text": prompt}, {"type": "image_url", "image_url": {"url": image_data_url}}])
    try:
        structured_model = model.with_structured_output(IngredientDetection)
        return await structured_model.ainvoke([message])
    except Exception:
        raw_result = await model.ainvoke([message])
        return _parse_detection(raw_result.content)
