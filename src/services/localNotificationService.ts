import {auth} from '../firebase.ts';
import {resolveApiUrl} from './aiApi.ts';
import {
  AnnouncementDoc,
  AppNotificationItem,
  AppTab,
  ExplainLanguage,
  LearningLevel,
  NotificationActionTarget,
  NotificationCategory,
  PracticeModule,
} from '../shared/speakmateTypes.ts';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';
export type WebPushStatus =
  | 'unsupported'
  | 'blocked'
  | 'prompt'
  | 'subscribing'
  | 'connected'
  | 'error';

export interface ReminderSettings {
  enabled: boolean;
  time: string; // Primary Daily Reminder ("HH:MM" in local timezone)
  days: number[]; // 0 (Sunday) .. 6 (Saturday)
  customMessage: string;
  streakSaverEnabled: boolean;
  streakSaverTime: string; // Evening rescue time ("HH:MM")
  morningSparkEnabled: boolean;
  morningSparkTime: string; // Morning word/vault nudge ("HH:MM")
  quietHoursEnabled: boolean;
  quietStart: string; // e.g. "22:30"
  quietEnd: string; // e.g. "07:00"
  soundEnabled: boolean;
  smartPersonalizedCopy: boolean;
  practicedTodayDate: string; // Local "YYYY-MM-DD" when user last practiced
  lastTriggeredDate: string; // Local "YYYY-MM-DD" for primary reminder
  lastMorningDate: string; // Local "YYYY-MM-DD" for morning spark
  lastStreakSaverDate: string; // Local "YYYY-MM-DD" for streak saver
  lastTriggeredAt: number; // Epoch ms
  snoozeUntil: number | null; // Epoch ms when snoozed
}

export interface PracticeReminderPayload {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  triggeredAt: number;
  isManualPreview?: boolean;
  action?: NotificationActionTarget;
}

export interface NotificationLearnerContext {
  displayName?: string;
  streakDays?: number;
  xpPoints?: number;
  explainLanguage?: ExplainLanguage;
  learningLevel?: LearningLevel;
  pendingMistakesCount?: number;
  wordOfDay?: {
    word: string;
    phonetic: string;
    bengaliMeaning?: string;
    hindiMeaning?: string;
  };
}

const STORAGE_KEY = 'speakmate_daily_reminder_v1';
const FEED_STORAGE_KEY = 'speakmate_notification_feed_v1';
const LEARNER_CTX_STORAGE_KEY = 'speakmate_notif_learner_ctx_v1';
const ANNOUNCEMENT_SEEN_KEY = 'speakmate_seen_announcements_v1';
const DAILY_BRIEFING_DATE_KEY = 'speakmate_daily_briefing_date_v1';
const PERMISSION_PROMPTED_SESSION_KEY = 'speakmate_notif_auto_prompted_v1';

const SETTINGS_CHANGED_EVENT = 'speakmate:reminder-settings-changed';
const PERMISSION_CHANGED_EVENT = 'speakmate:notification-permission-changed';
const WEB_PUSH_STATUS_EVENT = 'speakmate:web-push-status-changed';
const IN_APP_REMINDER_EVENT = 'speakmate:in-app-reminder';
const FEED_CHANGED_EVENT = 'speakmate:notification-feed-changed';
const OPEN_TARGET_EVENT = 'speakmate:open-target-from-notification';

let currentWebPushStatus: WebPushStatus = computeInitialWebPushStatus();
let lastWebPushError = '';
let inFlightPushSync: Promise<PushSubscription | null> | null = null;
let pushSyncDebounceTimer: number | null = null;

function computeInitialWebPushStatus(): WebPushStatus {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return 'unsupported';
  }
  if (window.Notification.permission === 'denied') return 'blocked';
  return 'prompt';
}

function setWebPushStatus(status: WebPushStatus, error: string = ''): void {
  currentWebPushStatus = status;
  lastWebPushError = error;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(WEB_PUSH_STATUS_EVENT, {
        detail: {status, error},
      }),
    );
  }
}

export function getWebPushStatus(): {status: WebPushStatus; error: string} {
  return {status: currentWebPushStatus, error: lastWebPushError};
}

export function subscribeWebPushStatus(
  listener: (info: {status: WebPushStatus; error: string}) => void,
): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<{status: WebPushStatus; error: string}>).detail;
    listener(detail ?? getWebPushStatus());
  };
  window.addEventListener(WEB_PUSH_STATUS_EVENT, handler);
  return () => window.removeEventListener(WEB_PUSH_STATUS_EVENT, handler);
}

export function isIosSafariNotStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const standalone =
    (navigator as Navigator & {standalone?: boolean}).standalone === true ||
    window.matchMedia?.('(display-mode: standalone)')?.matches === true;
  return !standalone;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function sameByteArrays(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

async function getPushJsonHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {'Content-Type': 'application/json'};
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Guest or unverified users still subscribe cleanly at device level
  }
  return headers;
}

export async function syncWebPushSubscription(
  settingsOverride?: ReminderSettings,
): Promise<PushSubscription | null> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    setWebPushStatus('unsupported');
    return null;
  }

  const perm = getNotificationPermissionStatus();
  if (perm === 'denied') {
    setWebPushStatus('blocked');
    return null;
  }
  if (perm !== 'granted') {
    setWebPushStatus('prompt');
    return null;
  }

  if (inFlightPushSync) {
    return inFlightPushSync;
  }

  inFlightPushSync = (async () => {
    try {
      setWebPushStatus('subscribing');
      let reg = await navigator.serviceWorker.getRegistration('/');
      if (!reg) {
        reg = await navigator.serviceWorker.register('/sw.js', {scope: '/'});
      }
      const readyReg = (await navigator.serviceWorker.ready.catch(() => reg)) || reg;
      if (!readyReg?.pushManager) {
        setWebPushStatus('unsupported');
        return null;
      }

      const keyRes = await fetch(resolveApiUrl('/api/push/vapid-public-key'));
      if (!keyRes.ok) {
        throw new Error('Could not reach push key endpoint.');
      }
      const keyData = (await keyRes.json()) as {publicKey?: string};
      const publicKey = (keyData.publicKey || '').trim();
      if (!publicKey) {
        throw new Error('Server push key unavailable.');
      }

      const expectedKeyBytes = urlBase64ToUint8Array(publicKey);
      let sub = await readyReg.pushManager.getSubscription();
      if (sub?.options?.applicationServerKey) {
        const existingBytes = new Uint8Array(sub.options.applicationServerKey);
        if (!sameByteArrays(existingBytes, expectedKeyBytes)) {
          await sub.unsubscribe().catch(() => false);
          sub = null;
        }
      }

      if (!sub) {
        sub = await readyReg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: expectedKeyBytes,
        });
      }

      const headers = await getPushJsonHeaders();
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      const tzOffsetMin = new Date().getTimezoneOffset();

      const saveRes = await fetch(resolveApiUrl('/api/push/subscribe'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          subscription: sub.toJSON(),
          settings: settingsOverride ?? getReminderSettings(),
          learner: getStoredLearnerContext(),
          timeZone,
          tzOffsetMin,
        }),
      });

      if (!saveRes.ok) {
        const errBody = (await saveRes.json().catch(() => ({}))) as {error?: string};
        throw new Error(errBody.error || 'Failed to register device with push server.');
      }

      setWebPushStatus('connected');
      return sub;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Push registration failed.';
      setWebPushStatus('error', msg);
      return null;
    } finally {
      inFlightPushSync = null;
    }
  })();

  return inFlightPushSync;
}

