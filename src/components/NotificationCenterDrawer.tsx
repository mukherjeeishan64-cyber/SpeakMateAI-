import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowRight,
  Bell,
  BellRing,
  BookMarked,
  CheckCheck,
  ExternalLink,
  Flame,
  Megaphone,
  Settings,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  NotificationPermissionState,
  clearNotificationFeed,
  getNotificationFeed,
  getNotificationPermissionStatus,
  isRunningInEmbeddedFrame,
  markAllNotificationsRead,
  markNotificationRead,
  requestNotificationPermission,
  subscribeNotificationFeed,
  subscribeNotificationPermission,
} from '../services/localNotificationService.ts';
import {
  AppNotificationItem,
  AppTab,
  NotificationCategory,
  PracticeModule,
} from '../shared/speakmateTypes.ts';

interface NotificationCenterDrawerProps {
  open: boolean;
  onClose: () => void;
  onNavigateTarget: (tab: AppTab, practiceModule?: PracticeModule) => void;
  onOpenSettings: () => void;
  onToast: (msg: string) => void;
}

type FeedFilter = 'ALL' | 'REMINDERS' | 'COACH' | 'UPDATES';

function formatRelativeTime(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'Yesterday';
  return `${diffDays}d ago`;
}

function getCategoryMeta(category: NotificationCategory) {
  switch (category) {
    case 'STREAK_SAVER':
      return {
        label: 'Streak Saver',
        Icon: Flame,
        iconBg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
      };
    case 'MISTAKE_REVIEW':
      return {
        label: 'Mistake Vault',
        Icon: BookMarked,
        iconBg: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
      };
    case 'WORD_OF_DAY':
      return {
        label: 'Daily Spark',
        Icon: Sparkles,
        iconBg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
      };
    case 'ANNOUNCEMENT':
      return {
        label: 'Announcement',
        Icon: Megaphone,
        iconBg: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
      };
    case 'ACHIEVEMENT':
      return {
        label: 'Milestone',
        Icon: Trophy,
        iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
      };
    case 'DAILY_PRACTICE':
    default:
      return {
        label: 'Daily Practice',
        Icon: BellRing,
        iconBg: 'bg-teal-500/15 text-teal-600 dark:text-teal-400',
      };
  }
}

export const NotificationCenterDrawer: React.FC<NotificationCenterDrawerProps> = ({
  open,
  onClose,
  onNavigateTarget,
  onOpenSettings,
  onToast,
}) => {
  const [feed, setFeed] = useState<AppNotificationItem[]>(() => getNotificationFeed());
  const [filter, setFilter] = useState<FeedFilter>('ALL');
  const [permission, setPermission] = useState<NotificationPermissionState>(() =>
    getNotificationPermissionStatus(),
  );
  const inIframe = isRunningInEmbeddedFrame();

  useEffect(() => {
    const unsubFeed = subscribeNotificationFeed(setFeed);
    const unsubPerm = subscribeNotificationPermission(setPermission);
    return () => {
      unsubFeed();
      unsubPerm();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  const unreadCount = useMemo(() => feed.filter((item) => !item.read).length, [feed]);

  const filteredFeed = useMemo(() => {
    if (filter === 'ALL') return feed;
    if (filter === 'REMINDERS') {
      return feed.filter(
        (i) => i.category === 'DAILY_PRACTICE' || i.category === 'STREAK_SAVER',
      );
    }
    if (filter === 'COACH') {
      return feed.filter(
        (i) =>
          i.category === 'MISTAKE_REVIEW' ||
          i.category === 'WORD_OF_DAY' ||
          i.category === 'ACHIEVEMENT',
      );
    }
    return feed.filter((i) => i.category === 'ANNOUNCEMENT');
  }, [feed, filter]);

  if (!open) return null;

  const handleEnablePush = async () => {
    const res = await requestNotificationPermission();
    setPermission(res);
    if (res === 'granted') {
      onToast('Push & lock-screen reminders enabled!');
    } else if (res === 'denied') {
      onToast('Notifications blocked in browser settings. Allow them from the address bar.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
      <div
        className="flex-1"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-label="Notification Center"
        className="w-full sm:w-[420px] max-w-full h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white leading-tight">
                Notifications
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {unreadCount > 0 ? `${unreadCount} unread updates` : 'All caught up'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              title="Notification Settings"
              aria-label="Open Notification Settings"
              className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Notifications"
              className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* OS Push Permission Prompt */}
        {permission !== 'granted' && permission !== 'unsupported' && (
          <div className="mx-4 mt-4 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {inIframe
                  ? 'Open Full Tab for Mobile Bar Alerts'
                  : permission === 'denied'
                    ? 'System Alerts Blocked'
                    : 'Enable Mobile Notification Bar'}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                {inIframe
                  ? 'Browser preview frames restrict OS prompts. Open in a full tab to receive mobile notification bar alerts.'
                  : permission === 'denied'
                    ? 'Allow notifications from the site icon in your browser bar for daily mobile bar reminders.'
                    : 'Receive alerts directly in your mobile notification bar & lock screen even when the app is closed.'}
              </p>
            </div>
            {inIframe && typeof window !== 'undefined' ? (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open
              </a>
            ) : permission === 'default' ? (
              <button
                type="button"
                onClick={() => void handleEnablePush()}
                className="min-h-[38px] px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap"
              >
                Enable
              </button>
            ) : null}
          </div>
        )}

        {/* Filter Segmented Bar */}
        <div className="px-4 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950">
            {(
              [
                {id: 'ALL', label: 'All'},
                {id: 'REMINDERS', label: 'Reminders'},
                {id: 'COACH', label: 'Coach'},
                {id: 'UPDATES', label: 'Updates'},
              ] as {id: FeedFilter; label: string}[]
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Feed Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filteredFeed.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
                <Bell className="w-5 h-5" />
              </div>
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                No notifications here yet
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[260px] mx-auto">
                Your daily reminders, streak savers, word sparks, and admin announcements will appear right here.
              </p>
            </div>
          ) : (
            filteredFeed.map((item) => {
              const meta = getCategoryMeta(item.category);
              const Icon = meta.Icon;
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-3.5 transition-colors ${
                    item.read
                      ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                      : 'border-teal-500/40 bg-teal-500/5 dark:bg-teal-500/10'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${meta.iconBg}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-medium">
                          {meta.label} · {formatRelativeTime(item.createdAtMs)}
                        </span>
                        {!item.read && (
                          <button
                            type="button"
                            onClick={() => markNotificationRead(item.id)}
                            className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap"
                          >
                            Mark read
                          </button>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.body}
                      </p>

                      {item.action && (
                        <div className="pt-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              markNotificationRead(item.id);
                              onClose();
                              onNavigateTarget(item.action!.tab, item.action!.practiceModule);
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-slate-900 dark:bg-teal-600 hover:opacity-90 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>{item.action.label}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={() => {
              markAllNotificationsRead();
              onToast('All notifications marked as read.');
            }}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 disabled:opacity-50 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5 text-teal-500" />
            Mark all read
          </button>

          <button
            type="button"
            disabled={feed.length === 0}
            onClick={() => {
              clearNotificationFeed();
              onToast('Notification inbox cleared.');
            }}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 disabled:opacity-50 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All
          </button>
        </div>
      </aside>
    </div>
  );
};
