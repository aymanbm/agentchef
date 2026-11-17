import { useEffect, useRef } from 'react';
import { LoaderCircle, Mic, MicOff, Send, Square, Volume2 } from 'lucide-react';

export function VoiceAssistant({ messages, message, setMessage, ask, voiceEnabled, listening, toggleVoice, speaking, stopSpeaking, sending, transcribing }) {
  const transcriptRef = useRef(null);
  const voiceLabel = voiceEnabled ? 'وقف الميكروفون مؤقتًا' : 'شغّل الميكروفون';
  const replay = (text) => window.dispatchEvent(new CustomEvent('mise:speak', { detail: text }));

  useEffect(() => {
    const container = transcriptRef.current;
    if (container) container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, [messages, sending, transcribing]);

  return (
    <div className="card conversation" dir="rtl">
      <div className="conversation-head">
        <div><p className="eyebrow">مساعد الطبخ</p><h3>شنو بغيتي تعرف؟</h3></div>
        <div className="voice-controls">
          <button type="button" className={`voice-button ${listening ? 'listening' : ''} ${voiceEnabled ? 'voice-enabled' : ''}`} aria-label={voiceLabel} aria-pressed={voiceEnabled} title={voiceLabel} onClick={toggleVoice}>
            {transcribing && voiceEnabled ? <LoaderCircle className="spin" size={20} /> : voiceEnabled ? <Mic size={20} /> : <MicOff size={20} />}
          </button>
          {speaking && <button className="stop-voice" aria-label="إيقاف صوت المساعد" onClick={stopSpeaking}><Square size={15} /> وقف الصوت</button>}
        </div>
      </div>
      <div className="transcript" ref={transcriptRef}>
        {messages.map((item, index) => (
          <div dir="auto" className={`bubble ${item.from}`} key={`${item.text}-${index}`}>
            {item.text}
            {item.from === 'assistant' && <button className="replay-voice" aria-label="تشغيل الرد صوتيًا" title="تشغيل الرد صوتيًا" onClick={() => replay(item.text)}><Volume2 size={13} /></button>}
            {item.source === 'local_fallback' && <small> الوضع المحلي</small>}
          </div>
        ))}
        {transcribing && <div className="bubble assistant typing"><i /><i /><i /><small> كنحوّل كلامك...</small></div>}
        {sending && <div className="bubble assistant typing"><i /><i /><i /></div>}
      </div>
      <div className="chat-input">
        <input dir="auto" disabled={sending || transcribing} value={message} onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && ask()} placeholder="كتب سؤالك هنا..." />
        <button aria-label="إرسال" disabled={sending || transcribing || !message.trim()} onClick={() => ask()}>{sending ? <LoaderCircle className="spin" size={17} /> : <Send size={17} />}</button>
      </div>
      <div className="voice-hint"><Volume2 size={13} /> {voiceEnabled ? (listening ? 'الميكروفون خدام · كليكي عليه باش توقفو وقت ما بغيتي. التسجيل كيتوقف مؤقتاً بعد السكوت ويرجع من بعد الرد.' : 'الميكروفون شاعل · كنوجد الرد ديالك') : 'الميكروفون موقف · كليكي عليه باش تشعلو، أو جاوب بالكتابة'}</div>
    </div>
  );
}