function scheduleDebouncedPushSync(settingsOverride?: ReminderSettings): void {
  if (typeof window === 'undefined' || getNotificationPermissionStatus() !== 'granted') return;
  if (pushSyncDebounceTimer !== null) {
    window.clearTimeout(pushSyncDebounceTimer);
  }
  pushSyncDebounceTimer = window.setTimeout(() => {
    pushSyncDebounceTimer = null;
    void syncWebPushSubscription(settingsOverride);
  }, 800);
}

async function markPracticedOnPushServer(dateKey: string): Promise<void> {
  try {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return;
    }
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = await reg?.pushManager.getSubscription();
    if (!sub?.endpoint) return;
    await fetch(resolveApiUrl('/api/push/mark-practiced'), {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({endpoint: sub.endpoint, dateKey}),
    });
  } catch {
    // Ignore transient offline errors
  }
}

export async function sendRealMobilePushTest(options?: {
  delaySeconds?: number;
  slot?: 'PRIMARY' | 'STREAK_SAVER' | 'MORNING_SPARK';
}): Promise<{ok: boolean; scheduled?: boolean; delaySeconds?: number; error?: string}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {ok: false, error: 'Notifications are not supported on this browser.'};
  }
  if (!('PushManager' in window) || !('serviceWorker' in navigator)) {
    return {
      ok: false,
      error: isIosSafariNotStandalone()
        ? 'On iPhone/iPad, tap Share -> Add to Home Screen first to receive mobile bar alerts.'
        : 'Mobile Web Push requires Chrome, Edge, Samsung Internet, or installed PWA mode.',
    };
  }

  let perm = getNotificationPermissionStatus();
  if (perm === 'default') {
    perm = await requestNotificationPermission();
  }
  if (perm !== 'granted') {
    return {
      ok: false,
      error: isRunningInEmbeddedFrame()
        ? 'Preview frame blocks notification permission. Tap "Open Full Tab" first.'
        : 'Allow notifications in your browser/phone site settings first.',
    };
  }

  const sub = await syncWebPushSubscription();
  if (!sub) {
    return {
      ok: false,
      error: lastWebPushError || 'Could not subscribe device for mobile push.',
    };
  }

  try {
    const res = await fetch(resolveApiUrl('/api/push/test'), {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        subscription: sub.toJSON(),
        delaySeconds: options?.delaySeconds ?? 0,
        slot: options?.slot ?? 'PRIMARY',
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      scheduled?: boolean;
      delaySeconds?: number;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return {ok: false, error: data.error || 'Push server failed to deliver notification.'};
    }
    return {
      ok: true,
      scheduled: data.scheduled,
      delaySeconds: data.delaySeconds,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error sending mobile push.',
    };
  }
}

export async function fetchAdminPushStats(idToken: string): Promise<{totalSubscribers: number} | null> {
  try {
    const res = await fetch(resolveApiUrl('/api/push/stats'), {
      headers: {Authorization: `Bearer ${idToken}`},
    });
    if (!res.ok) return null;
    return (await res.json()) as {totalSubscribers: number};
  } catch {
    return null;
  }
}

