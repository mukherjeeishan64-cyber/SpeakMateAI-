import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Smartphone,
  Sun,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {OperationType, db, handleFirestoreError} from '../firebase.ts';
import {useAuth} from '../contexts/AuthContext.tsx';
import {DailyReminderCard} from './DailyReminderCard.tsx';
import {
  fetchAdminPushStats,
  sendAdminMobilePushBroadcast,
} from '../services/localNotificationService.ts';
import {LEARNING_LEVEL_META} from '../shared/curriculumData.ts';
import {SUPPORTED_LANGUAGES} from '../shared/languages.ts';
import {deriveNumericPlayerUid} from '../shared/playerUid.ts';
import {
  ConversationSummaryDoc,
  ExplainLanguage,
  LearningLevel,
  LessonProgressDoc,
  PlanTier,
  QuizAttemptDoc,
  SubscriptionRequestDoc,
  ThemeMode,
  TutorPersona,
  UserProfile,
  VoiceGender,
} from '../shared/speakmateTypes.ts';

interface ProfileAndAdminViewProps {
  onOpenAuth: () => void;
  onRetakeOnboarding?: () => void;
  onToast: (msg: string) => void;
}

const ADMIN_EMAIL = 'isngaming039@gmail.com';

function mapDocToUserProfile(id: string, x: Record<string, unknown>): UserProfile {
  const authUid = String(x.userId || id);
  const playerUid =
    typeof x.playerUid === 'string' && /^[0-9]{6,16}$/.test(x.playerUid)
      ? x.playerUid
      : deriveNumericPlayerUid(authUid);
  return {
    userId: authUid,
    playerUid,
    displayName: String(x.displayName || 'Learner'),
    learningLevel: (x.learningLevel || 'BEGINNER') as LearningLevel,
    explainLanguage: (x.explainLanguage || 'ENGLISH') as ExplainLanguage,
    preferredPersona: (x.preferredPersona || 'FRIENDLY') as TutorPersona,
    preferredVoice: (x.preferredVoice || 'FEMALE') as VoiceGender,
    voiceSpeed: Number(x.voiceSpeed ?? 1.0),
    themeMode: (x.themeMode || 'DARK') as ThemeMode,
    xpPoints: Number(x.xpPoints ?? 0),
    streakDays: Number(x.streakDays ?? 1),
    lessonsCompletedCount: Number(x.lessonsCompletedCount ?? 0),
    wordsLearnedCount: Number(x.wordsLearnedCount ?? 0),
    speakingMinutes: Number(x.speakingMinutes ?? 0),
    weeklyGoalMinutes: Number(x.weeklyGoalMinutes ?? 60),
    completedLessonIds: Array.isArray(x.completedLessonIds) ? (x.completedLessonIds as string[]) : [],
    favoriteWords: Array.isArray(x.favoriteWords) ? (x.favoriteWords as string[]) : [],
    earnedBadges: Array.isArray(x.earnedBadges) ? (x.earnedBadges as string[]) : [],
    planTier: (x.planTier || 'FREE') as PlanTier,
    accountStatus: x.accountStatus === 'BANNED' ? 'BANNED' : 'ACTIVE',
    banReason: typeof x.banReason === 'string' ? x.banReason : '',
  };
}

