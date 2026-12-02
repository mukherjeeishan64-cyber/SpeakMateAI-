import 'dotenv/config';
import {GoogleGenAI, ThinkingLevel, Type} from '@google/genai';
import express, {NextFunction, Request, Response} from 'express';
import {applicationDefault, getApps, initializeApp as initializeAdminApp} from 'firebase-admin/app';
import {getAuth as getAdminAuth} from 'firebase-admin/auth';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {createServer as createViteServer} from 'vite';

const PORT = Number(process.env.PORT || 3000);

// Initialize Firebase Admin solely for verifyIdToken() verification (requires no IAM).
let firebaseConfigProjectId = '';
try {
  const cfgRaw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf-8');
  const parsed = JSON.parse(cfgRaw);
  firebaseConfigProjectId = String(parsed.projectId || '');
} catch {
  // ignore if missing
}

if (getApps().length === 0 && firebaseConfigProjectId) {
  try {
    initializeAdminApp({projectId: firebaseConfigProjectId});
  } catch {
    try {
      initializeAdminApp({credential: applicationDefault(), projectId: firebaseConfigProjectId});
    } catch {
      // ignore if running without ADC
    }
  }
}

function getAiClient(apiVersion?: 'v1beta'): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? {apiVersion} : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeAudioMimeType(rawMime: unknown): string {
  const base = String(rawMime || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (base === 'audio/m4a' || base === 'audio/x-m4a') return 'audio/mp4';
  if (base === 'audio/x-wav' || base === 'audio/wave') return 'audio/wav';
  const allowedMimes = ['audio/webm', 'audio/wav', 'audio/mp3', 'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/aac', 'audio/flac'];
  return allowedMimes.find((m) => base === m || base.startsWith(m)) || 'audio/webm';
}

function isRetryableStatus(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('TIMEOUT')
  );
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label}_TIMEOUT`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

const modelCooldownUntil = new Map<string, number>();

function isModelCoolingDown(model: string): boolean {
  const until = modelCooldownUntil.get(model) || 0;
  return Date.now() < until;
}

function markModelCooldown(model: string, err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    const durationMs = model.includes('tts') ? 60_000 : 25_000;
    modelCooldownUntil.set(model, Date.now() + durationMs);
  } else if (msg.includes('TIMEOUT')) {
    modelCooldownUntil.set(model, Date.now() + 45_000);
  } else if (msg.includes('503') || msg.includes('UNAVAILABLE')) {
    modelCooldownUntil.set(model, Date.now() + 10_000);
  }
}

// Keep request pacing instantaneous on normal calls; cooldown map handles 429/503 retries
async function paceGeminiCall(): Promise<void> {
  return Promise.resolve();
}

function setBoundedCache<K, V>(cache: Map<K, V>, key: K, value: V, maxEntries = 200): void {
  if (cache.size >= maxEntries) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, value);
}

const ttsCache = new Map<string, {audioBase64: string; mimeType: string; voiceName: string}>();
const vocabCache = new Map<string, Record<string, unknown>>();
const grammarCache = new Map<string, Record<string, unknown>>();
const nativeBridgeCache = new Map<string, Record<string, unknown>>();

async function generateTextWithFallback(
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  preferredModel = 'gemini-4-hydrogen',
) {
  const ai = getAiClient('v1beta');
  const baseOrder =
    preferredModel === 'gemini-4-hydrogen'
      ? ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']
      : [preferredModel, 'gemini-4-hydrogen', 'gemini-3.1-flash-lite'];

  // Prefer models not currently on a 429/503/TIMEOUT cooldown; keep all models as fallback
  const ready = baseOrder.filter((m) => !isModelCoolingDown(m));
  const cooling = baseOrder.filter((m) => isModelCoolingDown(m));
  const modelsToTry = ready.length > 0 ? [...ready, ...cooling] : baseOrder;

  const buildConfigForModel = (model: string) => {
    const baseCfg = {...(params.config || {})};
    if (model === 'gemini-3.1-flash-lite') {
      return {...baseCfg, thinkingConfig: {thinkingLevel: ThinkingLevel.MINIMAL}};
    }
    if (model.startsWith('gemini-4')) {
      return {...baseCfg, thinkingConfig: {thinkingLevel: ThinkingLevel.LOW}};
    }
    return baseCfg;
  };

  let lastErr: unknown;
  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    if (ready.length === 0 && i === 0) {
      await new Promise((r) => setTimeout(r, 700));
    }
    try {
      await paceGeminiCall();
      const config = buildConfigForModel(model);
      const timeoutMs = model === 'gemini-3.1-flash-lite' ? 7500 : 9500;
      const result = await withTimeout(
        ai.models.generateContent({
          ...params,
          model,
          config,
        }),
        timeoutMs,
        model,
      );
      modelCooldownUntil.delete(model);
      return result;
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      markModelCooldown(model, err);
      if (isRetryableStatus(err) || msg.includes('404') || msg.includes('400')) {
        if (i < modelsToTry.length - 1) {
          await new Promise((r) => setTimeout(r, 200));
        }
        continue;
      }
      throw err;
    }
  }

  // Final quick retry on primary model for transient 429/503 bursts
  const lastMsg = lastErr instanceof Error ? lastErr.message : String(lastErr || '');
  if (lastMsg.includes('503') || lastMsg.includes('UNAVAILABLE') || lastMsg.includes('429') || lastMsg.includes('RESOURCE_EXHAUSTED')) {
    await new Promise((r) => setTimeout(r, lastMsg.includes('429') ? 1600 : 800));
    const retryModel = modelsToTry[0];
    const retryConfig = buildConfigForModel(retryModel);
    const retryRes = await withTimeout(
      ai.models.generateContent({...params, model: retryModel, config: retryConfig}),
      retryModel === 'gemini-3.1-flash-lite' ? 12000 : 18000,
      retryModel,
    );
    modelCooldownUntil.delete(retryModel);
    return retryRes;
  }
  throw lastErr;
}

async function transcribeAudioBuffer(audioBase64: string, mimeType: string): Promise<string> {
  const cleanMime = sanitizeAudioMimeType(mimeType);
  const aiBeta = getAiClient('v1beta');
  const baseOrder = ['gemini-3.5-transcribe', 'gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  const ready = baseOrder.filter((m) => !isModelCoolingDown(m));
  const cooling = baseOrder.filter((m) => isModelCoolingDown(m));
  const modelsToTry = ready.length > 0 ? [...ready, ...cooling] : baseOrder;
  let lastErr: unknown;

  for (const model of modelsToTry) {
    try {
      const resp = await withTimeout(
        aiBeta.models.generateContent({
          model,
          contents: {
            parts: [
              {inlineData: {mimeType: cleanMime, data: audioBase64}},
              {
                text:
                  'Transcribe the learner speech verbatim. ' +
                  'The learner may speak in English, Bengali (বাংলা), Hindi (हिन्दी), Banglish/Hinglish, or another native language with a South Asian or regional accent. ' +
                  'IMPORTANT: Preserve the exact words spoken without silently fixing English grammar errors. ' +
                  'If silent or noise only, return an empty string.',
              },
            ],
          },
          ...(model === 'gemini-3.1-flash-lite'
            ? {config: {thinkingConfig: {thinkingLevel: ThinkingLevel.MINIMAL}}}
            : model.startsWith('gemini-4')
              ? {config: {thinkingConfig: {thinkingLevel: ThinkingLevel.LOW}}}
              : {}),
        }),
        model === 'gemini-3.1-flash-lite' ? 10000 : 15000,
        model,
      );
      modelCooldownUntil.delete(model);
      const text = (resp.text || '').trim();
      if (text) return text;
      return '';
    } catch (err) {
      lastErr = err;
      markModelCooldown(model, err);
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('404') ||
        msg.includes('NOT_FOUND') ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('TIMEOUT') ||
        msg.includes('400')
      ) {
        continue;
      }
      throw err;
    }
  }
  throw lastErr || new Error('Audio transcription failed.');
}

// Simple sliding-window rate limiter (45 AI calls per 60s per client key)
const rateBuckets = new Map<string, number[]>();
function rateLimitAi(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || 'anon';
  const now = Date.now();
  const windowMs = 60_000;
  const maxReqs = 45;
  const arr = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (arr.length >= maxReqs) {
    res.status(429).json({error: 'Rate limit exceeded. Please wait a few seconds before sending another request.'});
    return;
  }
  arr.push(now);
  rateBuckets.set(key, arr);
  next();
}

async function attachOptionalFirebaseUser(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const idToken = authHeader.slice(7).trim();
    if (idToken && getApps().length > 0) {
      try {
        const decoded = await getAdminAuth().verifyIdToken(idToken);
        (req as Request & {uid?: string}).uid = decoded.uid;
      } catch {
        // invalid or expired token; let rate-limit still protect endpoint
      }
    }
  }
  next();
}

function clampString(raw: unknown, maxLen: number): string {
  return String(raw || '').trim().slice(0, maxLen);
}

function formatAiError(err: unknown): {status: number; message: string} {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('MISSING_GEMINI_API_KEY')) {
    return {
      status: 503,
      message: 'Gemini API key is not configured yet. Please add GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'AI quota reached temporarily. Please wait 15 seconds and try again (or add a billing-enabled Gemini API key in Settings > Secrets).',
    };
  }
  if (msg.includes('503') || msg.includes('UNAVAILABLE')) {
    return {
      status: 503,
      message: 'AI tutor is temporarily busy due to high server demand. Please try again in a few seconds.',
    };
  }
  if (msg.includes('TIMEOUT')) {
    return {
      status: 504,
      message: 'AI tutor took too long to respond. Please try again.',
    };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API key authorization failed. Verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  return {status: 502, message: `AI service error: ${msg.slice(0, 180)}`};
}

function normalizeWordsForComparison(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

const LANGUAGE_DISPLAY_NAMES: Record<string, {name: string; scriptLabel: string}> = {
  ENGLISH: {name: 'English', scriptLabel: 'English'},
  BENGALI: {name: 'Bengali (বাংলা)', scriptLabel: 'natural everyday Bengali (বাংলা) script'},
  HINDI: {name: 'Hindi (हिन्दी)', scriptLabel: 'natural everyday Hindi (हिन्दी / Devanagari) script'},
  URDU: {name: 'Urdu (اردو)', scriptLabel: 'clear Urdu (اردو) script'},
  MARATHI: {name: 'Marathi (मराठी)', scriptLabel: 'natural Marathi (मराठी) script'},
  TAMIL: {name: 'Tamil (தமிழ்)', scriptLabel: 'natural Tamil (தமிழ்) script'},
  TELUGU: {name: 'Telugu (తెలుగు)', scriptLabel: 'natural Telugu (తెలుగు) script'},
  GUJARATI: {name: 'Gujarati (ગુજરાતી)', scriptLabel: 'natural Gujarati (ગુજરાતી) script'},
  PUNJABI: {name: 'Punjabi (ਪੰਜਾਬੀ)', scriptLabel: 'natural Punjabi (ਪੰਜਾਬੀ) script'},
  NEPALI: {name: 'Nepali (नेपाली)', scriptLabel: 'natural Nepali (नेपाली) script'},
  ARABIC: {name: 'Arabic (العربية)', scriptLabel: 'clear Modern Standard Arabic (العربية)'},
  INDONESIAN: {name: 'Indonesian (Bahasa Indonesia)', scriptLabel: 'natural Indonesian'},
  SPANISH: {name: 'Spanish (Español)', scriptLabel: 'natural Spanish'},
  FRENCH: {name: 'French (Français)', scriptLabel: 'natural French'},
};

function getExplainLanguageInfo(code: string): {name: string; scriptLabel: string} {
  return LANGUAGE_DISPLAY_NAMES[code.toUpperCase()] || LANGUAGE_DISPLAY_NAMES.ENGLISH;
}

function buildTutorSystemInstruction(persona: string, level: string, explainLanguage: string): string {
  const personaDirective =
    persona === 'PROFESSIONAL'
      ? 'Role: SpeakMate Professional English Teacher. Polite, structured, formal English with exact rules.'
      : persona === 'PARTNER'
        ? 'Role: SpeakMate Conversation Partner. Warm, natural native friend using everyday contractions.'
        : 'Role: SpeakMate Friendly English Teacher. Patient, encouraging, bilingual-aware spoken English coach.';

  const levelDirective =
    level === 'BEGINNER'
      ? 'Level (BEGINNER): Use short 5-10 word sentences and everyday vocabulary.'
      : level === 'ELEMENTARY'
        ? 'Level (ELEMENTARY): Clear everyday English focusing on tenses, articles, and prepositions.'
        : level === 'INTERMEDIATE'
          ? 'Level (INTERMEDIATE): Natural storytelling, connectors, and polite expressions.'
          : 'Level (ADVANCED): Executive fluency, concise formal phrasing, and vivid vocabulary.';

  const langInfo = getExplainLanguageInfo(explainLanguage);
  const explainDirective =
    explainLanguage === 'ENGLISH'
      ? 'Write "grammarExplanation" in brief simple English.'
      : `You are expertly trained in ${langInfo.name}, Bengali, Banglish, Hindi, Hinglish, Urdu, Marathi, Tamil, Telugu, Gujarati, Punjabi, Nepali, Arabic, Indonesian, Spanish, and French. Write "grammarExplanation" strictly in ${langInfo.scriptLabel} (1-2 crisp sentences, keeping English phrases in English).`;

  const nativeBridgeRule =
    'If the learner uses Bengali/Banglish, Hindi/Hinglish, or any non-English language, understand their intent immediately, set hasMistake=true, put the natural spoken English in "correctedSentence", speak it warmly in "reply" (1-2 short sentences + 1 short question), and explain in "grammarExplanation" with native-script pronunciation.';

  const trainingExamples = [
    'Quick guide:',
    '- "আমি কাল অফিসে যাব" / "Ami kal office jabo" (BENGALI) -> reply: "Great! Say: I will go to the office tomorrow. Will you go early?", hasMistake: true, correctedSentence: "I will go to the office tomorrow.", grammarExplanation: "\'I will go to the office tomorrow\' (উচ্চারণ: আই উইল গো টু দ্য অফিস টুমরো)। ভবিষ্যতের কাজের জন্য \'will\' বসে।"',
    '- "मुझे अंग्रेज़ी सीखना है" / "Mujhe English sikhna hai" (HINDI) -> reply: "Awesome! Say: I want to learn English. What topic do you like?", hasMistake: true, correctedSentence: "I want to learn English.", grammarExplanation: "\'I want to learn English\' (उच्चारण: आई वॉन्ट टू लर्न इंग्लिश)। इच्छा बताने के लिए \'I want to\' लगाएं।"',
  ].join('\n');

  return `${personaDirective}\n${levelDirective}\n${explainDirective}\n${nativeBridgeRule}\n${trainingExamples}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({limit: '12mb'}));

  app.get(['/manifest.webmanifest', '/manifest.json'], (_req, res) => {
    const prodManifest = path.resolve(process.cwd(), 'dist', 'manifest.webmanifest');
    const devManifest = path.resolve(process.cwd(), 'public', 'manifest.webmanifest');
    const filePath = fs.existsSync(prodManifest) ? prodManifest : devManifest;
    if (fs.existsSync(filePath)) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(filePath);
      return;
    }
    res.status(404).json({error: 'Web manifest not found.'});
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'speakmate-ai-backend',
      geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    });
  });

  // 1. AI English Speaking Tutor (Context-aware + bilingual grammar explanation)
  app.post('/api/ai/tutor', attachOptionalFirebaseUser, rateLimitAi, async (req, res) => {
    try {
      const userMessage = clampString(req.body?.message, 1200);
      if (!userMessage) {
        res.status(400).json({error: 'Message text cannot be empty.'});
        return;
      }

      const level = clampString(req.body?.level || 'BEGINNER', 24);
      const explainLanguage = clampString(req.body?.explainLanguage || 'ENGLISH', 24);
      const persona = clampString(req.body?.persona || 'FRIENDLY', 24);
      const scenario = clampString(req.body?.scenario || 'Daily Life English', 80);

      const historyRaw = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];
      const historyLines = historyRaw
        .map((m: Record<string, unknown>) => {
          const role = m?.role === 'assistant' ? 'Tutor' : 'Learner';
          return `${role}: ${clampString(m?.text, 400)}`;
        })
        .join('\n');

      const prompt = [
        `Active Scenario: ${scenario}`,
        `Learner Proficiency Level: ${level}`,
        historyLines ? `Recent Conversation:\n${historyLines}` : 'This is the start of the conversation.',
        `Latest Learner Message: "${userMessage}"`,
        '',
        'Follow these strict fast coaching rules:',
        '1. Accept English, broken English, Bengali, Banglish, Hindi, Hinglish, or any user language seamlessly.',
        '2. In "reply" (1-3 crisp spoken sentences max): react warmly, speak the natural/corrected English sentence aloud so the learner hears it, and end with ONE short scenario follow-up question.',
        '3. If the learner sentence is already natural English, set hasMistake=false, correctedSentence="", praise briefly in grammarExplanation, give 1 natural alternative, and keep the chat moving.',
      ].join('\n');

      const response = await generateTextWithFallback({
        contents: prompt,
        config: {
          systemInstruction: buildTutorSystemInstruction(persona, level, explainLanguage),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {type: Type.STRING},
              hasMistake: {type: Type.BOOLEAN},
              correctedSentence: {type: Type.STRING},
              grammarExplanation: {type: Type.STRING},
              naturalAlternative: {type: Type.STRING},
              suggestedReplies: {type: Type.ARRAY, items: {type: Type.STRING}},
            },
            required: [
              'reply',
              'hasMistake',
              'correctedSentence',
              'grammarExplanation',
              'naturalAlternative',
              'suggestedReplies',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (err) {
      const {status, message} = formatAiError(err);
      res.status(status).json({error: message});
    }
  });

  // 1b. Single-Round-Trip Voice Turn (Audio -> Verbatim Transcript + Tutor Reply + Correction in 1 fast call)
  app.post('/api/ai/voice-turn', attachOptionalFirebaseUser, rateLimitAi, async (req, res) => {
    try {
      const audioBase64 = String(req.body?.audioBase64 || '').trim();
      const mimeType = sanitizeAudioMimeType(req.body?.mimeType || 'audio/webm');
      const fallbackText = clampString(req.body?.fallbackText, 1200);
      if (!audioBase64 && !fallbackText) {
        res.status(400).json({error: 'Audio clip or spoken text is required.'});
        return;
      }

      const level = clampString(req.body?.level || 'BEGINNER', 24);
      const explainLanguage = clampString(req.body?.explainLanguage || 'ENGLISH', 24);
      const persona = clampString(req.body?.persona || 'FRIENDLY', 24);
      const scenario = clampString(req.body?.scenario || 'Daily Life English', 80);

      const historyRaw = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
      const historyLines = historyRaw
        .map((m: Record<string, unknown>) => {
          const role = m?.role === 'assistant' ? 'Tutor' : 'Learner';
          return `${role}: ${clampString(m?.text, 300)}`;
        })
        .join('\n');

      const instructionPrompt = [
        `Active Scenario: ${scenario}`,
        `Learner Proficiency Level: ${level}`,
        historyLines ? `Recent Conversation:\n${historyLines}` : 'This is the start of the conversation.',
        audioBase64
          ? 'First, transcribe the learner audio verbatim into "transcript" (supports English, Bengali, Hindi, Banglish/Hinglish, or any regional accent; keep grammar errors verbatim; return "" if silent).'
          : `Learner spoke: "${fallbackText}"`,
        fallbackText ? `Browser speech hint (use only if audio is unclear): "${fallbackText}"` : '',
        'Reply fast in 1-3 crisp spoken sentences: teach the natural/corrected English sentence aloud (especially if they spoke in their native language) and end with 1 easy follow-up question.',
      ]
        .filter(Boolean)
        .join('\n');

      const parts = audioBase64
        ? [{inlineData: {mimeType, data: audioBase64}}, {text: instructionPrompt}]
        : [{text: instructionPrompt}];

      const response = await generateTextWithFallback({
        contents: {parts},
        config: {
          systemInstruction: buildTutorSystemInstruction(persona, level, explainLanguage),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              transcript: {type: Type.STRING},
              reply: {type: Type.STRING},
              hasMistake: {type: Type.BOOLEAN},
              correctedSentence: {type: Type.STRING},
              grammarExplanation: {type: Type.STRING},
              naturalAlternative: {type: Type.STRING},
              suggestedReplies: {type: Type.ARRAY, items: {type: Type.STRING}},
            },
            required: [
              'transcript',
              'reply',
              'hasMistake',
              'correctedSentence',
              'grammarExplanation',
              'naturalAlternative',
              'suggestedReplies',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      if (!parsed.transcript && fallbackText) parsed.transcript = fallbackText;
      res.json(parsed);
    } catch (err) {
      const {status, message} = formatAiError(err);
      res.status(status).json({error: message});
    }
  });

  // 2. Audio Transcription (Speech-to-Text via v1beta + multi-model audio fallback)
  app.post('/api/ai/transcribe', attachOptionalFirebaseUser, rateLimitAi, async (req, res) => {
    try {
      const audioBase64 = String(req.body?.audioBase64 || '').trim();
      const mimeType = clampString(req.body?.mimeType || 'audio/webm', 60);
      if (!audioBase64 || audioBase64.length > 10_000_000) {
        res.status(400).json({error: 'Valid audio clip is required.'});
        return;
      }

      const text = await transcribeAudioBuffer(audioBase64, mimeType);
      res.json({text});
    } catch (err) {
      const {status, message} = formatAiError(err);
      res.status(status).json({error: message});
    }
  });

  // 3. Natural Male / Female AI Voice (Text-to-Speech via Gemini TTS models on v1beta)
  app.post('/api/ai/tts', attachOptionalFirebaseUser, rateLimitAi, async (req, res) => {
    try {
      const text = clampString(req.body?.text, 800);
      if (!text) {
        res.status(400).json({error: 'Text is required for speech generation.'});
        return;
      }
      const voiceGender = req.body?.voiceGender === 'MALE' ? 'MALE' : 'FEMALE';
      const voiceName = voiceGender === 'MALE' ? 'Charon' : 'Kore';
      const cacheKey = `${voiceName}:${text.toLowerCase()}`;
      const cached = ttsCache.get(cacheKey);
      if (cached) {
        res.json(cached);
        return;
      }

      const ttsModels = ['gemini-3.8-flash-lite-tts', 'gemini-2.5-flash-preview-tts'];
      const readyTts = ttsModels.filter((m) => !isModelCoolingDown(m));
      if (readyTts.length === 0) {
        res.status(429).json({error: 'TTS quota cooling down; using device voice fallback.'});
        return;
      }

      const ai = getAiClient('v1beta');
      let lastErr: unknown = null;
      let inlineData: {data?: string; mimeType?: string} | undefined;

      for (const ttsModel of readyTts) {
        try {
          await paceGeminiCall();
          const response = await withTimeout(
            ai.models.generateContent({
              model: ttsModel,
              contents: [
                {
                  role: 'user',
                  parts: [{text}],
                },
              ],
              config: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {voiceName},
                  },
                },
              },
            }),
            9000,
            ttsModel,
          );
          const candidateData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
          if (candidateData?.data) {
            inlineData = candidateData;
            modelCooldownUntil.delete(ttsModel);
            break;
          }
        } catch (err) {
          lastErr = err;
          markModelCooldown(ttsModel, err);
        }
      }

      const base64Audio = inlineData?.data;
      if (!base64Audio) {
        if (lastErr) {
          const {status, message} = formatAiError(lastErr);
          res.status(status).json({error: message});
          return;
        }
        res.status(502).json({error: 'TTS model did not return audio data.'});
        return;
      }

      const rawMime = String(inlineData?.mimeType || '').toLowerCase();
      let finalMime = 'audio/wav';
      let finalBase64 = base64Audio;
      if (rawMime.includes('mpeg') || rawMime.includes('mp3') || rawMime.includes('ogg')) {
        finalMime = rawMime;
      } else {
        const buf = Buffer.from(base64Audio, 'base64');
        const isWav =
          buf.length >= 12 &&
          buf.toString('ascii', 0, 4) === 'RIFF' &&
          buf.toString('ascii', 8, 12) === 'WAVE';
        if (!isWav) {
          const rateMatch = /rate=(\d+)/i.exec(rawMime);
          const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
          const header = Buffer.alloc(44);
          header.write('RIFF', 0);
          header.writeUInt32LE(36 + buf.length, 4);
          header.write('WAVE', 8);
          header.write('fmt ', 12);
          header.writeUInt32LE(16, 16);
          header.writeUInt16LE(1, 20);
          header.writeUInt16LE(1, 22);
          header.writeUInt32LE(sampleRate, 24);
          header.writeUInt32LE(sampleRate * 2, 28);
          header.writeUInt16LE(2, 32);
          header.writeUInt16LE(16, 34);
          header.write('data', 36);
          header.writeUInt32LE(buf.length, 40);
          finalBase64 = Buffer.concat([header, buf]).toString('base64');
        }
      }

      const payload = {audioBase64: finalBase64, mimeType: finalMime, voiceName};
      setBoundedCache(ttsCache, cacheKey, payload, 120);
      res.json(payload);
    } catch (err) {
      const {status, message} = formatAiError(err);
      res.status(status).json({error: message});
    }
  });

  // 4. Dedicated AI Grammar Checker (Supports typed text OR single-call spoken audio)
  app.post('/api/ai/grammar-check', attachOptionalFirebaseUser, rateLimitAi, async (req, res) => {
    try {
      const sentence = clampString(req.body?.sentence, 800);
      const audioBase64 = String(req.body?.audioBase64 || '').trim();
      const mimeType = sanitizeAudioMimeType(req.body?.mimeType || 'audio/webm');
      const fallbackText = clampString(req.body?.fallbackText, 800);
      const explainLanguage = clampString(req.body?.explainLanguage || 'ENGLISH', 24);
      const effectiveText = sentence || fallbackText;

      if (!effectiveText && !audioBase64) {
        res.status(400).json({error: 'Please enter or speak a sentence to check.'});
        return;
      }

      if (!audioBase64 && effectiveText) {
        const cacheKey = `${explainLanguage}:${effectiveText.toLowerCase()}`;
        const cached = grammarCache.get(cacheKey);
        if (cached) {
          res.json(cached);
          return;
        }
      }

      const langInfo = getExplainLanguageInfo(explainLanguage);
      const explainNote =
        explainLanguage === 'ENGLISH'
          ? 'Write "explanation" in clear, learner-friendly English.'
          : `Write "explanation" strictly in ${langInfo.scriptLabel}, clearly contrasting what was wrong vs. why the correction works, while quoting English phrases in English. If the learner wrote in ${langInfo.name} or Banglish/Hinglish, translate and teach them the natural English version.`;

      const instruction = audioBase64
        ? [
            'Transcribe the learner speech verbatim into "originalSentence" (supports English, Bengali, Hindi, or mixed speech).',
            fallbackText ? `Browser speech hint (use only if audio is unclear): "${fallbackText}"` : '',
            'Then correct or translate into natural English and explain clearly.',
          ]
            .filter(Boolean)
            .join('\n')
        : `Check, correct, and teach this sentence: "${effectiveText}"`;

      const contents = audioBase64
        ? {parts: [{inlineData: {mimeType, data: audioBase64}}, {text: instruction}]}
        : instruction;

      const response = await generateTextWithFallback({
        contents,
        config: {
          systemInstruction:
            `You are SpeakMate AI's Multilingual English Grammar & Translation Coach trained across English, Bengali, Hindi, Urdu, Marathi, Tamil, Telugu, Gujarati, Punjabi, Nepali, Arabic, Indonesian, Spanish, and French. ` +
            `Detect tense mismatches, auxiliaries, articles, prepositions, L1 phrasing, or native-language inputs. ` +
            `${explainNote} Give the exact grammarRule name, 2 naturalAlternatives, and 2 practical additionalExamples.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              originalSentence: {type: Type.STRING},
              correctedSentence: {type: Type.STRING},
              isCorrect: {type: Type.BOOLEAN},
              explanation: {type: Type.STRING},
              grammarRule: {type: Type.STRING},
              naturalAlternatives: {type: Type.ARRAY, items: {type: Type.STRING}},
              additionalExamples: {type: Type.ARRAY, items: {type: Type.STRING}},
            },
            required: [
              'originalSentence',
              'correctedSentence',
              'isCorrect',
              'explanation',
              'grammarRule',
              'naturalAlternatives',
              'additionalExamples',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      if (!parsed.originalSentence && effectiveText) parsed.originalSentence = effectiveText;
      if (parsed.originalSentence) {
        setBoundedCache(grammarCache, `${explainLanguage}:${String(parsed.originalSentence).toLowerCase()}`, parsed, 200);
      }
      res.json(parsed);
    } catch (err) {
      const {status, message} = formatAiError(err);
      res.status(status).json({error: message});
    }
  });

  // 5. Pronunciation Practice Feedback (Single-Call Transcription + Honest Word Comparison + Coaching)
  app.post('/api/ai/pronunciation-feedback', attachOptionalFirebaseUser, rateLimitAi, async (req, res) => {
    try {
      const targetText = clampString(req.body?.targetText, 300);
      if (!targetText) {
        res.status(400).json({error: 'Target practice text is required.'});
        return;
      }

      const fallbackSpokenText = clampString(req.body?.spokenText, 300);
      const audioBase64 = String(req.body?.audioBase64 || '').trim();
      const mimeType = sanitizeAudioMimeType(req.body?.mimeType || 'audio/webm');
      if (!audioBase64 && !fallbackSpokenText) {
        res.status(400).json({error: 'No clear English speech was heard. Hold the mic closer, speak clearly, and tap Stop.'});
        return;
      }

      const explainLanguage = clampString(req.body?.explainLanguage || 'ENGLISH', 24);
      const langInfo = getExplainLanguageInfo(explainLanguage);
      const langRule =
        explainLanguage === 'ENGLISH'
          ? 'Write coachingTip and phoneticFocus in clear English.'
          : `Write coachingTip strictly in ${langInfo.scriptLabel} and phoneticFocus in clear English.`;

      const instruction = [
        `Target English sentence: "${targetText}"`,
        audioBase64
          ? '1. Transcribe the learner audio verbatim in "recognizedText" (if silent/noise only, return "").'
          : `1. Set recognizedText to "${fallbackSpokenText}".`,
        fallbackSpokenText ? `Browser speech hint (use only if audio is unclear): "${fallbackSpokenText}"` : '',
        '2. Provide honest, practical coachingTip and phoneticFocus contrasting recognizedText with targetText without inventing percentage scores.',
      ]
        .filter(Boolean)
        .join('\n');

      const parts = audioBase64
        ? [{inlineData: {mimeType, data: audioBase64}}, {text: instruction}]
        : [{text: instruction}];

      const coachResp = await generateTextWithFallback({
        contents: {parts},
        config: {
          systemInstruction:
            `You are SpeakMate AI's Pronunciation & Phonetics Coach trained for Bengali and Hindi learners of English. ` +
            `Address missed/misheard words and common sound contrasts (/v/ vs /w/, /z/ vs /dʒ/, soft 'th' /θ/ vs /t̪/, final consonants, word stress). ${langRule}`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recognizedText: {type: Type.STRING},
              coachingTip: {type: Type.STRING},
              phoneticFocus: {type: Type.STRING},
            },
            required: ['recognizedText', 'coachingTip', 'phoneticFocus'],
          },
        },
      });

      const coachParsed = JSON.parse((coachResp.text || '{}').trim());
      const recognizedText = clampString(coachParsed.recognizedText || fallbackSpokenText, 300);
      if (!recognizedText) {
        res.status(400).json({error: 'No clear English speech was heard. Hold the mic closer, speak clearly, and tap Stop.'});
        return;
      }

      const targetWords = normalizeWordsForComparison(targetText);
      const spokenSet = new Set(normalizeWordsForComparison(recognizedText));
      const wordBreakdown = targetWords.map((w) => ({
        word: w,
        matched: spokenSet.has(w),
      }));
      const matchedWordCount = wordBreakdown.filter((w) => w.matched).length;

      res.json({
        targetText,
        recognizedText,
        matchedWordCount,
        totalWordCount: targetWords.length,
        wordBreakdown,
        coachingTip: coachParsed.coachingTip || '',
        phoneticFocus: coachParsed.phoneticFocus || '',
      });
    } catch (err) {
      const {status, message} = formatAiError(err);
      res.status(status).json({error: message});
    }
  });

  // 6. Vocabulary Builder AI Word Lookup
  app.post('/api/ai/vocabulary-enrich', attachOptionalFirebaseUser, rateLimitAi, async (req, res) => {
    try {
      const word = clampString(req.body?.word, 60);
      if (!word) {
        res.status(400).json({error: 'Enter an English word to look up.'});
        return;
      }

      const cacheKey = word.toLowerCase();
      const cached = vocabCache.get(cacheKey);
      if (cached) {
        res.json(cached);
        return;
      }

      const response = await generateTextWithFallback({
        contents: `Explain the English word "${word}" for English learners who speak Bengali or Hindi.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              word: {type: Type.STRING},
              phonetic: {type: Type.STRING},
              partOfSpeech: {type: Type.STRING},
              definition: {type: Type.STRING},
              bengaliMeaning: {type: Type.STRING},
              hindiMeaning: {type: Type.STRING},
              examples: {type: Type.ARRAY, items: {type: Type.STRING}},
              synonyms: {type: Type.ARRAY, items: {type: Type.STRING}},
              antonyms: {type: Type.ARRAY, items: {type: Type.STRING}},
            },
            required: [
              'word',
              'phonetic',
              'partOfSpeech',
              'definition',
              'bengaliMeaning',
              'hindiMeaning',
              'examples',
              'synonyms',
              'antonyms',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      setBoundedCache(vocabCache, cacheKey, parsed, 300);
      res.json(parsed);
    } catch (err) {
      const {status, message} = formatAiError(err);
      res.status(status).json({error: message});
    }
  });

  // 7. Super-Easy Native-Language-to-English Spoken Bridge (Learn English directly from Bengali, Hindi, Banglish, Hinglish & 14 languages)
  app.post('/api/ai/native-bridge', attachOptionalFirebaseUser, rateLimitAi, async (req, res) => {
    try {
      const text = clampString(req.body?.text, 600);
      const audioBase64 = String(req.body?.audioBase64 || '').trim();
      const mimeType = sanitizeAudioMimeType(req.body?.mimeType || 'audio/webm');
      const fallbackText = clampString(req.body?.fallbackText, 600);
      const nativeLanguage = clampString(req.body?.nativeLanguage || 'BENGALI', 24);
      const effectiveInput = text || fallbackText;

      if (!effectiveInput && !audioBase64) {
        res.status(400).json({error: 'Type or speak what you want to say in English.'});
        return;
      }

      if (!audioBase64 && effectiveInput) {
        const cacheKey = `${nativeLanguage}:${effectiveInput.toLowerCase()}`;
        const cached = nativeBridgeCache.get(cacheKey);
        if (cached) {
          res.json(cached);
          return;
        }
      }

      const langInfo = getExplainLanguageInfo(nativeLanguage);
      const prompt = audioBase64
        ? [
            `The learner recorded speech in ${langInfo.name} (or another language / mixed Banglish/Hinglish).`,
            fallbackText ? `Speech hint: "${fallbackText}"` : '',
            `Understand their meaning and teach them how to say it naturally in spoken English.`,
          ]
            .filter(Boolean)
            .join('\n')
        : `Learner input (could be ${langInfo.name}, Banglish, Hinglish, or broken English): "${effectiveInput}". Teach them how to speak this fluently in English.`;

      const contents = audioBase64
        ? {parts: [{inlineData: {mimeType, data: audioBase64}}, {text: prompt}]}
        : prompt;

      const response = await generateTextWithFallback({
        contents,
        config: {
          systemInstruction: [
            `You are SpeakMate AI's Native-to-English Speaking Bridge Coach, expertly trained in Bengali (বাংলা + Banglish), Hindi (हिन्दी + Hinglish), Urdu, Marathi, Tamil, Telugu, Gujarati, Punjabi, Nepali, Arabic, Indonesian, Spanish, French, and English.`,
            `Target Learner Language: ${langInfo.name}.`,
            `Return crisp JSON teaching the learner how to say their thought in English:`,
            `- detectedLanguage: name of input language detected.`,
            `- naturalEnglish: the natural, polite spoken English sentence they should say.`,
            `- simpleEnglish: a shorter 4-7 word super-easy beginner English alternative.`,
            `- pronunciationGuide: phonetic pronunciation spelled clearly in ${langInfo.scriptLabel} so the learner can read and pronounce every English word accurately.`,
            `- nativeExplanation: 1-2 short, encouraging sentences strictly in ${langInfo.scriptLabel} explaining how this sentence works.`,
            `- wordByWord: 3 to 5 key English words/phrases paired with their meaning in ${langInfo.scriptLabel}.`,
            `- followUpQuestion: 1 short, friendly English conversation question related to their sentence.`,
          ].join('\n'),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedLanguage: {type: Type.STRING},
              naturalEnglish: {type: Type.STRING},
              simpleEnglish: {type: Type.STRING},
              pronunciationGuide: {type: Type.STRING},
              nativeExplanation: {type: Type.STRING},
              wordByWord: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    english: {type: Type.STRING},
                    nativeMeaning: {type: Type.STRING},
                  },
                  required: ['english', 'nativeMeaning'],
                },
              },
              followUpQuestion: {type: Type.STRING},
            },
            required: [
              'detectedLanguage',
              'naturalEnglish',
              'simpleEnglish',
              'pronunciationGuide',
              'nativeExplanation',
              'wordByWord',
              'followUpQuestion',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      if (!audioBase64 && effectiveInput) {
        setBoundedCache(
          nativeBridgeCache,
          `${nativeLanguage}:${effectiveInput.toLowerCase()}`,
          parsed,
          250,
        );
      }
      res.json(parsed);
    } catch (err) {
      const {status, message} = formatAiError(err);
      res.status(status).json({error: message});
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const server = http.createServer(app);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SpeakMate AI Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SpeakMate AI server:', err);
  process.exit(1);
});