export async function sendAdminMobilePushBroadcast(
  idToken: string,
  payload: {title: string; body: string; tab?: AppTab},
): Promise<{ok: boolean; sentCount?: number; totalSubscribers?: number; error?: string}> {
  try {
    const res = await fetch(resolveApiUrl('/api/push/admin-broadcast'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      sentCount?: number;
      totalSubscribers?: number;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return {ok: false, error: data.error || 'Failed to broadcast mobile push.'};
    }
    return {
      ok: true,
      sentCount: data.sentCount ?? 0,
      totalSubscribers: data.totalSubscribers ?? 0,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error during mobile push broadcast.',
    };
  }
}

const IDB_NAME = 'speakmate-notifications-db';
const IDB_STORE = 'schedule';
const IDB_KEY = 'daily_reminder';
const IDB_CTX_KEY = 'learner_context';

export const DEFAULT_REMINDER_MESSAGE =
  'Time for 5 minutes of English speaking practice with SpeakMate AI!';

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS = [1, 2, 3, 4, 5];

const DEFAULT_SETTINGS: ReminderSettings = {
  enabled: true,
  time: '19:00',
  days: ALL_DAYS,
  customMessage: DEFAULT_REMINDER_MESSAGE,
  streakSaverEnabled: true,
  streakSaverTime: '21:15',
  morningSparkEnabled: true,
  morningSparkTime: '08:30',
  quietHoursEnabled: true,
  quietStart: '22:30',
  quietEnd: '07:00',
  soundEnabled: true,
  smartPersonalizedCopy: true,
  practicedTodayDate: '',
  lastTriggeredDate: '',
  lastMorningDate: '',
  lastStreakSaverDate: '',
  lastTriggeredAt: 0,
  snoozeUntil: null,
};

function sanitizeTime(value: unknown, fallback: string = DEFAULT_SETTINGS.time): string {
  if (typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return value;
  }
  return fallback;
}

function sanitizeDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [...ALL_DAYS];
  const valid = Array.from(
    new Set(value.filter((d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6)),
  ).sort((a, b) => a - b);
  return valid.length > 0 ? valid : [...ALL_DAYS];
}

export function isRunningInEmbeddedFrame(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function formatLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseTimeParts(hhmm: string): {hours: number; minutes: number} {
  const safe = sanitizeTime(hhmm);
  const [hStr, mStr] = safe.split(':');
  return {
    hours: Number(hStr),
    minutes: Number(mStr),
  };
}

export function formatTime12h(hhmm: string): string {
  const {hours, minutes} = parseTimeParts(hhmm);
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHour}:${String(minutes).padStart(2, '0')} ${period}`;
}

export function isWithinQuietHours(settings: ReminderSettings, date: Date = new Date()): boolean {
  if (!settings.quietHoursEnabled) return false;
  const start = parseTimeParts(settings.quietStart);
  const end = parseTimeParts(settings.quietEnd);
  const nowMin = date.getHours() * 60 + date.getMinutes();
  const startMin = start.hours * 60 + start.minutes;
  const endMin = end.hours * 60 + end.minutes;
  if (startMin === endMin) return false;
  if (startMin < endMin) {
    return nowMin >= startMin && nowMin < endMin;
  }
  return nowMin >= startMin || nowMin < endMin;
}

export function isPracticedToday(settings: ReminderSettings = getReminderSettings(), now: Date = new Date()): boolean {
  return settings.practicedTodayDate === formatLocalDateKey(now);
}

function getStoredLearnerContext(): NotificationLearnerContext {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LEARNER_CTX_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as NotificationLearnerContext;
  } catch {
    return {};
  }
}

export function setNotificationLearnerContext(ctx: NotificationLearnerContext): void {
  if (typeof window === 'undefined') return;
  try {
    const prev = getStoredLearnerContext();
    const merged: NotificationLearnerContext = {
      ...prev,
      ...ctx,
    };
    window.localStorage.setItem(LEARNER_CTX_STORAGE_KEY, JSON.stringify(merged));
    void persistKeyToIndexedDb(IDB_CTX_KEY, merged);
    syncSettingsWithServiceWorker(getReminderSettings());
  } catch {
    // ignore storage errors
  }
}

async function persistKeyToIndexedDb(key: string, value: unknown): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IndexedDB unavailability
  }
}

export function buildSmartReminderCopy(
  slot: 'PRIMARY' | 'MORNING_SPARK' | 'STREAK_SAVER',
  settings: ReminderSettings = getReminderSettings(),
  ctx: NotificationLearnerContext = getStoredLearnerContext(),
): {
  category: NotificationCategory;
  title: string;
  body: string;
  action: NotificationActionTarget;
  tag: string;
} {
  const name = ctx.displayName?.trim() || 'Learner';
  const streak = Math.max(1, ctx.streakDays ?? 1);
  const lang = ctx.explainLanguage ?? 'ENGLISH';
  const pendingMistakes = Math.max(0, ctx.pendingMistakesCount ?? 0);
  const wotd = ctx.wordOfDay;
  const custom = settings.customMessage?.trim();
  const hasCustomOverride = Boolean(custom && custom !== DEFAULT_REMINDER_MESSAGE);

  if (!settings.smartPersonalizedCopy) {
    return {
      category: slot === 'STREAK_SAVER' ? 'STREAK_SAVER' : slot === 'MORNING_SPARK' ? 'WORD_OF_DAY' : 'DAILY_PRACTICE',
      title:
        slot === 'STREAK_SAVER'
          ? 'Streak Saver Reminder'
          : slot === 'MORNING_SPARK'
            ? 'Morning English Warm-Up'
            : 'Daily English Practice Time',
      body: custom || DEFAULT_REMINDER_MESSAGE,
      action: {tab: 'TUTOR', label: 'Start Speaking'},
      tag: `speakmate-${slot.toLowerCase()}`,
    };
  }

  if (slot === 'MORNING_SPARK') {
    if (pendingMistakes > 0) {
      const bnBody = `${name}, তোমার Mistake Vault-এ ${pendingMistakes}টি ভুল রিভিশনের জন্য আছে। ২ মিনিটে দেখে নাও!`;
      const hiBody = `${name}, आपके Mistake Vault में ${pendingMistakes} वाक्य रिवीज़न के लिए हैं। 2 मिनट में सुधारें!`;
      const enBody = `${name}, you have ${pendingMistakes} slip${pendingMistakes > 1 ? 's' : ''} ready in your Mistake Vault. Master them in 2 minutes!`;
      return {
        category: 'MISTAKE_REVIEW',
        title: lang === 'BENGALI' ? 'সকালের স্মার্ট রিভিশন' : 'Morning Mistake Review',
        body: lang === 'BENGALI' ? bnBody : lang === 'HINDI' ? hiBody : enBody,
        action: {tab: 'PRACTICE', practiceModule: 'MISTAKE_VAULT', label: 'Review Mistakes'},
        tag: 'speakmate-morning-spark',
      };
    }

    if (wotd) {
      const bnBody = `আজকের শব্দ "${wotd.word}" (${wotd.phonetic})${wotd.bengaliMeaning ? ` — অর্থ: ${wotd.bengaliMeaning}` : ''}। একবার শুনে বলার প্র্যাকটিস করো!`;
      const hiBody = `आज का शब्द "${wotd.word}" (${wotd.phonetic})${wotd.hindiMeaning ? ` — अर्थ: ${wotd.hindiMeaning}` : ''}। सुनकर बोलने का अभ्यास करें!`;
      const enBody = `Word of the Day: "${wotd.word}" (${wotd.phonetic}). Tap to hear native pronunciation and use it in a sentence!`;
      return {
        category: 'WORD_OF_DAY',
        title: lang === 'BENGALI' ? 'আজকের ইংরেজি শব্দ (Morning Spark)' : `Morning Word: ${wotd.word}`,
        body: lang === 'BENGALI' ? bnBody : lang === 'HINDI' ? hiBody : enBody,
        action: {tab: 'PRACTICE', practiceModule: 'VOCABULARY', label: 'Learn Word'},
        tag: 'speakmate-morning-spark',
      };
    }

    return {
      category: 'WORD_OF_DAY',
      title: lang === 'BENGALI' ? 'সকালের ৬০ সেকেন্ডের চ্যালেঞ্জ' : '60-Second Morning Fluency Check',
      body:
        lang === 'BENGALI'
          ? `${name}, সকালটা শুরু করো ১ মিনিটের Fluency X-Ray দিয়ে—তোমার ইংরেজির গতি ও CEFR স্কোর দেখে নাও!`
          : `Good morning ${name}! Start your day with a quick 60s Fluency X-Ray and see your live CEFR score.`,
      action: {tab: 'PRACTICE', practiceModule: 'FLUENCY_XRAY', label: '60s Fluency X-Ray'},
      tag: 'speakmate-morning-spark',
    };
  }

  if (slot === 'STREAK_SAVER') {
    const bnBody = `${name}, আজ এখনো প্র্যাকটিস করা হয়নি! ১টি ছোট কুইজ বা AI টিউটরের সাথে কথা বলে তোমার ${streak} দিনের স্ট্রিক বাঁচিয়ে নাও।`;
    const hiBody = `${name}, आज अभी तक प्रैक्टिस नहीं हुई है! अपनी ${streak} दिन की स्ट्रीक बचाने के लिए 2 मिनट बोलें।`;
    const enBody = `Heads up ${name}! Don't break your ${streak}-day streak—complete 1 quick quiz or 60s speaking drill before midnight.`;
    return {
      category: 'STREAK_SAVER',
      title: lang === 'BENGALI' ? `স্ট্রিক সতর্কতা · ${streak} দিনের স্ট্রিক` : `Streak Saver · ${streak}-Day Streak`,
      body: lang === 'BENGALI' ? bnBody : lang === 'HINDI' ? hiBody : enBody,
      action: {tab: 'PRACTICE', practiceModule: 'QUIZZES', label: 'Save My Streak'},
      tag: 'speakmate-streak-saver',
    };
  }

  // PRIMARY slot
  if (hasCustomOverride && custom) {
    return {
      category: 'DAILY_PRACTICE',
      title: lang === 'BENGALI' ? 'ইংরেজি বলার প্র্যাকটিস সময়' : 'Daily English Practice Time',
      body: custom,
      action: {tab: 'TUTOR', label: 'Start Speaking'},
      tag: 'speakmate-daily-practice',
    };
  }

  const bnPrimary = `${name}, মাত্র ৫ মিনিট AI টিউটরের সাথে ইংরেজি বলার প্র্যাকটিস করো—তোমার ${streak} দিনের স্ট্রিক আরও এগিয়ে নাও!`;
  const hiPrimary = `${name}, AI ट्यूटर के साथ 5 मिनट इंग्लिश बोलने की प्रैक्टिस करें और अपनी ${streak} दिन की स्ट्रीक बढ़ाएं!`;
  const enPrimary = `${name}, ready for 5 minutes with your AI Coach? Keep your ${streak}-day fluency streak growing today.`;

  return {
    category: 'DAILY_PRACTICE',
    title: lang === 'BENGALI' ? 'দৈনিক ইংরেজি প্র্যাকটিস রিমাইন্ডার' : 'Daily English Practice Time',
    body: lang === 'BENGALI' ? bnPrimary : lang === 'HINDI' ? hiPrimary : enPrimary,
    action: {tab: 'TUTOR', label: 'Start Speaking'},
    tag: 'speakmate-daily-practice',
  };
}

