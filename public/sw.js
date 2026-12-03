const CACHE_NAME = 'speakmate-shell-v6';
const PRECACHE_URLS = [
  '/manifest.webmanifest',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

const IDB_NAME = 'speakmate-notifications-db';
const IDB_STORE = 'schedule';
const IDB_KEY = 'daily_reminder';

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

async function readReminderFromIdb() {
  try {
    const db = await openReminderDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const getReq = store.get(IDB_KEY);
      getReq.onsuccess = () => resolve(getReq.result || null);
      getReq.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeReminderToIdb(settings) {
  try {
    const db = await openReminderDb();
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(settings, IDB_KEY);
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

async function checkAndFireDueBackgroundReminder() {
  const settings = await readReminderFromIdb();
  if (!settings || !settings.enabled) return;
  if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') return;

  const now = new Date();
  const nowMs = now.getTime();
  const todayKey = formatLocalDateKey(now);

  // Check active snooze
  if (settings.snoozeUntil && nowMs >= settings.snoozeUntil) {
    await writeReminderToIdb({
      ...settings,
      snoozeUntil: null,
      lastTriggeredDate: todayKey,
      lastTriggeredAt: nowMs,
    });
    await showNativeReminderNotification(
      'SpeakMate AI · Snoozed Practice Reminder',
      settings.customMessage || 'Time for 5 minutes of English speaking practice with SpeakMate AI!',
    );
    return;
  }

  if (settings.lastTriggeredDate === todayKey) return;
  const days = Array.isArray(settings.days) && settings.days.length > 0 ? settings.days : [0, 1, 2, 3, 4, 5, 6];
  if (!days.includes(now.getDay())) return;

  const parts = String(settings.time || '19:00').split(':');
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return;

  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
  if (nowMs >= target.getTime()) {
    await writeReminderToIdb({
      ...settings,
      snoozeUntil: null,
      lastTriggeredDate: todayKey,
      lastTriggeredAt: nowMs,
    });
    await showNativeReminderNotification(
      'Daily English Practice Time',
      settings.customMessage || 'Time for 5 minutes of English speaking practice with SpeakMate AI!',
    );
  }
}

function showNativeReminderNotification(title, body) {
  return self.registration.showNotification(title, {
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
    event.waitUntil(writeReminderToIdb(msg.payload));
  } else if (msg.type === 'CHECK_REMINDER_DUE') {
    event.waitUntil(checkAndFireDueBackgroundReminder());
  }
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'speakmate-daily-reminder') {
    event.waitUntil(checkAndFireDueBackgroundReminder());
  }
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
        const current = await readReminderFromIdb();
        if (current) {
          await writeReminderToIdb({...current, snoozeUntil});
        }
        const clients = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
        for (const client of clients) {
          client.postMessage({type: 'REMINDER_SNOOZED', snoozeUntil});
        }
      })(),
    );
    return;
  }

  const targetUrl =
    (event.notification.data && event.notification.data.url) || '/?tab=TUTOR';

  event.waitUntil(
    self.clients
      .matchAll({type: 'window', includeUncontrolled: true})
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.postMessage({type: 'OPEN_TUTOR_FROM_NOTIFICATION'});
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
