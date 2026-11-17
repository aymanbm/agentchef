import logging

from langchain_google_genai import ChatGoogleGenerativeAI

from app.config import settings

logger = logging.getLogger(__name__)


async def _edge_tts_audio(text: str) -> bytes | None:
    try:
        import edge_tts

        communicate = edge_tts.Communicate(
            text,
            voice=settings.edge_tts_voice,
            rate="-5%",
        )
        chunks: list[bytes] = []
        async for chunk in communicate.stream():
            if chunk.get("type") == "audio":
                chunks.append(chunk["data"])
        return b"".join(chunks) or None
    except Exception as exc:
        logger.exception("Arabic Edge TTS failed: %s", exc)
        return None


async def synthesize_speech(text: str) -> tuple[bytes, str] | None:
    if settings.gemini_api_key and settings.gemini_tts_model:
        try:
            model = ChatGoogleGenerativeAI(
                model=settings.gemini_tts_model,
                google_api_key=settings.gemini_api_key,
                response_modalities=["AUDIO"],
            )
            result = await model.ainvoke(
                f"اقرأ هذا الرد بالعربية المغربية بصوت واضح وهادئ، بدون إضافة أي كلمة: {text}"
            )
            audio = (result.additional_kwargs or {}).get("audio")
            if isinstance(audio, bytes):
                return audio, "audio/wav"
        except Exception as exc:
            logger.exception("Gemini TTS failed: %s", exc)

    edge_audio = await _edge_tts_audio(text)
    return (edge_audio, "audio/mpeg") if edge_audio else None