function buildUpcomingTriggerPayloads(settings: ReminderSettings, now: Date = new Date()) {
  if (!settings.enabled || getNotificationPermissionStatus() !== 'granted') return [];
  const triggers: Array<{
    tag: string;
    timestamp: number;
    title: string;
    body: string;
    tab: AppTab;
    practiceModule?: PracticeModule;
    actionLabel: string;
  }> = [];

  const nowMs = now.getTime();
  const todayKey = formatLocalDateKey(now);
  const ctx = getStoredLearnerContext();

  // 1. Snoozed primary
  if (settings.snoozeUntil && settings.snoozeUntil > nowMs) {
    const copy = buildSmartReminderCopy('PRIMARY', settings, ctx);
    triggers.push({
      tag: 'speakmate-snoozed-trigger',
      timestamp: settings.snoozeUntil,
      title: `Snoozed Reminder · ${copy.title}`,
      body: copy.body,
      tab: copy.action.tab,
      practiceModule: copy.action.practiceModule,
      actionLabel: copy.action.label,
    });
  }

  // 2. Next primary reminder
  const nextPrimary = getNextReminderDate(settings, now);
  if (nextPrimary && !isWithinQuietHours(settings, nextPrimary)) {
    const copy = buildSmartReminderCopy('PRIMARY', settings, ctx);
    triggers.push({
      tag: 'speakmate-primary-trigger',
      timestamp: nextPrimary.getTime(),
      title: copy.title,
      body: copy.body,
      tab: copy.action.tab,
      practiceModule: copy.action.practiceModule,
      actionLabel: copy.action.label,
    });
  }

  // 3. Morning spark (today if future, else tomorrow)
  if (settings.morningSparkEnabled) {
    const {hours, minutes} = parseTimeParts(settings.morningSparkTime);
    let morningTarget = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
    if (morningTarget.getTime() <= nowMs || settings.lastMorningDate === todayKey) {
      morningTarget = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, hours, minutes, 0, 0);
    }
    if (!isWithinQuietHours(settings, morningTarget)) {
      const copy = buildSmartReminderCopy('MORNING_SPARK', settings, ctx);
      triggers.push({
        tag: 'speakmate-morning-trigger',
        timestamp: morningTarget.getTime(),
        title: copy.title,
        body: copy.body,
        tab: copy.action.tab,
        practiceModule: copy.action.practiceModule,
        actionLabel: copy.action.label,
      });
    }
  }

  // 4. Streak Saver (only scheduled for today if NOT practiced yet, or tomorrow)
  if (settings.streakSaverEnabled) {
    const {hours, minutes} = parseTimeParts(settings.streakSaverTime);
    let saverTarget = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
    if (
      saverTarget.getTime() <= nowMs ||
      settings.lastStreakSaverDate === todayKey ||
      settings.practicedTodayDate === todayKey
    ) {
      saverTarget = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, hours, minutes, 0, 0);
    }
    if (!isWithinQuietHours(settings, saverTarget)) {
      const copy = buildSmartReminderCopy('STREAK_SAVER', settings, ctx);
      triggers.push({
        tag: 'speakmate-streak-trigger',
        timestamp: saverTarget.getTime(),
        title: copy.title,
        body: copy.body,
        tab: copy.action.tab,
        practiceModule: copy.action.practiceModule,
        actionLabel: copy.action.label,
      });
    }
  }

  return triggers;
}

function syncSettingsWithServiceWorker(settings: ReminderSettings): void {
  void persistKeyToIndexedDb(IDB_KEY, settings);
  const triggers = buildUpcomingTriggerPayloads(settings);

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const send = (target: ServiceWorker | null | undefined) => {
        if (!target) return;
        target.postMessage({
          type: 'SYNC_REMINDER_SETTINGS',
          payload: settings,
        });
        target.postMessage({
          type: 'SCHEDULE_NOTIFICATION_TRIGGERS',
          triggers,
        });
      };
      send(navigator.serviceWorker.controller);
      void navigator.serviceWorker.ready
        .then((reg) => {
          send(reg.active);
        })
        .catch(() => undefined);
    } catch {
      // Ignore postMessage failure
    }
  }
  scheduleDebouncedPushSync(settings);
}

export function getReminderSettings(): ReminderSettings {
  if (typeof window === 'undefined') return {...DEFAULT_SETTINGS};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {...DEFAULT_SETTINGS};
    const parsed = JSON.parse(raw) as Partial<ReminderSettings>;
    return {
      enabled: parsed.enabled !== undefined ? Boolean(parsed.enabled) : true,
      time: sanitizeTime(parsed.time, DEFAULT_SETTINGS.time),
      days: sanitizeDays(parsed.days),
      customMessage:
        typeof parsed.customMessage === 'string' && parsed.customMessage.trim().length > 0
          ? parsed.customMessage.trim().slice(0, 160)
          : DEFAULT_REMINDER_MESSAGE,
      streakSaverEnabled:
        parsed.streakSaverEnabled !== undefined ? Boolean(parsed.streakSaverEnabled) : true,
      streakSaverTime: sanitizeTime(parsed.streakSaverTime, DEFAULT_SETTINGS.streakSaverTime),
      morningSparkEnabled:
        parsed.morningSparkEnabled !== undefined ? Boolean(parsed.morningSparkEnabled) : true,
      morningSparkTime: sanitizeTime(parsed.morningSparkTime, DEFAULT_SETTINGS.morningSparkTime),
      quietHoursEnabled:
        parsed.quietHoursEnabled !== undefined ? Boolean(parsed.quietHoursEnabled) : true,
      quietStart: sanitizeTime(parsed.quietStart, DEFAULT_SETTINGS.quietStart),
      quietEnd: sanitizeTime(parsed.quietEnd, DEFAULT_SETTINGS.quietEnd),
      soundEnabled: parsed.soundEnabled !== undefined ? Boolean(parsed.soundEnabled) : true,
      smartPersonalizedCopy:
        parsed.smartPersonalizedCopy !== undefined ? Boolean(parsed.smartPersonalizedCopy) : true,
      practicedTodayDate:
        typeof parsed.practicedTodayDate === 'string' ? parsed.practicedTodayDate : '',
      lastTriggeredDate:
        typeof parsed.lastTriggeredDate === 'string' ? parsed.lastTriggeredDate : '',
      lastMorningDate:
        typeof parsed.lastMorningDate === 'string' ? parsed.lastMorningDate : '',
      lastStreakSaverDate:
        typeof parsed.lastStreakSaverDate === 'string' ? parsed.lastStreakSaverDate : '',
      lastTriggeredAt: typeof parsed.lastTriggeredAt === 'number' ? parsed.lastTriggeredAt : 0,
      snoozeUntil:
        typeof parsed.snoozeUntil === 'number' && Number.isFinite(parsed.snoozeUntil)
          ? parsed.snoozeUntil
          : null,
    };
  } catch {
    return {...DEFAULT_SETTINGS};
  }
}

