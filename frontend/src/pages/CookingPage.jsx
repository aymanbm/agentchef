import { useEffect, useRef, useState } from 'react';
import { ChefHat, Flame, RotateCcw, Sparkles, Timer, Volume2 } from 'lucide-react';
import { analyzeIngredients, approveIngredients, askCookingAssistant, completeStep, createSession, getSession, getSessionMessages, selectRecipe, synthesizeSpeech } from '../services/api';
import { useVoiceAssistant } from '../hooks/useVoiceAssistant';
import { AppShell } from '../components/AppShell';
import { CurrentStep } from '../components/CurrentStep';
import { IngredientInput } from '../components/IngredientInput';
import { IngredientReview } from '../components/IngredientReview';
import { RecipeProgress } from '../components/RecipeProgress';
import { RecipeSelection } from '../components/RecipeSelection';
import { VoiceAssistant } from '../components/VoiceAssistant';

function speakArabic(text, setSpeaking, speechRef) {
  if (!('speechSynthesis' in window) || !text?.trim()) return Promise.resolve(false);
  speechSynthesis.cancel();
  speechSynthesis.getVoices();
  return new Promise((resolve) => {
    const speak = () => {
      const voices = speechSynthesis.getVoices();
      const arabicVoice = voices.find((voice) => voice.lang?.toLowerCase() === 'ar-ma')
        || voices.find((voice) => voice.lang?.toLowerCase().startsWith('ar'));
      if (!arabicVoice) {
        setSpeaking(false);
        resolve(false);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text.trim());
      utterance.voice = arabicVoice;
      utterance.lang = arabicVoice.lang;
      utterance.rate = 0.95;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => { setSpeaking(false); resolve(true); };
      utterance.onerror = () => {
        setSpeaking(false);
        resolve(speechRef.current !== utterance);
      };
      speechRef.current = utterance;
      speechSynthesis.speak(utterance);
      speechSynthesis.resume();
    };
    if (speechSynthesis.getVoices().length) speak();
    else {
      const onVoicesChanged = () => {
        window.clearTimeout(timeout);
        speak();
      };
      const timeout = window.setTimeout(() => {
        speechSynthesis.removeEventListener('voiceschanged', onVoicesChanged);
        resolve(false);
      }, 1200);
      speechSynthesis.addEventListener('voiceschanged', onVoicesChanged, { once: true });
    }
  });
}

