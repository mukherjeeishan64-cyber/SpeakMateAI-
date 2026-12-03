import {Express, Request, Response} from 'express';
import {getApps} from 'firebase-admin/app';
import type {Auth as AdminAuth} from 'firebase-admin/auth';
import fs from 'fs';
import path from 'path';
import {
  PushSubscription,
  generateVAPIDKeys,
  sendNotification,
  setVapidDetails,
} from 'web-push';

interface StoredScheduleSettings {
  enabled: boolean;
  time: string;
  days: number[];
  customMessage: string;
  streakSaverEnabled: boolean;
  streakSaverTime: string;
  morningSparkEnabled: boolean;
  morningSparkTime: string;
  quietHoursEnabled: boolean;
  quietStart: string;
  quietEnd: string;
  smartPersonalizedCopy: boolean;
  practicedTodayDate: string;
  lastTriggeredDate: string;
  lastMorningDate: string;
  lastStreakSaverDate: string;
  snoozeUntil: number | null;
}

interface StoredLearnerContext {
  displayName?: string;
  streakDays?: number;
  explainLanguage?: string;
  pendingMistakesCount?: number;
  wordOfDay?: {
    word: string;
    phonetic: string;
    bengaliMeaning?: string;
    hindiMeaning?: string;
  };
}

interface PushDeviceRecord {
  subscription: PushSubscription;
  uid?: string;
  timeZone: string;
  tzOffsetMin: number;
  settings: StoredScheduleSettings;
  learner: StoredLearnerContext;
  updatedAt: number;
}

interface WebPushStoreFile {
  vapidPublicKey: string;
  vapidPrivateKey: string;
  subscriptions: Record<string, PushDeviceRecord>;
}

export interface WebPushPayload {
  title: string;
  body: string;
  tag: string;
  category: string;
  tab: string;
  practiceModule?: string;
  actionLabel: string;
}

const STORE_PATH = path.resolve(process.cwd(), 'data', 'web-push-store.json');
const DEFAULT_MESSAGE = 'Time for 5 minutes of English speaking practice with SpeakMate AI!';

let store: WebPushStoreFile | null = null;
let saveQueued = false;

function clampStr(v: unknown, maxLen: number): string {
  return String(v ?? '').trim().slice(0, maxLen);
}

function sanitizeTime(v: unknown, fallback: string): string {
  const s = clampStr(v, 5);
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : fallback;
}

function sanitizeDays(v: unknown): number[] {
  if (!Array.isArray(v)) return [0, 1, 2, 3, 4, 5, 6];
  const filtered = Array.from(
    new Set(v.filter((d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6)),
  ).sort((a, b) => a - b);
  return filtered.length > 0 ? filtered : [0, 1, 2, 3, 4, 5, 6];
}

function ensureStore(): WebPushStoreFile {
  if (store) return store;

  let loaded: Partial<WebPushStoreFile> = {};
  try {
    if (fs.existsSync(STORE_PATH)) {
      loaded = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8')) as Partial<WebPushStoreFile>;
    }
  } catch {
    loaded = {};
  }

  const envPub = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPriv = (process.env.VAPID_PRIVATE_KEY || '').trim();

  let vapidPublicKey = envPub || (typeof loaded.vapidPublicKey === 'string' ? loaded.vapidPublicKey : '');
  let vapidPrivateKey = envPriv || (typeof loaded.vapidPrivateKey === 'string' ? loaded.vapidPrivateKey : '');

  if (!vapidPublicKey || !vapidPrivateKey) {
    const generated = generateVAPIDKeys();
    vapidPublicKey = generated.publicKey;
    vapidPrivateKey = generated.privateKey;
  }

  const subject = (process.env.VAPID_SUBJECT || 'mailto:isngaming039@gmail.com').trim();
  setVapidDetails(subject, vapidPublicKey, vapidPrivateKey);

  store = {
    vapidPublicKey,
    vapidPrivateKey,
    subscriptions: loaded.subscriptions && typeof loaded.subscriptions === 'object' ? loaded.subscriptions : {},
  };
  persistStoreImmediate();
  return store;
}

function persistStoreImmediate(): void {
  if (!store) return;
  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, {recursive: true});
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
  } catch {
    // ignore read-only disk environments gracefully
  }
}

