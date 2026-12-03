import React, {useEffect, useMemo, useState} from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  Bell,
  BellRing,
  BookMarked,
  BookOpen,
  Flame,
  Globe,
  HelpCircle,
  Megaphone,
  MessageSquare,
  Mic,
  Sparkles,
  Volume2,
} from 'lucide-react';
import heroBannerImg from '../assets/images/speakmate_hero_tutor_1796110804257.jpg';
import {useAuth} from '../contexts/AuthContext.tsx';
import {playTutorAudio, unlockBrowserAudio} from '../services/aiApi.ts';
import {
  ReminderSettings,
  formatNextReminderSummary,
  formatTime12h,
  getReminderSettings,
  isPracticedToday,
  subscribeReminderSettings,
} from '../services/localNotificationService.ts';
import {
  LocalOnboardingState,
  getLocalOnboardingState,
  subscribeLocalOnboardingState,
} from '../services/onboardingService.ts';
import {BUILTIN_LESSONS, BUILTIN_VOCABULARY, LEARNING_LEVEL_META} from '../shared/curriculumData.ts';
import {getLanguageMeta} from '../shared/languages.ts';
import {AppTab, LearningLevel, PracticeModule} from '../shared/speakmateTypes.ts';

interface HomeDashboardViewProps {
  onNavigateTab: (tab: AppTab) => void;
  onOpenPracticeModule: (module: PracticeModule) => void;
  onOpenAuth: () => void;
  onToast: (msg: string) => void;
}

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  onNavigateTab,
  onOpenPracticeModule,
  onOpenAuth,
  onToast,
}) => {
  const {user, profile, customLessons, customVocab, announcements, updateProfileFields} = useAuth();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [playingWord, setPlayingWord] = useState(false);
  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(() =>
    getReminderSettings(),
  );
  const [onboardingState, setOnboardingState] = useState<LocalOnboardingState>(() =>
    getLocalOnboardingState(),
  );

  useEffect(() => {
    const unsubReminder = subscribeReminderSettings(setReminderSettings);
    const unsubOnboarding = subscribeLocalOnboardingState(setOnboardingState);
    return () => {
      unsubReminder();
      unsubOnboarding();
    };
  }, []);

  const activeLevel: LearningLevel = profile?.learningLevel ?? onboardingState.learningLevel;
  const explainLang = profile?.explainLanguage ?? onboardingState.explainLanguage;
  const learnerName =
    profile?.displayName || onboardingState.displayName.trim() || '';
  const allLessons = useMemo(() => [...BUILTIN_LESSONS, ...customLessons], [customLessons]);
  const allVocab = useMemo(() => [...BUILTIN_VOCABULARY, ...customVocab], [customVocab]);

  const wordOfDay = useMemo(() => {
    const dayIndex = new Date().getDate() % Math.max(1, allVocab.length);
    return allVocab[dayIndex];
  }, [allVocab]);

  const nextLesson = useMemo(() => {
    const completed = new Set(profile?.completedLessonIds ?? []);
    return (
      allLessons.find((l) => l.level === activeLevel && !completed.has(l.id)) ||
      allLessons.find((l) => l.level === activeLevel) ||
      allLessons[0]
    );
  }, [activeLevel, allLessons, profile?.completedLessonIds]);

  const playDailyWord = async () => {
    if (!wordOfDay || playingWord) return;
    unlockBrowserAudio();
    try {
      await playTutorAudio({
        text: `${wordOfDay.word}. ${wordOfDay.examples[0] || wordOfDay.definition}`,
        voiceGender: profile?.preferredVoice ?? 'FEMALE',
        persona: 'FRIENDLY',
        speed: profile?.voiceSpeed ?? 1.0,
        onStart: () => setPlayingWord(true),
        onEnd: () => setPlayingWord(false),
      });
    } catch (err) {
      setPlayingWord(false);
      onToast(err instanceof Error ? err.message : 'Audio playback unavailable right now.');
    }
  };

  const weeklyGoal =
    profile?.weeklyGoalMinutes ?? Math.max(35, onboardingState.dailyMinutes * 7);
  const speakingMins = profile?.speakingMinutes ?? 0;
  const goalPct = Math.min(100, Math.round((speakingMins / Math.max(1, weeklyGoal)) * 100));

  return (
    <div className="space-y-6">
      {/* Studio Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <div className="grid md:grid-cols-[1.25fr_1fr] items-stretch">
          <div className="p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-teal-700 dark:text-teal-300">
                <Sparkles className="w-4 h-4" />
                <span>SpeakMate AI Tutor · English, বাংলা, हिन्दी &amp; 14 Languages</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                {learnerName
                  ? `Ready to speak today, ${learnerName}?`
                  : 'Speak English Clearly From Your Own Language'}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
                Speak or type in বাংলা, हिन्दी, Banglish, Hinglish, or 14 languages—AI instantly teaches the natural spoken English sentence, pronunciation, and real voice conversation.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigateTab('TUTOR')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors shadow-sm"
              >
                <Mic className="w-4 h-4" />
                Start AI Voice Session
              </button>
              <button
                type="button"
                onClick={() => onOpenPracticeModule('FLUENCY_XRAY')}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors shadow-sm"
              >
                <Activity className="w-4 h-4" />
                60s Fluency X-Ray
              </button>
              <button
                type="button"
                onClick={() => onOpenPracticeModule('QUIZZES')}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium flex items-center gap-2 cursor-pointer transition-colors"
              >
                <HelpCircle className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                1,000+ Quizzes
              </button>
              {!user && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 cursor-pointer transition-colors"
                >
                  Sign In to Save Progress
                </button>
              )}
            </div>
          </div>

          <div className="relative min-h-[210px] md:min-h-full bg-gradient-to-br from-teal-900 to-slate-900 overflow-hidden">
            {!heroImgFailed ? (
              <img
                src={heroBannerImg}
                alt="SpeakMate AI Voice Coaching Studio"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover object-center opacity-90"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-6 text-teal-200">
                <Mic className="w-16 h-16 opacity-70" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent flex items-end p-5">
              <div className="text-white">
                <div className="text-[11px] uppercase tracking-wider text-teal-300 font-semibold">
                  Active Learning Level
                </div>
                <div className="font-display text-lg font-bold">
                  {LEARNING_LEVEL_META.find((m) => m.id === activeLevel)?.label} · {getLanguageMeta(explainLang).nativeLabel}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Active Announcements */}
      {announcements.length > 0 && (
        <section className="space-y-2">
          {announcements.slice(0, 2).map((note) => (
            <div
              key={note.noteId}
              className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-start gap-3"
            >
              <Megaphone className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-sm">
                <span className="font-semibold text-slate-900 dark:text-slate-100">{note.title}: </span>
                <span className="text-slate-700 dark:text-slate-300">{note.body}</span>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Smart Daily Engagement Strip */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isPracticedToday(reminderSettings)
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : reminderSettings.enabled
                  ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            {reminderSettings.enabled ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {isPracticedToday(reminderSettings)
                ? `Today's Goal Complete · Streak Protected`
                : reminderSettings.enabled
                  ? `Smart Reminders Active · ${formatTime12h(reminderSettings.time)}`
                  : 'Daily Speaking Reminder'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {reminderSettings.enabled
                ? `${formatNextReminderSummary(reminderSettings)}${reminderSettings.streakSaverEnabled ? ` · Streak Saver ${formatTime12h(reminderSettings.streakSaverTime)}` : ''}`
                : 'Pick a daily time & Streak Saver nudge to stay consistent'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            onNavigateTab('PROFILE');
            window.setTimeout(() => {
              document
                .getElementById('daily-reminder-settings')
                ?.scrollIntoView({behavior: 'smooth', block: 'center'});
            }, 80);
          }}
          className="min-h-[36px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer shrink-0"
        >
          {reminderSettings.enabled ? 'Notification Studio' : 'Set Smart Alerts'}
        </button>
      </section>

      {/* Compact Stats + Weekly Goal Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Daily Streak</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {profile?.streakDays ?? 1} <span className="text-sm font-normal text-slate-500">days</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total XP</span>
            <Award className="w-4 h-4 text-teal-500" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {profile?.xpPoints ?? 0} <span className="text-sm font-normal text-slate-500">XP</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Lessons Done</span>
            <BookOpen className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {profile?.lessonsCompletedCount ?? 0}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Weekly Speaking</span>
            <span className="tabular-nums font-semibold text-teal-600 dark:text-teal-400">{goalPct}%</span>
          </div>
          <div className="mt-1 font-display text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {speakingMins} / {weeklyGoal} min
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-teal-500 rounded-full transition-all" style={{width: `${goalPct}%`}} />
          </div>
        </div>
      </section>

      {/* Level Switcher + Word of the Day + Recommended Lesson */}
      <section className="grid lg:grid-cols-3 gap-5">
        {/* Word of the Day */}
        {wordOfDay && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  Word of the Day · {wordOfDay.partOfSpeech}
                </span>
                <button
                  type="button"
                  onClick={playDailyWord}
                  disabled={playingWord}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-teal-500/10 hover:bg-teal-500/20 text-teal-700 dark:text-teal-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className={`w-3.5 h-3.5 ${playingWord ? 'animate-pulse' : ''}`} />
                  {playingWord ? 'Playing' : 'Listen'}
                </button>
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {wordOfDay.word}
                </h2>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">{wordOfDay.phonetic}</p>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-200">{wordOfDay.definition}</p>
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                <div><span className="font-semibold">বাংলা:</span> {wordOfDay.bengaliMeaning}</div>
                <div><span className="font-semibold">हिन्दी:</span> {wordOfDay.hindiMeaning}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenPracticeModule('VOCABULARY')}
              className="min-h-[40px] text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Open Vocabulary Builder <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Next Recommended Lesson */}
        {nextLesson && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Recommended Lesson · {nextLesson.level}
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {nextLesson.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {nextLesson.objective}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                {explainLang === 'BENGALI'
                  ? nextLesson.bengaliNote
                  : explainLang === 'HINDI'
                    ? nextLesson.hindiNote
                    : nextLesson.explanation}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenPracticeModule('COURSES')}
              className="min-h-[44px] w-full px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              Open Lesson & Quiz <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Quick Level & Skill Launcher */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Your Level & Quick Tools
            </div>
            <div className="grid grid-cols-2 gap-2">
              {LEARNING_LEVEL_META.map((lvl) => {
                const active = activeLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={async () => {
                      if (!user || !user.emailVerified) {
                        onOpenAuth();
                        return;
                      }
                      await updateProfileFields({learningLevel: lvl.id});
                      onToast(`Learning level set to ${lvl.label}.`);
                    }}
                    className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold border text-left cursor-pointer transition-colors ${
                      active
                        ? 'border-teal-500 bg-teal-500/15 text-teal-800 dark:text-teal-200'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {lvl.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onOpenPracticeModule('NATIVE_BRIDGE')}
              className="col-span-2 min-h-[42px] px-3 py-2 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-xs font-semibold text-indigo-700 dark:text-indigo-300 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              Learn From বাংলা / हिन्दी → English
            </button>
            <button
              type="button"
              onClick={() => onOpenPracticeModule('MISTAKE_VAULT')}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5 cursor-pointer"
            >
              <BookMarked className="w-3.5 h-3.5" />
              Mistake Vault
            </button>
            <button
              type="button"
              onClick={() => onOpenPracticeModule('QUIZZES')}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/30 text-xs font-semibold text-teal-800 dark:text-teal-300 flex items-center gap-1.5 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              1,000+ Quizzes
            </button>
            <button
              type="button"
              onClick={() => onOpenPracticeModule('GRAMMAR')}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 text-teal-500" />
              Grammar Check
            </button>
            <button
              type="button"
              onClick={() => onOpenPracticeModule('PRONUNCIATION')}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5 text-amber-500" />
              Pronunciation
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
