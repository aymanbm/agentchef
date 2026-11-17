import logging
import re

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import Response

from app.config import settings
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.cooking_assistant import fallback_reply
from app.services.gemini_service import generate_reply
from app.schemas.ingredient import IngredientDetection
from app.schemas.session import (
    IngredientApprovalRequest,
    RecipeSelectionRequest,
    SessionChatRequest,
    SessionCreateRequest,
    SessionSnapshot,
    StepCompletionRequest,
)
from app.schemas.history import HistoryMessage, HistoryResponse
from app.db.database import add_message, get_messages, list_sessions
from app.services.ingredient_service import analyze_image
from app.services.session_service import (
    approve_ingredients,
    advance_to_step,
    complete_cooking_step,
    create_session,
    delete_session,
    get_session,
    select_recipe,
)
from app.services.voice_service import transcribe_audio
from app.schemas.voice import SpeechRequest
from app.services.tts_service import synthesize_speech

router = APIRouter()
logger = logging.getLogger(__name__)
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024
ALLOWED_AUDIO_TYPES = {
    "audio/webm", "audio/ogg", "audio/wav", "audio/x-wav",
    "audio/mp4", "audio/mpeg", "audio/aac", "audio/x-m4a",
}
MAX_AUDIO_BYTES = 10 * 1024 * 1024


def _step_signal(reply: str, step_count: int) -> tuple[str, int | None]:
    match = re.search(r"(?:STEP[_ ]INDEX|STEP|الخطوة)\s*[:=#-]\s*(\d+)", reply, re.IGNORECASE)
    if not match:
        return reply.strip(), None
    step_number = int(match.group(1))
    if not 1 <= step_number <= step_count + 1:
        return re.sub(r"\s*(?:STEP[_ ]INDEX|STEP|الخطوة)\s*[:=#-]\s*\d+", "", reply, flags=re.IGNORECASE).strip(), None
    clean = re.sub(r"\s*(?:STEP[_ ]INDEX|STEP|الخطوة)\s*[:=#-]\s*\d+", "", reply, flags=re.IGNORECASE).strip()
    return clean, step_number


@router.get("/health")
async def health() -> dict[str, str | bool]:
    return {"status": "ok", "gemini_configured": bool(settings.gemini_api_key and settings.gemini_model)}


@router.post("/sessions", response_model=SessionSnapshot)
async def start_session(request: SessionCreateRequest) -> SessionSnapshot:
    return await create_session([item.model_dump() for item in request.ingredients])


@router.get("/sessions/history", response_model=HistoryResponse)
async def session_history() -> HistoryResponse:
    return HistoryResponse(sessions=list_sessions())


@router.delete("/sessions/{session_id}", status_code=204)
async def remove_session(session_id: str) -> Response:
    try:
        delete_session(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="الجلسة ما لقايناش") from exc
    return Response(status_code=204)


@router.get("/sessions/{session_id}", response_model=SessionSnapshot)
async def session_state(session_id: str) -> SessionSnapshot:
    try:
        return get_session(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="الجلسة ما لقايناش") from exc


@router.get("/sessions/{session_id}/messages", response_model=list[HistoryMessage])
async def session_messages(session_id: str) -> list[HistoryMessage]:
    try:
        get_session(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="session not found") from exc
    return [HistoryMessage(**item) for item in get_messages(session_id)]


@router.post("/sessions/{session_id}/ingredients/approve", response_model=SessionSnapshot)
async def approve_session_ingredients(session_id: str, request: IngredientApprovalRequest) -> SessionSnapshot:
    try:
        return await approve_ingredients(session_id, [item.model_dump() for item in request.ingredients])
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="الجلسة ما لقايناش") from exc
    except Exception as exc:
        logger.exception("Recipe workflow failed after ingredient approval: %s", exc)
        raise HTTPException(status_code=502, detail="البحث أو إنشاء الوصفات فشل") from exc


@router.post("/sessions/{session_id}/recipes/select", response_model=SessionSnapshot)
async def choose_session_recipe(session_id: str, request: RecipeSelectionRequest) -> SessionSnapshot:
    try:
        return await select_recipe(session_id, request.recipe_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="الجلسة ما لقايناش") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="هاد الوصفة ما كايناش فهاد الجلسة") from exc


