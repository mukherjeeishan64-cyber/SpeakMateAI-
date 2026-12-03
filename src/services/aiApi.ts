import {auth} from '../firebase.ts';
import {
  ExplainLanguage,
  FluencyXrayResponse,
  GrammarCheckResponse,
  LearningLevel,
  NativeBridgeResponse,
  PronunciationFeedbackResponse,
  TutorKnowledgeMode,
  TutorPersona,
  TutorSpeedMode,
  TutorTurnMessage,
  VocabItem,
  VoiceGender,
} from '../shared/speakmateTypes.ts';

const DEFAULT_REMOTE_API_ORIGIN = 'https://speakmateai-1-wskw.onrender.com';

export function resolveApiUrl(apiPath: string): string {
  if (/^https?:\/\//i.test(apiPath)) return apiPath;
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  if (typeof window === 'undefined') return normalizedPath;

  const envBase = String(import.meta.env.VITE_API_BASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (envBase) return `${envBase}${normalizedPath}`;

  const proto = window.location.protocol;
  const host = window.location.hostname;
  const port = window.location.port;

  // Local bundled Android wrappers (Capacitor, Cordova, file://, appassets) do not host /api/* locally
  const isBundledNativeOrigin =
    proto === 'file:' ||
    proto === 'capacitor:' ||
    proto === 'ionic:' ||
    host === 'appassets.androidplatform.net' ||
    ((host === 'localhost' || host === '127.0.0.1') && !port);

  return isBundledNativeOrigin ? `${DEFAULT_REMOTE_API_ORIGIN}${normalizedPath}` : normalizedPath;
}

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {'Content-Type': 'application/json'};
  const user = auth.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      // continue without token
    }
  }
  return headers;
}

function formatClientFetchError(err: unknown): Error {
  if (err instanceof Error) {
    if (err.name === 'AbortError' || /abort/i.test(err.message)) {
      return new Error(
        'AI server took too long to respond (if hosted on Render free tier, it may be waking up). Please tap Retry in a few seconds.',
      );
    }
    if (/failed to fetch|networkerror|load failed/i.test(err.message)) {
      return new Error(
        'Cannot reach the SpeakMate AI server. Check your mobile internet connection or verify backend URL.',
      );
    }
    return err;
  }
  return new Error(String(err || 'AI request failed.'));
}

async function postJson<T>(
  url: string,
  body: unknown,
  timeoutMs = 30000,
  retryOnBusy = true,
): Promise<T> {
  const resolvedUrl = resolveApiUrl(url);
  const maxAttempts = retryOnBusy ? 2 : 1;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(resolvedUrl, {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json')
        ? await res.json().catch(() => ({}))
        : {};
      if (!res.ok) {
        if (retryOnBusy && attempt === 0 && (res.status === 429 || res.status === 503)) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        const serverErr = (data as {error?: string}).error;
        if (serverErr) throw new Error(String(serverErr));
        if (res.status === 404) {
          throw new Error(
            'AI API endpoint returned 404. Make sure the Android app points to the live Node server URL rather than static HTML.',
          );
        }
        throw new Error(`AI server error (${res.status}). Please try again.`);
      }
      if (!contentType.includes('application/json')) {
        throw new Error('Unexpected non-JSON response from AI server. Verify the backend server is running.');
      }
      return data as T;
    } catch (err) {
      if (retryOnBusy && attempt === 0 && err instanceof Error && err.name === 'AbortError') {
        continue;
      }
      throw formatClientFetchError(err);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Request failed after retry.');
}

export interface TutorApiReply {
  reply: string;
  hasMistake: boolean;
  correctedSentence: string;
  grammarExplanation: string;
  naturalAlternative: string;
  idiomTip?: string;
  pronunciationTip?: string;
  suggestedReplies: string[];
}

export interface VoiceTurnReply extends TutorApiReply {
  transcript: string;
}

export function askAiTutor(params: {
  message: string;
  history: TutorTurnMessage[];
  level: LearningLevel;
  explainLanguage: ExplainLanguage;
  persona: TutorPersona;
  scenario: string;
  speedMode?: TutorSpeedMode;
  knowledgeMode?: TutorKnowledgeMode;
}): Promise<TutorApiReply> {
  return postJson<TutorApiReply>('/api/ai/tutor', params, params.speedMode === 'FAST' ? 28000 : 38000);
}

export async function streamAiTutor(params: {
  message: string;
  history: TutorTurnMessage[];
  level: LearningLevel;
  explainLanguage: ExplainLanguage;
  persona: TutorPersona;
  scenario: string;
  speedMode?: TutorSpeedMode;
  knowledgeMode?: TutorKnowledgeMode;
  onPartialReply?: (partialText: string) => void;
}): Promise<TutorApiReply> {
  const {onPartialReply, ...bodyPayload} = params;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.speedMode === 'FAST' ? 28000 : 38000);
  try {
    const res = await fetch(resolveApiUrl('/api/ai/tutor-stream'), {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(bodyPayload),
      signal: controller.signal,
    });
    if (!res.ok || !res.body) {
      if (!res.ok && (res.status === 403 || res.status === 429 || res.status === 503)) {
        const errData = (await res.json().catch(() => ({}))) as {error?: string};
        if (errData.error) throw new Error(errData.error);
      }
      return askAiTutor(bodyPayload);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finalPayload: TutorApiReply | null = null;
    let streamError: string | null = null;

    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, {stream: true});
      const events = buffer.split('\n\n');
      buffer = events.pop() || '';
      for (const rawEvent of events) {
        const line = rawEvent
          .split('\n')
          .find((l) => l.startsWith('data:'));
        if (!line) continue;
        try {
          const parsed = JSON.parse(line.slice(5).trim()) as {
            type?: string;
            text?: string;
            payload?: TutorApiReply;
            error?: string;
          };
          if (parsed.type === 'partial_reply' && parsed.text) {
            onPartialReply?.(parsed.text);
          } else if (parsed.type === 'done' && parsed.payload) {
            finalPayload = parsed.payload;
          } else if (parsed.type === 'error' && parsed.error) {
            streamError = parsed.error;
          }
        } catch {
          // ignore malformed chunk
        }
      }
    }

    if (finalPayload) return finalPayload;
    if (streamError) throw new Error(streamError);
    return askAiTutor(bodyPayload);
  } catch (err) {
    // Only fall back to non-streaming /api/ai/tutor if streaming transport failed (e.g. Android WebView stream issue), never mask config/quota errors
    const msg = err instanceof Error ? err.message : '';
    if (
      msg.includes('GEMINI_API_KEY') ||
      msg.includes('quota') ||
      msg.includes('authorization failed') ||
      msg.includes('404')
    ) {
      throw err;
    }
    try {
      return await askAiTutor(bodyPayload);
    } catch (fallbackErr) {
      throw formatClientFetchError(fallbackErr);
    }
  } finally {
    clearTimeout(timer);
  }
}