function writeReminderSettingsInternal(next: ReminderSettings): ReminderSettings {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(SETTINGS_CHANGED_EVENT, {detail: next}));
    } catch {
      // Ignore storage quota errors
    }
    syncSettingsWithServiceWorker(next);
  }
  return next;
}

export function saveReminderSettings(patch: Partial<ReminderSettings>): ReminderSettings {
  const current = getReminderSettings();
  const next: ReminderSettings = {
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : current.enabled,
    time: patch.time !== undefined ? sanitizeTime(patch.time, current.time) : current.time,
    days: patch.days !== undefined ? sanitizeDays(patch.days) : current.days,
    customMessage:
      patch.customMessage !== undefined ? patch.customMessage.slice(0, 160) : current.customMessage,
    streakSaverEnabled:
      patch.streakSaverEnabled !== undefined
        ? Boolean(patch.streakSaverEnabled)
        : current.streakSaverEnabled,
    streakSaverTime:
      patch.streakSaverTime !== undefined
        ? sanitizeTime(patch.streakSaverTime, current.streakSaverTime)
        : current.streakSaverTime,
    morningSparkEnabled:
      patch.morningSparkEnabled !== undefined
        ? Boolean(patch.morningSparkEnabled)
        : current.morningSparkEnabled,
    morningSparkTime:
      patch.morningSparkTime !== undefined
        ? sanitizeTime(patch.morningSparkTime, current.morningSparkTime)
        : current.morningSparkTime,
    quietHoursEnabled:
      patch.quietHoursEnabled !== undefined
        ? Boolean(patch.quietHoursEnabled)
        : current.quietHoursEnabled,
    quietStart:
      patch.quietStart !== undefined
        ? sanitizeTime(patch.quietStart, current.quietStart)
        : current.quietStart,
    quietEnd:
      patch.quietEnd !== undefined
        ? sanitizeTime(patch.quietEnd, current.quietEnd)
        : current.quietEnd,
    soundEnabled: patch.soundEnabled !== undefined ? Boolean(patch.soundEnabled) : current.soundEnabled,
    smartPersonalizedCopy:
      patch.smartPersonalizedCopy !== undefined
        ? Boolean(patch.smartPersonalizedCopy)
        : current.smartPersonalizedCopy,
    practicedTodayDate:
      patch.practicedTodayDate !== undefined ? patch.practicedTodayDate : current.practicedTodayDate,
    lastTriggeredDate:
      patch.lastTriggeredDate !== undefined ? patch.lastTriggeredDate : current.lastTriggeredDate,
    lastMorningDate:
      patch.lastMorningDate !== undefined ? patch.lastMorningDate : current.lastMorningDate,
    lastStreakSaverDate:
      patch.lastStreakSaverDate !== undefined
        ? patch.lastStreakSaverDate
        : current.lastStreakSaverDate,
    lastTriggeredAt:
      patch.lastTriggeredAt !== undefined ? patch.lastTriggeredAt : current.lastTriggeredAt,
    snoozeUntil: patch.snoozeUntil !== undefined ? patch.snoozeUntil : current.snoozeUntil,
  };

  if (patch.time !== undefined && patch.time !== current.time) {
    const now = new Date();
    const {hours, minutes} = parseTimeParts(next.time);
    const todayTarget = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
    if (todayTarget.getTime() > now.getTime()) {
      next.lastTriggeredDate = '';
    }
    next.snoozeUntil = null;
  }

  return writeReminderSettingsInternal(next);
}

export function applySyncedReminderSettings(patch: {
  enabled?: boolean;
  time?: string;
  days?: number[];
  customMessage?: string;
}): ReminderSettings {
  const current = getReminderSettings();
  const next: ReminderSettings = {
    ...current,
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : current.enabled,
    time: patch.time !== undefined ? sanitizeTime(patch.time, current.time) : current.time,
    days: patch.days !== undefined ? sanitizeDays(patch.days) : current.days,
    customMessage:
      patch.customMessage !== undefined && patch.customMessage.trim().length > 0
        ? patch.customMessage.trim().slice(0, 160)
        : current.customMessage,
  };
  return writeReminderSettingsInternal(next);
}

export function subscribeReminderSettings(listener: (settings: ReminderSettings) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const onCustom = (e: Event) => {
    const detail = (e as CustomEvent<ReminderSettings>).detail;
    listener(detail ?? getReminderSettings());
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      listener(getReminderSettings());
    }
  };
  window.addEventListener(SETTINGS_CHANGED_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(SETTINGS_CHANGED_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

// --- In-App Notification Center Inbox ---

function updateAppBadgeCount(unreadCount: number): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & {
    setAppBadge?: (contents?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    if (unreadCount > 0 && typeof nav.setAppBadge === 'function') {
      void nav.setAppBadge(unreadCount).catch(() => undefined);
    } else if (unreadCount <= 0 && typeof nav.clearAppBadge === 'function') {
      void nav.clearAppBadge().catch(() => undefined);
    }
  } catch {
    // ignore unsupported badge API
  }
}

export function getNotificationFeed(): AppNotificationItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FEED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 40) as AppNotificationItem[];
  } catch {
    return [];
  }
}

function writeNotificationFeed(items: AppNotificationItem[]): AppNotificationItem[] {
  const capped = items.slice(0, 40);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FEED_STORAGE_KEY, JSON.stringify(capped));
      window.dispatchEvent(new CustomEvent(FEED_CHANGED_EVENT, {detail: capped}));
    } catch {
      // ignore storage quota errors
    }
    const unread = capped.filter((i) => !i.read).length;
    updateAppBadgeCount(unread);
  }
  return capped;
}

export function getUnreadNotificationCount(): number {
  return getNotificationFeed().filter((i) => !i.read).length;
}