function scheduleStoreSave(): void {
  if (saveQueued) return;
  saveQueued = true;
  setTimeout(() => {
    saveQueued = false;
    persistStoreImmediate();
  }, 800);
}

function isValidSubscription(sub: unknown): sub is PushSubscription {
  if (!sub || typeof sub !== 'object') return false;
  const s = sub as Partial<PushSubscription>;
  if (typeof s.endpoint !== 'string' || !s.endpoint.startsWith('https://') || s.endpoint.length > 1500) {
    return false;
  }
  if (!s.keys || typeof s.keys !== 'object') return false;
  const k = s.keys as Record<string, unknown>;
  return typeof k.p256dh === 'string' && k.p256dh.length > 10 && typeof k.auth === 'string' && k.auth.length > 8;
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function isWithinQuietHours(settings: StoredScheduleSettings, hhmm: string): boolean {
  if (!settings.quietHoursEnabled) return false;
  const nowMin = parseMinutes(hhmm);
  const startMin = parseMinutes(settings.quietStart);
  const endMin = parseMinutes(settings.quietEnd);
  if (startMin === endMin) return false;
  if (startMin < endMin) {
    return nowMin >= startMin && nowMin < endMin;
  }
  return nowMin >= startMin || nowMin < endMin;
}

function getDeviceLocalClock(timeZone: string, tzOffsetMin: number, now: Date = new Date()) {
  if (timeZone) {
    try {
      const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        weekday: 'short',
      });
      const parts = fmt.formatToParts(now);
      const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
      const weekdayMap: Record<string, number> = {
        Sun: 0,
        Mon: 1,
        Tue: 2,
        Wed: 3,
        Thu: 4,
        Fri: 5,
        Sat: 6,
      };
      const yr = get('year');
      const mo = get('month');
      const da = get('day');
      const hr = get('hour').padStart(2, '0');
      const mn = get('minute').padStart(2, '0');
      const dow = weekdayMap[get('weekday')];
      if (yr && mo && da && hr && mn && dow !== undefined) {
        return {
          todayKey: `${yr}-${mo}-${da}`,
          hhmm: `${hr}:${mn}`,
          dayOfWeek: dow,
        };
      }
    } catch {
      // fall back to offset math
    }
  }

  // Fallback using JS getTimezoneOffset (minutes behind UTC)
  const localMs = now.getTime() - tzOffsetMin * 60 * 1000;
  const local = new Date(localMs);
  const yr = local.getUTCFullYear();
  const mo = String(local.getUTCMonth() + 1).padStart(2, '0');
  const da = String(local.getUTCDate()).padStart(2, '0');
  const hr = String(local.getUTCHours()).padStart(2, '0');
  const mn = String(local.getUTCMinutes()).padStart(2, '0');
  return {
    todayKey: `${yr}-${mo}-${da}`,
    hhmm: `${hr}:${mn}`,
    dayOfWeek: local.getUTCDay(),
  };
}

