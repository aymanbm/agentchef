import base64

from langchain_core.messages import HumanMessage
from langchain_google_genai import ChatGoogleGenerativeAI

from app.config import settings
from app.services.gemini_service import _content_to_text


async def transcribe_audio(audio_bytes: bytes, mime_type: str) -> str | None:
    if not settings.gemini_api_key:
        return None

    model_names = [
        name
        for name in (settings.gemini_transcribe_model, settings.gemini_model)
        if name
    ]
    model_names = list(dict.fromkeys(model_names))
    if not model_names:
        return None

    prompt = (
        "Transcribe this cooking voice message exactly as spoken. "
        "The speaker may use Moroccan Darija, Arabic, French, or a mix. "
        "Preserve the speaker's meaning and language. Do not answer the message, "
        "do not translate it, and return only the transcription text."
    )
    audio_data = base64.b64encode(audio_bytes).decode("ascii")
    message = HumanMessage(
        content=[
            {"type": "text", "text": prompt},
            {"type": "media", "data": audio_data, "mime_type": mime_type},
        ]
    )
    last_error: Exception | None = None
    for model_name in model_names:
        try:
            model = ChatGoogleGenerativeAI(
                model=model_name,
                google_api_key=settings.gemini_api_key,
                temperature=0,
            )
            result = await model.ainvoke([message])
            transcript = _content_to_text(result.content)
            if transcript:
                return transcript
        except Exception as exc:
            last_error = exc

    if last_error:
        raise last_error
    return None