export function pushInAppNotification(item: {
  id?: string;
  category: NotificationCategory;
  title: string;
  body: string;
  action?: NotificationActionTarget;
  createdAtMs?: number;
  read?: boolean;
}): AppNotificationItem {
  const id = item.id || `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const existing = getNotificationFeed();
  if (existing.some((x) => x.id === id)) {
    return existing.find((x) => x.id === id)!;
  }
  const entry: AppNotificationItem = {
    id,
    category: item.category,
    title: item.title.slice(0, 100),
    body: item.body.slice(0, 240),
    createdAtMs: item.createdAtMs ?? Date.now(),
    read: Boolean(item.read),
    action: item.action,
  };
  writeNotificationFeed([entry, ...existing]);
  return entry;
}

export function markNotificationRead(id: string): void {
  const feed = getNotificationFeed();
  const next = feed.map((item) => (item.id === id ? {...item, read: true} : item));
  writeNotificationFeed(next);
}

export function markAllNotificationsRead(): void {
  const feed = getNotificationFeed();
  const next = feed.map((item) => ({...item, read: true}));
  writeNotificationFeed(next);
}

export function clearNotificationFeed(): void {
  writeNotificationFeed([]);
}

export function subscribeNotificationFeed(listener: (items: AppNotificationItem[]) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const onCustom = (e: Event) => {
    const detail = (e as CustomEvent<AppNotificationItem[]>).detail;
    listener(detail ?? getNotificationFeed());
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === FEED_STORAGE_KEY) {
      listener(getNotificationFeed());
    }
  };
  window.addEventListener(FEED_CHANGED_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(FEED_CHANGED_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

export function syncAdminAnnouncementsToFeed(announcements: AnnouncementDoc[]): void {
  if (typeof window === 'undefined' || !Array.isArray(announcements) || announcements.length === 0) return;
  try {
    const rawSeen = window.localStorage.getItem(ANNOUNCEMENT_SEEN_KEY);
    const seenIds = new Set<string>(rawSeen ? (JSON.parse(rawSeen) as string[]) : []);
    let changed = false;

    announcements.forEach((ann) => {
      if (!ann.active) return;
      const notifId = `ann_${ann.noteId}`;
      if (!seenIds.has(ann.noteId)) {
        seenIds.add(ann.noteId);
        changed = true;
        pushInAppNotification({
          id: notifId,
          category: 'ANNOUNCEMENT',
          title: ann.title,
          body: ann.body,
          action: {tab: 'HOME', label: 'View Update'},
        });
      }
    });

    if (changed) {
      window.localStorage.setItem(ANNOUNCEMENT_SEEN_KEY, JSON.stringify(Array.from(seenIds).slice(-80)));
    }
  } catch {
    // ignore storage errors
  }
}

export function seedDailyBriefingIfNeeded(ctx: NotificationLearnerContext): void {
  if (typeof window === 'undefined') return;
  try {
    const todayKey = formatLocalDateKey();
    const lastBriefingDate = window.localStorage.getItem(DAILY_BRIEFING_DATE_KEY);
    if (lastBriefingDate === todayKey) return;
    window.localStorage.setItem(DAILY_BRIEFING_DATE_KEY, todayKey);

    const wotd = ctx.wordOfDay;
    const lang = ctx.explainLanguage ?? 'ENGLISH';
    const name = ctx.displayName?.trim() || 'Learner';
    const pendingMistakes = ctx.pendingMistakesCount ?? 0;

    if (wotd) {
      const body =
        lang === 'BENGALI'
          ? `${name}, আজকের নতুন শব্দ "${wotd.word}" (${wotd.phonetic})${wotd.bengaliMeaning ? ` — ${wotd.bengaliMeaning}` : ''}। এখনই শুনে প্র্যাকটিস করো!`
          : lang === 'HINDI'
            ? `${name}, आज का शब्द "${wotd.word}" (${wotd.phonetic})${wotd.hindiMeaning ? ` — ${wotd.hindiMeaning}` : ''}। बोलने का अभ्यास करें!`
            : `Today's Word: "${wotd.word}" (${wotd.phonetic}). Tap to listen and build a sentence!`;
      pushInAppNotification({
        id: `briefing_${todayKey}`,
        category: 'WORD_OF_DAY',
        title: `Word of the Day · ${wotd.word}`,
        body,
        action: {tab: 'PRACTICE', practiceModule: 'VOCABULARY', label: 'Learn Word'},
      });
    }

    if (pendingMistakes > 0) {
      pushInAppNotification({
        id: `vault_nudge_${todayKey}`,
        category: 'MISTAKE_REVIEW',
        title: `${pendingMistakes} Mistake${pendingMistakes > 1 ? 's' : ''} Waiting in Vault`,
        body:
          lang === 'BENGALI'
            ? `তোমার Mistake Vault-এ ${pendingMistakes}টি ভুল সেভ করা আছে—রিভিশন দিলে ইংরেজি আরও নিখুঁত হবে!`
            : `You have ${pendingMistakes} saved slip${pendingMistakes > 1 ? 's' : ''} ready to review and mark as mastered.`,
        action: {tab: 'PRACTICE', practiceModule: 'MISTAKE_VAULT', label: 'Open Vault'},
      });
    }
  } catch {
    // ignore storage errors
  }
}

export function recordDailyPracticeCompleted(activitySummary?: string): void {
  const todayKey = formatLocalDateKey();
  const current = getReminderSettings();
  const firstToday = current.practicedTodayDate !== todayKey;
  saveReminderSettings({
    practicedTodayDate: todayKey,
    snoozeUntil: null,
  });
  void markPracticedOnPushServer(todayKey);

  if (firstToday && activitySummary) {
    pushInAppNotification({
      id: `daily_goal_done_${todayKey}`,
      category: 'ACHIEVEMENT',
      title: 'Daily Streak Protected!',
      body: `Great job! ${activitySummary} — your streak is safe for today.`,
      action: {tab: 'PROGRESS', label: 'View Progress'},
      read: true,
    });
  }
}

export function subscribeInAppReminders(listener: (payload: PracticeReminderPayload) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<PracticeReminderPayload>).detail;
    if (detail) listener(detail);
  };
  window.addEventListener(IN_APP_REMINDER_EVENT, handler);
  return () => window.removeEventListener(IN_APP_REMINDER_EVENT, handler);
}

export function dispatchOpenTargetFromNotification(target: {tab?: AppTab; practiceModule?: PracticeModule}): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_TARGET_EVENT, {detail: target}));
}

export function subscribeOpenTargetFromNotification(
  listener: (target: {tab?: AppTab; practiceModule?: PracticeModule}) => void,
): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<{tab?: AppTab; practiceModule?: PracticeModule}>).detail;
    listener(detail ?? {tab: 'TUTOR'});
  };
  window.addEventListener(OPEN_TARGET_EVENT, handler);
  return () => window.removeEventListener(OPEN_TARGET_EVENT, handler);
}

export function getNotificationPermissionStatus(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export function subscribeNotificationPermission(
  listener: (status: NotificationPermissionState) => void,
): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = () => listener(getNotificationPermissionStatus());
  window.addEventListener(PERMISSION_CHANGED_EVENT, handler);

  let permStatus: PermissionStatus | null = null;
  if ('permissions' in navigator && typeof navigator.permissions.query === 'function') {
    void navigator.permissions
      .query({name: 'notifications'})
      .then((status) => {
        permStatus = status;
        status.onchange = () => {
          listener(getNotificationPermissionStatus());
        };
      })
      .catch(() => undefined);
  }

  return () => {
    window.removeEventListener(PERMISSION_CHANGED_EVENT, handler);
    if (permStatus) permStatus.onchange = null;
  };
}