function buildPushPayloadForSlot(
  slot: 'PRIMARY' | 'MORNING_SPARK' | 'STREAK_SAVER',
  record: PushDeviceRecord,
): WebPushPayload {
  const name = clampStr(record.learner.displayName, 40) || 'Learner';
  const streak = Math.max(1, Number(record.learner.streakDays || 1));
  const lang = clampStr(record.learner.explainLanguage, 20) || 'ENGLISH';
  const pendingMistakes = Math.max(0, Number(record.learner.pendingMistakesCount || 0));
  const wotd = record.learner.wordOfDay;
  const custom = clampStr(record.settings.customMessage, 160);
  const hasCustomOverride = Boolean(custom && custom !== DEFAULT_MESSAGE);

  if (!record.settings.smartPersonalizedCopy) {
    return {
      title:
        slot === 'STREAK_SAVER'
          ? 'Streak Saver Reminder'
          : slot === 'MORNING_SPARK'
            ? 'Morning English Warm-Up'
            : 'Daily English Practice Time',
      body: custom || DEFAULT_MESSAGE,
      tag: `speakmate-${slot.toLowerCase()}`,
      category: slot === 'STREAK_SAVER' ? 'STREAK_SAVER' : slot === 'MORNING_SPARK' ? 'WORD_OF_DAY' : 'DAILY_PRACTICE',
      tab: 'TUTOR',
      actionLabel: 'Start Speaking',
    };
  }

  if (slot === 'MORNING_SPARK') {
    if (pendingMistakes > 0) {
      return {
        title: lang === 'BENGALI' ? 'সকালের স্মার্ট রিভিশন' : 'Morning Mistake Review',
        body:
          lang === 'BENGALI'
            ? `${name}, তোমার Mistake Vault-এ ${pendingMistakes}টি ভুল রিভিশনের জন্য আছে। ২ মিনিটে দেখে নাও!`
            : lang === 'HINDI'
              ? `${name}, आपके Mistake Vault में ${pendingMistakes} वाक्य रिवीज़न के लिए हैं।`
              : `${name}, review ${pendingMistakes} saved slip${pendingMistakes > 1 ? 's' : ''} in your Mistake Vault in 2 minutes!`,
        tag: 'speakmate-morning-spark',
        category: 'MISTAKE_REVIEW',
        tab: 'PRACTICE',
        practiceModule: 'MISTAKE_VAULT',
        actionLabel: 'Review Mistakes',
      };
    }

    if (wotd?.word) {
      return {
        title: lang === 'BENGALI' ? `আজকের শব্দ: ${wotd.word}` : `Morning Word: ${wotd.word}`,
        body:
          lang === 'BENGALI'
            ? `আজকের শব্দ "${wotd.word}" (${wotd.phonetic})${wotd.bengaliMeaning ? ` — ${wotd.bengaliMeaning}` : ''}। একবার শুনে বলার প্র্যাকটিস করো!`
            : `Word of the Day: "${wotd.word}" (${wotd.phonetic}). Tap to listen and speak a sentence!`,
        tag: 'speakmate-morning-spark',
        category: 'WORD_OF_DAY',
        tab: 'PRACTICE',
        practiceModule: 'VOCABULARY',
        actionLabel: 'Learn Word',
      };
    }

    return {
      title: lang === 'BENGALI' ? 'সকালের ৬০ সেকেন্ডের চ্যালেঞ্জ' : 'Morning 60s Fluency X-Ray',
      body:
        lang === 'BENGALI'
          ? `${name}, ১ মিনিটের Fluency X-Ray দিয়ে আজকের ইংরেজি চর্চা শুরু করো!`
          : `Good morning ${name}! Run a quick 60s Fluency X-Ray to check your speaking pace and CEFR score.`,
      tag: 'speakmate-morning-spark',
      category: 'WORD_OF_DAY',
      tab: 'PRACTICE',
      practiceModule: 'FLUENCY_XRAY',
      actionLabel: '60s Fluency X-Ray',
    };
  }

  if (slot === 'STREAK_SAVER') {
    return {
      title: lang === 'BENGALI' ? `স্ট্রিক সতর্কতা · ${streak} দিন` : `Streak Saver · ${streak}-Day Streak`,
      body:
        lang === 'BENGALI'
          ? `${name}, আজ এখনো প্র্যাকটিস হয়নি! ১টি ছোট কুইজ বা AI টিউটরের সাথে কথা বলে তোমার ${streak} দিনের স্ট্রিক বাঁচিয়ে নাও।`
          : lang === 'HINDI'
            ? `${name}, अपनी ${streak} दिन की स्ट्रीक बचाने के लिए अभी 2 मिनट इंग्लिश बोलें।`
            : `Heads up ${name}! Don't lose your ${streak}-day streak—finish 1 quick quiz or 60s speaking drill before midnight.`,
      tag: 'speakmate-streak-saver',
      category: 'STREAK_SAVER',
      tab: 'PRACTICE',
      practiceModule: 'QUIZZES',
      actionLabel: 'Save Streak',
    };
  }

  return {
    title: lang === 'BENGALI' ? 'দৈনিক ইংরেজি প্র্যাকটিস সময়' : 'Daily English Practice Time',
    body: hasCustomOverride
      ? custom
      : lang === 'BENGALI'
        ? `${name}, মাত্র ৫ মিনিট AI টিউটরের সাথে ইংরেজি বলার প্র্যাকটিস করো—তোমার ${streak} দিনের স্ট্রিক ধরে রাখো!`
        : lang === 'HINDI'
          ? `${name}, AI ट्यूटर के साथ 5 मिनट इंग्लिश बोलने की प्रैक्टिस करें!`
          : `${name}, ready for 5 minutes with your AI Coach? Keep your ${streak}-day streak growing today.`,
    tag: 'speakmate-daily-practice',
    category: 'DAILY_PRACTICE',
    tab: 'TUTOR',
    actionLabel: 'Start Speaking',
  };
}

