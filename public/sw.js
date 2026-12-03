const CACHE_NAME = 'speakmate-shell-v8';
const PRECACHE_URLS = [
  '/manifest.webmanifest',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

const IDB_NAME = 'speakmate-notifications-db';
const IDB_STORE = 'schedule';
const IDB_KEY = 'daily_reminder';
const IDB_CTX_KEY = 'learner_context';

function openReminderDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

async function readKeyFromIdb(key) {
  try {
    const db = await openReminderDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const getReq = store.get(key);
      getReq.onsuccess = () => resolve(getReq.result || null);
      getReq.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeKeyToIdb(key, value) {
  try {
    const db = await openReminderDb();
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    // Ignore storage failures
  }
}

function formatLocalDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseHHMM(hhmm, fallbackH, fallbackM) {
  const parts = String(hhmm || '').split(':');
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return {hours: fallbackH, minutes: fallbackM};
  return {hours: h, minutes: m};
}

function isWithinQuietHours(settings, date) {
  if (!settings || !settings.quietHoursEnabled) return false;
  const start = parseHHMM(settings.quietStart, 22, 30);
  const end = parseHHMM(settings.quietEnd, 7, 0);
  const nowMin = date.getHours() * 60 + date.getMinutes();
  const startMin = start.hours * 60 + start.minutes;
  const endMin = end.hours * 60 + end.minutes;
  if (startMin === endMin) return false;
  if (startMin < endMin) {
    return nowMin >= startMin && nowMin < endMin;
  }
  return nowMin >= startMin || nowMin < endMin;
}

async function scheduleTimestampTriggers(triggers) {
  if (!Array.isArray(triggers)) return;
  if (typeof TimestampTrigger === 'undefined') return;
  try {
    const existing = await self.registration.getNotifications({includeTriggered: true});
    for (const notif of existing) {
      if (notif.tag && notif.tag.endsWith('-trigger')) {
        notif.close();
      }
    }
    for (const item of triggers) {
      if (!item || !item.timestamp || item.timestamp <= Date.now()) continue;
      const deepUrl = item.practiceModule
        ? `/?tab=${item.tab || 'TUTOR'}&module=${item.practiceModule}`
        : `/?tab=${item.tab || 'TUTOR'}`;
      await self.registration.showNotification(item.title || 'SpeakMate AI Reminder', {
        body: item.body || 'Time for English speaking practice!',
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: item.tag || 'speakmate-scheduled-trigger',
        renotify: true,
        vibrate: [200, 100, 200],
        showTrigger: new TimestampTrigger(item.timestamp),
        data: {
          url: deepUrl,
          tab: item.tab || 'TUTOR',
          practiceModule: item.practiceModule,
        },
        actions: [
          {action: 'open', title: item.actionLabel || 'Start Speaking'},
          {action: 'snooze', title: 'Snooze 15m'},
        ],
      });
    }
  } catch {
    // TimestampTrigger not supported on this platform
  }
}

async function checkAndFireDueBackgroundReminder() {
  const settings = await readKeyFromIdb(IDB_KEY);
  if (!settings || !settings.enabled) return;
  if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') return;

  const ctx = (await readKeyFromIdb(IDB_CTX_KEY)) || {};
  const now = new Date();
  const nowMs = now.getTime();
  const todayKey = formatLocalDateKey(now);
  const name = (ctx && ctx.displayName) || 'Learner';
  const streak = Math.max(1, Number((ctx && ctx.streakDays) || 1));

  // 1. Snooze always wakes up when due
  if (settings.snoozeUntil && nowMs >= settings.snoozeUntil) {
    await writeKeyToIdb(IDB_KEY, {
      ...settings,
      snoozeUntil: null,
      lastTriggeredDate: todayKey,
      lastTriggeredAt: nowMs,
    });
    await showNativeReminderNotification(
      'SpeakMate AI · Snoozed Practice Reminder',
      settings.customMessage || 'Time for 5 minutes of English speaking practice with SpeakMate AI!',
      {tag: 'speakmate-daily-practice', tab: 'TUTOR', actionLabel: 'Start Speaking'},
    );
    return;
  }

  if (isWithinQuietHours(settings, now)) return;

  const primaryParts = parseHHMM(settings.time, 19, 0);
  const primaryTarget = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    primaryParts.hours,
    primaryParts.minutes,
    0,
    0,
  );

  // 2. Morning Spark
  if (settings.morningSparkEnabled && settings.lastMorningDate !== todayKey) {
    const mParts = parseHHMM(settings.morningSparkTime, 8, 30);
    const morningTarget = new Date(now.getFullYear(), now.getMonth(), now.getDate(), mParts.hours, mParts.minutes, 0, 0);
    if (nowMs >= morningTarget.getTime() && nowMs < primaryTarget.getTime()) {
      await writeKeyToIdb(IDB_KEY, {...settings, lastMorningDate: todayKey});
      const pending = Number((ctx && ctx.pendingMistakesCount) || 0);
      await showNativeReminderNotification(
        pending > 0 ? 'Morning Mistake Review' : 'Morning 60s English Warm-Up',
        pending > 0
          ? `${name}, review ${pending} saved mistake(s) in your Vault in 2 minutes!`
          : `Good morning ${name}! Warm up with today's Word of the Day & 60s Fluency X-Ray.`,
        {
          tag: 'speakmate-morning-spark',
          tab: 'PRACTICE',
          practiceModule: pending > 0 ? 'MISTAKE_VAULT' : 'FLUENCY_XRAY',
          actionLabel: pending > 0 ? 'Open Vault' : '60s X-Ray',
        },
      );
      return;
    }
  }

  // 3. Primary Daily Reminder
  const days = Array.isArray(settings.days) && settings.days.length > 0 ? settings.days : [0, 1, 2, 3, 4, 5, 6];
  if (settings.lastTriggeredDate !== todayKey && days.includes(now.getDay()) && nowMs >= primaryTarget.getTime()) {
    await writeKeyToIdb(IDB_KEY, {
      ...settings,
      snoozeUntil: null,
      lastTriggeredDate: todayKey,
      lastTriggeredAt: nowMs,
    });
    await showNativeReminderNotification(
      'Daily English Practice Time',
      settings.customMessage || `${name}, ready for 5 minutes with your AI Coach? Keep your ${streak}-day streak!`,
      {tag: 'speakmate-daily-practice', tab: 'TUTOR', actionLabel: 'Start Speaking'},
    );
    return;
  }

  // 4. Streak Saver (auto-skipped if user already practiced today)
  if (
    settings.streakSaverEnabled &&
    settings.practicedTodayDate !== todayKey &&
    settings.lastStreakSaverDate !== todayKey
  ) {
    const sParts = parseHHMM(settings.streakSaverTime, 21, 15);
    const saverTarget = new Date(now.getFullYear(), now.getMonth(), now.getDate(), sParts.hours, sParts.minutes, 0, 0);
    if (nowMs >= saverTarget.getTime()) {
      await writeKeyToIdb(IDB_KEY, {...settings, lastStreakSaverDate: todayKey});
      await showNativeReminderNotification(
        `Streak Saver · ${streak}-Day Streak`,
        `${name}, don't lose your ${streak}-day streak! Complete 1 quick quiz or 60s speaking drill before midnight.`,
        {
          tag: 'speakmate-streak-saver',
          tab: 'PRACTICE',
          practiceModule: 'QUIZZES',
          actionLabel: 'Save Streak',
        },
      );
    }
  }
}

function showNativeReminderNotification(title, body, opts = {}) {
  const tab = opts.tab || 'TUTOR';
  const practiceModule = opts.practiceModule;
  const deepUrl = practiceModule ? `/?tab=${tab}&module=${practiceModule}` : `/?tab=${tab}`;
  return self.registration.showNotification(title, {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: opts.tag || 'speakmate-daily-practice',
    renotify: true,
    vibrate: [200, 100, 200],
    data: {url: deepUrl, tab, practiceModule},
    actions: [
      {action: 'open', title: opts.actionLabel || 'Start Speaking'},
      {action: 'snooze', title: 'Snooze 15m'},
    ],
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim())
      .then(() => checkAndFireDueBackgroundReminder().catch(() => undefined)),
  );
});

self.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'SYNC_REMINDER_SETTINGS' && msg.payload) {
    event.waitUntil(writeKeyToIdb(IDB_KEY, msg.payload));
  } else if (msg.type === 'SCHEDULE_NOTIFICATION_TRIGGERS' && Array.isArray(msg.triggers)) {
    event.waitUntil(scheduleTimestampTriggers(msg.triggers));
  } else if (msg.type === 'CHECK_REMINDER_DUE') {
    event.waitUntil(checkAndFireDueBackgroundReminder());
  }
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'speakmate-daily-reminder') {
    event.waitUntil(checkAndFireDueBackgroundReminder());
  }
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'SpeakMate AI',
    body: 'Time for 5 minutes of English speaking practice!',
    tag: 'speakmate-push',
    category: 'DAILY_PRACTICE',
    tab: 'TUTOR',
    practiceModule: undefined,
    actionLabel: 'Start Speaking',
  };
  try {
    if (event.data) {
      payload = {...payload, ...event.data.json()};
    }
  } catch {
    const text = event.data ? event.data.text() : '';
    if (text) payload.body = text;
  }

  event.waitUntil(
    (async () => {
      await showNativeReminderNotification(payload.title, payload.body, {
        tag: payload.tag || 'speakmate-push',
        tab: payload.tab || 'TUTOR',
        practiceModule: payload.practiceModule,
        actionLabel: payload.actionLabel || 'Open App',
      });

      const clients = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
      for (const client of clients) {
        client.postMessage({
          type: 'PUSH_RECEIVED_BROADCAST',
          payload,
        });
      }
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const {request} = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/ws') ||
    url.pathname.startsWith('/__/')
  ) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, clone))
            .catch(() => undefined);
        }
        return response;
      })
      .catch(() => caches.match(request)),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'snooze') {
    const snoozeUntil = Date.now() + 15 * 60 * 1000;
    event.waitUntil(
      (async () => {
        const current = await readKeyFromIdb(IDB_KEY);
        if (current) {
          await writeKeyToIdb(IDB_KEY, {...current, snoozeUntil});
        }
        const clients = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
        for (const client of clients) {
          client.postMessage({type: 'REMINDER_SNOOZED', snoozeUntil});
        }
      })(),
    );
    return;
  }

  const data = event.notification.data || {};
  const tab = data.tab || 'TUTOR';
  const practiceModule = data.practiceModule;
  const targetUrl =
    data.url || (practiceModule ? `/?tab=${tab}&module=${practiceModule}` : `/?tab=${tab}`);

  event.waitUntil(
    self.clients
      .matchAll({type: 'window', includeUncontrolled: true})
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.postMessage({
              type: 'OPEN_TARGET_FROM_NOTIFICATION',
              tab,
              practiceModule,
            });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      }),
  );
});
