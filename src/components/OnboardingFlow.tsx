import React, {useMemo, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  Globe,
  GraduationCap,
  HelpCircle,
  MessageCircle,
  Mic,
  Sparkles,
  User as UserIcon,
  Volume2,
} from 'lucide-react';
import speakmateLogo from '../assets/images/speakmate_logo.png';
import {useAuth} from '../contexts/AuthContext.tsx';
import {playTutorAudio, unlockBrowserAudio} from '../services/aiApi.ts';
import {
  formatTime12h,
  requestNotificationPermission,
  saveReminderSettings,
} from '../services/localNotificationService.ts';
import {
  LocalOnboardingState,
  getLocalOnboardingState,
  getRecommendedModuleForChallenge,
  getRecommendedScenarioForGoal,
  saveLocalOnboardingState,
} from '../services/onboardingService.ts';
import {SUPPORTED_LANGUAGES, getLanguageMeta} from '../shared/languages.ts';
import {
  ExplainLanguage,
  LearningGoal,
  LearningLevel,
  PracticeModule,
  SpeakingChallenge,
  VoiceGender,
} from '../shared/speakmateTypes.ts';

interface OnboardingFlowProps {
  onComplete: (result: {
    startAction: 'TUTOR' | 'PRACTICE' | 'HOME';
    scenarioId?: string;
    practiceModule?: PracticeModule;
  }) => void;
  onSkip: () => void;
  onToast: (msg: string) => void;
}

