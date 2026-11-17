from app.schemas.chat import ChatRequest


def fallback_reply(request: ChatRequest) -> str:
    lowered = request.message.lower()
    if "timer" in lowered:
        return "نقدر نعاونك فالمؤقت. شعل المؤقت من الزر وبقا تابع المرحلة الحالية."
    if "substitut" in lowered or "replace" in lowered:
        return "يمكن تبدل العشبة بعشبة قريبة فالنكهة، ولكن قوليا شنو المكوّن باش نأكد لك التأثير."
    if "next" in lowered or "done" in lowered or "finished" in lowered:
        return "ما غاديش نتقدم بوحدي. ملي تسالي المرحلة، ضغط على زر ساليت باش نكملو."
    return f"حنا دابا فهاد المرحلة: {request.current_step}. سولني على الكمية، التبديلات، الوقت، أو شنو نديرو من بعد."