export async function ensureServiceWorkerRegistered(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    let registration = await navigator.serviceWorker.getRegistration('/');
    if (!registration) {
      registration = await navigator.serviceWorker.register('/sw.js', {scope: '/'});
    }
    const readyReg = await navigator.serviceWorker.ready.catch(() => registration);
    const activeReg = readyReg || registration;
    if (activeReg && 'periodicSync' in activeReg) {
      try {
        const periodicSync = (activeReg as ServiceWorkerRegistration & {
          periodicSync?: {
            register: (tag: string, options?: {minInterval?: number}) => Promise<void>;
          };
        }).periodicSync;
        await periodicSync?.register('speakmate-daily-reminder', {
          minInterval: 15 * 60 * 1000,
        });
      } catch {
        // Periodic sync permission not granted or unsupported
      }
    }
    syncSettingsWithServiceWorker(getReminderSettings());
    if (getNotificationPermissionStatus() === 'granted') {
      void syncWebPushSubscription();
    }
    return activeReg || null;
  } catch {
    return null;
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    setWebPushStatus('unsupported');
    return 'unsupported';
  }
  try {
    const result = await window.Notification.requestPermission();
    await ensureServiceWorkerRegistered();
    if (result === 'granted') {
      await syncWebPushSubscription();
    } else if (result === 'denied') {
      setWebPushStatus('blocked');
    } else {
      setWebPushStatus('prompt');
    }
    window.dispatchEvent(new CustomEvent(PERMISSION_CHANGED_EVENT, {detail: result}));
    return result;
  } catch {
    const current = getNotificationPermissionStatus();
    window.dispatchEvent(new CustomEvent(PERMISSION_CHANGED_EVENT, {detail: current}));
    return current;
  }
}

export function playNotificationChime(): void {
  if (typeof window === 'undefined') return;
  const settings = getReminderSettings();
  if (!settings.soundEnabled) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [587.33, 880]; // D5 -> A5 gentle pleasant chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.45);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 1200);
  } catch {
    // Ignore autoplay audio restrictions
  }
}

export function getNextReminderDate(settings: ReminderSettings, now: Date = new Date()): Date | null {
  if (!settings.enabled) return null;

  if (settings.snoozeUntil && settings.snoozeUntil > now.getTime()) {
    return new Date(settings.snoozeUntil);
  }

  const {hours, minutes} = parseTimeParts(settings.time);
  const todayKey = formatLocalDateKey(now);
  const allowedDays = new Set(settings.days.length > 0 ? settings.days : ALL_DAYS);

  for (let offset = 0; offset <= 7; offset += 1) {
    const candidate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + offset,
      hours,
      minutes,
      0,
      0,
    );
    if (!allowedDays.has(candidate.getDay())) continue;
    if (offset === 0 && settings.lastTriggeredDate === todayKey) continue;
    if (candidate.getTime() <= now.getTime()) continue;
    return candidate;
  }

  return null;
}

export function formatNextReminderSummary(settings: ReminderSettings, now: Date = new Date()): string {
  if (!settings.enabled) return 'Reminders paused';
  const next = getNextReminderDate(settings, now);
  if (!next) return 'No upcoming day selected';

  const diffMs = Math.max(0, next.getTime() - now.getTime());
  const totalMins = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;

  let countdown = '';
  if (totalMins <= 1) {
    countdown = 'in under 1 min';
  } else if (hours === 0) {
    countdown = `in ${mins}m`;
  } else if (hours < 24) {
    countdown = mins > 0 ? `in ${hours}h ${mins}m` : `in ${hours}h`;
  } else {
    const days = Math.floor(hours / 24);
    countdown = days === 1 ? 'Tomorrow' : `in ${days} days`;
  }

  const timeLabel = next.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
  const sameDay = formatLocalDateKey(next) === formatLocalDateKey(now);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const isTomorrow = formatLocalDateKey(next) === formatLocalDateKey(tomorrow);

  if (sameDay) return `Today at ${timeLabel} (${countdown})`;
  if (isTomorrow) return `Tomorrow at ${timeLabel}`;
  const weekday = next.toLocaleDateString([], {weekday: 'short'});
  return `${weekday} at ${timeLabel}`;
}

export function snoozeDailyReminder(minutes: number = 15): ReminderSettings {
  const safeMinutes = Math.max(1, Math.min(240, minutes));
  return saveReminderSettings({
    snoozeUntil: Date.now() + safeMinutes * 60 * 1000,
  });
}

