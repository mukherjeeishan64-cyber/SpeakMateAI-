import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {OperationType, auth, db, googleProvider, handleFirestoreError} from '../firebase.ts';
import {
  DEFAULT_REMINDER_MESSAGE,
  applySyncedReminderSettings,
  recordDailyPracticeCompleted,
} from '../services/localNotificationService.ts';
import {
  getLocalOnboardingState,
  saveLocalOnboardingState,
} from '../services/onboardingService.ts';
import {ALL_EXPLAIN_LANGUAGES} from '../shared/languages.ts';
import {deriveNumericPlayerUid} from '../shared/playerUid.ts';
import {
  AccountStatus,
  AnnouncementDoc,
  ConversationSummaryDoc,
  ExplainLanguage,
  LearningGoal,
  LearningLevel,
  LessonItem,
  PlanTier,
  QuizQuestion,
  SpeakingChallenge,
  SubscriptionRequestDoc,
  ThemeMode,
  TutorPersona,
  UserProfile,
  VocabItem,
  VoiceGender,
} from '../shared/speakmateTypes.ts';

const PRIMARY_ADMIN_EMAIL = 'isngaming039@gmail.com';

export interface FormattedAuthError {
  code: string;
  message: string;
  unauthorizedHost?: string;
  canRetryWithRedirect?: boolean;
  isWebViewBlocked?: boolean;
}

export function isAndroidWebView(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const hasWvToken =
    /; wv\)/i.test(ua) || (/\bAndroid\b/i.test(ua) && /\bVersion\/\d+\.\d+/i.test(ua));
  const hasNativeBridge = Boolean(
    (window as unknown as {Capacitor?: {isNativePlatform?: () => boolean}}).Capacitor?.isNativePlatform?.() ||
      (window as unknown as {cordova?: unknown}).cordova ||
      window.location.protocol === 'file:' ||
      window.location.protocol === 'capacitor:' ||
      window.location.hostname === 'appassets.androidplatform.net',
  );
  return hasWvToken || hasNativeBridge;
}

