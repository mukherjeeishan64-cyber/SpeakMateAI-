import React, {useEffect, useState} from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  ExternalLink,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {useAuth} from '../contexts/AuthContext.tsx';
import {
  ALL_DAYS,
  DEFAULT_REMINDER_MESSAGE,
  NotificationPermissionState,
  ReminderSettings,
  WEEKDAYS,
  formatNextReminderSummary,
  formatTime12h,
  getNotificationPermissionStatus,
  getReminderSettings,
  isRunningInEmbeddedFrame,
  requestNotificationPermission,
  saveReminderSettings,
  subscribeNotificationPermission,
  subscribeReminderSettings,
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
  const [messageDraft, setMessageDraft] = useState(settings.customMessage);
  const [nowTick, setNowTick] = useState(() => new Date());
  const [sendingNow, setSendingNow] = useState(false);
  const inIframe = isRunningInEmbeddedFrame();

  useEffect(() => {
    const unsub = subscribeReminderSettings((next) => {
      setSettings(next);
      setMessageDraft(next.customMessage);
    });
    const unsubPerm = subscribeNotificationPermission((status) => {
      setPermission(status);
    });
    const timer = window.setInterval(() => {
      setNowTick(new Date());
      setPermission(getNotificationPermissionStatus());
    }, 15 * 1000);
    return () => {
      unsub();
      unsubPerm();
      window.clearInterval(timer);
    };
  }, []);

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
        ? `Daily speaking reminder set for ${formatTime12h(updated.time)}.`
        : 'Daily speaking reminder paused.',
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
    onToast(`Reminder time updated to ${formatTime12h(updated.time)}.`);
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
      onToast('OS & browser notifications enabled!');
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
    onToast('Reminder message saved.');
  };

  const handleSendNow = async () => {
    if (sendingNow) return;
    setSendingNow(true);
    try {
      if (permission === 'default') {
        const res = await requestNotificationPermission();
        setPermission(res);
      }
      const {osShown} = await triggerPracticeNotification({
        title: 'Daily English Practice Time',
        body: messageDraft.trim() || DEFAULT_REMINDER_MESSAGE,
        isManualPreview: true,
      });
      onToast(
        osShown
          ? 'Native system notification + chime delivered!'
          : 'Reminder alert + chime played in SpeakMate AI.',
      );
    } finally {
      setSendingNow(false);
    }
  };

  const nextSummary = formatNextReminderSummary(settings, nowTick);

  return (
    <section
      id="daily-reminder-settings"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
    >
      {/* Header + Master Toggle */}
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
              Daily Practice Reminder
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {user?.emailVerified ? 'Synced to your account & device · ' : 'Active on this device · '}
              {nextSummary}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.enabled}
          onClick={() => void handleToggleEnabled()}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${
            settings.enabled
              ? 'bg-teal-600 hover:bg-teal-500 text-white'
              : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          {settings.enabled ? 'Reminder ON' : 'Enable Reminder'}
        </button>
      </div>

      {/* Time Picker & Quick Presets */}
      <div className="grid md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
        <div className="space-y-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-teal-500" />
              Preferred Daily Time (Local Time)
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

        {/* Active Days Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Practice Days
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

      {/* Custom Reminder Message */}
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
          Reminder Message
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

      {/* OS / Browser Notification Status */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs">
          {permission === 'granted' ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="text-slate-700 dark:text-slate-200 font-medium">
                Native OS &amp; background service-worker notifications enabled
              </span>
            </>
          ) : permission === 'denied' || inIframe ? (
            <>
              <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="text-slate-600 dark:text-slate-300">
                {inIframe
                  ? 'Embedded preview restricts OS notifications — open in a full browser tab for system push alerts'
                  : 'Notifications blocked in browser settings — allow notifications from the site icon in your address bar'}
              </span>
            </>
          ) : permission === 'unsupported' ? (
            <>
              <Bell className="w-4 h-4 text-teal-500 shrink-0" />
              <span className="text-slate-600 dark:text-slate-300">
                Sound chime &amp; in-app practice alerts active on this browser
              </span>
            </>
          ) : (
            <>
              <Bell className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="text-slate-700 dark:text-slate-200">
                Allow browser notifications for native desktop &amp; mobile system alerts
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
              className="min-h-[38px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Open Full Tab
            </a>
          )}
          {!inIframe && permission === 'default' && (
            <button
              type="button"
              onClick={() => void handleRequestPermission()}
              className="min-h-[38px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Allow System Alerts
            </button>
          )}
          <button
            type="button"
            disabled={sendingNow}
            onClick={() => void handleSendNow()}
            className="min-h-[38px] px-3.5 rounded-xl bg-slate-900 dark:bg-teal-600 hover:opacity-90 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            {sendingNow ? 'Sending...' : 'Notify Now'}
          </button>
        </div>
      </div>
    </section>
  );
};
