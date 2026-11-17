from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_tavily import TavilySearch

from app.config import settings
from app.schemas.recipe import RecipeSet


def search_recipe_sources(ingredients: list[dict]) -> list[dict]:
    if not settings.tavily_api_key:
        raise RuntimeError("TAVILY_API_KEY is not configured")
    tool = TavilySearch(
        tavily_api_key=settings.tavily_api_key,
        max_results=5,
        topic="general",
        search_depth="basic",
    )
    names = ", ".join(item["name"] for item in ingredients if item.get("name"))
    query = f"Moroccan Arabic recipes using {names}"
    result = tool.invoke({"query": query})
    results = result.get("results", []) if isinstance(result, dict) else []
    return results


async def generate_recipe_candidates(ingredients: list[dict], sources: list[dict]) -> list[dict]:
    if not settings.gemini_api_key or not settings.gemini_model:
        raise RuntimeError("Gemini is not configured")
    model = ChatGoogleGenerativeAI(model=settings.gemini_model, google_api_key=settings.gemini_api_key, temperature=0.2)
    structured_model = model.with_structured_output(RecipeSet)
    source_text = "\n".join(f"- {item.get('title')}: {item.get('url')}\n{item.get('content', '')[:600]}" for item in sources)
    prompt = (
        "Create exactly 3 meaningfully different practical recipe candidates from the validated ingredients. "
        "Use the web sources as inspiration, but make your own recipe. Do not copy blindly. "
        "Write names, descriptions, and instructions in Arabic with natural Moroccan Darija. "
        "Mark available ingredients accurately and clearly identify missing ingredients. Keep source URLs. "
        f"Validated ingredients: {ingredients}\nWeb sources:\n{source_text}"
    )
    result = await structured_model.ainvoke(prompt)
    return [recipe.model_dump() for recipe in result.recipes]