export function formatFirebaseAuthError(err: unknown): FormattedAuthError {
  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as {code?: unknown}).code || '')
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  const codeMatch = rawMessage.match(/\(?(auth\/[a-z0-9-]+)\)?/i);
  const code = rawCode || (codeMatch ? codeMatch[1] : '');
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  const inWebView = isAndroidWebView();
  const inIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  if (code === 'auth/webview-disallowed' || /disallowed_useragent/i.test(rawMessage)) {
    return {
      code: 'auth/webview-disallowed',
      isWebViewBlocked: true,
      message:
        'Google blocks "Continue with Google" inside embedded Android WebView APKs (disallowed_useragent). Please sign in or create an account with Email & Password below, or continue as Guest.',
    };
  }

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        unauthorizedHost: currentHost || undefined,
        isWebViewBlocked: inWebView,
        message: currentHost
          ? `Domain "${currentHost}" is not authorized in Firebase yet. Add it under Firebase Console -> Authentication -> Settings -> Authorized domains (or use Email & Password below).`
          : 'This app domain is not authorized in Firebase Console -> Authentication -> Settings -> Authorized domains.',
      };
    case 'auth/popup-blocked':
      return {
        code,
        canRetryWithRedirect: !inIframe && !inWebView,
        isWebViewBlocked: inWebView,
        message: inWebView
          ? 'Google Sign-In popup is blocked in this Android WebView APK. Please use Email & Password below or Guest mode.'
          : inIframe
            ? 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.'
            : 'Sign-in popup was blocked by your browser. Tap "Try Redirect Sign-In" below to continue with Google.',
      };
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        code,
        canRetryWithRedirect: !inIframe && !inWebView,
        message: !inIframe && !inWebView
          ? 'Google sign-in window closed before finishing. Try again or use Redirect Sign-In below.'
          : 'Google sign-in window was closed before finishing. Please try again or use Email & Password below.',
      };
    case 'auth/operation-not-supported-in-this-environment':
    case 'auth/web-storage-unsupported':
      return {
        code,
        canRetryWithRedirect: !inIframe && !inWebView,
        isWebViewBlocked: inWebView,
        message: inWebView
          ? 'Google OAuth is not supported inside this Android WebView. Use Email & Password below or Continue as Guest.'
          : 'Popup sign-in is not supported in this browser view. Try Redirect Sign-In or Email sign-in below.',
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message: 'Google Sign-In is currently disabled in Firebase Authentication. Enable Google provider in Firebase Console or sign in with Email below.',
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message: 'An account already exists with this email using Email & Password. Sign in with your email and password instead.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'Network connection error while contacting Google/Firebase. Check your internet connection and retry.',
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        message: 'Incorrect email or password. Please check and try again.',
      };
    case 'auth/email-already-in-use':
      return {
        code,
        message: 'This email is already registered. Switch to Sign In or reset your password.',
      };
    case 'auth/weak-password':
      return {
        code,
        message: 'Password is too weak. Use at least 6 characters.',
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: 'Too many attempts. Please wait a minute and try again.',
      };
    case 'auth/internal-error':
      return {
        code,
        canRetryWithRedirect: !inIframe && !inWebView,
        isWebViewBlocked: inWebView,
        message: inWebView
          ? 'This Android WebView blocked Google Sign-In. Please sign in with Email & Password below or use Guest mode.'
          : !inIframe
            ? 'Browser blocked the Google sign-in frame. Tap "Try Redirect Sign-In" below or use Email sign-in.'
            : 'Google sign-in encountered an internal browser error. Please allow third-party cookies/popups or use Email sign-in.',
      };
    default:
      return {
        code: code || 'auth/unknown',
        canRetryWithRedirect: !inIframe && !inWebView && rawMessage.toLowerCase().includes('popup'),
        isWebViewBlocked: inWebView,
        message: rawMessage || 'Authentication failed. Please try again.',
      };
  }
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  profile: UserProfile | null;
  customLessons: LessonItem[];
  customVocab: VocabItem[];
  customQuizzes: QuizQuestion[];
  announcements: AnnouncementDoc[];
  conversations: ConversationSummaryDoc[];
  mySubRequests: SubscriptionRequestDoc[];
  themeMode: ThemeMode;
  authRedirectError: string | null;
  clearAuthRedirectError: () => void;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleRedirect: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  registerEmail: (name: string, email: string, password: string) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshAuthSession: () => Promise<boolean>;
  logout: () => Promise<void>;
  updateProfileFields: (patch: Partial<UserProfile>) => Promise<void>;
  recordLessonCompletion: (lessonId: string, level: LearningLevel, score: number, total: number) => Promise<void>;
  recordQuizAttempt: (title: string, category: string, score: number, total: number, xpEarned: number) => Promise<void>;
  recordSpeakingSession: (scenario: string, persona: TutorPersona, messageCount: number, durationMin: number, preview: string) => Promise<void>;
  toggleFavoriteWord: (word: string) => Promise<void>;
  submitUpgradeRequest: (paymentRef: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEFAULT_PREFS_STORAGE_KEY = 'speakmate_local_prefs';

function loadLocalTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem(DEFAULT_PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.themeMode === 'LIGHT') return 'LIGHT';
    }
  } catch {
    // ignore
  }
  return 'DARK';
}