async function sendWebPushToDevice(
  record: PushDeviceRecord,
  payload: WebPushPayload,
): Promise<{ok: boolean; removed?: boolean; error?: string}> {
  const s = ensureStore();
  try {
    await sendNotification(record.subscription, JSON.stringify(payload), {
      TTL: 3600,
      urgency: 'high',
    });
    return {ok: true};
  } catch (err) {
    const statusCode =
      typeof err === 'object' && err !== null && 'statusCode' in err
        ? Number((err as {statusCode?: unknown}).statusCode)
        : 0;
    if (statusCode === 404 || statusCode === 410) {
      delete s.subscriptions[record.subscription.endpoint];
      scheduleStoreSave();
      return {ok: false, removed: true, error: `Subscription expired (${statusCode})`};
    }
    const msg = err instanceof Error ? err.message : String(err);
    return {ok: false, error: msg.slice(0, 180)};
  }
}

async function runPushScheduleTick(): Promise<void> {
  const s = ensureStore();
  const entries = Object.values(s.subscriptions);
  if (entries.length === 0) return;

  const now = new Date();
  const nowMs = now.getTime();
  let mutated = false;

  for (const record of entries) {
    const settings = record.settings;
    if (!settings?.enabled) continue;

    const {todayKey, hhmm, dayOfWeek} = getDeviceLocalClock(record.timeZone, record.tzOffsetMin, now);

    // 1. Snooze reminder
    if (settings.snoozeUntil && nowMs >= settings.snoozeUntil) {
      settings.snoozeUntil = null;
      settings.lastTriggeredDate = todayKey;
      mutated = true;
      const payload = buildPushPayloadForSlot('PRIMARY', record);
      payload.title = `Snoozed · ${payload.title}`;
      void sendWebPushToDevice(record, payload);
      continue;
    }

    if (isWithinQuietHours(settings, hhmm)) continue;

    // 2. Morning Spark
    if (
      settings.morningSparkEnabled &&
      settings.lastMorningDate !== todayKey &&
      parseMinutes(hhmm) >= parseMinutes(settings.morningSparkTime) &&
      parseMinutes(hhmm) < parseMinutes(settings.time)
    ) {
      settings.lastMorningDate = todayKey;
      mutated = true;
      void sendWebPushToDevice(record, buildPushPayloadForSlot('MORNING_SPARK', record));
      continue;
    }

    // 3. Primary Daily Reminder
    if (
      settings.lastTriggeredDate !== todayKey &&
      settings.days.includes(dayOfWeek) &&
      parseMinutes(hhmm) >= parseMinutes(settings.time)
    ) {
      settings.lastTriggeredDate = todayKey;
      settings.snoozeUntil = null;
      mutated = true;
      void sendWebPushToDevice(record, buildPushPayloadForSlot('PRIMARY', record));
      continue;
    }

    // 4. Evening Streak Saver (ONLY if not practiced yet today!)
    if (
      settings.streakSaverEnabled &&
      settings.practicedTodayDate !== todayKey &&
      settings.lastStreakSaverDate !== todayKey &&
      parseMinutes(hhmm) >= parseMinutes(settings.streakSaverTime)
    ) {
      settings.lastStreakSaverDate = todayKey;
      mutated = true;
      void sendWebPushToDevice(record, buildPushPayloadForSlot('STREAK_SAVER', record));
    }
  }

  if (mutated) {
    scheduleStoreSave();
  }
}

