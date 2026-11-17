import { useRef, useState } from 'react';
import { transcribeVoice } from '../services/api';

const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
const SILENCE_MS = 1200;
const SPEECH_THRESHOLD = 0.02;

export function useVoiceAssistant(onTranscript, onError) {
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const voiceEnabledRef = useRef(false);
  const processing = useRef(false);
  const stopPending = useRef(false);
  const starting = useRef(false);
  const transcriptionAbort = useRef(null);
  const recorder = useRef(null);
  const stream = useRef(null);
  const chunks = useRef([]);
  const silenceTimer = useRef(null);
  const animationFrame = useRef(null);
  const audioContext = useRef(null);
  const onTranscriptRef = useRef(onTranscript);
  const onErrorRef = useRef(onError);

  onTranscriptRef.current = onTranscript;
  onErrorRef.current = onError;

  function setVoiceActive(active) {
    voiceEnabledRef.current = active;
    setVoiceEnabled(active);
  }

  function clearSilenceMonitor() {
    if (silenceTimer.current) clearTimeout(silenceTimer.current);
    if (animationFrame.current) cancelAnimationFrame(animationFrame.current);
    silenceTimer.current = null;
    animationFrame.current = null;
    audioContext.current?.close().catch(() => {});
    audioContext.current = null;
  }

  function monitorSilence() {
    if (!stream.current || !recorder.current || recorder.current.state !== 'recording') return;
    const context = audioContext.current;
    const analyser = context?.analyser;
    if (!analyser) return;
    const samples = new Uint8Array(analyser.fftSize);
    let heardSpeech = false;

    const check = () => {
      if (!recorder.current || recorder.current.state !== 'recording') return;
      analyser.getByteTimeDomainData(samples);
      const rms = Math.sqrt(samples.reduce((sum, sample) => {
        const normalized = (sample - 128) / 128;
        return sum + normalized * normalized;
      }, 0) / samples.length);
      if (rms > SPEECH_THRESHOLD) {
        heardSpeech = true;
        if (silenceTimer.current) clearTimeout(silenceTimer.current);
        silenceTimer.current = null;
      } else if (heardSpeech && !silenceTimer.current) {
        silenceTimer.current = setTimeout(() => stopRecording(false), SILENCE_MS);
      }
      animationFrame.current = requestAnimationFrame(check);
    };
    check();
  }

  async function stopRecording() {
    clearSilenceMonitor();
    if (!recorder.current || recorder.current.state === 'inactive') {
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
      setListening(false);
      return;
    }
    stopPending.current = true;
    recorder.current.stop();
    setListening(false);
  }

  async function startRecording() {
    if (recorder.current?.state === 'recording' || processing.current || stopPending.current || starting.current) return false;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      onErrorRef.current?.('المتصفح ما كيدعمش التسجيل الصوتي. استعمل الكتابة من فضلك.');
      return false;
    }

    starting.current = true;
    try {
      const activeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!voiceEnabledRef.current) {
        activeStream.getTracks().forEach((track) => track.stop());
        return false;
      }
      stream.current = activeStream;
      const mimeType = MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) || '';
      recorder.current = mimeType ? new MediaRecorder(activeStream, { mimeType }) : new MediaRecorder(activeStream);
      chunks.current = [];
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error('Audio monitoring is not supported');
      const context = new AudioContextClass();
      const source = context.createMediaStreamSource(activeStream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      context.analyser = analyser;
      audioContext.current = context;
      const currentRecorder = recorder.current;
      recorder.current.ondataavailable = (event) => event.data.size && chunks.current.push(event.data);
      recorder.current.onstop = async () => {
        const audioBlob = new Blob(chunks.current, { type: currentRecorder.mimeType || mimeType || 'audio/webm' });
        activeStream.getTracks().forEach((track) => track.stop());
        if (stream.current === activeStream) stream.current = null;
        stopPending.current = false;
        if (!voiceEnabledRef.current) return;
        if (!audioBlob.size) {
          startRecording();
          return;
        }

        processing.current = true;
        setTranscribing(true);
        const abortController = new AbortController();
        transcriptionAbort.current = abortController;
        try {
          const data = await transcribeVoice(audioBlob, abortController.signal);
          if (voiceEnabledRef.current && data.transcript?.trim()) {
            transcriptionAbort.current = null;
            await onTranscriptRef.current?.(data.transcript.trim());
          }
        } catch (error) {
          if (error.name !== 'AbortError' && voiceEnabledRef.current) {
            onErrorRef.current?.(error.message || 'ما قدرناش نفهمو التسجيل الصوتي.');
          }
        } finally {
          if (transcriptionAbort.current === abortController) transcriptionAbort.current = null;
          processing.current = false;
          setTranscribing(false);
          if (voiceEnabledRef.current) startRecording();
        }
      };
      recorder.current.start();
      setListening(true);
      monitorSilence();
      return true;
    } catch {
      clearSilenceMonitor();
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
      setListening(false);
      setVoiceActive(false);
      onErrorRef.current?.('خاصك تسمح بالميكروفون باش نهضرو بالصوت.');
      return false;
    } finally {
      starting.current = false;
    }
  }

  async function startContinuous() {
    setVoiceActive(true);
    return startRecording();
  }

  async function stopContinuous() {
    setVoiceActive(false);
    transcriptionAbort.current?.abort();
    return stopRecording();
  }

  async function toggleVoice() {
    if (voiceEnabledRef.current) return stopContinuous();
    return startContinuous();
  }

  return { voiceEnabled, listening, transcribing, toggleVoice, startContinuous, stopContinuous };
}