export const AuthProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [themeMode, setThemeState] = useState<ThemeMode>(loadLocalTheme);
  const [authRedirectError, setAuthRedirectError] = useState<string | null>(null);

  const clearAuthRedirectError = useCallback(() => {
    setAuthRedirectError(null);
  }, []);

  const isAdmin = Boolean(
    user?.emailVerified && user?.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL,
  );

  const [customLessons, setCustomLessons] = useState<LessonItem[]>([]);
  const [customVocab, setCustomVocab] = useState<VocabItem[]>([]);
  const [customQuizzes, setCustomQuizzes] = useState<QuizQuestion[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementDoc[]>([]);
  const [conversations, setConversations] = useState<ConversationSummaryDoc[]>([]);
  const [mySubRequests, setMySubRequests] = useState<SubscriptionRequestDoc[]>([]);

  // Apply Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (themeMode === 'DARK') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(DEFAULT_PREFS_STORAGE_KEY, JSON.stringify({themeMode}));
    } catch {
      // ignore
    }
  }, [themeMode]);

  useEffect(() => {
    let active = true;
    getRedirectResult(auth).catch((err) => {
      if (!active) return;
      const formatted = formatFirebaseAuthError(err);
      setAuthRedirectError(formatted.message);
    });

    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setProfile(null);
        setConversations([]);
        setMySubRequests([]);
      } else {
        setAuthRedirectError(null);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Public curriculum & announcements listeners
  useEffect(() => {
    const unsubLessons = onSnapshot(
      collection(db, 'lessons'),
      (snap) => {
        const list: LessonItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.lessonId || d.id),
            level: (data.level || 'BEGINNER') as LearningLevel,
            title: String(data.title || 'Lesson'),
            objective: String(data.objective || ''),
            explanation: String(data.explanation || ''),
            bengaliNote: String(data.bengaliNote || ''),
            hindiNote: String(data.hindiNote || ''),
            examples: [{en: String(data.exampleSentence || ''), bn: '', hi: ''}],
            exercisePrompt: 'Practice this lesson with SpeakMate AI Tutor.',
            quiz: [],
            isCustom: true,
          };
        });
        setCustomLessons(list);
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'lessons'),
    );

    const unsubVocab = onSnapshot(
      collection(db, 'vocabulary'),
      (snap) => {
        const list: VocabItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.wordId || d.id),
            word: String(data.word || ''),
            phonetic: String(data.phonetic || ''),
            partOfSpeech: 'Vocabulary',
            definition: String(data.definition || ''),
            bengaliMeaning: String(data.bengaliMeaning || ''),
            hindiMeaning: String(data.hindiMeaning || ''),
            examples: [String(data.example || '')],
            synonyms: [],
            antonyms: [],
            level: 'ELEMENTARY',
          };
        });
        setCustomVocab(list);
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'vocabulary'),
    );

    const unsubQuizzes = onSnapshot(
      collection(db, 'quizzes'),
      (snap) => {
        const list: QuizQuestion[] = snap.docs.map((d) => {
          const data = d.data();
          const opts = Array.isArray(data.options) ? data.options.slice(0, 4) : ['A', 'B', 'C', 'D'];
          while (opts.length < 4) opts.push('Option');
          return {
            id: String(data.quizId || d.id),
            level: (data.level || 'BEGINNER') as LearningLevel,
            category: (data.category || 'GRAMMAR_MCQ') as QuizQuestion['category'],
            prompt: String(data.prompt || ''),
            options: opts as [string, string, string, string],
            correctIndex: Number(data.correctIndex ?? 0),
            explanation: String(data.explanation || ''),
          };
        });
        setCustomQuizzes(list);
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'quizzes'),
    );

    const unsubNotes = onSnapshot(
      collection(db, 'announcements'),
      (snap) => {
        const list: AnnouncementDoc[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              noteId: String(data.noteId || d.id),
              title: String(data.title || ''),
              body: String(data.body || ''),
              active: Boolean(data.active),
            };
          })
          .filter((a) => a.active);
        setAnnouncements(list);
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'announcements'),
    );

    return () => {
      unsubLessons();
      unsubVocab();
      unsubQuizzes();
      unsubNotes();
    };
  }, []);

  // Verified user profile, conversation metadata, and subscription requests
  useEffect(() => {
    if (!user || !user.emailVerified) return;

    const userRef = doc(db, 'users', user.uid);
    const unsubProfile = onSnapshot(
      userRef,
      async (snap) => {
        if (!snap.exists()) {
          const localOnboarding = getLocalOnboardingState();
          const preferredName = localOnboarding.displayName.trim();
          const rawName = (
            preferredName ||
            user.displayName ||
            user.email?.split('@')[0] ||
            'Learner'
          )
            .trim()
            .slice(0, 40);
          const cleanName = rawName.length >= 2 ? rawName : 'Learner';
          const numericUid = deriveNumericPlayerUid(user.uid);
          const weeklyGoal = Math.max(15, Math.min(1200, localOnboarding.dailyMinutes * 7));
          const initialDoc: Record<string, unknown> = {
            userId: user.uid,
            playerUid: numericUid,
            displayName: cleanName,
            learningLevel: localOnboarding.learningLevel,
            explainLanguage: localOnboarding.explainLanguage,
            preferredPersona: localOnboarding.preferredPersona,
            preferredVoice: localOnboarding.preferredVoice,
            voiceSpeed: 1.0,
            themeMode,
            xpPoints: 20,
            streakDays: 1,
            lessonsCompletedCount: 0,
            wordsLearnedCount: 0,
            speakingMinutes: 0,
            weeklyGoalMinutes: weeklyGoal,
            completedLessonIds: [] as string[],
            favoriteWords: [] as string[],
            earnedBadges: ['first_step'] as string[],
            planTier: 'FREE' as PlanTier,
            accountStatus: 'ACTIVE' as AccountStatus,
            banReason: '',
            reminderEnabled: localOnboarding.reminderEnabled,
            reminderTime: localOnboarding.reminderTime,
            learningGoal: localOnboarding.learningGoal,
            speakingChallenge: localOnboarding.speakingChallenge,
            onboardingCompleted: localOnboarding.completed,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          try {
            await setDoc(userRef, initialDoc);
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
          }
          return;
        }
        const d = snap.data();
        const resolvedPlayerUid =
          typeof d.playerUid === 'string' && /^[0-9]{6,16}$/.test(d.playerUid)
            ? d.playerUid
            : deriveNumericPlayerUid(user.uid);
        const isBanned = d.accountStatus === 'BANNED';
        const nextProfile: UserProfile = {
          userId: String(d.userId || user.uid),
          playerUid: resolvedPlayerUid,
          displayName: String(d.displayName || 'Learner'),
          learningLevel: (d.learningLevel || 'BEGINNER') as LearningLevel,
          explainLanguage: ALL_EXPLAIN_LANGUAGES.includes(d.explainLanguage as ExplainLanguage)
            ? (d.explainLanguage as ExplainLanguage)
            : 'ENGLISH',
          preferredPersona: (d.preferredPersona || 'FRIENDLY') as TutorPersona,
          preferredVoice: (d.preferredVoice || 'FEMALE') as VoiceGender,
          voiceSpeed: Number(d.voiceSpeed ?? 1.0),
          themeMode: (d.themeMode || 'DARK') as ThemeMode,
          xpPoints: Number(d.xpPoints ?? 0),
          streakDays: Number(d.streakDays ?? 1),
          lessonsCompletedCount: Number(d.lessonsCompletedCount ?? 0),
          wordsLearnedCount: Number(d.wordsLearnedCount ?? 0),
          speakingMinutes: Number(d.speakingMinutes ?? 0),
          weeklyGoalMinutes: Number(d.weeklyGoalMinutes ?? 60),
          completedLessonIds: Array.isArray(d.completedLessonIds) ? d.completedLessonIds : [],
          favoriteWords: Array.isArray(d.favoriteWords) ? d.favoriteWords : [],
          earnedBadges: Array.isArray(d.earnedBadges) ? d.earnedBadges : [],
          planTier: (d.planTier || 'FREE') as PlanTier,
          accountStatus: isBanned ? 'BANNED' : 'ACTIVE',
          banReason: typeof d.banReason === 'string' ? d.banReason : '',
          reminderEnabled: typeof d.reminderEnabled === 'boolean' ? d.reminderEnabled : undefined,
          reminderTime:
            typeof d.reminderTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(d.reminderTime)
              ? d.reminderTime
              : undefined,
          reminderDays: Array.isArray(d.reminderDays)
            ? d.reminderDays.filter((x): x is number => typeof x === 'number' && x >= 0 && x <= 6)
            : undefined,
          reminderMessage: typeof d.reminderMessage === 'string' ? d.reminderMessage.slice(0, 160) : undefined,
          learningGoal:
            d.learningGoal === 'CAREER' ||
            d.learningGoal === 'DAILY_SPEAKING' ||
            d.learningGoal === 'SOCIAL_TRAVEL' ||
            d.learningGoal === 'EXAMS_ACADEMIC'
              ? (d.learningGoal as LearningGoal)
              : undefined,
          speakingChallenge:
            d.speakingChallenge === 'CONFIDENCE' ||
            d.speakingChallenge === 'GRAMMAR' ||
            d.speakingChallenge === 'VOCABULARY' ||
            d.speakingChallenge === 'PRONUNCIATION'
              ? (d.speakingChallenge as SpeakingChallenge)
              : undefined,
          onboardingCompleted:
            typeof d.onboardingCompleted === 'boolean' ? d.onboardingCompleted : undefined,
        };
        setProfile(nextProfile);
        setThemeState(nextProfile.themeMode);

        if (
          !isBanned &&
          (nextProfile.onboardingCompleted ||
            nextProfile.xpPoints > 20 ||
            nextProfile.lessonsCompletedCount > 0 ||
            nextProfile.speakingMinutes > 0)
        ) {
          saveLocalOnboardingState({
            completed: true,
            displayName: nextProfile.displayName,
            explainLanguage: nextProfile.explainLanguage,
            learningLevel: nextProfile.learningLevel,
            preferredPersona: nextProfile.preferredPersona,
            preferredVoice: nextProfile.preferredVoice,
            learningGoal: nextProfile.learningGoal ?? 'DAILY_SPEAKING',
            speakingChallenge: nextProfile.speakingChallenge ?? 'CONFIDENCE',
          });
        }

        if (
          !isBanned &&
          (nextProfile.reminderEnabled !== undefined ||
            nextProfile.reminderTime !== undefined ||
            nextProfile.reminderDays !== undefined ||
            nextProfile.reminderMessage !== undefined)
        ) {
          applySyncedReminderSettings({
            enabled: nextProfile.reminderEnabled,
            time: nextProfile.reminderTime,
            days: nextProfile.reminderDays,
            customMessage: nextProfile.reminderMessage,
          });
        }

        // One-time backfill of digits-only playerUid on older profiles
        if (!d.playerUid && !isBanned) {
          updateDoc(userRef, {
            playerUid: resolvedPlayerUid,
            updatedAt: serverTimestamp(),
          }).catch(() => {
            // ignore backfill failure
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${user.uid}`),
    );

    const convQuery = query(
      collection(db, 'users', user.uid, 'conversations'),
      where('userId', '==', user.uid),
    );
    const unsubConv = onSnapshot(
      convQuery,
      (snap) => {
        const sortedDocs = [...snap.docs].sort((a, b) => {
          const aTs = a.data().updatedAt?.toMillis?.() ?? 0;
          const bTs = b.data().updatedAt?.toMillis?.() ?? 0;
          return bTs - aTs;
        });
        setConversations(
          sortedDocs.map((d) => {
            const data = d.data();
            return {
              sessionId: String(data.sessionId || d.id),
              userId: String(data.userId || user.uid),
              scenario: String(data.scenario || 'Daily Life English'),
              persona: (data.persona || 'FRIENDLY') as TutorPersona,
              messageCount: Number(data.messageCount ?? 1),
              durationMinutes: Number(data.durationMinutes ?? 0),
              lastTurnPreview: String(data.lastTurnPreview || ''),
            };
          }),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/conversations`),
    );

    const subReqQuery = query(
      collection(db, 'subscription_requests'),
      where('userId', '==', user.uid),
    );
    const unsubSubReq = onSnapshot(
      subReqQuery,
      (snap) => {
        setMySubRequests(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              reqId: String(data.reqId || d.id),
              userId: String(data.userId || user.uid),
              planRequested: 'PREMIUM',
              paymentReference: String(data.paymentReference || ''),
              status: (data.status || 'PENDING_VERIFICATION') as SubscriptionRequestDoc['status'],
            };
          }),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'subscription_requests'),
    );

    return () => {
      unsubProfile();
      unsubConv();
      unsubSubReq();
    };
  }, [user, user?.emailVerified]);

  const updateProfileFields = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (!user || !user.emailVerified || !profile || profile.accountStatus === 'BANNED') return;
      const safePatch: Record<string, unknown> = {updatedAt: serverTimestamp()};
      if (patch.displayName !== undefined) safePatch.displayName = patch.displayName.trim().slice(0, 40) || profile.displayName;
      if (patch.learningLevel !== undefined) safePatch.learningLevel = patch.learningLevel;
      if (patch.explainLanguage !== undefined) safePatch.explainLanguage = patch.explainLanguage;
      if (patch.preferredPersona !== undefined) safePatch.preferredPersona = patch.preferredPersona;
      if (patch.preferredVoice !== undefined) safePatch.preferredVoice = patch.preferredVoice;
      if (patch.voiceSpeed !== undefined) safePatch.voiceSpeed = Math.max(0.75, Math.min(1.5, patch.voiceSpeed));
      if (patch.themeMode !== undefined) safePatch.themeMode = patch.themeMode;
      if (patch.xpPoints !== undefined) safePatch.xpPoints = Math.max(0, Math.min(1000000, patch.xpPoints));
      if (patch.streakDays !== undefined) safePatch.streakDays = Math.max(0, Math.min(10000, patch.streakDays));
      if (patch.lessonsCompletedCount !== undefined) safePatch.lessonsCompletedCount = patch.lessonsCompletedCount;
      if (patch.wordsLearnedCount !== undefined) safePatch.wordsLearnedCount = patch.wordsLearnedCount;
      if (patch.speakingMinutes !== undefined) safePatch.speakingMinutes = patch.speakingMinutes;
      if (patch.weeklyGoalMinutes !== undefined) safePatch.weeklyGoalMinutes = patch.weeklyGoalMinutes;
      if (patch.completedLessonIds !== undefined) safePatch.completedLessonIds = patch.completedLessonIds.slice(0, 100);
      if (patch.favoriteWords !== undefined) safePatch.favoriteWords = patch.favoriteWords.slice(0, 100);
      if (patch.earnedBadges !== undefined) safePatch.earnedBadges = patch.earnedBadges.slice(0, 50);
      if (patch.reminderEnabled !== undefined) safePatch.reminderEnabled = Boolean(patch.reminderEnabled);
      if (
        patch.reminderTime !== undefined &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(patch.reminderTime)
      ) {
        safePatch.reminderTime = patch.reminderTime;
      }
      if (patch.reminderDays !== undefined) {
        const cleanDays = Array.from(
          new Set(
            patch.reminderDays.filter(
              (d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6,
            ),
          ),
        )
          .sort((a, b) => a - b)
          .slice(0, 7);
        if (cleanDays.length >= 1) safePatch.reminderDays = cleanDays;
      }
      if (patch.reminderMessage !== undefined) {
        safePatch.reminderMessage =
          (patch.reminderMessage.trim() || DEFAULT_REMINDER_MESSAGE).slice(0, 160);
      }
      if (patch.learningGoal !== undefined) safePatch.learningGoal = patch.learningGoal;
      if (patch.speakingChallenge !== undefined) safePatch.speakingChallenge = patch.speakingChallenge;
      if (patch.onboardingCompleted !== undefined) {
        safePatch.onboardingCompleted = Boolean(patch.onboardingCompleted);
      }

      try {
        await updateDoc(doc(db, 'users', user.uid), safePatch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [profile, user],
  );

  const setThemeMode = useCallback(
    async (mode: ThemeMode) => {
      setThemeState(mode);
      if (user && user.emailVerified && profile) {
        await updateProfileFields({themeMode: mode});
      }
    },
    [profile, updateProfileFields, user],
  );

  const signInWithGoogleRedirect = async () => {
    setAuthRedirectError(null);
    await signInWithRedirect(auth, googleProvider);
  };

  const signInWithGoogle = async () => {
    setAuthRedirectError(null);
    const inIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();
    const inWebView = isAndroidWebView();
    const isStandalonePwa =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as {standalone?: boolean}).standalone === true;

    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as {code?: unknown}).code || '')
          : '';
      if (
        inWebView &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/internal-error' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          code === 'auth/web-storage-unsupported' ||
          code === 'auth/popup-closed-by-user')
      ) {
        const wvErr = new Error('Google Sign-In blocked in embedded Android WebView (disallowed_useragent).');
        (wvErr as Error & {code: string}).code = 'auth/webview-disallowed';
        throw wvErr;
      }

      const shouldFallbackToRedirect =
        !inIframe &&
        !inWebView &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment' ||
          code === 'auth/web-storage-unsupported' ||
          (isStandalonePwa && (code === 'auth/internal-error' || code === 'auth/popup-closed-by-user')));

      if (shouldFallbackToRedirect) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      throw err;
    }
  };

  const signInEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerEmail = async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, {displayName: name.trim().slice(0, 40)});
    await sendEmailVerification(cred.user);
  };

  const sendResetEmail = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshAuthSession = async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    setUser({...auth.currentUser} as User);
    return Boolean(auth.currentUser.emailVerified);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const recordLessonCompletion = useCallback(
    async (lessonId: string, level: LearningLevel, score: number, total: number) => {
      if (!user || !user.emailVerified || !profile || profile.accountStatus === 'BANNED') return;
      const already = profile.completedLessonIds.includes(lessonId);
      const nextIds = already
        ? profile.completedLessonIds
        : [...profile.completedLessonIds, lessonId].slice(0, 100);
      const nextBadges = new Set(profile.earnedBadges);
      if (nextIds.length >= 3) nextBadges.add('lesson_scholar');

      try {
        await setDoc(doc(db, 'users', user.uid, 'lesson_progress', lessonId), {
          lessonId,
          userId: user.uid,
          level,
          completed: true,
          quizScore: score,
          totalQuestions: Math.max(1, total),
          updatedAt: serverTimestamp(),
        });
        await updateProfileFields({
          completedLessonIds: nextIds,
          lessonsCompletedCount: nextIds.length,
          xpPoints: profile.xpPoints + (already ? 10 : 35),
          earnedBadges: Array.from(nextBadges),
        });
        recordDailyPracticeCompleted('Completed a lesson');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/lesson_progress/${lessonId}`);
      }
    },
    [profile, updateProfileFields, user],
  );

  const recordQuizAttempt = useCallback(
    async (title: string, category: string, score: number, total: number, xpEarned: number) => {
      if (!user || !user.emailVerified || !profile || profile.accountStatus === 'BANNED') return;
      const attemptId = `qz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'quiz_attempts', attemptId), {
          attemptId,
          userId: user.uid,
          quizTitle: title.slice(0, 100),
          category: category.slice(0, 40),
          score,
          totalQuestions: Math.max(1, total),
          xpEarned,
          createdAt: serverTimestamp(),
        });
        const nextBadges = new Set(profile.earnedBadges);
        if (score >= total) nextBadges.add('quiz_ace');
        await updateProfileFields({
          xpPoints: profile.xpPoints + xpEarned,
          earnedBadges: Array.from(nextBadges),
        });
        recordDailyPracticeCompleted(`Scored ${score}/${total} on practice quiz`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/quiz_attempts/${attemptId}`);
      }
    },
    [profile, updateProfileFields, user],
  );

  const recordSpeakingSession = useCallback(
    async (scenario: string, persona: TutorPersona, messageCount: number, durationMin: number, preview: string) => {
      if (!user || !user.emailVerified || !profile || profile.accountStatus === 'BANNED') return;
      const sessionId = `conv_${Date.now()}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'conversations', sessionId), {
          sessionId,
          userId: user.uid,
          scenario: scenario.slice(0, 80),
          persona,
          messageCount: Math.max(1, messageCount),
          durationMinutes: Math.max(1, durationMin),
          lastTurnPreview: (preview || 'Speaking practice').slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const nextBadges = new Set(profile.earnedBadges);
        if (profile.speakingMinutes + durationMin >= 10) nextBadges.add('fluent_voice');
        await updateProfileFields({
          speakingMinutes: profile.speakingMinutes + Math.max(1, durationMin),
          xpPoints: profile.xpPoints + 25,
          earnedBadges: Array.from(nextBadges),
        });
        recordDailyPracticeCompleted(`Practiced speaking (${scenario})`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/conversations/${sessionId}`);
      }
    },
    [profile, updateProfileFields, user],
  );

  const toggleFavoriteWord = useCallback(
    async (word: string) => {
      if (!user || !user.emailVerified || !profile || profile.accountStatus === 'BANNED') return;
      const exists = profile.favoriteWords.includes(word);
      const nextFavs = exists
        ? profile.favoriteWords.filter((w) => w !== word)
        : [...profile.favoriteWords, word].slice(0, 100);
      await updateProfileFields({
        favoriteWords: nextFavs,
        wordsLearnedCount: Math.max(profile.wordsLearnedCount, nextFavs.length),
      });
    },
    [profile, updateProfileFields, user],
  );

  const submitUpgradeRequest = useCallback(
    async (paymentRef: string) => {
      if (!user || !user.emailVerified) return;
      if (profile?.accountStatus === 'BANNED') {
        throw new Error('Your account is currently suspended.');
      }
      const cleanRef = paymentRef.trim().slice(0, 80);
      if (cleanRef.length < 4) {
        throw new Error('Enter a valid payment reference (at least 4 characters).');
      }
      const reqId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      try {
        await setDoc(doc(db, 'subscription_requests', reqId), {
          reqId,
          userId: user.uid,
          planRequested: 'PREMIUM',
          paymentReference: cleanRef,
          status: 'PENDING_VERIFICATION',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `subscription_requests/${reqId}`);
      }
    },
    [user],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        profile,
        customLessons,
        customVocab,
        customQuizzes,
        announcements,
        conversations,
        mySubRequests,
        themeMode,
        authRedirectError,
        clearAuthRedirectError,
        setThemeMode,
        signInWithGoogle,
        signInWithGoogleRedirect,
        signInEmail,
        registerEmail,
        sendResetEmail,
        resendVerification,
        refreshAuthSession,
        logout,
        updateProfileFields,
        recordLessonCompletion,
        recordQuizAttempt,
        recordSpeakingSession,
        toggleFavoriteWord,
        submitUpgradeRequest,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