export const ProfileAndAdminView: React.FC<ProfileAndAdminViewProps> = ({
  onOpenAuth,
  onRetakeOnboarding,
  onToast,
}) => {
  const {
    user,
    isAdmin,
    profile,
    themeMode,
    setThemeMode,
    updateProfileFields,
    logout,
    customLessons,
    customVocab,
    announcements,
  } = useAuth();

  const canAccessAdmin = Boolean(
    isAdmin && user?.emailVerified && user?.email?.toLowerCase() === ADMIN_EMAIL,
  );

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [weeklyGoal, setWeeklyGoal] = useState(profile?.weeklyGoalMinutes ?? 60);

  // Admin state
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminSubReqs, setAdminSubReqs] = useState<SubscriptionRequestDoc[]>([]);

  // UID Search & Player Management state
  const [uidSearchInput, setUidSearchInput] = useState('');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [lookedUpUser, setLookedUpUser] = useState<UserProfile | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const [editBanReason, setEditBanReason] = useState('');
  const [editLevel, setEditLevel] = useState<LearningLevel>('BEGINNER');
  const [editXp, setEditXp] = useState(0);
  const [editStreak, setEditStreak] = useState(1);
  const [editGoal, setEditGoal] = useState(60);

  const [playerDetailsLoading, setPlayerDetailsLoading] = useState(false);
  const [playerLessons, setPlayerLessons] = useState<LessonProgressDoc[]>([]);
  const [playerQuizzes, setPlayerQuizzes] = useState<QuizAttemptDoc[]>([]);
  const [playerConversations, setPlayerConversations] = useState<ConversationSummaryDoc[]>([]);

  // Content publishing forms
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonLevel, setNewLessonLevel] = useState<LearningLevel>('BEGINNER');
  const [newLessonObj, setNewLessonObj] = useState('');
  const [newLessonExpl, setNewLessonExpl] = useState('');
  const [newLessonExample, setNewLessonExample] = useState('');

  const [newVocabWord, setNewVocabWord] = useState('');
  const [newVocabPhonetic, setNewVocabPhonetic] = useState('');
  const [newVocabDef, setNewVocabDef] = useState('');
  const [newVocabBn, setNewVocabBn] = useState('');
  const [newVocabHi, setNewVocabHi] = useState('');
  const [newVocabExample, setNewVocabExample] = useState('');

  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [alsoPushMobileBar, setAlsoPushMobileBar] = useState(true);
  const [pushSubscribersCount, setPushSubscribersCount] = useState<number | null>(null);
  const [sendingAnnouncement, setSendingAnnouncement] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setWeeklyGoal(profile.weeklyGoalMinutes);
    }
  }, [profile]);

  useEffect(() => {
    if (!canAccessAdmin) {
      setAdminUsers([]);
      setAdminSubReqs([]);
      setPushSubscribersCount(null);
      return;
    }

    if (user) {
      void user
        .getIdToken()
        .then((token) => fetchAdminPushStats(token))
        .then((stats) => {
          if (stats) setPushSubscribersCount(stats.totalSubscribers);
        })
        .catch(() => undefined);
    }

    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        setAdminUsers(
          snap.docs.map((d) => mapDocToUserProfile(d.id, d.data() as Record<string, unknown>)),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
    );

    const unsubReqs = onSnapshot(
      collection(db, 'subscription_requests'),
      (snap) => {
        setAdminSubReqs(
          snap.docs.map((d) => {
            const x = d.data();
            return {
              reqId: String(x.reqId || d.id),
              userId: String(x.userId || ''),
              planRequested: 'PREMIUM',
              paymentReference: String(x.paymentReference || ''),
              status: x.status || 'PENDING_VERIFICATION',
            };
          }),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'subscription_requests'),
    );

    return () => {
      unsubUsers();
      unsubReqs();
    };
  }, [canAccessAdmin]);

  const selectedPlayer = useMemo(() => {
    if (!selectedUid) return null;
    return adminUsers.find((u) => u.userId === selectedUid) || (lookedUpUser?.userId === selectedUid ? lookedUpUser : null);
  }, [adminUsers, lookedUpUser, selectedUid]);

  const loadPlayerSubcollections = useCallback(async (uid: string) => {
    if (!canAccessAdmin) return;
    setPlayerDetailsLoading(true);
    try {
      const [lessonsSnap, quizzesSnap, convSnap] = await Promise.all([
        getDocs(collection(db, 'users', uid, 'lesson_progress')),
        getDocs(collection(db, 'users', uid, 'quiz_attempts')),
        getDocs(collection(db, 'users', uid, 'conversations')),
      ]);

      setPlayerLessons(
        lessonsSnap.docs.map((d) => {
          const x = d.data();
          return {
            lessonId: String(x.lessonId || d.id),
            userId: String(x.userId || uid),
            level: (x.level || 'BEGINNER') as LearningLevel,
            completed: Boolean(x.completed),
            quizScore: Number(x.quizScore ?? 0),
            totalQuestions: Number(x.totalQuestions ?? 1),
          };
        }),
      );

      setPlayerQuizzes(
        quizzesSnap.docs.map((d) => {
          const x = d.data();
          return {
            attemptId: String(x.attemptId || d.id),
            userId: String(x.userId || uid),
            quizTitle: String(x.quizTitle || 'Quiz'),
            category: String(x.category || ''),
            score: Number(x.score ?? 0),
            totalQuestions: Number(x.totalQuestions ?? 1),
            xpEarned: Number(x.xpEarned ?? 0),
          };
        }),
      );

      setPlayerConversations(
        convSnap.docs.map((d) => {
          const x = d.data();
          return {
            sessionId: String(x.sessionId || d.id),
            userId: String(x.userId || uid),
            scenario: String(x.scenario || 'Daily Life English'),
            persona: (x.persona || 'FRIENDLY') as TutorPersona,
            messageCount: Number(x.messageCount ?? 0),
            durationMinutes: Number(x.durationMinutes ?? 0),
            lastTurnPreview: String(x.lastTurnPreview || ''),
          };
        }),
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `users/${uid}`);
    } finally {
      setPlayerDetailsLoading(false);
    }
  }, [canAccessAdmin]);

  useEffect(() => {
    if (!selectedPlayer) return;
    setEditBanReason(selectedPlayer.banReason || '');
    setEditLevel(selectedPlayer.learningLevel);
    setEditXp(selectedPlayer.xpPoints);
    setEditStreak(selectedPlayer.streakDays);
    setEditGoal(selectedPlayer.weeklyGoalMinutes);
    void loadPlayerSubcollections(selectedPlayer.userId);
  }, [selectedPlayer?.userId, loadPlayerSubcollections]);

  const filteredUsers = useMemo(() => {
    const q = uidSearchInput.trim().toLowerCase();
    if (!q) return adminUsers;
    return adminUsers.filter(
      (u) =>
        (u.playerUid || '').includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.userId.toLowerCase().includes(q),
    );
  }, [adminUsers, uidSearchInput]);

  const handleCopyUid = (uid: string) => {
    void navigator.clipboard?.writeText(uid);
    onToast('Player UID copied to clipboard.');
  };

  const handleExactUidLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = uidSearchInput.trim();
    if (!q) {
      onToast('Enter a numeric Player UID or name to search.');
      return;
    }

    const localMatch = adminUsers.find(
      (u) =>
        u.playerUid === q ||
        (u.playerUid || '').includes(q) ||
        u.userId.toLowerCase() === q.toLowerCase() ||
        u.displayName.toLowerCase() === q.toLowerCase(),
    );

    if (localMatch) {
      setSelectedUid(localMatch.userId);
      return;
    }

    setLookupBusy(true);
    try {
      if (/^[0-9]{6,16}$/.test(q)) {
        const snap = await getDocs(query(collection(db, 'users'), where('playerUid', '==', q)));
        if (!snap.empty) {
          const d = snap.docs[0];
          const found = mapDocToUserProfile(d.id, d.data() as Record<string, unknown>);
          setLookedUpUser(found);
          setSelectedUid(found.userId);
          onToast(`Loaded player ${found.displayName} (UID ${found.playerUid}).`);
          return;
        }
      }

      if (/^[a-zA-Z0-9_-]{1,128}$/.test(q)) {
        const snap = await getDoc(doc(db, 'users', q));
        if (snap.exists()) {
          const found = mapDocToUserProfile(snap.id, snap.data() as Record<string, unknown>);
          setLookedUpUser(found);
          setSelectedUid(found.userId);
          onToast(`Loaded player ${found.displayName}.`);
          return;
        }
      }

      onToast('No player found with that UID.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to look up UID.');
    } finally {
      setLookupBusy(false);
    }
  };

  const updateAdminPlayer = async (uid: string, patch: Record<string, unknown>, successMsg: string) => {
    if (!canAccessAdmin) return;
    setActionBusy(true);
    try {
      await updateDoc(doc(db, 'users', uid), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      if (lookedUpUser?.userId === uid) {
        setLookedUpUser((prev) => (prev ? {...prev, ...patch} as UserProfile : null));
      }
      onToast(successMsg);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const statsSummary = useMemo(() => {
    const total = adminUsers.length;
    const banned = adminUsers.filter((u) => u.accountStatus === 'BANNED').length;
    const premium = adminUsers.filter((u) => u.planTier === 'PREMIUM').length;
    const pendingReqs = adminSubReqs.filter((r) => r.status === 'PENDING_VERIFICATION').length;
    return {
      total,
      active: total - banned,
      banned,
      premium,
      pendingReqs,
    };
  }, [adminUsers, adminSubReqs]);

  const playerSubRequests = useMemo(() => {
    if (!selectedPlayer) return [];
    return adminSubReqs.filter((r) => r.userId === selectedPlayer.userId);
  }, [adminSubReqs, selectedPlayer]);

  return (
    <div className="space-y-6">
      {/* User Account & Preferences */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <UserIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {profile?.displayName || user?.email || 'Guest Learner'}
                </h2>
                {canAccessAdmin && (
                  <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[11px] font-bold">
                    ADMIN
                  </span>
                )}
                {profile && (
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                      profile.planTier === 'PREMIUM'
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {profile.planTier}
                  </span>
                )}
                {profile && (
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                      profile.accountStatus === 'BANNED'
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {profile.accountStatus ?? 'ACTIVE'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {user ? `${user.email} · ${profile?.planTier ?? 'FREE'} Plan` : 'Sign in to sync profile across devices'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRetakeOnboarding && (
              <button
                type="button"
                onClick={onRetakeOnboarding}
                className="min-h-[42px] px-3.5 rounded-xl border border-teal-500/40 bg-teal-500/10 hover:bg-teal-500/15 text-xs font-semibold text-teal-700 dark:text-teal-300 cursor-pointer"
              >
                Update Study Plan
              </button>
            )}
            <button
              type="button"
              onClick={() => setThemeMode(themeMode === 'DARK' ? 'LIGHT' : 'DARK')}
              className="min-h-[42px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2 cursor-pointer"
            >
              {themeMode === 'DARK' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
              {themeMode === 'DARK' ? 'Light Mode' : 'Dark Mode'}
            </button>
            {user ? (
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  onToast('Signed out.');
                }}
                className="min-h-[42px] px-3.5 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Logout
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[42px] px-4 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {/* Player Unique Digits UID Box */}
        {user && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Player UID
              </div>
              <div className="font-mono text-base sm:text-lg font-bold tracking-wider text-slate-900 dark:text-white">
                {profile?.playerUid || deriveNumericPlayerUid(user.uid)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopyUid(profile?.playerUid || deriveNumericPlayerUid(user.uid))}
              className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Copy className="w-3.5 h-3.5" /> Copy UID
            </button>
          </div>
        )}

        {user && user.emailVerified && profile && (
          <div className="grid md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Display Name</span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Weekly Speaking Goal (minutes)</span>
              <input
                type="number"
                min={15}
                max={1200}
                value={weeklyGoal}
                onChange={(e) => setWeeklyGoal(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Learning Level</span>
              <select
                value={profile.learningLevel}
                onChange={(e) => void updateProfileFields({learningLevel: e.target.value as LearningLevel})}
                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
              >
                {LEARNING_LEVEL_META.map((l) => (
                  <option key={l.id} value={l.id}>{l.label}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Explanation Language</span>
              <select
                value={profile.explainLanguage}
                onChange={(e) => void updateProfileFields({explainLanguage: e.target.value as ExplainLanguage})}
                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nativeLabel}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Default AI Voice</span>
              <select
                value={profile.preferredVoice}
                onChange={(e) => void updateProfileFields({preferredVoice: e.target.value as VoiceGender})}
                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm"
              >
                <option value="FEMALE">Female Coach (Maya)</option>
                <option value="MALE">Male Coach (Arjun)</option>
              </select>
            </label>

            <div className="flex items-end">
              <button
                type="button"
                onClick={async () => {
                  await updateProfileFields({
                    displayName,
                    weeklyGoalMinutes: Math.max(15, Math.min(1200, weeklyGoal || 60)),
                  });
                  onToast('Profile preferences saved.');
                }}
                className="min-h-[42px] px-5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer"
              >
                Save Name & Goal
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Daily Local Speaking Practice Reminders */}
      <DailyReminderCard onToast={onToast} />

      {/* Admin Control System — Visible Exclusively to Verified isngaming039@gmail.com */}
      {canAccessAdmin && (
        <section className="rounded-2xl border border-indigo-500/35 bg-white dark:bg-slate-900 p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Shield className="w-5 h-5 text-indigo-500" />
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Admin Control Center
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Authorized Admin: {ADMIN_EMAIL} · Search any player by UID to inspect all data, ban/unban, and toggle Premium.
                </p>
              </div>
            </div>
          </div>

          {/* Admin KPI Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">{statsSummary.total}</div>
              <div className="text-[11px] text-slate-500">Total Players</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-lg font-bold text-emerald-500 tabular-nums">{statsSummary.active}</div>
              <div className="text-[11px] text-slate-500">Active</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-lg font-bold text-rose-500 tabular-nums">{statsSummary.banned}</div>
              <div className="text-[11px] text-slate-500">Banned</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <div className="text-lg font-bold text-amber-500 tabular-nums">{statsSummary.premium}</div>
              <div className="text-[11px] text-slate-500">Premium Active</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 col-span-2 sm:col-span-1">
              <div className="text-lg font-bold text-indigo-500 tabular-nums">{statsSummary.pendingReqs}</div>
              <div className="text-[11px] text-slate-500">Pending Upgrades</div>
            </div>
          </div>

          {/* UID Search & Player Directory */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Search Player by UID or Name
              </h3>
              {selectedUid && (
                <button
                  type="button"
                  onClick={() => setSelectedUid(null)}
                  className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Close Inspector
                </button>
              )}
            </div>

            <form onSubmit={handleExactUidLookup} className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={uidSearchInput}
                  onChange={(e) => setUidSearchInput(e.target.value)}
                  placeholder="Enter numeric UID (e.g. 4829173620) or player name..."
                  className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={lookupBusy}
                className="min-h-[42px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {lookupBusy ? 'Searching...' : 'Search UID'}
              </button>
              {uidSearchInput && (
                <button
                  type="button"
                  onClick={() => setUidSearchInput('')}
                  className="min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Reset
                </button>
              )}
            </form>

            {/* Matching Players List */}
            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {filteredUsers.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  No local match for "{uidSearchInput}". Click "Search UID" to query Firestore directly by numeric UID.
                </p>
              ) : (
                filteredUsers.map((player) => {
                  const isSelected = selectedUid === player.userId;
                  const isBanned = player.accountStatus === 'BANNED';
                  const isPrem = player.planTier === 'PREMIUM';
                  const displayUid = player.playerUid || deriveNumericPlayerUid(player.userId);
                  return (
                    <div
                      key={player.userId}
                      className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs transition-colors ${
                        isSelected
                          ? 'border-indigo-500 bg-indigo-500/5'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-900 dark:text-white">{player.displayName}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              isBanned
                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {isBanned ? 'BANNED' : 'ACTIVE'}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              isPrem
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {player.planTier}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {player.learningLevel} · {player.xpPoints} XP · {player.streakDays}d streak
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          <span className="font-bold">UID: {displayUid}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyUid(displayUid)}
                            title="Copy Player UID"
                            className="p-0.5 hover:text-indigo-500 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedUid(player.userId)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 hover:opacity-90 text-white font-semibold cursor-pointer"
                      >
                        {isSelected ? 'Selected' : 'View All Data & Control'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Selected Player Full Inspector & Controls */}
          {selectedPlayer && (
            <div className="rounded-xl border-2 border-indigo-500/40 bg-slate-50/70 dark:bg-slate-950/60 p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {selectedPlayer.displayName}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        selectedPlayer.accountStatus === 'BANNED'
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {selectedPlayer.accountStatus ?? 'ACTIVE'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        selectedPlayer.planTier === 'PREMIUM'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {selectedPlayer.planTier}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-bold">Player UID: {selectedPlayer.playerUid || deriveNumericPlayerUid(selectedPlayer.userId)}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyUid(selectedPlayer.playerUid || deriveNumericPlayerUid(selectedPlayer.userId))}
                      className="text-indigo-500 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void loadPlayerSubcollections(selectedPlayer.userId)}
                  disabled={playerDetailsLoading}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${playerDetailsLoading ? 'animate-spin' : ''}`} />
                  Refresh Player Data
                </button>
              </div>

              {/* Ban/Unban + Premium Controls */}
              <div className="grid lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Account Status & Premium Control
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {selectedPlayer.planTier === 'PREMIUM' ? (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          void updateAdminPlayer(
                            selectedPlayer.userId,
                            {planTier: 'FREE'},
                            'Premium revoked (set to FREE).',
                          )
                        }
                        className="px-3.5 py-2 rounded-xl border border-amber-500/40 text-amber-600 dark:text-amber-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Crown className="w-3.5 h-3.5" /> Remove Premium (Set Free)
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          void updateAdminPlayer(
                            selectedPlayer.userId,
                            {planTier: 'PREMIUM'},
                            'Premium activated for player!',
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Crown className="w-3.5 h-3.5" /> Activate Premium
                      </button>
                    )}

                    {selectedPlayer.accountStatus === 'BANNED' ? (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          void updateAdminPlayer(
                            selectedPlayer.userId,
                            {accountStatus: 'ACTIVE', banReason: ''},
                            'Player unbanned and restored to ACTIVE.',
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Unban Player
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          void updateAdminPlayer(
                            selectedPlayer.userId,
                            {
                              accountStatus: 'BANNED',
                              banReason: editBanReason.trim().slice(0, 200) || 'Suspended by administrator.',
                            },
                            'Player has been BANNED.',
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" /> Ban Player
                      </button>
                    )}
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500">Ban Reason (optional, max 200 chars)</span>
                    <input
                      type="text"
                      maxLength={200}
                      value={editBanReason}
                      onChange={(e) => setEditBanReason(e.target.value)}
                      placeholder="e.g., Policy violation / Abuse / Test suspension"
                      className="w-full min-h-[38px] px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
                    />
                  </label>
                </div>

                {/* Stats & Level Editor */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Edit Level, XP, Streak & Goal
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-500 font-semibold">Level</span>
                      <select
                        value={editLevel}
                        onChange={(e) => setEditLevel(e.target.value as LearningLevel)}
                        className="w-full min-h-[36px] px-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                      >
                        {LEARNING_LEVEL_META.map((l) => (
                          <option key={l.id} value={l.id}>{l.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-500 font-semibold">XP Points</span>
                      <input
                        type="number"
                        min={0}
                        max={1000000}
                        value={editXp}
                        onChange={(e) => setEditXp(Number(e.target.value))}
                        className="w-full min-h-[36px] px-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-500 font-semibold">Streak Days</span>
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        value={editStreak}
                        onChange={(e) => setEditStreak(Number(e.target.value))}
                        className="w-full min-h-[36px] px-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-500 font-semibold">Weekly Goal (min)</span>
                      <input
                        type="number"
                        min={15}
                        max={1200}
                        value={editGoal}
                        onChange={(e) => setEditGoal(Number(e.target.value))}
                        className="w-full min-h-[36px] px-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      void updateAdminPlayer(
                        selectedPlayer.userId,
                        {
                          learningLevel: editLevel,
                          xpPoints: Math.max(0, Math.min(1000000, Number(editXp) || 0)),
                          streakDays: Math.max(0, Math.min(10000, Number(editStreak) || 0)),
                          weeklyGoalMinutes: Math.max(15, Math.min(1200, Number(editGoal) || 60)),
                        },
                        'Player stats updated.',
                      )
                    }
                    className="min-h-[38px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Save Player Stats
                  </button>
                </div>
              </div>

              {/* Complete Player Profile Telemetry */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
                <div className="font-bold uppercase tracking-wider text-slate-500">
                  Full Player Profile & Learning Telemetry
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div><span className="text-slate-500">Explain Language:</span> <strong>{selectedPlayer.explainLanguage}</strong></div>
                  <div><span className="text-slate-500">Tutor Persona:</span> <strong>{selectedPlayer.preferredPersona}</strong></div>
                  <div><span className="text-slate-500">AI Voice:</span> <strong>{selectedPlayer.preferredVoice} ({selectedPlayer.voiceSpeed}x)</strong></div>
                  <div><span className="text-slate-500">Theme Mode:</span> <strong>{selectedPlayer.themeMode}</strong></div>
                  <div><span className="text-slate-500">Lessons Completed:</span> <strong>{selectedPlayer.lessonsCompletedCount}</strong></div>
                  <div><span className="text-slate-500">Words Learned:</span> <strong>{selectedPlayer.wordsLearnedCount}</strong></div>
                  <div><span className="text-slate-500">Speaking Minutes:</span> <strong>{selectedPlayer.speakingMinutes} min</strong></div>
                  <div><span className="text-slate-500">Weekly Goal:</span> <strong>{selectedPlayer.weeklyGoalMinutes} min</strong></div>
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid md:grid-cols-3 gap-3">
                  <div>
                    <div className="text-slate-500 font-semibold mb-1">Earned Badges ({selectedPlayer.earnedBadges.length})</div>
                    <div className="text-slate-700 dark:text-slate-300">
                      {selectedPlayer.earnedBadges.length > 0 ? selectedPlayer.earnedBadges.join(', ') : 'None'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 font-semibold mb-1">Favorite Words ({selectedPlayer.favoriteWords.length})</div>
                    <div className="text-slate-700 dark:text-slate-300">
                      {selectedPlayer.favoriteWords.length > 0 ? selectedPlayer.favoriteWords.join(', ') : 'None'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 font-semibold mb-1">Completed Lesson IDs ({selectedPlayer.completedLessonIds.length})</div>
                    <div className="text-slate-700 dark:text-slate-300 font-mono text-[11px] break-all">
                      {selectedPlayer.completedLessonIds.length > 0 ? selectedPlayer.completedLessonIds.join(', ') : 'None'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Subcollections: Lesson Progress, Quiz Attempts, Conversations, Upgrade Requests */}
              <div className="grid md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <div className="font-bold text-slate-900 dark:text-white">
                    Lesson Progress ({playerLessons.length})
                  </div>
                  {playerLessons.length === 0 ? (
                    <p className="text-slate-500">No lesson records yet.</p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto space-y-1.5">
                      {playerLessons.map((lp) => (
                        <div key={lp.lessonId} className="flex justify-between border-b border-slate-100 dark:border-slate-800 pb-1">
                          <span className="font-mono">{lp.lessonId} ({lp.level})</span>
                          <span className="font-semibold text-teal-600 dark:text-teal-400">
                            {lp.quizScore}/{lp.totalQuestions}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <div className="font-bold text-slate-900 dark:text-white">
                    Quiz Attempts ({playerQuizzes.length})
                  </div>
                  {playerQuizzes.length === 0 ? (
                    <p className="text-slate-500">No quiz attempts yet.</p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto space-y-1.5">
                      {playerQuizzes.map((qa) => (
                        <div key={qa.attemptId} className="flex justify-between border-b border-slate-100 dark:border-slate-800 pb-1">
                          <span>{qa.quizTitle} ({qa.category})</span>
                          <span className="font-semibold">{qa.score}/{qa.totalQuestions} · +{qa.xpEarned} XP</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <div className="font-bold text-slate-900 dark:text-white">
                    Speaking Sessions ({playerConversations.length})
                  </div>
                  {playerConversations.length === 0 ? (
                    <p className="text-slate-500">No speaking sessions yet.</p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto space-y-1.5">
                      {playerConversations.map((cv) => (
                        <div key={cv.sessionId} className="border-b border-slate-100 dark:border-slate-800 pb-1">
                          <div className="flex justify-between font-semibold">
                            <span>{cv.scenario} ({cv.persona})</span>
                            <span>{cv.durationMinutes}m · {cv.messageCount} msgs</span>
                          </div>
                          <div className="text-slate-500 truncate">{cv.lastTurnPreview}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <div className="font-bold text-slate-900 dark:text-white">
                    Player Subscription Requests ({playerSubRequests.length})
                  </div>
                  {playerSubRequests.length === 0 ? (
                    <p className="text-slate-500">No upgrade requests from this UID.</p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto space-y-1.5">
                      {playerSubRequests.map((req) => (
                        <div key={req.reqId} className="flex justify-between border-b border-slate-100 dark:border-slate-800 pb-1">
                          <span className="font-mono">Ref: {req.paymentReference}</span>
                          <span className="font-semibold">{req.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Subscription Approvals */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pending & Recent Subscription Requests
            </h3>
            {adminSubReqs.length === 0 ? (
              <p className="text-xs text-slate-500">No subscription requests submitted yet.</p>
            ) : (
              <div className="space-y-2">
                {adminSubReqs.map((req) => {
                  const matchedPlayer = adminUsers.find((u) => u.userId === req.userId);
                  const reqNumericUid = matchedPlayer?.playerUid || deriveNumericPlayerUid(req.userId);
                  return (
                  <div
                    key={req.reqId}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold">UID:</span>{' '}
                      <button
                        type="button"
                        onClick={() => setSelectedUid(req.userId)}
                        className="font-mono font-bold text-indigo-500 hover:underline cursor-pointer"
                      >
                        {reqNumericUid}
                      </button>{' '}
                      · <span className="font-mono">Ref: {req.paymentReference}</span> ·{' '}
                      <span className="font-semibold">{req.status}</span>
                    </div>
                    {req.status === 'PENDING_VERIFICATION' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await updateDoc(doc(db, 'subscription_requests', req.reqId), {
                                status: 'APPROVED',
                                updatedAt: serverTimestamp(),
                              });
                              await updateDoc(doc(db, 'users', req.userId), {
                                planTier: 'PREMIUM',
                                updatedAt: serverTimestamp(),
                              });
                              onToast('Approved Premium upgrade.');
                            } catch (err) {
                              onToast(err instanceof Error ? err.message : 'Approval failed.');
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-teal-600 text-white font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await updateDoc(doc(db, 'subscription_requests', req.reqId), {
                                status: 'REJECTED',
                                updatedAt: serverTimestamp(),
                              });
                              onToast('Request marked rejected.');
                            } catch (err) {
                              onToast(err instanceof Error ? err.message : 'Rejection failed.');
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add Custom Lesson */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const lessonId = `custom_${Date.now()}`;
                await setDoc(doc(db, 'lessons', lessonId), {
                  lessonId,
                  level: newLessonLevel,
                  title: newLessonTitle.trim().slice(0, 100),
                  objective: newLessonObj.trim().slice(0, 240),
                  explanation: newLessonExpl.trim().slice(0, 1200),
                  exampleSentence: newLessonExample.trim().slice(0, 240),
                  bengaliNote: '',
                  hindiNote: '',
                  published: true,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
                setNewLessonTitle('');
                setNewLessonObj('');
                setNewLessonExpl('');
                setNewLessonExample('');
                onToast('Published new custom lesson.');
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Could not publish lesson.');
              }
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Publish Custom Lesson</h3>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <input
                required
                minLength={2}
                value={newLessonTitle}
                onChange={(e) => setNewLessonTitle(e.target.value)}
                placeholder="Lesson title"
                className="min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
              />
              <select
                value={newLessonLevel}
                onChange={(e) => setNewLessonLevel(e.target.value as LearningLevel)}
                className="min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
              >
                {LEARNING_LEVEL_META.map((l) => (
                  <option key={l.id} value={l.id}>{l.label}</option>
                ))}
              </select>
              <input
                required
                minLength={4}
                value={newLessonObj}
                onChange={(e) => setNewLessonObj(e.target.value)}
                placeholder="Learning objective"
                className="min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
              />
              <input
                required
                minLength={2}
                value={newLessonExample}
                onChange={(e) => setNewLessonExample(e.target.value)}
                placeholder="Example sentence"
                className="min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
              />
            </div>
            <textarea
              required
              minLength={4}
              rows={2}
              value={newLessonExpl}
              onChange={(e) => setNewLessonExpl(e.target.value)}
              placeholder="Lesson explanation"
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Publish Lesson
            </button>
          </form>

          {/* Add Vocabulary + Announcement */}
          <div className="grid md:grid-cols-2 gap-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const wordId = `voc_${Date.now()}`;
                  const wordClean = newVocabWord.trim().slice(0, 60);
                  await setDoc(doc(db, 'vocabulary', wordId), {
                    wordId,
                    word: wordClean,
                    phonetic: (newVocabPhonetic.trim() || `/${wordClean.toLowerCase()}/`).slice(0, 60),
                    definition: newVocabDef.trim().slice(0, 240),
                    bengaliMeaning: (newVocabBn.trim() || wordClean).slice(0, 120),
                    hindiMeaning: (newVocabHi.trim() || wordClean).slice(0, 120),
                    example: (newVocabExample.trim() || `I use the word ${wordClean} in daily English.`).slice(0, 200),
                    createdAt: serverTimestamp(),
                  });
                  setNewVocabWord('');
                  setNewVocabPhonetic('');
                  setNewVocabDef('');
                  setNewVocabBn('');
                  setNewVocabHi('');
                  setNewVocabExample('');
                  onToast('Added vocabulary entry.');
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Could not add vocabulary.');
                }
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add Vocabulary</h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={newVocabWord}
                  onChange={(e) => setNewVocabWord(e.target.value)}
                  placeholder="English word"
                  className="min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
                />
                <input
                  value={newVocabPhonetic}
                  onChange={(e) => setNewVocabPhonetic(e.target.value)}
                  placeholder="Phonetic (e.g. /ˈfluːənt/)"
                  className="min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
                />
              </div>
              <input
                required
                minLength={4}
                value={newVocabDef}
                onChange={(e) => setNewVocabDef(e.target.value)}
                placeholder="English definition"
                className="w-full min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={newVocabBn}
                  onChange={(e) => setNewVocabBn(e.target.value)}
                  placeholder="Bengali meaning"
                  className="min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
                />
                <input
                  required
                  value={newVocabHi}
                  onChange={(e) => setNewVocabHi(e.target.value)}
                  placeholder="Hindi meaning"
                  className="min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
                />
              </div>
              <input
                value={newVocabExample}
                onChange={(e) => setNewVocabExample(e.target.value)}
                placeholder="Example sentence (optional)"
                className="w-full min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
              />
              <button
                type="submit"
                className="min-h-[38px] px-4 rounded-xl bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
              >
                Save Word
              </button>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (sendingAnnouncement) return;
                setSendingAnnouncement(true);
                try {
                  const cleanTitle = noteTitle.trim().slice(0, 80);
                  const cleanBody = noteBody.trim().slice(0, 240);
                  const noteId = `note_${Date.now()}`;
                  await setDoc(doc(db, 'announcements', noteId), {
                    noteId,
                    title: cleanTitle,
                    body: cleanBody,
                    active: true,
                    createdAt: serverTimestamp(),
                  });

                  let pushSummary = '';
                  if (alsoPushMobileBar && user) {
                    const token = await user.getIdToken();
                    const pushRes = await sendAdminMobilePushBroadcast(token, {
                      title: cleanTitle,
                      body: cleanBody,
                      tab: 'HOME',
                    });
                    if (pushRes.ok) {
                      if (typeof pushRes.totalSubscribers === 'number') {
                        setPushSubscribersCount(pushRes.totalSubscribers);
                      }
                      pushSummary = ` · Pushed to ${pushRes.sentCount ?? 0} mobile device(s).`;
                    } else if (pushRes.error) {
                      pushSummary = ` · Mobile push: ${pushRes.error}`;
                    }
                  }

                  setNoteTitle('');
                  setNoteBody('');
                  onToast(`Published announcement${pushSummary}`);
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Could not post announcement.');
                } finally {
                  setSendingAnnouncement(false);
                }
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Post Announcement</h3>
                {pushSubscribersCount !== null && (
                  <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 flex items-center gap-1 tabular-nums">
                    <Smartphone className="w-3.5 h-3.5" />
                    {pushSubscribersCount} Mobile Push Device{pushSubscribersCount === 1 ? '' : 's'}
                  </span>
                )}
              </div>
              <input
                required
                minLength={2}
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Announcement title"
                className="w-full min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
              />
              <textarea
                required
                minLength={4}
                rows={3}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Message to learners"
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs"
              />
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={alsoPushMobileBar}
                  onChange={(e) => setAlsoPushMobileBar(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 accent-indigo-600 w-4 h-4"
                />
                <span>Also push to all users&apos; mobile notification bars</span>
              </label>
              <button
                type="submit"
                disabled={sendingAnnouncement}
                className="min-h-[38px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {sendingAnnouncement ? 'Sending...' : 'Send Notification'}
              </button>
            </form>
          </div>

          {/* Delete Custom Content Controls */}
          {(customLessons.length > 0 || customVocab.length > 0 || announcements.length > 0) && (
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div className="font-semibold text-slate-500">Manage Custom Items</div>
              <div className="flex flex-wrap gap-2">
                {customLessons.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => void deleteDoc(doc(db, 'lessons', l.id))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Lesson: {l.title}</span>
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                  </button>
                ))}
                {customVocab.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => void deleteDoc(doc(db, 'vocabulary', v.id))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Word: {v.word}</span>
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                  </button>
                ))}
                {announcements.map((a) => (
                  <button
                    key={a.noteId}
                    type="button"
                    onClick={() => void deleteDoc(doc(db, 'announcements', a.noteId))}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Notice: {a.title}</span>
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