const TOTAL_QUESTION_STEPS = 7;

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  onComplete,
  onSkip,
  onToast,
}) => {
  const {user, profile, updateProfileFields} = useAuth();
  const [step, setStep] = useState<number>(1);
  const [form, setForm] = useState<LocalOnboardingState>(() => {
    const saved = getLocalOnboardingState();
    return {
      ...saved,
      displayName: saved.displayName || profile?.displayName || user?.displayName || '',
      explainLanguage: profile?.explainLanguage ?? saved.explainLanguage,
      learningLevel: profile?.learningLevel ?? saved.learningLevel,
      preferredVoice: profile?.preferredVoice ?? saved.preferredVoice,
      preferredPersona: profile?.preferredPersona ?? saved.preferredPersona,
      learningGoal: profile?.learningGoal ?? saved.learningGoal,
      speakingChallenge: profile?.speakingChallenge ?? saved.speakingChallenge,
    };
  });
  const [previewingVoice, setPreviewingVoice] = useState<VoiceGender | null>(null);
  const [saving, setSaving] = useState(false);

  const lang = form.explainLanguage;

  const t = (en: string, bn: string, hi: string) => {
    if (lang === 'BENGALI') return bn;
    if (lang === 'HINDI') return hi;
    return en;
  };

  const scenarioRec = useMemo(
    () => getRecommendedScenarioForGoal(form.learningGoal),
    [form.learningGoal],
  );
  const moduleRec = useMemo(
    () => getRecommendedModuleForChallenge(form.speakingChallenge),
    [form.speakingChallenge],
  );

  const handlePreviewVoice = async (voice: VoiceGender) => {
    unlockBrowserAudio();
    setPreviewingVoice(voice);
    try {
      const sampleLine =
        voice === 'FEMALE'
          ? 'Hi! I am Maya, your English speaking partner. Let us build your confidence step by step.'
          : 'Hello! I am Arjun, your speaking coach. Together we will make your English fluent and natural.';
      await playTutorAudio({
        text: sampleLine,
        voiceGender: voice,
        persona: scenarioRec.recommendedPersona,
        speed: 1.0,
        onEnd: () => setPreviewingVoice(null),
      });
    } catch {
      setPreviewingVoice(null);
      onToast('Voice preview could not play right now.');
    }
  };

  const persistAllPreferences = async (markCompleted: boolean) => {
    const cleanName = form.displayName.trim().slice(0, 40) || 'Learner';
    const finalPersona = scenarioRec.recommendedPersona;
    const weeklyGoal = Math.max(15, Math.min(1200, form.dailyMinutes * 7));

    const nextLocal = saveLocalOnboardingState({
      ...form,
      displayName: cleanName,
      preferredPersona: finalPersona,
      completed: markCompleted,
    });

    saveReminderSettings({
      enabled: nextLocal.reminderEnabled,
      time: nextLocal.reminderTime,
      snoozeUntil: null,
    });

    if (user && user.emailVerified && profile && profile.accountStatus !== 'BANNED') {
      await updateProfileFields({
        displayName: cleanName.length >= 2 ? cleanName : 'Learner',
        explainLanguage: nextLocal.explainLanguage,
        learningLevel: nextLocal.learningLevel,
        preferredVoice: nextLocal.preferredVoice,
        preferredPersona: finalPersona,
        weeklyGoalMinutes: weeklyGoal,
        reminderEnabled: nextLocal.reminderEnabled,
        reminderTime: nextLocal.reminderTime,
        learningGoal: nextLocal.learningGoal,
        speakingChallenge: nextLocal.speakingChallenge,
        onboardingCompleted: markCompleted,
      });
    }
  };

  const handleFinishStep7 = async () => {
    if (form.reminderEnabled) {
      await requestNotificationPermission();
    }
    setStep(8);
  };

  const handleFinalizePlan = async (startAction: 'TUTOR' | 'PRACTICE' | 'HOME') => {
    if (saving) return;
    setSaving(true);
    try {
      await persistAllPreferences(true);
      onComplete({
        startAction,
        scenarioId: scenarioRec.scenarioId,
        practiceModule: moduleRec.module,
      });
    } finally {
      setSaving(false);
    }
  };

  const progressPct =
    step <= TOTAL_QUESTION_STEPS
      ? Math.round((step / TOTAL_QUESTION_STEPS) * 100)
      : 100;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Progress Bar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#0B0F17]/95 backdrop-blur-md">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {step > 1 && step <= TOTAL_QUESTION_STEPS ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                aria-label="Previous question"
                className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <img
                src={speakmateLogo}
                alt="SpeakMate AI Logo"
                className="w-9 h-9 rounded-xl object-cover border border-teal-500/30"
              />
            )}
            <div>
              <div className="font-display text-sm font-bold leading-none">
                SpeakMate AI
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {step <= TOTAL_QUESTION_STEPS
                  ? `Step ${step} of ${TOTAL_QUESTION_STEPS}`
                  : t('Your Study Plan', 'আপনার স্টাডি প্ল্যান', 'आपका स्टडी प्लान')}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="min-h-[38px] px-3 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            {t('Skip for now', 'এখন স্কিপ করুন', 'अभी स्किप करें')}
          </button>
        </div>
        <div className="h-1 w-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full bg-teal-500 transition-all duration-300"
            style={{width: `${progressPct}%`}}
          />
        </div>
      </header>

      {/* Focused Step Body */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-8">
        <div className="w-full max-w-2xl">
          {/* STEP 1: Native / Explanation Language */}
          {step === 1 && (
            <section className="space-y-6">
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  Welcome to SpeakMate AI
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  Which language helps you learn English fastest?
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  কোন ভাষায় গ্রামার ও কথোপকথন বুঝিয়ে দিলে আপনার সুবিধা হবে? · आप किस भाषा में समझना पसंद करेंगे?
                </p>
              </div>

              <div className="grid gap-3">
                {(
                  [
                    {
                      id: 'BENGALI' as ExplainLanguage,
                      title: 'বাংলা + English (Bengali)',
                      subtitle: 'ইংরেজি বলবেন, আর টিউটর বাংলায় সহজভাবে বুঝিয়ে দেবে',
                    },
                    {
                      id: 'HINDI' as ExplainLanguage,
                      title: 'हिन्दी + English (Hindi)',
                      subtitle: 'अंग्रेज़ी बोलें और आसान हिन्दी में नियम व फीडबैक पाएं',
                    },
                    {
                      id: 'ENGLISH' as ExplainLanguage,
                      title: 'English Only',
                      subtitle: 'Full English immersion with clear simple explanations',
                    },
                  ] as const
                ).map((item) => {
                  const active = form.explainLanguage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setForm((f) => ({...f, explainLanguage: item.id}))}
                      className={`w-full p-4 sm:p-5 rounded-2xl border text-left flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                        active
                          ? 'border-teal-500 bg-teal-500/10'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                          <Globe className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-display font-bold text-base">{item.title}</div>
                          <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      {active && <CheckCircle2 className="w-5 h-5 text-teal-500 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Other Trained Languages (Urdu, Marathi, Tamil, Telugu, Arabic, Spanish &amp; more)
                  </span>
                  <select
                    value={form.explainLanguage}
                    onChange={(e) =>
                      setForm((f) => ({...f, explainLanguage: e.target.value as ExplainLanguage}))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-medium"
                  >
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.nativeLabel}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-[46px] px-6 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {t('Continue', 'এগিয়ে যান', 'आगे बढ़ें')} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 2: Name */}
          {step === 2 && (
            <section className="space-y-6">
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  {t('Personal Greeting', 'আপনার পরিচিতি', 'आपका परिचय')}
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  {t(
                    'What should your AI Coach call you?',
                    'আপনার AI স্পিকিং কোচ আপনাকে কী নামে ডাকবে?',
                    'आपका AI कोच आपको किस नाम से बुलाए?',
                  )}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {t(
                    'Your tutor uses your name during daily speaking practice.',
                    'প্রতিদিন কথা বলার সময় AI টিচার এই নামে আপনার সাথে কথা বলবে।',
                    'रोज़ाना बातचीत के दौरान AI टीचर आपको इसी नाम से संबोधित करेगा।',
                  )}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <label className="block space-y-2">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <UserIcon className="w-3.5 h-3.5 text-teal-500" />
                    {t('Your First Name or Nickname', 'আপনার নাম লিখুন', 'अपना नाम लिखें')}
                  </span>
                  <input
                    type="text"
                    maxLength={40}
                    value={form.displayName}
                    onChange={(e) => setForm((f) => ({...f, displayName: e.target.value}))}
                    placeholder={t('e.g. Rahim, Priya, Arif', 'যেমন: আরিফ, সুমাইয়া, রাহুল', 'जैसे: राहुल, प्रिया, आरिफ')}
                    className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-base font-medium focus:outline-none focus:border-teal-500"
                  />
                </label>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="min-h-[46px] px-6 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {t('Continue', 'এগিয়ে যান', 'आगे बढ़ें')} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 3: Learning Purpose / Goal (SpeakX / SpeakEasy core step) */}
          {step === 3 && (
            <section className="space-y-6">
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  {t('Learning Purpose', 'শেখার উদ্দেশ্য', 'सीखने का उद्देश्य')}
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  {t(
                    'Why do you want to improve your spoken English?',
                    'আপনি মূলত কী কারণে ইংরেজি বলা শিখতে চান?',
                    'आप मुख्य रूप से अंग्रेज़ी बोलना क्यों सीखना चाहते हैं?',
                  )}
                </h1>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {(
                  [
                    {
                      id: 'DAILY_SPEAKING' as LearningGoal,
                      icon: MessageCircle,
                      en: 'Daily Life & Confidence',
                      bn: 'দৈনন্দিন কথা ও আত্মবিশ্বাস',
                      hi: 'रोज़मर्रा की बातचीत व आत्मविश्वास',
                      subEn: 'Speak naturally with friends, family, and colleagues',
                      subBn: 'সবার সাথে কোনো জড়তা ছাড়াই সহজ ইংরেজিতে কথা বলা',
                      subHi: 'बिना झिझक दोस्तों और लोगों से सहज बातचीत करें',
                    },
                    {
                      id: 'CAREER' as LearningGoal,
                      icon: Briefcase,
                      en: 'Job Interview & Career',
                      bn: 'চাকরি ও ইন্টারভিউ প্রস্তুতি',
                      hi: 'नौकरी, इंटरव्यू और करियर',
                      subEn: 'Crack interviews, client calls, and office meetings',
                      subBn: 'ইন্টারভিউ, অফিস মিটিং ও প্রফেশনাল ক্যারিয়ারের জন্য',
                      subHi: 'इंटरव्यू, मीटिंग और करियर में आगे बढ़ने के लिए',
                    },
                    {
                      id: 'SOCIAL_TRAVEL' as LearningGoal,
                      icon: Globe,
                      en: 'Travel & Abroad Plans',
                      bn: 'বিদেশ ভ্রমণ ও নতুন পরিচিতি',
                      hi: 'यात्रा और विदेश जाने की तैयारी',
                      subEn: 'Airports, hotels, shopping, and making global friends',
                      subBn: 'ভ্রমণ, শপিং, হোটেল এবং নতুন মানুষের সাথে কথা বলা',
                      subHi: 'यात्रा, शॉपिंग और नए लोगों से आत्मविश्वास से बात करें',
                    },
                    {
                      id: 'EXAMS_ACADEMIC' as LearningGoal,
                      icon: GraduationCap,
                      en: 'School, College & Exams',
                      bn: 'স্কুল, কলেজ ও পরীক্ষা',
                      hi: 'स्कूल, कॉलेज और परीक्षाएं',
                      subEn: 'Strong grammar, presentations, and viva speaking',
                      subBn: 'সঠিক গ্রামার, ক্লাস প্রেজেন্টেশন ও ভাইভার প্রস্তুতি',
                      subHi: 'सही ग्रामर, प्रेजेंटेशन और वाइवा की तैयारी के लिए',
                    },
                  ] as const
                ).map((goal) => {
                  const Icon = goal.icon;
                  const active = form.learningGoal === goal.id;
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => setForm((f) => ({...f, learningGoal: goal.id}))}
                      className={`p-4 rounded-2xl border text-left flex flex-col justify-between gap-3 cursor-pointer transition-colors ${
                        active
                          ? 'border-teal-500 bg-teal-500/10'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        {active && <CheckCircle2 className="w-5 h-5 text-teal-500" />}
                      </div>
                      <div>
                        <div className="font-display font-bold text-base">
                          {t(goal.en, goal.bn, goal.hi)}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                          {t(goal.subEn, goal.subBn, goal.subHi)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="min-h-[46px] px-6 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {t('Continue', 'এগিয়ে যান', 'आगे बढ़ें')} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 4: Current Spoken English Level */}
          {step === 4 && (
            <section className="space-y-6">
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  {t('Skill Check', 'বর্তমান দক্ষতা', 'वर्तमान स्तर')}
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  {t(
                    'How well do you speak English right now?',
                    'আপনি এখন কতটুকু ইংরেজি বলতে পারেন?',
                    'अभी आप अंग्रेज़ी कितनी अच्छी तरह बोल लेते हैं?',
                  )}
                </h1>
              </div>

              <div className="grid gap-3">
                {(
                  [
                    {
                      id: 'BEGINNER' as LearningLevel,
                      en: 'Beginner · Starting fresh',
                      bn: 'শুরু (Beginner) · একদম গোড়া থেকে শিখতে চাই',
                      hi: 'शुरुआती (Beginner) · बिल्कुल शुरू से सीखना चाहते हैं',
                      subEn: 'I know common words and want to make simple sentences.',
                      subBn: 'কিছু পরিচিত শব্দ জানি, ছোট ছোট বাক্য দিয়ে শুরু করতে চাই।',
                      subHi: 'कुछ सामान्य शब्द जानते हैं, सरल वाक्य बनाना सीखना है।',
                    },
                    {
                      id: 'ELEMENTARY' as LearningLevel,
                      en: 'Elementary · Understand but hesitate',
                      bn: 'প্রাথমিক (Elementary) · বুঝতে পারি, কিন্তু বলতে জড়তা লাগে',
                      hi: 'प्राथमिक (Elementary) · समझ आता है, पर बोलने में झिझक होती है',
                      subEn: 'I understand basic English, now I want daily conversation flow.',
                      subBn: 'পড়লে বা শুনলে বুঝি, এখন মুখে ফ্লুয়েন্সি আনতে চাই।',
                      subHi: 'सुनकर या पढ़कर समझते हैं, अब बोलने का अभ्यास करना है।',
                    },
                    {
                      id: 'INTERMEDIATE' as LearningLevel,
                      en: 'Intermediate · Can speak basic conversations',
                      bn: 'মাঝারি (Intermediate) · মোটামুটি বলতে পারি, আরও সাবলীল হতে চাই',
                      hi: 'मध्यम (Intermediate) · सामान्य बात कर लेते हैं, धाराप्रवाह होना है',
                      subEn: 'Fix subtle grammar mistakes and speak without pausing.',
                      subBn: 'ছোটখাটো গ্রামার ভুল ঠিক করে সাবলীলভাবে কথা বলতে চাই।',
                      subHi: 'छोटी गलतियाँ सुधारकर बिना रुके बोलना चाहते हैं।',
                    },
                    {
                      id: 'ADVANCED' as LearningLevel,
                      en: 'Advanced · Polishing fluency & leadership tone',
                      bn: 'উন্নত (Advanced) · প্রফেশনাল ও স্মার্ট ইংরেজি চর্চা করতে চাই',
                      hi: 'उन्नत (Advanced) · प्रोफेशनल और प्रभावशाली अंग्रेज़ी चाहते हैं',
                      subEn: 'Executive meetings, sharp vocabulary, and natural accent.',
                      subBn: 'প্রেজেন্টেশন, অ্যাডভান্সড ভোকাবুলারি এবং নিখুঁত উচ্চারণ।',
                      subHi: 'मीटिंग्स, बेहतर शब्दावली और स्पष्ट उच्चारण पर ध्यान।',
                    },
                  ] as const
                ).map((lvl) => {
                  const active = form.learningLevel === lvl.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setForm((f) => ({...f, learningLevel: lvl.id}))}
                      className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                        active
                          ? 'border-teal-500 bg-teal-500/10'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div>
                        <div className="font-display font-bold text-base">
                          {t(lvl.en, lvl.bn, lvl.hi)}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          {t(lvl.subEn, lvl.subBn, lvl.subHi)}
                        </div>
                      </div>
                      {active && <CheckCircle2 className="w-5 h-5 text-teal-500 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep(5)}
                  className="min-h-[46px] px-6 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {t('Continue', 'এগিয়ে যান', 'आगे बढ़ें')} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 5: Biggest Speaking Barrier */}
          {step === 5 && (
            <section className="space-y-6">
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  {t('Your Focus Area', 'মূল সমস্যা চিহ্নিত করা', 'मुख्य चुनौती')}
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  {t(
                    'What stops you most when trying to speak English?',
                    'ইংরেজি বলার সময় সবচেয়ে বেশি কোন সমস্যাটা হয়?',
                    'अंग्रेज़ी बोलते समय सबसे ज़्यादा दिक्कत कहाँ आती है?',
                  )}
                </h1>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {(
                  [
                    {
                      id: 'CONFIDENCE' as SpeakingChallenge,
                      icon: HelpCircle,
                      en: 'Fear of Mistakes & Hesitation',
                      bn: 'ভুল হওয়ার ভয় ও মনের জড়তা',
                      hi: 'गलती होने का डर और झिझक',
                      subEn: 'I freeze or feel shy when talking to others.',
                      subBn: 'মনে মনে জানি, কিন্তু বলার সময় লজ্জা বা ভয় লাগে।',
                      subHi: 'बोलते समय घबराहट या झिझक महसूस होती है।',
                    },
                    {
                      id: 'GRAMMAR' as SpeakingChallenge,
                      icon: BookOpen,
                      en: 'Grammar & Tense Confusion',
                      bn: 'গ্রামার ও বাক্য সাজাতে সমস্যা',
                      hi: 'ग्रामर और वाक्य बनाने में दिक्कत',
                      subEn: 'Not sure how to connect words into correct sentences.',
                      subBn: 'সঠিক টেন্স এবং শব্দ বসিয়ে বাক্য বানাতে আটকে যাই।',
                      subHi: 'सही टेंस और शब्दों से वाक्य बनाने में उलझन होती है।',
                    },
                    {
                      id: 'VOCABULARY' as SpeakingChallenge,
                      icon: Sparkles,
                      en: 'Low Word Stock (Vocabulary)',
                      bn: 'প্রয়োজনীয় ইংরেজি শব্দের অভাব',
                      hi: 'सही शब्दों की कमी (Vocabulary)',
                      subEn: 'I run out of words mid-sentence when explaining thoughts.',
                      subBn: 'কথা বলার মাঝখানে সঠিক ইংরেজি শব্দ মনে আসে না।',
                      subHi: 'बात करते समय सही अंग्रेज़ी शब्द याद नहीं आते।',
                    },
                    {
                      id: 'PRONUNCIATION' as SpeakingChallenge,
                      icon: Mic,
                      en: 'Pronunciation & Speaking Clarity',
                      bn: 'শব্দের সঠিক উচ্চারণ সমস্যা',
                      hi: 'उच्चारण (Pronunciation) और स्पष्टता',
                      subEn: 'Want clear, confident pronunciation people easily understand.',
                      subBn: 'উচ্চারণ আরও স্পষ্ট এবং সুন্দর করতে চাই।',
                      subHi: 'साफ़ और आत्मविश्वास भरा उच्चारण सीखना चाहते हैं।',
                    },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = form.speakingChallenge === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setForm((f) => ({...f, speakingChallenge: item.id}))}
                      className={`p-4 rounded-2xl border text-left flex flex-col justify-between gap-3 cursor-pointer transition-colors ${
                        active
                          ? 'border-teal-500 bg-teal-500/10'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        {active && <CheckCircle2 className="w-5 h-5 text-teal-500" />}
                      </div>
                      <div>
                        <div className="font-display font-bold text-base">
                          {t(item.en, item.bn, item.hi)}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                          {t(item.subEn, item.subBn, item.subHi)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep(6)}
                  className="min-h-[46px] px-6 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {t('Continue', 'এগিয়ে যান', 'आगे बढ़ें')} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 6: Daily Practice Commitment + AI Coach Voice */}
          {step === 6 && (
            <section className="space-y-6">
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  {t('Daily Routine & Coach', 'প্রতিদিনের লক্ষ্য ও AI টিউটর', 'दैनिक लक्ष्य और AI टीचर')}
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  {t(
                    'Pick your daily speaking goal & AI Coach voice',
                    'প্রতিদিন কত মিনিট সময় দেবেন এবং কোন টিচার পছন্দ?',
                    'आप रोज़ कितने मिनट अभ्यास करेंगे और कौन सा AI कोच चुनेंगे?',
                  )}
                </h1>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t('Daily Speaking Goal', 'প্রতিদিনের প্র্যাকটিস সময়', 'दैनिक अभ्यास लक्ष्य')}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    {mins: 5, label: 'Casual', sub: '5 min/day'},
                    {mins: 10, label: 'Steady', sub: '10 min/day'},
                    {mins: 15, label: 'Serious', sub: '15 min/day'},
                    {mins: 30, label: 'Intensive', sub: '30 min/day'},
                  ].map((goal) => {
                    const active = form.dailyMinutes === goal.mins;
                    return (
                      <button
                        key={goal.mins}
                        type="button"
                        onClick={() => setForm((f) => ({...f, dailyMinutes: goal.mins}))}
                        className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-colors ${
                          active
                            ? 'border-teal-500 bg-teal-500/10'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                        }`}
                      >
                        <div className="font-display font-bold text-base tabular-nums">
                          {goal.sub}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {goal.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t('Choose Your AI Voice Coach', 'আপনার AI টিচারের ভয়েস বেছে নিন', 'अपना AI टीचर चुनें')}
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  {(
                    [
                      {
                        id: 'FEMALE' as VoiceGender,
                        name: 'Maya',
                        role: t(
                          'Friendly Female Coach · Clear & Warm',
                          'Maya (মহিলা কোচ) · সহজ ও আন্তরিক কণ্ঠ',
                          'Maya (महिला कोच) · स्पष्ट व मिलनसार आवाज़',
                        ),
                      },
                      {
                        id: 'MALE' as VoiceGender,
                        name: 'Arjun',
                        role: t(
                          'Calm Male Coach · Confident & Structured',
                          'Arjun (পুরুষ কোচ) · শান্ত ও গুছানো কণ্ঠ',
                          'Arjun (पुरुष कोच) · शांत व आत्मविश्वास भरी आवाज़',
                        ),
                      },
                    ] as const
                  ).map((coach) => {
                    const active = form.preferredVoice === coach.id;
                    const playing = previewingVoice === coach.id;
                    return (
                      <div
                        key={coach.id}
                        className={`p-4 rounded-2xl border flex items-center justify-between gap-3 transition-colors ${
                          active
                            ? 'border-teal-500 bg-teal-500/10'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setForm((f) => ({...f, preferredVoice: coach.id}))}
                          className="flex-1 text-left cursor-pointer min-w-0"
                        >
                          <div className="font-display font-bold text-base flex items-center gap-2">
                            <span>{coach.name}</span>
                            {active && <CheckCircle2 className="w-4 h-4 text-teal-500" />}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                            {coach.role}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handlePreviewVoice(coach.id)}
                          disabled={previewingVoice !== null}
                          className="min-h-[38px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Volume2 className={`w-3.5 h-3.5 ${playing ? 'animate-pulse text-teal-500' : ''}`} />
                          {playing ? 'Playing' : 'Hear'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep(7)}
                  className="min-h-[46px] px-6 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {t('Continue', 'এগিয়ে যান', 'आगे बढ़ें')} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 7: Daily Reminder Time */}
          {step === 7 && (
            <section className="space-y-6">
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  {t('Stay Consistent', 'প্রতিদিনের রিমাইন্ডার', 'नियमित अभ्यास')}
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  {t(
                    'When should we remind you to speak every day?',
                    'প্রতিদিন কোন সময়ে আপনাকে প্র্যাকটিস রিমাইন্ডার পাঠাব?',
                    'हम आपको रोज़ किस समय अभ्यास का रिमाइंडर भेजें?',
                  )}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {t(
                    'Learners with a daily reminder build speaking fluency 3x faster.',
                    'প্রতিদিন নির্দিষ্ট সময়ে মাত্র ৫-১০ মিনিট বললে জড়তা দ্রুত কেটে যায়।',
                    'नियमित रिमाइंडर से आप बिना भूले 3 गुना तेज़ी से अंग्रेज़ी बोलना सीखते हैं।',
                  )}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-sm font-semibold">
                    <BellRing className="w-4 h-4 text-teal-500" />
                    <span>{t('Daily Speaking Reminder', 'ডেইলি রিমাইন্ডার', 'दैनिक रिमाइंडर')}</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.reminderEnabled}
                    onClick={() => setForm((f) => ({...f, reminderEnabled: !f.reminderEnabled}))}
                    className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
                      form.reminderEnabled
                        ? 'bg-teal-600 text-white'
                        : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {form.reminderEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    {label: '8:00 AM', value: '08:00'},
                    {label: '1:00 PM', value: '13:00'},
                    {label: '7:00 PM', value: '19:00'},
                    {label: '9:00 PM', value: '21:00'},
                  ].map((slot) => {
                    const active = form.reminderTime === slot.value && form.reminderEnabled;
                    return (
                      <button
                        key={slot.value}
                        type="button"
                        onClick={() =>
                          setForm((f) => ({...f, reminderTime: slot.value, reminderEnabled: true}))
                        }
                        className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                          active
                            ? 'border-teal-500 bg-teal-500/15 text-teal-700 dark:text-teal-300'
                            : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {slot.label}
                      </button>
                    );
                  })}
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-teal-500" />
                    {t('Or choose custom time', 'অথবা নিজের মতো সময় ঠিক করুন', 'या अपना समय चुनें')}
                  </span>
                  <input
                    type="time"
                    value={form.reminderTime}
                    onChange={(e) =>
                      setForm((f) => ({...f, reminderTime: e.target.value, reminderEnabled: true}))
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm font-semibold"
                  />
                </label>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => void handleFinishStep7()}
                  className="min-h-[46px] px-6 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {t('Build My Study Plan', 'আমার স্টাডি প্ল্যান তৈরি করুন', 'मेरा स्टडी प्लान बनाएं')}{' '}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 8: Personalized Study Plan Ready */}
          {step === 8 && (
            <section className="space-y-6">
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  {t('Personalized Plan Ready', 'আপনার স্টাডি প্ল্যান তৈরি', 'आपका प्लान तैयार है')}
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  {form.displayName.trim()
                    ? `${form.displayName.trim()}, ${t('your English speaking plan is ready!', 'আপনার ইংরেজি শেখার প্ল্যান তৈরি!', 'आपका स्पोकन इंग्लिश प्लान तैयार है!')}`
                    : t('Your personal English speaking plan is ready!', 'আপনার ইংরেজি শেখার প্ল্যান তৈরি!', 'आपका स्पोकन इंग्लिश प्लान तैयार है!')}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {t(
                    'We tuned your AI Coach, grammar explanations, and first conversation topic to match your answers.',
                    'আপনার দেওয়া তথ্য অনুযায়ী AI টিউটর, বাংলা/ইংরেজি ব্যাখ্যা এবং প্রথম প্র্যাকটিস সেশন সেট করা হয়েছে।',
                    'आपकी पसंद के अनुसार AI टीचर, भाषा और पहला अभ्यास सत्र तैयार कर दिया गया है।',
                  )}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 grid sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Current Level &amp; Language
                  </div>
                  <div className="font-display font-bold text-base mt-1">
                    {form.learningLevel} · {getLanguageMeta(form.explainLanguage).nativeLabel}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    AI Voice Coach
                  </div>
                  <div className="font-display font-bold text-base mt-1">
                    {form.preferredVoice === 'FEMALE' ? 'Maya' : 'Arjun'} ({scenarioRec.recommendedPersona})
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Daily Goal &amp; Reminder
                  </div>
                  <div className="font-display font-bold text-base mt-1">
                    {form.dailyMinutes} min/day ·{' '}
                    {form.reminderEnabled ? formatTime12h(form.reminderTime) : 'Paused'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Recommended Starting Point
                  </div>
                  <div className="font-display font-bold text-base mt-1 text-teal-600 dark:text-teal-400">
                    {scenarioRec.scenarioTitle}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleFinalizePlan('TUTOR')}
                  className="min-h-[48px] px-6 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                  {saving
                    ? 'Starting...'
                    : t('Start 1st AI Speaking Session', 'প্রথম AI স্পিকিং শুরু করুন', 'पहला AI स्पीकिंग सत्र शुरू करें')}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleFinalizePlan('PRACTICE')}
                  className="min-h-[48px] px-5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-teal-500" />
                  {moduleRec.label}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleFinalizePlan('HOME')}
                  className="min-h-[48px] px-4 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {t('Go to Home', 'হোমে যান', 'होम पर जाएं')}
                </button>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
};