export function startWebPushScheduler(): () => void {
  ensureStore();
  const timer = setInterval(() => {
    void runPushScheduleTick();
  }, 30_000);
  return () => clearInterval(timer);
}

async function verifyAdminRequest(
  req: Request,
  getAdminAuthFn: () => AdminAuth,
  adminEmail: string,
): Promise<{ok: boolean; status?: number; error?: string}> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return {ok: false, status: 401, error: 'Missing Authorization token.'};
  }
  const token = authHeader.slice(7).trim();
  if (!token || getApps().length === 0) {
    return {ok: false, status: 401, error: 'Authentication service unavailable.'};
  }
  try {
    const decoded = await getAdminAuthFn().verifyIdToken(token);
    if (!decoded.email_verified || decoded.email?.toLowerCase() !== adminEmail.toLowerCase()) {
      return {ok: false, status: 403, error: 'Admin privileges required.'};
    }
    return {ok: true};
  } catch {
    return {ok: false, status: 401, error: 'Invalid or expired admin token.'};
  }
}

export function registerWebPushRoutes(
  app: Express,
  getAdminAuthFn: () => AdminAuth,
  adminEmail: string,
): void {
  ensureStore();

  app.get('/api/push/vapid-public-key', (_req: Request, res: Response) => {
    const s = ensureStore();
    res.json({publicKey: s.vapidPublicKey});
  });

  app.post('/api/push/subscribe', async (req: Request, res: Response) => {
    const subscription = req.body?.subscription;
    if (!isValidSubscription(subscription)) {
      res.status(400).json({error: 'Valid Web Push subscription object is required.'});
      return;
    }

    let uid = '';
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ') && getApps().length > 0) {
      try {
        const decoded = await getAdminAuthFn().verifyIdToken(authHeader.slice(7).trim());
        uid = decoded.uid;
      } catch {
        // Optional auth; device push works for guests too
      }
    }

    const rawSettings = (req.body?.settings || {}) as Partial<StoredScheduleSettings>;
    const rawLearner = (req.body?.learner || {}) as Partial<StoredLearnerContext>;
    const timeZone = clampStr(req.body?.timeZone, 64);
    const tzOffsetMin = Number.isFinite(Number(req.body?.tzOffsetMin))
      ? Math.max(-840, Math.min(840, Number(req.body.tzOffsetMin)))
      : -330;

    const s = ensureStore();
    const existing = s.subscriptions[subscription.endpoint];

    const mergedSettings: StoredScheduleSettings = {
      enabled: rawSettings.enabled !== undefined ? Boolean(rawSettings.enabled) : true,
      time: sanitizeTime(rawSettings.time, '19:00'),
      days: sanitizeDays(rawSettings.days),
      customMessage: clampStr(rawSettings.customMessage, 160) || DEFAULT_MESSAGE,
      streakSaverEnabled:
        rawSettings.streakSaverEnabled !== undefined ? Boolean(rawSettings.streakSaverEnabled) : true,
      streakSaverTime: sanitizeTime(rawSettings.streakSaverTime, '21:15'),
      morningSparkEnabled:
        rawSettings.morningSparkEnabled !== undefined ? Boolean(rawSettings.morningSparkEnabled) : true,
      morningSparkTime: sanitizeTime(rawSettings.morningSparkTime, '08:30'),
      quietHoursEnabled:
        rawSettings.quietHoursEnabled !== undefined ? Boolean(rawSettings.quietHoursEnabled) : true,
      quietStart: sanitizeTime(rawSettings.quietStart, '22:30'),
      quietEnd: sanitizeTime(rawSettings.quietEnd, '07:00'),
      smartPersonalizedCopy:
        rawSettings.smartPersonalizedCopy !== undefined
          ? Boolean(rawSettings.smartPersonalizedCopy)
          : true,
      practicedTodayDate: clampStr(rawSettings.practicedTodayDate, 12),
      lastTriggeredDate:
        clampStr(rawSettings.lastTriggeredDate, 12) || existing?.settings?.lastTriggeredDate || '',
      lastMorningDate:
        clampStr(rawSettings.lastMorningDate, 12) || existing?.settings?.lastMorningDate || '',
      lastStreakSaverDate:
        clampStr(rawSettings.lastStreakSaverDate, 12) || existing?.settings?.lastStreakSaverDate || '',
      snoozeUntil:
        typeof rawSettings.snoozeUntil === 'number' && Number.isFinite(rawSettings.snoozeUntil)
          ? rawSettings.snoozeUntil
          : null,
    };

    s.subscriptions[subscription.endpoint] = {
      subscription,
      uid: uid || existing?.uid,
      timeZone: timeZone || existing?.timeZone || 'Asia/Kolkata',
      tzOffsetMin,
      settings: mergedSettings,
      learner: {
        displayName: clampStr(rawLearner.displayName, 40) || existing?.learner?.displayName,
        streakDays: Number.isFinite(Number(rawLearner.streakDays))
          ? Math.max(0, Number(rawLearner.streakDays))
          : existing?.learner?.streakDays ?? 1,
        explainLanguage: clampStr(rawLearner.explainLanguage, 24) || existing?.learner?.explainLanguage,
        pendingMistakesCount: Number.isFinite(Number(rawLearner.pendingMistakesCount))
          ? Math.max(0, Number(rawLearner.pendingMistakesCount))
          : existing?.learner?.pendingMistakesCount ?? 0,
        wordOfDay: rawLearner.wordOfDay || existing?.learner?.wordOfDay,
      },
      updatedAt: Date.now(),
    };

    scheduleStoreSave();
    res.json({ok: true, totalSubscribers: Object.keys(s.subscriptions).length});
  });

  app.post('/api/push/unsubscribe', (req: Request, res: Response) => {
    const endpoint = clampStr(req.body?.endpoint, 1500);
    if (!endpoint) {
      res.status(400).json({error: 'Endpoint is required.'});
      return;
    }
    const s = ensureStore();
    delete s.subscriptions[endpoint];
    scheduleStoreSave();
    res.json({ok: true});
  });

  app.post('/api/push/mark-practiced', (req: Request, res: Response) => {
    const endpoint = clampStr(req.body?.endpoint, 1500);
    const todayKey = clampStr(req.body?.dateKey, 12);
    if (!endpoint || !todayKey) {
      res.json({ok: true});
      return;
    }
    const s = ensureStore();
    const rec = s.subscriptions[endpoint];
    if (rec) {
      rec.settings.practicedTodayDate = todayKey;
      rec.settings.snoozeUntil = null;
      rec.updatedAt = Date.now();
      scheduleStoreSave();
    }
    res.json({ok: true});
  });

  app.post('/api/push/test', async (req: Request, res: Response) => {
    const subscription = req.body?.subscription;
    if (!isValidSubscription(subscription)) {
      res.status(400).json({error: 'Push subscription missing. Enable notifications first.'});
      return;
    }

    const delaySeconds = Math.max(0, Math.min(30, Math.round(Number(req.body?.delaySeconds) || 0)));
    const slot =
      req.body?.slot === 'STREAK_SAVER'
        ? 'STREAK_SAVER'
        : req.body?.slot === 'MORNING_SPARK'
          ? 'MORNING_SPARK'
          : 'PRIMARY';

    const s = ensureStore();
    const record = s.subscriptions[subscription.endpoint] || {
      subscription,
      timeZone: 'Asia/Kolkata',
      tzOffsetMin: -330,
      settings: {
        enabled: true,
        time: '19:00',
        days: [0, 1, 2, 3, 4, 5, 6],
        customMessage: DEFAULT_MESSAGE,
        streakSaverEnabled: true,
        streakSaverTime: '21:15',
        morningSparkEnabled: true,
        morningSparkTime: '08:30',
        quietHoursEnabled: true,
        quietStart: '22:30',
        quietEnd: '07:00',
        smartPersonalizedCopy: true,
        practicedTodayDate: '',
        lastTriggeredDate: '',
        lastMorningDate: '',
        lastStreakSaverDate: '',
        snoozeUntil: null,
      },
      learner: {displayName: 'Learner', streakDays: 1},
      updatedAt: Date.now(),
    };

    const payload: WebPushPayload = {
      ...buildPushPayloadForSlot(slot, record),
      title: clampStr(req.body?.title, 100) || buildPushPayloadForSlot(slot, record).title,
      body: clampStr(req.body?.body, 220) || buildPushPayloadForSlot(slot, record).body,
      tag: `speakmate-test-${Date.now()}`,
    };

    if (delaySeconds > 0) {
      setTimeout(() => {
        void sendWebPushToDevice(record, payload);
      }, delaySeconds * 1000);
      res.json({ok: true, scheduled: true, delaySeconds});
      return;
    }

    const result = await sendWebPushToDevice(record, payload);
    if (!result.ok) {
      res.status(502).json({error: result.error || 'Push gateway rejected delivery.'});
      return;
    }
    res.json({ok: true, delivered: true});
  });

  app.get('/api/push/stats', async (req: Request, res: Response) => {
    const check = await verifyAdminRequest(req, getAdminAuthFn, adminEmail);
    if (!check.ok) {
      res.status(check.status || 403).json({error: check.error});
      return;
    }
    const s = ensureStore();
    res.json({totalSubscribers: Object.keys(s.subscriptions).length});
  });

  app.post('/api/push/admin-broadcast', async (req: Request, res: Response) => {
    const check = await verifyAdminRequest(req, getAdminAuthFn, adminEmail);
    if (!check.ok) {
      res.status(check.status || 403).json({error: check.error});
      return;
    }

    const title = clampStr(req.body?.title, 90);
    const body = clampStr(req.body?.body, 220);
    if (!title || !body) {
      res.status(400).json({error: 'Notification title and message body are required.'});
      return;
    }

    const tab = clampStr(req.body?.tab || 'HOME', 24) || 'HOME';
    const s = ensureStore();
    const records = Object.values(s.subscriptions);

    let sentCount = 0;
    let failedCount = 0;

    await Promise.all(
      records.map(async (rec) => {
        const result = await sendWebPushToDevice(rec, {
          title,
          body,
          tag: `speakmate-admin-${Date.now()}`,
          category: 'ANNOUNCEMENT',
          tab,
          actionLabel: 'Open SpeakMate',
        });
        if (result.ok) sentCount += 1;
        else failedCount += 1;
      }),
    );

    res.json({
      ok: true,
      sentCount,
      failedCount,
      totalSubscribers: Object.keys(s.subscriptions).length,
    });
  });
}
