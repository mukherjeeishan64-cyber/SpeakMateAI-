export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export interface ReminderSettings {
  enabled: boolean;
  time: string; // 24-hour "HH:MM" in local timezone
  days: number[]; // 0 (Sunday) .. 6 (Saturday)
  customMessage: string;
  lastTriggeredDate: string; // Local "YYYY-MM-DD"
  lastTriggeredAt: number; // Epoch ms
  snoozeUntil: number | null; // Epoch ms when snoozed
}

export interface PracticeReminderPayload {
  title: string;
  body: string;
  triggeredAt: number;
  isManualPreview?: boolean;
}

const STORAGE_KEY = 'speakmate_daily_reminder_v1';
const PERMISSION_PROMPTED_SESSION_KEY = 'speakmate_notif_auto_prompted_v1';
const SETTINGS_CHANGED_EVENT = 'speakmate:reminder-settings-changed';
const PERMISSION_CHANGED_EVENT = 'speakmate:notification-permission-changed';
const IN_APP_REMINDER_EVENT = 'speakmate:in-app-reminder';
const OPEN_TUTOR_EVENT = 'speakmate:open-tutor-from-notification';

const IDB_NAME = 'speakmate-notifications-db';
const IDB_STORE = 'schedule';
const IDB_KEY = 'daily_reminder';

export const DEFAULT_REMINDER_MESSAGE =
  'Time for 5 minutes of English speaking practice with SpeakMate AI!';

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS = [1, 2, 3, 4, 5];

const DEFAULT_SETTINGS: ReminderSettings = {
  enabled: true,
  time: '19:00',
  days: ALL_DAYS,
  customMessage: DEFAULT_REMINDER_MESSAGE,
  lastTriggeredDate: '',
  lastTriggeredAt: 0,
  snoozeUntil: null,
};

function sanitizeTime(value: unknown): string {
  if (typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return value;
  }
  return DEFAULT_SETTINGS.time;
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

async function persistScheduleToIndexedDb(settings: ReminderSettings): Promise<void> {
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
      tx.objectStore(IDB_STORE).put(settings, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IndexedDB unavailability
  }
}

function syncSettingsWithServiceWorker(settings: ReminderSettings): void {
  void persistScheduleToIndexedDb(settings);
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      navigator.serviceWorker.controller?.postMessage({
        type: 'SYNC_REMINDER_SETTINGS',
        payload: settings,
      });
      void navigator.serviceWorker.ready
        .then((reg) => {
          reg.active?.postMessage({
            type: 'SYNC_REMINDER_SETTINGS',
            payload: settings,
          });
        })
        .catch(() => undefined);
    } catch {
      // Ignore postMessage failure
    }
  }
}

export function getReminderSettings(): ReminderSettings {
  if (typeof window === 'undefined') return {...DEFAULT_SETTINGS};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {...DEFAULT_SETTINGS};
    const parsed = JSON.parse(raw) as Partial<ReminderSettings>;
    return {
      enabled: parsed.enabled !== undefined ? Boolean(parsed.enabled) : true,
      time: sanitizeTime(parsed.time),
      days: sanitizeDays(parsed.days),
      customMessage:
        typeof parsed.customMessage === 'string' && parsed.customMessage.trim().length > 0
          ? parsed.customMessage.trim().slice(0, 160)
          : DEFAULT_REMINDER_MESSAGE,
      lastTriggeredDate: typeof parsed.lastTriggeredDate === 'string' ? parsed.lastTriggeredDate : '',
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
    time: patch.time !== undefined ? sanitizeTime(patch.time) : current.time,
    days: patch.days !== undefined ? sanitizeDays(patch.days) : current.days,
    customMessage:
      patch.customMessage !== undefined
        ? patch.customMessage.slice(0, 160)
        : current.customMessage,
    lastTriggeredDate:
      patch.lastTriggeredDate !== undefined ? patch.lastTriggeredDate : current.lastTriggeredDate,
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
    time: patch.time !== undefined ? sanitizeTime(patch.time) : current.time,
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

export function subscribeInAppReminders(listener: (payload: PracticeReminderPayload) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<PracticeReminderPayload>).detail;
    if (detail) listener(detail);
  };
  window.addEventListener(IN_APP_REMINDER_EVENT, handler);
  return () => window.removeEventListener(IN_APP_REMINDER_EVENT, handler);
}

export function subscribeOpenTutorFromNotification(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  window.addEventListener(OPEN_TUTOR_EVENT, listener);
  return () => window.removeEventListener(OPEN_TUTOR_EVENT, listener);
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
    return activeReg || null;
  } catch {
    return null;
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await window.Notification.requestPermission();
    await ensureServiceWorkerRegistered();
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
  isManualPreview?: boolean;
} = {}): Promise<{osShown: boolean; inAppShown: boolean}> {
  const settings = getReminderSettings();
  const title = options.title || 'Daily English Practice Time';
  const body = (options.body || settings.customMessage || DEFAULT_REMINDER_MESSAGE).trim();
  const payload: PracticeReminderPayload = {
    title,
    body,
    triggeredAt: Date.now(),
    isManualPreview: options.isManualPreview,
  };

  playNotificationChime();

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
      tag: 'speakmate-daily-practice',
      renotify: true,
      vibrate: [200, 100, 200],
      data: {url: '/?tab=TUTOR'},
      actions: [
        {action: 'practice', title: 'Start Speaking'},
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
          tag: 'speakmate-daily-practice',
        });
        notif.onclick = () => {
          window.focus();
          window.dispatchEvent(new CustomEvent(OPEN_TUTOR_EVENT));
          notif.close();
        };
        osShown = true;
      }
    } catch {
      try {
        const notif = new window.Notification(title, {
          body,
          icon: '/pwa-192x192.png',
          tag: 'speakmate-daily-practice',
        });
        notif.onclick = () => {
          window.focus();
          window.dispatchEvent(new CustomEvent(OPEN_TUTOR_EVENT));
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

    if (settings.snoozeUntil && nowMs >= settings.snoozeUntil) {
      saveReminderSettings({
        snoozeUntil: null,
        lastTriggeredDate: formatLocalDateKey(now),
        lastTriggeredAt: nowMs,
      });
      void triggerPracticeNotification({
        title: 'Snoozed Reminder · SpeakMate AI',
        body: settings.customMessage || DEFAULT_REMINDER_MESSAGE,
      });
      return;
    }

    const todayKey = formatLocalDateKey(now);
    if (settings.lastTriggeredDate === todayKey) return;
    if (!settings.days.includes(now.getDay())) return;

    const {hours, minutes} = parseTimeParts(settings.time);
    const todayTarget = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      hours,
      minutes,
      0,
      0,
    );

    if (nowMs >= todayTarget.getTime()) {
      saveReminderSettings({
        lastTriggeredDate: todayKey,
        lastTriggeredAt: nowMs,
        snoozeUntil: null,
      });
      void triggerPracticeNotification({
        title: 'Daily English Practice Time',
        body: settings.customMessage || DEFAULT_REMINDER_MESSAGE,
      });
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
    if (msg.type === 'OPEN_TUTOR_FROM_NOTIFICATION') {
      window.dispatchEvent(new CustomEvent(OPEN_TUTOR_EVENT));
    } else if (msg.type === 'REMINDER_SNOOZED' && typeof msg.snoozeUntil === 'number') {
      saveReminderSettings({snoozeUntil: msg.snoozeUntil});
    }
  };
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', onServiceWorkerMessage);
  }

  // Request OS notification permission cleanly inside the user's first genuine tap/keypress
  // (browsers block non-gesture Notification.requestPermission calls).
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
