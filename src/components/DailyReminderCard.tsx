import React, {useEffect, useState} from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  Moon,
  Send,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useAuth} from '../contexts/AuthContext.tsx';
import {
  ALL_DAYS,
  DEFAULT_REMINDER_MESSAGE,
  NotificationPermissionState,
  ReminderSettings,
  WEEKDAYS,
  WebPushStatus,
  buildSmartReminderCopy,
  formatNextReminderSummary,
  formatTime12h,
  getNotificationPermissionStatus,
  getReminderSettings,
  getWebPushStatus,
  isIosSafariNotStandalone,
  isPracticedToday,
  isRunningInEmbeddedFrame,
  requestNotificationPermission,
  saveReminderSettings,
  sendRealMobilePushTest,
  subscribeNotificationPermission,
  subscribeReminderSettings,
  subscribeWebPushStatus,
  syncWebPushSubscription,
  triggerPracticeNotification,
} from '../services/localNotificationService.ts';

interface DailyReminderCardProps {
  onToast: (msg: string) => void;
}

const DAY_LABELS = [
  {id: 0, short: 'Sun', letter: 'S'},
  {id: 1, short: 'Mon', letter: 'M'},
  {id: 2, short: 'Tue', letter: 'T'},
  {id: 3, short: 'Wed', letter: 'W'},
  {id: 4, short: 'Thu', letter: 'T'},
  {id: 5, short: 'Fri', letter: 'F'},
  {id: 6, short: 'Sat', letter: 'S'},
];

const TIME_PRESETS = [
  {label: '8:00 AM', value: '08:00'},
  {label: '1:00 PM', value: '13:00'},
  {label: '7:00 PM', value: '19:00'},
  {label: '9:00 PM', value: '21:00'},
];

