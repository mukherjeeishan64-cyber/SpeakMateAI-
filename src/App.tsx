import React, {useEffect, useState} from 'react';
import {
  Ban,
  BarChart3,
  Bell,
  BellRing,
  BookOpen,
  Clock,
  Copy,
  Home,
  LogOut,
  Mic,
  Moon,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import speakmateLogo from './assets/images/speakmate_logo.png';
import {AiTutorView} from './components/AiTutorView.tsx';
import {AuthView} from './components/AuthView.tsx';
import {HomeDashboardView} from './components/HomeDashboardView.tsx';
import {LaunchLoginView} from './components/LaunchLoginView.tsx';
import {NotificationCenterDrawer} from './components/NotificationCenterDrawer.tsx';
import {OfflineIndicator} from './components/OfflineIndicator.tsx';
import {OnboardingFlow} from './components/OnboardingFlow.tsx';
import {PracticeHubView} from './components/PracticeHubView.tsx';
import {ProfileAndAdminView} from './components/ProfileAndAdminView.tsx';
import {ProgressView} from './components/ProgressView.tsx';
import {PWAInstallButton} from './components/PWAInstallButton.tsx';
import {useAuth} from './contexts/AuthContext.tsx';
import {
  PracticeReminderPayload,
  getUnreadNotificationCount,
  markNotificationRead,
  seedDailyBriefingIfNeeded,
  setNotificationLearnerContext,
  snoozeDailyReminder,
  startDailyReminderScheduler,
  subscribeInAppReminders,
  subscribeNotificationFeed,
  subscribeOpenTargetFromNotification,
  syncAdminAnnouncementsToFeed,
} from './services/localNotificationService.ts';
import {getMistakeVault, subscribeMistakeVault} from './services/mistakeVaultService.ts';
import {
  LocalOnboardingState,
  getLocalOnboardingState,
  saveLocalOnboardingState,
  subscribeLocalOnboardingState,
} from './services/onboardingService.ts';
import {BUILTIN_VOCABULARY} from './shared/curriculumData.ts';
import {deriveNumericPlayerUid} from './shared/playerUid.ts';
import {AppTab, PracticeModule} from './shared/speakmateTypes.ts';

const NAV_ITEMS: {id: AppTab; label: string; icon: React.ComponentType<{className?: string}>}[] = [
  {id: 'HOME', label: 'Home', icon: Home},
  {id: 'TUTOR', label: 'AI Tutor', icon: Mic},
  {id: 'PRACTICE', label: 'Practice', icon: BookOpen},
  {id: 'PROGRESS', label: 'Progress', icon: BarChart3},
  {id: 'PROFILE', label: 'Profile', icon: UserIcon},
];

export default function App() {
  const {user, authReady, isAdmin, profile, announcements, customVocab, themeMode, setThemeMode, logout} = useAuth();
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    if (typeof window === 'undefined') return 'HOME';
    const requested = new URLSearchParams(window.location.search).get('tab')?.toUpperCase();
    if (
      requested === 'HOME' ||
      requested === 'TUTOR' ||
      requested === 'PRACTICE' ||
      requested === 'PROGRESS' ||
      requested === 'PROFILE'
    ) {
      return requested;
    }
    return 'HOME';
  });
  const [practiceModule, setPracticeModule] = useState<PracticeModule>(() => {
    if (typeof window === 'undefined') return 'COURSES';
    const mod = new URLSearchParams(window.location.search).get('module')?.toUpperCase();
    if (
      mod === 'NATIVE_BRIDGE' ||
      mod === 'FLUENCY_XRAY' ||
      mod === 'MISTAKE_VAULT' ||
      mod === 'COURSES' ||
      mod === 'GRAMMAR' ||
      mod === 'PRONUNCIATION' ||
      mod === 'SCENARIOS' ||
      mod === 'VOCABULARY' ||
      mod === 'QUIZZES'
    ) {
      return mod;
    }
    return 'COURSES';
  });
  const [launchScenarioId, setLaunchScenarioId] = useState<string | null>(null);
  const [tutorSeedPhrase, setTutorSeedPhrase] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(() =>
    getUnreadNotificationCount(),
  );
  const [toast, setToast] = useState<string | null>(null);
  const [activeReminder, setActiveReminder] = useState<PracticeReminderPayload | null>(null);
  const [onboardingState, setOnboardingState] = useState<LocalOnboardingState>(() =>
    getLocalOnboardingState(),
  );
  const [retakeOnboarding, setRetakeOnboarding] = useState(false);
  const [guestAccess, setGuestAccess] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem('speakmate_guest_session') === '1';
    } catch {
      return false;
    }
  });
  const hadVerifiedUserRef = React.useRef(false);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  useEffect(() => {
    return subscribeLocalOnboardingState(setOnboardingState);
  }, []);

  useEffect(() => {
    if (user && user.emailVerified) {
      hadVerifiedUserRef.current = true;
      setGuestAccess(false);
      try {
        window.sessionStorage.removeItem('speakmate_guest_session');
      } catch {
        // ignore
      }
    } else if (hadVerifiedUserRef.current && !user) {
      hadVerifiedUserRef.current = false;
      setGuestAccess(false);
      try {
        window.sessionStorage.removeItem('speakmate_guest_session');
      } catch {
        // ignore
      }
    }
  }, [user]);

  const enterGuestAccess = () => {
    setGuestAccess(true);
    try {
      window.sessionStorage.setItem('speakmate_guest_session', '1');
    } catch {
      // ignore
    }
  };

  const isBannedAccount = Boolean(user && profile?.accountStatus === 'BANNED' && !isAdmin);
  const isCheckingBanStatus = Boolean(user && user.emailVerified && !profile && !isAdmin);
  const numericPlayerUid = user ? (profile?.playerUid || deriveNumericPlayerUid(user.uid)) : '';
  const showOnboarding = Boolean(
    authReady &&
      !isBannedAccount &&
      !isCheckingBanStatus &&
      (!onboardingState.completed || retakeOnboarding),
  );

  useEffect(() => {
    setUnreadNotifCount(getUnreadNotificationCount());
    return subscribeNotificationFeed((items) => {
      setUnreadNotifCount(items.filter((i) => !i.read).length);
    });
  }, []);

  // Keep learner notification context, daily briefing, and admin announcements synchronized
  useEffect(() => {
    const syncCtx = () => {
      const allVocab = [...BUILTIN_VOCABULARY, ...customVocab];
      const wotd = allVocab[new Date().getDate() % Math.max(1, allVocab.length)];
      const pendingMistakes = getMistakeVault(user?.uid).filter((m) => !m.mastered).length;
      const ctx = {
        displayName: profile?.displayName || onboardingState.displayName || 'Learner',
        streakDays: profile?.streakDays ?? 1,
        xpPoints: profile?.xpPoints ?? 0,
        explainLanguage: profile?.explainLanguage ?? onboardingState.explainLanguage,
        learningLevel: profile?.learningLevel ?? onboardingState.learningLevel,
        pendingMistakesCount: pendingMistakes,
        wordOfDay: wotd
          ? {
              word: wotd.word,
              phonetic: wotd.phonetic,
              bengaliMeaning: wotd.bengaliMeaning,
              hindiMeaning: wotd.hindiMeaning,
            }
          : undefined,
      };
      setNotificationLearnerContext(ctx);
      if (!isBannedAccount && !isCheckingBanStatus) {
        seedDailyBriefingIfNeeded(ctx);
      }
    };

    syncCtx();
    return subscribeMistakeVault(user?.uid, syncCtx);
  }, [
    customVocab,
    isBannedAccount,
    isCheckingBanStatus,
    onboardingState.displayName,
    onboardingState.explainLanguage,
    onboardingState.learningLevel,
    profile?.displayName,
    profile?.explainLanguage,
    profile?.learningLevel,
    profile?.streakDays,
    profile?.xpPoints,
    user?.uid,
  ]);

  useEffect(() => {
    if (!isBannedAccount && !isCheckingBanStatus && announcements.length > 0) {
      syncAdminAnnouncementsToFeed(announcements);
    }
  }, [announcements, isBannedAccount, isCheckingBanStatus]);

  useEffect(() => {
    if (isBannedAccount || isCheckingBanStatus) {
      setActiveReminder(null);
      return;
    }

    const unsubInApp = subscribeInAppReminders((payload) => {
      setActiveReminder(payload);
    });

    const unsubOpenTarget = subscribeOpenTargetFromNotification((target) => {
      setActiveReminder(null);
      setNotifDrawerOpen(false);
      if (target.practiceModule) {
        setPracticeModule(target.practiceModule);
      }
      setActiveTab(target.tab || 'TUTOR');
    });

    const stopScheduler = startDailyReminderScheduler({
      canNotify: () => !isBannedAccount && !isCheckingBanStatus,
    });

    return () => {
      unsubInApp();
      unsubOpenTarget();
      stopScheduler();
    };
  }, [isBannedAccount, isCheckingBanStatus]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B0F17]">
        <div className="w-8 h-8 rounded-full border-2 border-teal-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  const requiresLaunchLogin = (!user || !user.emailVerified) && !guestAccess;

  if (requiresLaunchLogin) {
    return (
      <>
        <LaunchLoginView
          onContinueAsGuest={enterGuestAccess}
          onSuccessToast={showToast}
        />
        <OfflineIndicator />
        {toast && (
          <div
            role="status"
            className="fixed bottom-6 right-4 z-50 max-w-sm rounded-xl bg-slate-900 dark:bg-slate-800 text-white border border-slate-700 px-4 py-3 text-xs font-medium shadow-xl"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  if (showOnboarding) {
    return (
      <>
        <OnboardingFlow
          onToast={showToast}
          onSkip={() => {
            saveLocalOnboardingState({completed: true});
            setRetakeOnboarding(false);
          }}
          onComplete={({startAction, scenarioId, practiceModule: targetMod}) => {
            setRetakeOnboarding(false);
            if (startAction === 'TUTOR') {
              if (scenarioId) setLaunchScenarioId(scenarioId);
              setActiveTab('TUTOR');
            } else if (startAction === 'PRACTICE') {
              if (targetMod) setPracticeModule(targetMod);
              setActiveTab('PRACTICE');
            } else {
              setActiveTab('HOME');
            }
            showToast('Your personalized English plan is ready!');
          }}
        />
        {toast && (
          <div
            role="status"
            className="fixed bottom-6 right-4 z-50 max-w-sm rounded-xl bg-slate-900 dark:bg-slate-800 text-white border border-slate-700 px-4 py-3 text-xs font-medium shadow-xl"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col pb-20 md:pb-8">
      {/* Top 3-Zone Studio Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 dark:border-slate-800/90 bg-white/90 dark:bg-[#0B0F17]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Lockup */}
          <button
            type="button"
            onClick={() => {
              if (!isBannedAccount) setActiveTab('HOME');
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <img
              src={speakmateLogo}
              alt="SpeakMate AI Logo"
              className="w-9 h-9 rounded-xl object-cover shadow-sm border border-teal-500/30"
            />
            <div>
              <div className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-white leading-none">
                SpeakMate AI
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                English Speaking Studio
              </div>
            </div>
          </button>

          {/* Zone 2: Desktop Primary Nav */}
          {!isBannedAccount && !isCheckingBanStatus && (
            <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active
                        ? 'bg-teal-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {/* Zone 3: Install + Notifications + Theme + Account */}
          <div className="flex items-center gap-2">
            {!isBannedAccount && <PWAInstallButton compact onInstalledToast={showToast} />}
            {!isBannedAccount && !isCheckingBanStatus && (
              <button
                type="button"
                onClick={() => setNotifDrawerOpen(true)}
                aria-label="Open Notification Center"
                className="relative min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-teal-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                    {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setThemeMode(themeMode === 'DARK' ? 'LIGHT' : 'DARK')}
              aria-label="Toggle color theme"
              className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {themeMode === 'DARK' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {isBannedAccount ? (
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  showToast('Signed out.');
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            ) : authReady && (!user || !user.emailVerified) ? (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 dark:bg-teal-600 hover:opacity-90 text-white text-xs font-semibold cursor-pointer"
              >
                {user && !user.emailVerified ? 'Verify Email' : 'Sign In'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('PROFILE')}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2 cursor-pointer"
              >
                <span className="tabular-nums text-teal-600 dark:text-teal-400">{profile?.xpPoints ?? 0} XP</span>
                <span className="hidden sm:inline truncate max-w-[100px]">{profile?.displayName ?? 'Profile'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        {isCheckingBanStatus ? (
          <div className="min-h-[65vh] flex flex-col items-center justify-center text-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-teal-500 border-t-transparent animate-spin" />
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Verifying account status...
            </p>
          </div>
        ) : isBannedAccount && user ? (
          <div className="min-h-[72vh] flex items-center justify-center p-2">
            <section className="w-full max-w-md rounded-2xl border-2 border-rose-500/50 bg-white dark:bg-slate-900 p-7 space-y-5 text-center shadow-2xl">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
                <Ban className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-rose-600 dark:text-rose-400">
                  ID Banned
                </h1>
                <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-3.5 text-sm text-slate-800 dark:text-slate-100">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 mb-1">
                    Reason
                  </div>
                  <p className="font-medium">
                    {profile?.banReason?.trim()
                      ? profile.banReason
                      : 'Your SpeakMate AI account has been banned by the administrator.'}
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 flex items-center justify-between gap-2 text-xs">
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                  UID: {numericPlayerUid}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(numericPlayerUid);
                    showToast('UID copied.');
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy UID
                </button>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  showToast('Signed out.');
                }}
                className="w-full min-h-[44px] px-5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </section>
          </div>
        ) : (
          <>
            {activeReminder && (
              <div
                role="alert"
                className="mb-5 rounded-2xl border border-teal-500/40 bg-gradient-to-r from-teal-500/15 via-emerald-500/10 to-slate-900/5 dark:to-slate-900 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                    <BellRing className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {activeReminder.title}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200 mt-0.5">
                      {activeReminder.body}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      markNotificationRead(activeReminder.id);
                      const target = activeReminder.action;
                      setActiveReminder(null);
                      if (target?.practiceModule) {
                        setPracticeModule(target.practiceModule);
                      }
                      setActiveTab(target?.tab || 'TUTOR');
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5" /> {activeReminder.action?.label || 'Practice Now'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      snoozeDailyReminder(15);
                      setActiveReminder(null);
                      showToast('Reminder snoozed for 15 minutes.');
                    }}
                    className="min-h-[38px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-white/60 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1 cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5" /> Snooze 15m
                  </button>
                  <button
                    type="button"
                    aria-label="Dismiss practice reminder"
                    onClick={() => {
                      markNotificationRead(activeReminder.id);
                      setActiveReminder(null);
                    }}
                    className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-white/60 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'HOME' && (
              <HomeDashboardView
                onNavigateTab={(tab) => setActiveTab(tab)}
                onOpenPracticeModule={(mod) => {
                  setPracticeModule(mod);
                  setActiveTab('PRACTICE');
                }}
                onOpenAuth={() => setAuthModalOpen(true)}
                onToast={showToast}
              />
            )}

            {activeTab === 'TUTOR' && (
              <AiTutorView
                initialScenarioId={launchScenarioId}
                onClearInitialScenario={() => setLaunchScenarioId(null)}
                initialPracticePhrase={tutorSeedPhrase}
                onClearInitialPracticePhrase={() => setTutorSeedPhrase(null)}
                onOpenNativeBridge={() => {
                  setPracticeModule('NATIVE_BRIDGE');
                  setActiveTab('PRACTICE');
                }}
                onOpenUpgrade={() => setActiveTab('PROGRESS')}
                onToast={showToast}
              />
            )}

            {activeTab === 'PRACTICE' && (
              <PracticeHubView
                activeModule={practiceModule}
                onChangeModule={setPracticeModule}
                onLaunchScenario={(scId) => {
                  setLaunchScenarioId(scId);
                  setActiveTab('TUTOR');
                }}
                onPracticeInTutor={(sentence) => {
                  setTutorSeedPhrase(sentence);
                  setActiveTab('TUTOR');
                }}
                onOpenUpgrade={() => setActiveTab('PROGRESS')}
                onToast={showToast}
              />
            )}

            {activeTab === 'PROGRESS' && (
              <ProgressView
                onOpenAuth={() => setAuthModalOpen(true)}
                onToast={showToast}
              />
            )}

            {activeTab === 'PROFILE' && (
              <ProfileAndAdminView
                onOpenAuth={() => setAuthModalOpen(true)}
                onRetakeOnboarding={() => setRetakeOnboarding(true)}
                onToast={showToast}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom 5-Tab Navigation */}
      {!isBannedAccount && !isCheckingBanStatus && (
        <nav
          aria-label="Mobile bottom navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B0F17]/95 backdrop-blur-md grid grid-cols-5"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[58px] py-1.5 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
                  active ? 'text-teal-600 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Auth Modal */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-md">
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              aria-label="Close sign in dialog"
              className="absolute right-3 top-3 w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer z-10"
            >
              <X className="w-4 h-4" />
            </button>
            <AuthView
              onClose={() => setAuthModalOpen(false)}
              onSuccessToast={showToast}
            />
          </div>
        </div>
      )}

      <NotificationCenterDrawer
        open={notifDrawerOpen}
        onClose={() => setNotifDrawerOpen(false)}
        onNavigateTarget={(tab, mod) => {
          if (mod) setPracticeModule(mod);
          setActiveTab(tab);
        }}
        onOpenSettings={() => {
          setActiveTab('PROFILE');
          window.setTimeout(() => {
            document
              .getElementById('daily-reminder-settings')
              ?.scrollIntoView({behavior: 'smooth', block: 'center'});
          }, 80);
        }}
        onToast={showToast}
      />

      <OfflineIndicator />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 z-50 max-w-sm rounded-xl bg-slate-900 dark:bg-slate-800 text-white border border-slate-700 px-4 py-3 text-xs font-medium shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
