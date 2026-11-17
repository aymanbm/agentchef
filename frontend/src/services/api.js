const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8101/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, options);
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail.detail || 'تعذر الاتصال بالخادم');
  }
  return response.json();
}

export function createSession(ingredients) {
  return request('/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ingredients }) });
}

export function listSessions() {
  return request('/sessions/history');
}

export function deleteSession(sessionId) {
  return fetch(`${API_URL}/sessions/${sessionId}`, { method: 'DELETE' }).then(async (response) => {
    if (response.status === 204) return;
    if (response.status === 405) {
      throw new Error('أعد تشغيل خادم الباكند لتفعيل حذف المحادثات');
    }
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail.detail || 'تعذر حذف الجلسة');
  });
}

export function getSession(sessionId) {
  return request(`/sessions/${sessionId}`);
}

export function getSessionMessages(sessionId) {
  return request(`/sessions/${sessionId}/messages`);
}

export function approveIngredients(sessionId, ingredients) {
  return request(`/sessions/${sessionId}/ingredients/approve`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ingredients }) });
}

export function selectRecipe(sessionId, recipeId) {
  return request(`/sessions/${sessionId}/recipes/select`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recipe_id: recipeId }) });
}

export function completeStep(sessionId, stepId) {
  return request(`/sessions/${sessionId}/steps/complete`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step_id: stepId }) });
}

export function askCookingAssistant(sessionId, message) {
  return request(`/sessions/${sessionId}/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message }) });
}

export async function analyzeIngredients(image) {
  const formData = new FormData();
  formData.append('image', image);
  return request('/ingredients/analyze', { method: 'POST', body: formData });
}

export async function transcribeVoice(audioBlob, signal) {
  const formData = new FormData();
  formData.append('audio', audioBlob, 'voice-message.webm');
  return request('/voice/transcribe', { method: 'POST', body: formData, signal });
}

export function synthesizeSpeech(text) {
  return fetch(`${API_URL}/voice/speak`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  }).then(async (response) => {
    if (!response.ok) throw new Error('TTS unavailable');
    return response.blob();
  });
}