export const DailyReminderCard: React.FC<DailyReminderCardProps> = ({onToast}) => {
  const {user, profile, updateProfileFields} = useAuth();
  const [settings, setSettings] = useState<ReminderSettings>(() => getReminderSettings());
  const [permission, setPermission] = useState<NotificationPermissionState>(() =>
    getNotificationPermissionStatus(),
  );
  const [webPush, setWebPush] = useState<{status: WebPushStatus; error: string}>(() =>
    getWebPushStatus(),
  );
  const [messageDraft, setMessageDraft] = useState(settings.customMessage);
  const [nowTick, setNowTick] = useState(() => new Date());
  const [sendingNow, setSendingNow] = useState(false);
  const [countdownSec, setCountdownSec] = useState<number | null>(null);
  const inIframe = isRunningInEmbeddedFrame();
  const iosNeedsHomeScreen = isIosSafariNotStandalone();
  const practicedToday = isPracticedToday(settings, nowTick);

  useEffect(() => {
    const unsub = subscribeReminderSettings((next) => {
      setSettings(next);
      setMessageDraft(next.customMessage);
    });
    const unsubPerm = subscribeNotificationPermission((status) => {
      setPermission(status);
    });
    const unsubPush = subscribeWebPushStatus((info) => {
      setWebPush(info);
    });
    if (getNotificationPermissionStatus() === 'granted') {
      void syncWebPushSubscription();
    }
    const timer = window.setInterval(() => {
      setNowTick(new Date());
      setPermission(getNotificationPermissionStatus());
    }, 15 * 1000);
    return () => {
      unsub();
      unsubPerm();
      unsubPush();
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (countdownSec === null) return;
    if (countdownSec <= 0) {
      setCountdownSec(null);
      return;
    }
    const id = window.setTimeout(() => {
      setCountdownSec((prev) => (prev !== null && prev > 1 ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [countdownSec]);

  const syncToAccount = (next: ReminderSettings) => {
    if (user && user.emailVerified && profile && profile.accountStatus !== 'BANNED') {
      void updateProfileFields({
        reminderEnabled: next.enabled,
        reminderTime: next.time,
        reminderDays: next.days,
        reminderMessage: next.customMessage,
      });
    }
  };

  const handleToggleEnabled = async () => {
    const nextEnabled = !settings.enabled;
    if (nextEnabled && permission === 'default') {
      const result = await requestNotificationPermission();
      setPermission(result);
    }
    const updated = saveReminderSettings({enabled: nextEnabled, snoozeUntil: null});
    setSettings(updated);
    syncToAccount(updated);
    onToast(
      nextEnabled
        ? `Smart daily reminders active for ${formatTime12h(updated.time)}.`
        : 'Daily speaking reminders paused.',
    );
  };

  const handleTimeChange = async (newTime: string) => {
    if (!newTime) return;
    if (permission === 'default') {
      const result = await requestNotificationPermission();
      setPermission(result);
    }
    const updated = saveReminderSettings({time: newTime, enabled: true});
    setSettings(updated);
    syncToAccount(updated);
    onToast(`Primary reminder updated to ${formatTime12h(updated.time)}.`);
  };

  const handleToggleDay = (dayId: number) => {
    const has = settings.days.includes(dayId);
    if (has && settings.days.length === 1) {
      onToast('Select at least one day for your reminder.');
      return;
    }
    const nextDays = has
      ? settings.days.filter((d) => d !== dayId)
      : [...settings.days, dayId].sort((a, b) => a - b);
    const updated = saveReminderSettings({days: nextDays});
    setSettings(updated);
    syncToAccount(updated);
  };

  const handleSetDayGroup = (days: number[]) => {
    const updated = saveReminderSettings({days});
    setSettings(updated);
    syncToAccount(updated);
  };

  const handleRequestPermission = async () => {
    const result = await requestNotificationPermission();
    setPermission(result);
    if (result === 'granted') {
      onToast('OS & background notifications enabled!');
    } else if (result === 'denied') {
      onToast(
        inIframe
          ? 'Browser blocks notification prompts inside preview frames. Open in a full tab to allow OS notifications.'
          : 'Notifications are blocked in your browser site settings. Allow them from the address bar.',
      );
    } else {
      onToast('Click Allow when your browser asks for notification permission.');
    }
  };

  const handleSaveMessage = () => {
    const trimmed = messageDraft.trim() || DEFAULT_REMINDER_MESSAGE;
    const updated = saveReminderSettings({customMessage: trimmed});
    setSettings(updated);
    setMessageDraft(updated.customMessage);
    syncToAccount(updated);
    onToast('Reminder note saved.');
  };

  const handleTestNotification = async (
    slot: 'PRIMARY' | 'STREAK_SAVER',
    delaySeconds: number = 0,
  ) => {
    if (sendingNow) return;
    setSendingNow(true);
    try {
      if (permission === 'default') {
        const res = await requestNotificationPermission();
        setPermission(res);
      }

      const pushResult = await sendRealMobilePushTest({delaySeconds, slot});
      if (pushResult.ok) {
        if (delaySeconds > 0) {
          setCountdownSec(delaySeconds);
          onToast(
            `Minimize or lock your phone now! Push arriving in your mobile notification bar in ${delaySeconds}s.`,
          );
        } else {
          onToast('Real push alert sent to your mobile notification bar!');
        }
        return;
      }

      if (delaySeconds > 0) {
        onToast(pushResult.error || 'Could not schedule background mobile push.');
        return;
      }

      const copy = buildSmartReminderCopy(slot, settings);
      const {osShown} = await triggerPracticeNotification({
        title: copy.title,
        body: copy.body,
        category: copy.category,
        tag: `${copy.tag}-preview`,
        action: copy.action,
        isManualPreview: true,
      });
      onToast(
        osShown
          ? 'System notification bar alert delivered!'
          : pushResult.error || 'Alert delivered to your Notification Center.',
      );
    } finally {
      setSendingNow(false);
    }
  };

  const nextSummary = formatNextReminderSummary(settings, nowTick);

  return (
    <section
      id="daily-reminder-settings"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6"
    >
      {/* Header + Master Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
              settings.enabled
                ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            {settings.enabled ? <BellRing className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Smart Notification &amp; Reminder Studio
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {user?.emailVerified ? 'Synced across account & device · ' : 'Device schedule · '}
              {nextSummary}
              {practicedToday ? ' · Goal done today' : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.enabled}
          onClick={() => void handleToggleEnabled()}
          className={`min-h-[42px] px-4 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${
            settings.enabled
              ? 'bg-teal-600 hover:bg-teal-500 text-white'
              : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          {settings.enabled ? 'Smart Alerts ON' : 'Enable Alerts'}
        </button>
      </div>

      {/* Primary Time & Active Days */}
      <div className="grid md:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
        <div className="space-y-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-teal-500" />
              Primary Speaking Practice Time
            </span>
            <input
              type="time"
              value={settings.time}
              onChange={(e) => void handleTimeChange(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white"
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {TIME_PRESETS.map((preset) => {
              const active = settings.time === preset.value && settings.enabled;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => void handleTimeChange(preset.value)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                    active
                      ? 'border-teal-500 bg-teal-500/15 text-teal-700 dark:text-teal-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Practice Days */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Weekly Practice Days
            </span>
            <div className="flex items-center gap-2 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => handleSetDayGroup(ALL_DAYS)}
                className="text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
              >
                Every Day
              </button>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <button
                type="button"
                onClick={() => handleSetDayGroup(WEEKDAYS)}
                className="text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
              >
                Weekdays
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {DAY_LABELS.map((day) => {
              const active = settings.days.includes(day.id);
              return (
                <button
                  key={day.id}
                  type="button"
                  title={day.short}
                  aria-pressed={active}
                  onClick={() => handleToggleDay(day.id)}
                  className={`min-h-[44px] rounded-xl text-xs font-bold border cursor-pointer transition-colors flex flex-col items-center justify-center ${
                    active
                      ? 'border-teal-500 bg-teal-600 text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{day.letter}</span>
                  <span className="text-[9px] font-medium opacity-80">{day.short}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Multi-Slot Smart Engagement Channels */}
      <div className="grid md:grid-cols-2 gap-3.5">
        {/* Streak Saver Rescue */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Flame className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Evening Streak Saver
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                  Reminds you before midnight only if you have not practiced yet today.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.streakSaverEnabled}
              onClick={() => {
                const updated = saveReminderSettings({
                  streakSaverEnabled: !settings.streakSaverEnabled,
                });
                setSettings(updated);
                onToast(
                  updated.streakSaverEnabled
                    ? 'Streak Saver rescue alert enabled.'
                    : 'Streak Saver alert paused.',
                );
              }}
              className={`min-h-[32px] px-3 rounded-lg text-[11px] font-bold cursor-pointer shrink-0 ${
                settings.streakSaverEnabled
                  ? 'bg-amber-500 text-slate-950'
                  : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {settings.streakSaverEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          {settings.streakSaverEnabled && (
            <label className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 dark:text-slate-300 font-medium">Rescue time</span>
              <input
                type="time"
                value={settings.streakSaverTime}
                onChange={(e) => {
                  const updated = saveReminderSettings({streakSaverTime: e.target.value});
                  setSettings(updated);
                }}
                className="min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
              />
            </label>
          )}
        </div>

        {/* Morning Vocabulary / Mistake Spark */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Morning Word &amp; Vault Spark
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                  Sends your Word of the Day or Mistake Vault revision nudge in the morning.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.morningSparkEnabled}
              onClick={() => {
                const updated = saveReminderSettings({
                  morningSparkEnabled: !settings.morningSparkEnabled,
                });
                setSettings(updated);
                onToast(
                  updated.morningSparkEnabled
                    ? 'Morning Word & Vault Spark enabled.'
                    : 'Morning Spark paused.',
                );
              }}
              className={`min-h-[32px] px-3 rounded-lg text-[11px] font-bold cursor-pointer shrink-0 ${
                settings.morningSparkEnabled
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {settings.morningSparkEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          {settings.morningSparkEnabled && (
            <label className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 dark:text-slate-300 font-medium">Morning time</span>
              <input
                type="time"
                value={settings.morningSparkTime}
                onChange={(e) => {
                  const updated = saveReminderSettings({morningSparkTime: e.target.value});
                  setSettings(updated);
                }}
                className="min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
              />
            </label>
          )}
        </div>
      </div>

      {/* Quiet Hours, Sound & Smart Personalization */}
      <div className="grid sm:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Moon className="w-3.5 h-3.5 text-indigo-500" />
              Quiet Hours
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.quietHoursEnabled}
              onClick={() =>
                setSettings(saveReminderSettings({quietHoursEnabled: !settings.quietHoursEnabled}))
              }
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                settings.quietHoursEnabled
                  ? 'bg-teal-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700 text-slate-500'
              }`}
            >
              {settings.quietHoursEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          {settings.quietHoursEnabled ? (
            <div className="flex items-center gap-1.5 text-[11px]">
              <input
                type="time"
                value={settings.quietStart}
                onChange={(e) => setSettings(saveReminderSettings({quietStart: e.target.value}))}
                className="w-full min-h-[32px] px-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 font-semibold"
              />
              <span className="text-slate-400">to</span>
              <input
                type="time"
                value={settings.quietEnd}
                onChange={(e) => setSettings(saveReminderSettings({quietEnd: e.target.value}))}
                className="w-full min-h-[32px] px-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 font-semibold"
              />
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">Alerts can arrive anytime.</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            const updated = saveReminderSettings({soundEnabled: !settings.soundEnabled});
            setSettings(updated);
            onToast(updated.soundEnabled ? 'Notification chime enabled.' : 'Notification chime muted.');
          }}
          className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-left flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
        >
          <div>
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              {settings.soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-teal-500" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              )}
              Chime Sound
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {settings.soundEnabled ? 'Plays gentle D-A tone' : 'Silent alerts'}
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
              settings.soundEnabled
                ? 'bg-teal-600 text-white'
                : 'border border-slate-300 dark:border-slate-700 text-slate-500'
            }`}
          >
            {settings.soundEnabled ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            const updated = saveReminderSettings({
              smartPersonalizedCopy: !settings.smartPersonalizedCopy,
            });
            setSettings(updated);
            onToast(
              updated.smartPersonalizedCopy
                ? 'Adaptive notifications tailored to your streak & language enabled.'
                : 'Using static reminder message.',
            );
          }}
          className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-left flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
        >
          <div>
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              Adaptive Coach Copy
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {settings.smartPersonalizedCopy
                ? 'Uses your name, streak & native hints'
                : 'Uses fixed custom note'}
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
              settings.smartPersonalizedCopy
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-300 dark:border-slate-700 text-slate-500'
            }`}
          >
            {settings.smartPersonalizedCopy ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>

      {/* Custom Reminder Note */}
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
          Custom Reminder Note (optional override)
        </label>
        <div className="flex flex-wrap sm:flex-nowrap gap-2">
          <input
            type="text"
            maxLength={160}
            value={messageDraft}
            onChange={(e) => setMessageDraft(e.target.value)}
            placeholder={DEFAULT_REMINDER_MESSAGE}
            className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
          <button
            type="button"
            onClick={handleSaveMessage}
            className="min-h-[42px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer shrink-0"
          >
            Save Note
          </button>
        </div>
      </div>

      {/* Mobile OS Notification Bar & Push Gateway */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs min-w-0 flex-1">
            {iosNeedsHomeScreen ? (
              <>
                <Smartphone className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
                <span className="text-slate-700 dark:text-slate-200 leading-snug">
                  On iPhone/iPad: tap <strong>Share -&gt; Add to Home Screen</strong>, then open SpeakMate from your Home Screen to enable lock-screen &amp; notification bar alerts.
                </span>
              </>
            ) : permission === 'granted' && webPush.status === 'connected' ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span className="text-slate-700 dark:text-slate-200 font-medium leading-snug">
                  Mobile Notification Bar connected — real push alerts arrive on your phone lock screen even when the app is closed.
                </span>
              </>
            ) : permission === 'granted' && webPush.status === 'error' ? (
              <>
                <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span className="text-slate-600 dark:text-slate-300 leading-snug">
                  System alerts enabled, reconnecting push gateway ({webPush.error || 'offline'}).
                </span>
              </>
            ) : permission === 'granted' ? (
              <>
                <Smartphone className="w-4 h-4 text-teal-500 shrink-0 mt-0.5" />
                <span className="text-slate-700 dark:text-slate-200 font-medium leading-snug">
                  {webPush.status === 'subscribing'
                    ? 'Connecting device to Mobile Push Gateway...'
                    : 'System notification permission granted — tap Sync or Test below.'}
                </span>
              </>
            ) : permission === 'denied' || inIframe ? (
              <>
                <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span className="text-slate-600 dark:text-slate-300 leading-snug">
                  {inIframe
                    ? 'Embedded preview restricts OS prompts — open in a full browser tab to enable mobile notification bar alerts.'
                    : 'Notifications blocked in browser settings — allow notifications from your address bar.'}
                </span>
              </>
            ) : permission === 'unsupported' ? (
              <>
                <Bell className="w-4 h-4 text-teal-500 shrink-0 mt-0.5" />
                <span className="text-slate-600 dark:text-slate-300 leading-snug">
                  Use Chrome, Edge, or Android/iOS Home Screen app for mobile notification bar push alerts.
                </span>
              </>
            ) : (
              <>
                <Smartphone className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span className="text-slate-700 dark:text-slate-200 leading-snug">
                  Enable mobile notification bar alerts to get daily speaking reminders even when your phone screen is off.
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {inIframe && permission !== 'granted' && typeof window !== 'undefined' && (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open Full Tab
              </a>
            )}
            {!inIframe && permission === 'default' && (
              <button
                type="button"
                onClick={() => void handleRequestPermission()}
                className="min-h-[40px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer flex items-center gap-1.5"
              >
                <Smartphone className="w-3.5 h-3.5" />
                Enable Mobile Notification Bar
              </button>
            )}
            {permission === 'granted' && webPush.status !== 'connected' && (
              <button
                type="button"
                onClick={() => void syncWebPushSubscription()}
                className="min-h-[40px] px-3 rounded-xl border border-teal-500/40 text-teal-700 dark:text-teal-300 hover:bg-teal-500/10 text-xs font-semibold cursor-pointer"
              >
                Connect Push Gateway
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200/80 dark:border-slate-800/80">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {countdownSec !== null
              ? `Sending real mobile bar push in ${countdownSec}s — minimize or lock screen now!`
              : 'Test real mobile OS notification bar delivery:'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={sendingNow || countdownSec !== null}
              onClick={() => void handleTestNotification('STREAK_SAVER', 0)}
              className="min-h-[40px] px-3 rounded-xl border border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 disabled:opacity-60 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5" /> Test Streak Alert
            </button>
            <button
              type="button"
              disabled={sendingNow || countdownSec !== null}
              onClick={() => void handleTestNotification('PRIMARY', 5)}
              className="min-h-[40px] px-3.5 rounded-xl border border-indigo-500/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/10 disabled:opacity-60 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Timer className="w-3.5 h-3.5" />
              {countdownSec !== null ? `Minimize App (${countdownSec}s)` : '5s Test (Close App)'}
            </button>
            <button
              type="button"
              disabled={sendingNow}
              onClick={() => void handleTestNotification('PRIMARY', 0)}
              className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 dark:bg-teal-600 hover:opacity-90 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {sendingNow ? 'Sending...' : 'Notify Mobile Bar'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