function cleanStepMarker(text) {
  return text.replace(/\s*(?:STEP[_ ]INDEX|STEP|الخطوة)\s*[:=#-]\s*\d+/gi, '').trim();
}

export function CookingPage() {
  const [stage, setStage] = useState('input');
  const [sessionId, setSessionId] = useState(null);
  const [image, setImage] = useState(null);
  const [ingredients, setIngredients] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('كنوجدّو الطلب ديالك...');
  const [selecting, setSelecting] = useState(false);
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState('');
  const [timer, setTimer] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([]);
  const timerRef = useRef(null);
  const speechRef = useRef(null);
  const audioRef = useRef(null);
  const steps = selectedRecipe?.instructions || [];

  async function speakReply(text) {
    setSpeaking(true);
    let audioUrl;
    try {
      const blob = await synthesizeSpeech(text);
      audioUrl = URL.createObjectURL(blob);
      audioRef.current?.pause();
      audioRef.current = new Audio(audioUrl);
      await new Promise((resolve, reject) => {
        audioRef.current.onended = resolve;
        audioRef.current.onerror = reject;
        audioRef.current.play().catch(reject);
      });
    } catch {
      if (!await speakArabic(text, setSpeaking, speechRef)) {
        setError('النص وصل، ولكن تعذر تشغيل الصوت. تأكد من خدمة الصوت والباكند.');
      }
    } finally {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setSpeaking(false);
    }
  }
  const notifyHistory = () => window.dispatchEvent(new Event('mise:session-updated'));

  useEffect(() => {
    if ('speechSynthesis' in window) speechSynthesis.getVoices();
  }, []);

  useEffect(() => {
    const replay = (event) => speakReply(event.detail);
    window.addEventListener('mise:speak', replay);
    return () => window.removeEventListener('mise:speak', replay);
  }, []);

  useEffect(() => {
    if (timer > 0) timerRef.current = setTimeout(() => setTimer(timer - 1), 1000);
    return () => clearTimeout(timerRef.current);
  }, [timer]);

  async function startIngredientReview(nextIngredients) {
    setError('');
    setLoadingText('كنحضّرو لائحة المكونات باش تراجعها...');
    setLoading(true);
    try {
      const data = await createSession(nextIngredients);
      setSessionId(data.session_id);
      setIngredients(nextIngredients);
      notifyHistory();
      setStage('review');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function analyzePhoto() {
    if (!image || loading) return;
    setError('');
    setLoadingText('كنحللو الصورة ونستخرجو المكونات...');
    setLoading(true);
    try {
      const data = await analyzeIngredients(image);
      await startIngredientReview(data.ingredients);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  function continueWithText(manualText) {
    const next = manualText.split(/[,،\n]/).map((name) => ({ name: name.trim(), quantity: '', unit: '', confidence: null, note: 'دخلتيه بيدك' })).filter((item) => item.name);
    if (next.length) startIngredientReview(next);
  }

  async function confirmIngredients() {
    if (!sessionId || loading) return;
    setError('');
    setLoadingText('كنقلبو فـ الويب وكنحضّرو الوصفات...');
    setLoading(true);
    try {
      const data = await approveIngredients(sessionId, ingredients);
      setRecipes(data.recipes || []);
      setStage('selection');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function chooseRecipe(recipeId) {
    if (!sessionId || selecting) return;
    setSelecting(true);
    setLoadingText('كنوجدّو مراحل الطبخ ديال هاد الوصفة...');
    setError('');
    try {
      const data = await selectRecipe(sessionId, recipeId);
      setSelectedRecipe(data.selected_recipe);
      setStep(data.current_step_index || 0);
      notifyHistory();
      setStage('cooking');
      setMessages([{ from: 'assistant', text: `اختاريتي: ${data.selected_recipe.name}. نبدأو بالمرحلة الأولى.` }]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSelecting(false);
    }
  }

  async function ask(text = message) {
    const clean = text.trim();
    if (!clean || sending || !sessionId || !selectedRecipe) return;
    const resumeVoice = listening;
    if (resumeVoice) await stopContinuous();
    setSending(true);
    setMessages((items) => [...items, { from: 'user', text: clean }]);
    setMessage('');
    try {
      const data = await askCookingAssistant(sessionId, clean);
      if (Number.isInteger(data.current_step_index)) setStep(data.current_step_index);
      const reply = cleanStepMarker(data.reply);
      setMessages((items) => [...items, { from: 'assistant', text: reply, source: data.source }]);
      await speakReply(reply);
      notifyHistory();
    } catch (requestError) {
      setMessages((items) => [...items, { from: 'assistant', text: requestError.message }]);
    } finally {
      if (resumeVoice) await startContinuous();
      setSending(false);
    }
  }

  async function finishStep() {
    if (!sessionId || loading || !selectedRecipe || step >= steps.length) return;
    setLoading(true);
    try {
      const data = await completeStep(sessionId, step);
      setStep(data.current_step_index);
      notifyHistory();
      if (data.stage === 'completed') setMessages((items) => [...items, { from: 'assistant', text: 'برافو! سالينا جميع المراحل، بالصحة والراحة.' }]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function openSession(id) {
    setError('');
    setLoadingText('كنحمّلو الجلسة والمحادثة المحفوظة...');
    setLoading(true);
    try {
      const data = await getSession(id);
      setSessionId(data.session_id);
      setIngredients(data.validated_ingredients?.length ? data.validated_ingredients : data.detected_ingredients || []);
      setRecipes(data.recipes || []);
      setSelectedRecipe(data.selected_recipe || null);
      setStep(data.current_step_index || 0);
      const savedMessages = await getSessionMessages(id);
      setMessages(savedMessages.map((item) => ({ from: item.role, text: item.role === 'assistant' ? cleanStepMarker(item.text) : item.text, source: item.source })));
      setStage(data.stage === 'cooking' || data.stage === 'completed' ? 'cooking' : data.stage === 'recipe_selection' ? 'selection' : 'review');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  function resetSession() {
    speechSynthesis?.cancel();
    setSpeaking(false);
    setStage('input');
    setSessionId(null);
    setImage(null);
    setIngredients([]);
    setRecipes([]);
    setSelectedRecipe(null);
    setStep(0);
    setTimer(0);
    setMessage('');
    setMessages([]);
    setError('');
  }

  function onDeleteHistorySession(deletedSessionId) {
    if (sessionId === deletedSessionId) resetSession();
    window.dispatchEvent(new Event('mise:session-updated'));
  }

  const { voiceEnabled, listening, transcribing, toggleVoice, startContinuous, stopContinuous } = useVoiceAssistant(
    (transcript) => ask(transcript),
    (voiceError) => setMessages((items) => [...items, { from: 'assistant', text: voiceError }]),
  );
  useEffect(() => {
    if (stage === 'cooking' && selectedRecipe) {
      startContinuous();
      return () => stopContinuous();
    }
    stopContinuous();
  }, [stage, selectedRecipe]);
  const stopSpeaking = () => { speechSynthesis?.cancel(); audioRef.current?.pause(); setSpeaking(false); speechRef.current = null; };
  const header = <header className="topbar"><div className="status"><span className="status-dot" /> {stage === 'cooking' ? 'جلسة الطبخ خدامة' : 'جلسة جديدة'} <span className="avatar">A</span></div><div className="brand"><span className="brand-mark"><ChefHat size={20} /></span><span>mise<span className="accent">.</span>ai</span></div></header>;
  const shell = (content) => <AppShell onNewSession={resetSession} onSelectSession={openSession} onDeleteSession={onDeleteHistorySession}>{content}{loading && <div className="workflow-overlay" role="status" aria-live="polite"><div className="workflow-modal"><span className="workflow-spinner" /><strong>{loadingText}</strong><small>{loadingText.includes('الويب') ? 'خلي الصفحة مفتوحة، الوكيل كيقارن المصادر وكيجهز الاختيارات' : 'خلي الصفحة مفتوحة، المساعد خدام على الطلب ديالك'}</small></div></div>}</AppShell>;

  if (stage === 'input') return shell(<main className="shell"><header>{header}</header><section className="hero compact-hero"><div><p className="eyebrow"><Sparkles size={14} /> مساعد الطبخ ديالك</p><h1>شنو كاين<br /><em>فالكوزينة؟</em></h1><p className="intro">صيفط صورة أو كتب المكونات ديالك. ما غاديش نستعملو أي وصفة قبل ما نعرفو شنو عندك.</p></div><div className="hero-orbit"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="assistant-orb"><div className="orb-glow" /><Volume2 size={29} /></div><span className="orbit-label">واجد</span></div></section><IngredientInput {...{ image, setImage, analyzing: loading }} onAnalyze={analyzePhoto} onManual={continueWithText} />{error && <p className="error-message">{error}</p>}</main>);

  if (stage === 'review') return shell(<main className="shell"><header>{header}</header><section className="hero compact-hero"><div><p className="eyebrow"><Sparkles size={14} /> تأكيد المكونات</p><h1>واش اللائحة<br /><em>مزيانة؟</em></h1><p className="intro">بدّل، حيد، أو زيد أي مكون قبل ما نقلبو على الوصفات.</p></div></section><div className="back-row"><button type="button" className="stage-back-button" onClick={resetSession}><RotateCcw size={17} /> بدّل المكونات</button></div><IngredientReview ingredients={ingredients} setIngredients={setIngredients} onConfirm={confirmIngredients} />{loading && <p className="workflow-status">كنقلبو فـ الويب وكنحضّرو الوصفات...</p>}{error && <p className="error-message">{error}</p>}</main>);

  if (stage === 'selection') return shell(<main className="shell"><header>{header}</header><section className="hero compact-hero"><div><p className="eyebrow"><Sparkles size={14} /> الوصفات المقترحة</p><h1>اختار الطبق<br /><em>اللي عجبك.</em></h1><p className="intro">هادو 3 اختيارات مبنية على المكونات اللي وافقتي عليهم وعلى البحث فـ الويب.</p></div></section><div className="back-row"><button type="button" className="stage-back-button" onClick={() => setStage('review')}><RotateCcw size={17} /> رجع للمكونات</button></div><RecipeSelection recipes={recipes} onSelect={chooseRecipe} selecting={selecting} />{error && <p className="error-message">{error}</p>}</main>);

  return shell(<main className="shell"><header>{header}</header><section className="hero"><div><p className="eyebrow"><Sparkles size={14} /> المساعد ديالك فالطبخ</p><h1>{selectedRecipe.name}<br /><em>خطوة بخطوة.</em></h1><p className="intro">الوصفة المختارة مبنية على المكونات ديالك. سَوّلني، وأنا نشرح لك أي مرحلة.</p></div><div className="hero-orbit"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="assistant-orb"><div className="orb-glow" /><Volume2 size={29} /></div><span className="orbit-label">{listening ? 'كنسجّل' : transcribing ? 'كنحوّل الصوت' : voiceEnabled ? 'الميكروفون شاعل' : 'الميكروفون موقف'}</span></div></section><section className="workspace"><div className="recipe-panel card"><div className="panel-heading"><div><p className="eyebrow">الوصفة المختارة</p><h2>{selectedRecipe.name}</h2></div><span className="pill"><Flame size={13} /> {selectedRecipe.total_time_minutes} دقيقة</span></div><p className="recipe-copy">{selectedRecipe.description}</p><div className="ingredients">{selectedRecipe.ingredients.map((ingredient) => <span className={ingredient.available ? '' : 'missing'} key={ingredient.name}>{ingredient.name}</span>)}</div><div className="progress-label"><span>التقدم</span><strong>الخطوة {Math.min(step + 1, steps.length)} من {steps.length}</strong></div><div className="progress-bar"><span style={{ width: `${steps.length ? (Math.min(step + 1, steps.length) / steps.length) * 100 : 0}%` }} /></div><RecipeProgress steps={steps} step={step} /></div><div className="assistant-panel"><CurrentStep stepName={steps[step] || 'كملتي الوصفة'} step={step} onDone={finishStep} onTimer={() => setTimer(300)} /><VoiceAssistant {...{ messages, message, setMessage, ask, voiceEnabled, listening, transcribing, speaking, stopSpeaking, sending }} toggleVoice={toggleVoice} /></div></section><footer className="footer"><span><ChefHat size={16} /> خليك مرتاح، أنا نعاونك.</span>{timer > 0 && <span className="timer-live"><Timer size={15} /> باقي {String(Math.floor(timer / 60)).padStart(2, '0')}:{String(timer % 60).padStart(2, '0')}</span>}<span>الصوت اختياري · الكتابة متاحة</span></footer></main>);
}