export function askAiVoiceTurn(params: {
  audioBase64?: string;
  mimeType?: string;
  fallbackText?: string;
  history: TutorTurnMessage[];
  level: LearningLevel;
  explainLanguage: ExplainLanguage;
  persona: TutorPersona;
  scenario: string;
  speedMode?: TutorSpeedMode;
  knowledgeMode?: TutorKnowledgeMode;
}): Promise<VoiceTurnReply> {
  return postJson<VoiceTurnReply>('/api/ai/voice-turn', params, 36000);
}

export function transcribeAudioClip(audioBase64: string, mimeType: string): Promise<{text: string}> {
  return postJson<{text: string}>('/api/ai/transcribe', {audioBase64, mimeType}, 30000);
}

export function synthesizeTutorSpeech(params: {
  text: string;
  voiceGender: VoiceGender;
  persona: TutorPersona;
}): Promise<{audioBase64: string; mimeType: string; voiceName: string}> {
  return postJson('/api/ai/tts', params, 8000, false);
}

export function checkGrammarWithAi(params: {
  sentence?: string;
  audioBase64?: string;
  mimeType?: string;
  fallbackText?: string;
  explainLanguage: ExplainLanguage;
}): Promise<GrammarCheckResponse> {
  return postJson<GrammarCheckResponse>('/api/ai/grammar-check', params, 30000);
}

export function analyzePronunciationWithAi(params: {
  targetText: string;
  spokenText?: string;
  audioBase64?: string;
  mimeType?: string;
  explainLanguage: ExplainLanguage;
}): Promise<PronunciationFeedbackResponse> {
  return postJson<PronunciationFeedbackResponse>('/api/ai/pronunciation-feedback', params, 32000);
}

export function lookupVocabularyWithAi(word: string): Promise<Omit<VocabItem, 'id' | 'level'>> {
  return postJson('/api/ai/vocabulary-enrich', {word}, 24000);
}

export function translateNativeToEnglish(params: {
  text?: string;
  audioBase64?: string;
  mimeType?: string;
  fallbackText?: string;
  nativeLanguage: ExplainLanguage;
}): Promise<NativeBridgeResponse> {
  return postJson<NativeBridgeResponse>('/api/ai/native-bridge', params, 28000);
}

export function analyzeFluencyXray(params: {
  audioBase64?: string;
  mimeType?: string;
  fallbackText?: string;
  durationSec: number;
  explainLanguage: ExplainLanguage;
  topicPrompt: string;
}): Promise<FluencyXrayResponse> {
  return postJson<FluencyXrayResponse>('/api/ai/fluency-xray', params, 38000);
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read audio recording.'));
    reader.readAsDataURL(blob);
  });
}

// Tiny silent 1-sample WAV used to unlock HTML5 Audio playback inside user gestures
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let sharedAudioEl: HTMLAudioElement | null = null;
let sharedAudioUnlocked = false;
let speechSynthUnlocked = false;
let currentUtterance: SpeechSynthesisUtterance | null = null;
let ttsClientCooldownUntil = 0;

function getSharedAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
  }
  return sharedAudioEl;
}

/**
 * Call synchronously inside click/submit handlers so Chrome/Android/iOS allow
 * both HTML5 Audio and Web Speech playback after an async AI fetch finishes.
 */
export function unlockBrowserAudio(): void {
  try {
    const audio = getSharedAudio();
    if (audio && !sharedAudioUnlocked) {
      audio.src = SILENT_WAV_DATA_URI;
      audio.volume = 0.01;
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.volume = 1;
          sharedAudioUnlocked = true;
        }).catch(() => {
          audio.volume = 1;
        });
      }
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const synth = window.speechSynthesis;
      synth.resume();
      if (!speechSynthUnlocked && !synth.speaking && !synth.pending) {
        const primer = new SpeechSynthesisUtterance(' ');
        primer.volume = 0;
        primer.rate = 10;
        primer.lang = 'en-US';
        currentUtterance = primer;
        synth.speak(primer);
        speechSynthUnlocked = true;
      }
    }
  } catch {
    // ignore unlock failures
  }
}

function speakWithBrowserSynthesis(
  text: string,
  voiceGender: VoiceGender,
  speed: number,
  onEnd?: () => void,
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) {
      synth.cancel();
    }
    synth.resume();

    const utter = new SpeechSynthesisUtterance(text);
    // Keep module reference to prevent Chrome GC from dropping speech mid-sentence
    currentUtterance = utter;
    utter.lang = 'en-US';
    utter.volume = 1;
    utter.rate = Math.max(0.75, Math.min(1.5, speed || 1.0));
    utter.pitch = voiceGender === 'MALE' ? 0.85 : 1.08;

    const voices = synth.getVoices();
    if (voices.length > 0) {
      const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
      const localEn = enVoices.filter((v) => v.localService);
      const pool = localEn.length > 0 ? localEn : enVoices;
      if (pool.length > 0) {
        const preferred =
          voiceGender === 'MALE'
            ? pool.find((v) => /male|david|mark|alex|daniel|arjun|rishi/i.test(v.name))
            : pool.find((v) => /female|samantha|victoria|zira|karen|susan|aria|jenny|maya|google us/i.test(v.name));
        utter.voice = preferred || pool[0];
      }
    }

    let finished = false;
    let keepAliveTimer: number | undefined;
    const done = () => {
      if (finished) return;
      finished = true;
      clearTimeout(safetyTimer);
      if (keepAliveTimer !== undefined) clearInterval(keepAliveTimer);
      if (currentUtterance === utter) currentUtterance = null;
      onEnd?.();
    };

    const estMs = Math.max(4500, Math.min(28000, text.length * 100));
    const safetyTimer = window.setTimeout(done, estMs);

    // Prevent Chrome long-utterance pause bug
    keepAliveTimer = window.setInterval(() => {
      if (synth.paused) synth.resume();
    }, 2500);

    utter.onend = done;
    utter.onerror = done;
    synth.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export async function playTutorAudio(params: {
  text: string;
  voiceGender: VoiceGender;
  persona: TutorPersona;
  speed: number;
  preferInstantVoice?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onAudioCreated?: (audio: HTMLAudioElement | null) => void;
}): Promise<void> {
  const {text, voiceGender, persona, speed, preferInstantVoice, onStart, onEnd, onAudioCreated} = params;
  const cleanText = text.trim();
  if (!cleanText) {
    onEnd?.();
    return;
  }
  onStart?.();

  if (preferInstantVoice) {
    if (speakWithBrowserSynthesis(cleanText, voiceGender, speed, onEnd)) {
      return;
    }
  }

  if (Date.now() < ttsClientCooldownUntil) {
    if (!speakWithBrowserSynthesis(cleanText, voiceGender, speed, onEnd)) {
      onEnd?.();
    }
    return;
  }

  try {
    const res = await synthesizeTutorSpeech({text: cleanText, voiceGender, persona});
    const audio = getSharedAudio() || new Audio();
    audio.pause();
    audio.src = `data:${res.mimeType};base64,${res.audioBase64}`;
    audio.volume = 1;
    audio.playbackRate = Math.max(0.75, Math.min(1.5, speed || 1.0));
    onAudioCreated?.(audio);
    audio.onended = () => onEnd?.();
    audio.onerror = () => {
      if (!speakWithBrowserSynthesis(cleanText, voiceGender, speed, onEnd)) {
        onEnd?.();
      }
    };
    await audio.play();
    return;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('quota') || msg.includes('429') || msg.includes('cooling')) {
      ttsClientCooldownUntil = Date.now() + 300_000;
    }
  }

  if (!speakWithBrowserSynthesis(cleanText, voiceGender, speed, onEnd)) {
    onEnd?.();
  }
}