export async function triggerPracticeNotification(options: {
  title?: string;
  body?: string;
  category?: NotificationCategory;
  tag?: string;
  action?: NotificationActionTarget;
  isManualPreview?: boolean;
} = {}): Promise<{osShown: boolean; inAppShown: boolean}> {
  const settings = getReminderSettings();
  const title = options.title || 'Daily English Practice Time';
  const body = (options.body || settings.customMessage || DEFAULT_REMINDER_MESSAGE).trim();
  const category: NotificationCategory = options.category || 'DAILY_PRACTICE';
  const action: NotificationActionTarget = options.action || {tab: 'TUTOR', label: 'Start Speaking'};
  const tag = options.tag || 'speakmate-daily-practice';

  const id = `trig_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
  const payload: PracticeReminderPayload = {
    id,
    category,
    title,
    body,
    triggeredAt: Date.now(),
    isManualPreview: options.isManualPreview,
    action,
  };

  // Log into Notification Center Inbox cleanly
  pushInAppNotification({
    id,
    category,
    title,
    body,
    action,
    createdAtMs: payload.triggeredAt,
    read: false,
  });

  playNotificationChime();

  const deepUrl = action.practiceModule
    ? `/?tab=${action.tab}&module=${action.practiceModule}`
    : `/?tab=${action.tab}`;

  let osShown = false;
  if (getNotificationPermissionStatus() === 'granted') {
    const swOptions: NotificationOptions & {
      renotify?: boolean;
      vibrate?: number[];
      actions?: {action: string; title: string}[];
    } = {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag,
      renotify: true,
      vibrate: [200, 100, 200],
      data: {
        url: deepUrl,
        tab: action.tab,
        practiceModule: action.practiceModule,
      },
      actions: [
        {action: 'open', title: action.label},
        {action: 'snooze', title: 'Snooze 15m'},
      ],
    };

    try {
      const reg = await ensureServiceWorkerRegistered();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, swOptions);
        osShown = true;
      } else {
        const notif = new window.Notification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag,
        });
        notif.onclick = () => {
          window.focus();
          dispatchOpenTargetFromNotification({tab: action.tab, practiceModule: action.practiceModule});
          notif.close();
        };
        osShown = true;
      }
    } catch {
      try {
        const notif = new window.Notification(title, {
          body,
          icon: '/pwa-192x192.png',
          tag,
        });
        notif.onclick = () => {
          window.focus();
          dispatchOpenTargetFromNotification({tab: action.tab, practiceModule: action.practiceModule});
          notif.close();
        };
        osShown = true;
      } catch {
        osShown = false;
      }
    }
  }

  let inAppShown = false;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(IN_APP_REMINDER_EVENT, {detail: payload}));
    inAppShown = true;
  }

  return {osShown, inAppShown};
}

export function startDailyReminderScheduler(options?: {
  canNotify?: () => boolean;
}): () => void {
  if (typeof window === 'undefined') return () => undefined;

  let timeoutId: number | null = null;
  let intervalId: number | null = null;
  let stopped = false;

  const canNotifyNow = () => (options?.canNotify ? options.canNotify() : true);

  const checkAndTriggerIfDue = () => {
    if (stopped || !canNotifyNow()) return;
    const settings = getReminderSettings();
    if (!settings.enabled) return;

    const now = new Date();
    const nowMs = now.getTime();
    const todayKey = formatLocalDateKey(now);
    const inQuiet = isWithinQuietHours(settings, now);

    // 1. Active Snooze (respect user snooze even during quiet hours unless disabled)
    if (settings.snoozeUntil && nowMs >= settings.snoozeUntil) {
      const copy = buildSmartReminderCopy('PRIMARY', settings);
      saveReminderSettings({
        snoozeUntil: null,
        lastTriggeredDate: todayKey,
        lastTriggeredAt: nowMs,
      });
      void triggerPracticeNotification({
        title: `Snoozed · ${copy.title}`,
        body: copy.body,
        category: copy.category,
        tag: copy.tag,
        action: copy.action,
      });
      return;
    }

    if (inQuiet) return;

    // 2. Morning Spark slot (Word of the Day / Mistake Vault warm-up)
    if (settings.morningSparkEnabled && settings.lastMorningDate !== todayKey) {
      const {hours, minutes} = parseTimeParts(settings.morningSparkTime);
      const morningTarget = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
      // Fire if we're past morning time and before primary time
      const primaryParts = parseTimeParts(settings.time);
      const primaryTarget = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        primaryParts.hours,
        primaryParts.minutes,
        0,
        0,
      );
      if (nowMs >= morningTarget.getTime() && nowMs < primaryTarget.getTime()) {
        const copy = buildSmartReminderCopy('MORNING_SPARK', settings);
        saveReminderSettings({lastMorningDate: todayKey});
        void triggerPracticeNotification({
          title: copy.title,
          body: copy.body,
          category: copy.category,
          tag: copy.tag,
          action: copy.action,
        });
        return;
      }
    }

    // 3. Primary Daily Reminder slot
    if (settings.days.includes(now.getDay()) && settings.lastTriggeredDate !== todayKey) {
      const {hours, minutes} = parseTimeParts(settings.time);
      const todayTarget = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
      if (nowMs >= todayTarget.getTime()) {
        const copy = buildSmartReminderCopy('PRIMARY', settings);
        saveReminderSettings({
          lastTriggeredDate: todayKey,
          lastTriggeredAt: nowMs,
          snoozeUntil: null,
        });
        void triggerPracticeNotification({
          title: copy.title,
          body: copy.body,
          category: copy.category,
          tag: copy.tag,
          action: copy.action,
        });
        return;
      }
    }

    // 4. Streak Saver Evening Alert (ONLY fires if user hasn't practiced today!)
    if (
      settings.streakSaverEnabled &&
      settings.practicedTodayDate !== todayKey &&
      settings.lastStreakSaverDate !== todayKey
    ) {
      const {hours, minutes} = parseTimeParts(settings.streakSaverTime);
      const saverTarget = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
      if (nowMs >= saverTarget.getTime()) {
        const copy = buildSmartReminderCopy('STREAK_SAVER', settings);
        saveReminderSettings({lastStreakSaverDate: todayKey});
        void triggerPracticeNotification({
          title: copy.title,
          body: copy.body,
          category: copy.category,
          tag: copy.tag,
          action: copy.action,
        });
      }
    }
  };

  const scheduleNextWakeup = () => {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
      timeoutId = null;
    }
    if (stopped) return;

    const settings = getReminderSettings();
    if (!settings.enabled) return;

    const now = new Date();
    const next = getNextReminderDate(settings, now);
    if (!next) return;

    const delayMs = Math.max(500, Math.min(next.getTime() - now.getTime() + 150, 30 * 60 * 1000));
    timeoutId = window.setTimeout(() => {
      checkAndTriggerIfDue();
      scheduleNextWakeup();
    }, delayMs);
  };

  void ensureServiceWorkerRegistered();

  // Listen to Service Worker click/action broadcasts
  const onServiceWorkerMessage = (event: MessageEvent) => {
    const msg = event.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'OPEN_TARGET_FROM_NOTIFICATION') {
      dispatchOpenTargetFromNotification({
        tab: msg.tab as AppTab | undefined,
        practiceModule: msg.practiceModule as PracticeModule | undefined,
      });
    } else if (msg.type === 'OPEN_TUTOR_FROM_NOTIFICATION') {
      dispatchOpenTargetFromNotification({tab: 'TUTOR'});
    } else if (msg.type === 'REMINDER_SNOOZED' && typeof msg.snoozeUntil === 'number') {
      saveReminderSettings({snoozeUntil: msg.snoozeUntil});
    } else if (msg.type === 'PUSH_RECEIVED_BROADCAST' && msg.payload) {
      const p = msg.payload as {
        title?: string;
        body?: string;
        category?: NotificationCategory;
        tab?: AppTab;
        practiceModule?: PracticeModule;
        actionLabel?: string;
      };
      if (p.title && p.body) {
        pushInAppNotification({
          category: p.category || 'DAILY_PRACTICE',
          title: p.title,
          body: p.body,
          action: {
            tab: p.tab || 'TUTOR',
            practiceModule: p.practiceModule,
            label: p.actionLabel || 'Open SpeakMate',
          },
        });
      }
    }
  };
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', onServiceWorkerMessage);
  }

  let gestureListenerAttached = false;
  const onFirstUserGesture = () => {
    gestureListenerAttached = false;
    window.removeEventListener('pointerdown', onFirstUserGesture, true);
    window.removeEventListener('keydown', onFirstUserGesture, true);

    if (stopped || !canNotifyNow()) return;
    const settings = getReminderSettings();
    if (!settings.enabled || getNotificationPermissionStatus() !== 'default') return;

    try {
      if (window.sessionStorage.getItem(PERMISSION_PROMPTED_SESSION_KEY) === '1') {
        return;
      }
      window.sessionStorage.setItem(PERMISSION_PROMPTED_SESSION_KEY, '1');
    } catch {
      // Ignore sessionStorage restrictions
    }
    void requestNotificationPermission();
  };

  if (
    getReminderSettings().enabled &&
    getNotificationPermissionStatus() === 'default' &&
    !isRunningInEmbeddedFrame()
  ) {
    gestureListenerAttached = true;
    window.addEventListener('pointerdown', onFirstUserGesture, true);
    window.addEventListener('keydown', onFirstUserGesture, true);
  }

  checkAndTriggerIfDue();
  scheduleNextWakeup();

  intervalId = window.setInterval(() => {
    checkAndTriggerIfDue();
  }, 15 * 1000);

  const onVisibilityOrFocus = () => {
    if (document.visibilityState === 'visible') {
      checkAndTriggerIfDue();
      scheduleNextWakeup();
    }
  };

  const unsubSettings = subscribeReminderSettings(() => {
    checkAndTriggerIfDue();
    scheduleNextWakeup();
  });

  window.addEventListener('focus', onVisibilityOrFocus);
  document.addEventListener('visibilitychange', onVisibilityOrFocus);

  return () => {
    stopped = true;
    if (timeoutId !== null) window.clearTimeout(timeoutId);
    if (intervalId !== null) window.clearInterval(intervalId);
    if (gestureListenerAttached) {
      window.removeEventListener('pointerdown', onFirstUserGesture, true);
      window.removeEventListener('keydown', onFirstUserGesture, true);
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.removeEventListener('message', onServiceWorkerMessage);
    }
    unsubSettings();
    window.removeEventListener('focus', onVisibilityOrFocus);
    document.removeEventListener('visibilitychange', onVisibilityOrFocus);
  };
}