@router.post("/sessions/{session_id}/steps/complete", response_model=SessionSnapshot)
async def finish_session_step(session_id: str, request: StepCompletionRequest) -> SessionSnapshot:
    try:
        return complete_cooking_step(session_id, request.step_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="الجلسة ما لقايناش") from exc
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.post("/sessions/{session_id}/chat", response_model=ChatResponse)
async def session_chat(session_id: str, request: SessionChatRequest) -> ChatResponse:
    try:
        snapshot = get_session(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="الجلسة ما لقايناش") from exc
    recipe = snapshot.selected_recipe
    if snapshot.stage not in {"cooking", "completed"} or not recipe:
        raise HTTPException(status_code=409, detail="اختار وصفة قبل ما تهضر مع المساعد")
    add_message(session_id, "user", request.message)
    instructions = recipe.get("instructions", [])
    index = min(snapshot.current_step_index, max(len(instructions) - 1, 0))
    completed_indexes = set(snapshot.completed_steps)
    completed_instructions = [
        instructions[item_index]
        for item_index in sorted(completed_indexes)
        if 0 <= item_index < len(instructions)
    ]
    chat_request = ChatRequest(
        message=request.message,
        current_step=instructions[index] if instructions else "شرح الوصفة المختارة",
        recipe_name=recipe.get("name", "الوصفة المختارة"),
        recipe_instructions=instructions,
        completed_step_instructions=completed_instructions,
        current_step_index=snapshot.current_step_index,
    )
    reply = await generate_reply(chat_request)
    source = "gemini" if reply else "local_fallback"
    reply = reply or fallback_reply(chat_request)
    clean_reply, step_number = _step_signal(reply, len(instructions))
    if step_number is not None:
        snapshot = advance_to_step(session_id, step_number)
        current_step_index = snapshot.current_step_index
    else:
        current_step_index = snapshot.current_step_index
    add_message(session_id, "assistant", clean_reply, source)
    return ChatResponse(reply=clean_reply, source=source, current_step_index=current_step_index)


@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest) -> ChatResponse:
    reply = await generate_reply(request)
    if reply:
        return ChatResponse(reply=reply, source="gemini")
    return ChatResponse(reply=fallback_reply(request), source="local_fallback")


@router.post("/ingredients/analyze", response_model=IngredientDetection)
async def analyze_ingredients(image: UploadFile = File(...)) -> IngredientDetection:
    if image.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=415, detail="نوع الصورة غير مدعوم")
    content = await image.read(MAX_IMAGE_BYTES + 1)
    if len(content) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="الصورة كبيرة بزاف")
    try:
        result = await analyze_image(content, image.content_type)
    except Exception as exc:
        logger.exception("Gemini image analysis failed: %s", exc)
        raise HTTPException(status_code=502, detail="تحليل الصورة فشل. شوف backend logs للتفاصيل.") from exc
    if result is None:
        raise HTTPException(status_code=503, detail="Gemini غير مهيأ بعد")
    return result


@router.post("/voice/transcribe")
async def transcribe_voice(audio: UploadFile = File(...)) -> dict[str, str]:
    mime_type = (audio.content_type or "").split(";", 1)[0].strip().lower()
    if mime_type not in ALLOWED_AUDIO_TYPES:
        raise HTTPException(status_code=415, detail="صيغة الصوت غير مدعومة")

    content = await audio.read(MAX_AUDIO_BYTES + 1)
    if len(content) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="التسجيل طويل بزاف")

    try:
        transcript = await transcribe_audio(content, mime_type)
    except Exception as exc:
        logger.exception("Gemini voice transcription failed: %s", exc)
        raise HTTPException(status_code=502, detail="ما قدرناش نفهمو التسجيل الصوتي") from exc

    if not transcript:
        raise HTTPException(status_code=503, detail="Gemini ما قدرش يفرّغ التسجيل")
    return {"transcript": transcript}


@router.post("/voice/speak")
async def speak_voice(request: SpeechRequest) -> Response:
    audio_result = await synthesize_speech(request.text)
    if not audio_result:
        raise HTTPException(status_code=503, detail="Gemini TTS غير متاح حاليا")
    audio, media_type = audio_result
    return Response(content=audio, media_type=media_type)
