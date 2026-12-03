import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Activity,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Compass,
  Globe,
  Heart,
  HelpCircle,
  Lock,
  Mic,
  Search,
  Share2,
  Shuffle,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {useAuth} from '../contexts/AuthContext.tsx';
import {
  analyzeFluencyXray,
  analyzePronunciationWithAi,
  blobToBase64,
  checkGrammarWithAi,
  lookupVocabularyWithAi,
  playTutorAudio,
  translateNativeToEnglish,
  unlockBrowserAudio,
} from '../services/aiApi.ts';
import {recordDailyPracticeCompleted} from '../services/localNotificationService.ts';
import {
  addMistakeToVault,
  getMistakeVault,
  removeMistakeItem,
  subscribeMistakeVault,
  toggleMistakeMastered,
} from '../services/mistakeVaultService.ts';
import {SpeechCaptureSession} from '../utils/audioRecorder.ts';
import {
  BUILTIN_LESSONS,
  BUILTIN_QUIZZES,
  BUILTIN_VOCABULARY,
  CONVERSATION_SCENARIOS,
  FLUENCY_CHALLENGE_TOPICS,
  LEARNING_LEVEL_META,
  PRONUNCIATION_DRILLS,
} from '../shared/curriculumData.ts';
import {SUPPORTED_LANGUAGES, getLanguageMeta} from '../shared/languages.ts';
import {
  ExplainLanguage,
  FluencyXrayResponse,
  GrammarCheckResponse,
  LearningLevel,
  MistakeVaultItem,
  NativeBridgeResponse,
  PracticeModule,
  PronunciationFeedbackResponse,
  QuizQuestion,
  VocabItem,
} from '../shared/speakmateTypes.ts';

interface PracticeHubViewProps {
  activeModule: PracticeModule;
  onChangeModule: (mod: PracticeModule) => void;
  onLaunchScenario: (scenarioId: string) => void;
  onPracticeInTutor?: (englishSentence: string) => void;
  onOpenUpgrade: () => void;
  onToast: (msg: string) => void;
}

const MODULES: {id: PracticeModule; label: string}[] = [
  {id: 'NATIVE_BRIDGE', label: 'Say in English'},
  {id: 'FLUENCY_XRAY', label: '60s Fluency X-Ray'},
  {id: 'MISTAKE_VAULT', label: 'Mistake Vault'},
  {id: 'COURSES', label: 'Courses'},
  {id: 'GRAMMAR', label: 'Grammar AI'},
  {id: 'PRONUNCIATION', label: 'Pronunciation'},
  {id: 'SCENARIOS', label: 'Scenarios'},
  {id: 'VOCABULARY', label: 'Vocabulary'},
  {id: 'QUIZZES', label: '1,000+ Quizzes'},
];

const QUICK_BRIDGE_LANGS: ExplainLanguage[] = [
  'BENGALI',
  'HINDI',
  'ENGLISH',
  'URDU',
  'MARATHI',
  'TAMIL',
  'ARABIC',
  'SPANISH',
];

export const PracticeHubView: React.FC<PracticeHubViewProps> = ({
  activeModule,
  onChangeModule,
  onLaunchScenario,
  onPracticeInTutor,
  onOpenUpgrade,
  onToast,
}) => {
  const {
    user,
    profile,
    customLessons,
    customVocab,
    customQuizzes,
    recordLessonCompletion,
    recordQuizAttempt,
    recordSpeakingSession,
    toggleFavoriteWord,
  } = useAuth();

  const explainLanguage: ExplainLanguage = profile?.explainLanguage ?? 'ENGLISH';
  const voiceGender = profile?.preferredVoice ?? 'FEMALE';
  const voiceSpeed = profile?.voiceSpeed ?? 1.0;

  // Native-to-English Spoken Bridge state
  const [bridgeLang, setBridgeLang] = useState<ExplainLanguage>(
    explainLanguage === 'ENGLISH' ? 'BENGALI' : explainLanguage,
  );
  const [bridgeInput, setBridgeInput] = useState('');
  const [bridgeLoading, setBridgeLoading] = useState(false);
  const [bridgeResult, setBridgeResult] = useState<NativeBridgeResponse | null>(null);
  const [bridgeRecording, setBridgeRecording] = useState(false);
  const [bridgeMicError, setBridgeMicError] = useState<string | null>(null);

  // 60-Second Fluency X-Ray state
  const [xrayTopicId, setXrayTopicId] = useState<string>(FLUENCY_CHALLENGE_TOPICS[0].id);
  const [xrayRecording, setXrayRecording] = useState(false);
  const [xrayElapsedSec, setXrayElapsedSec] = useState(0);
  const [xrayTextInput, setXrayTextInput] = useState('');
  const [xrayLoading, setXrayLoading] = useState(false);
  const [xrayError, setXrayError] = useState<string | null>(null);
  const [xrayResult, setXrayResult] = useState<FluencyXrayResponse | null>(null);

  // Mistake Vault state
  const [vaultItems, setVaultItems] = useState<MistakeVaultItem[]>(() => getMistakeVault(user?.uid));
  const [vaultFilter, setVaultFilter] = useState<'ACTIVE' | 'MASTERED' | 'ALL'>('ACTIVE');

  // Courses state
  const [courseLevel, setCourseLevel] = useState<LearningLevel>(profile?.learningLevel ?? 'BEGINNER');
  const [selectedLessonId, setSelectedLessonId] = useState<string>(BUILTIN_LESSONS[0].id);
  const [lessonAnswers, setLessonAnswers] = useState<Record<string, number>>({});
  const [lessonSubmitted, setLessonSubmitted] = useState<Record<string, boolean>>({});

  // Grammar Checker state
  const [grammarInput, setGrammarInput] = useState('I am go to school yesterday with my friend.');
  const [grammarLang, setGrammarLang] = useState<ExplainLanguage>(explainLanguage);
  const [grammarLoading, setGrammarLoading] = useState(false);
  const [grammarResult, setGrammarResult] = useState<GrammarCheckResponse | null>(null);
  const [grammarRecording, setGrammarRecording] = useState(false);
  const [grammarMicError, setGrammarMicError] = useState<string | null>(null);

  // Pronunciation state
  const [selectedDrillId, setSelectedDrillId] = useState<string>(PRONUNCIATION_DRILLS[0].id);
  const [customPronText, setCustomPronText] = useState('');
  const [pronRecording, setPronRecording] = useState(false);
  const [pronLoading, setPronLoading] = useState(false);
  const [pronMicError, setPronMicError] = useState<string | null>(null);
  const [pronResult, setPronResult] = useState<PronunciationFeedbackResponse | null>(null);

  // Vocabulary state
  const [vocabSearch, setVocabSearch] = useState('');
  const [vocabLevelFilter, setVocabLevelFilter] = useState<'ALL' | LearningLevel>('ALL');
  const [aiWordQuery, setAiWordQuery] = useState('');
  const [aiWordLoading, setAiWordLoading] = useState(false);
  const [aiWordResult, setAiWordResult] = useState<Omit<VocabItem, 'id' | 'level'> | null>(null);

  // Quizzes state (1,035+ Bank with Level Filter, Search, Quick Drill & Paging)
  const [quizFilter, setQuizFilter] = useState<'ALL' | 'GRAMMAR_MCQ' | 'FILL_BLANK' | 'TRANSLATION' | 'VOCABULARY'>('ALL');
  const [quizLevelFilter, setQuizLevelFilter] = useState<'ALL' | LearningLevel>('ALL');
  const [quizSearch, setQuizSearch] = useState('');
  const [quizMode, setQuizMode] = useState<'DRILL_10' | 'DRILL_25' | 'BROWSE_20'>('DRILL_10');
  const [quizPage, setQuizPage] = useState(0);
  const [quizShuffleSeed, setQuizShuffleSeed] = useState(1);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizScored, setQuizScored] = useState(false);

  const captureRef = useRef<SpeechCaptureSession | null>(null);
  const xrayTimerRef = useRef<number | null>(null);
  const xrayStartRef = useRef<number>(0);

  useEffect(() => {
    setVaultItems(getMistakeVault(user?.uid));
    return subscribeMistakeVault(user?.uid, setVaultItems);
  }, [user?.uid]);

  useEffect(() => {
    return () => {
      if (xrayTimerRef.current !== null) {
        window.clearInterval(xrayTimerRef.current);
      }
    };
  }, []);

  const allLessons = useMemo(() => [...BUILTIN_LESSONS, ...customLessons], [customLessons]);
  const levelLessons = useMemo(
    () => allLessons.filter((l) => l.level === courseLevel),
    [allLessons, courseLevel],
  );
  const activeLesson = useMemo(
    () => levelLessons.find((l) => l.id === selectedLessonId) || levelLessons[0] || allLessons[0],
    [allLessons, levelLessons, selectedLessonId],
  );

  const allVocab = useMemo(() => [...BUILTIN_VOCABULARY, ...customVocab], [customVocab]);
  const filteredVocab = useMemo(() => {
    const q = vocabSearch.trim().toLowerCase();
    return allVocab.filter((v) => {
      if (vocabLevelFilter !== 'ALL' && v.level !== vocabLevelFilter) return false;
      if (!q) return true;
      return (
        v.word.toLowerCase().includes(q) ||
        v.definition.toLowerCase().includes(q) ||
        v.bengaliMeaning.toLowerCase().includes(q) ||
        v.hindiMeaning.toLowerCase().includes(q)
      );
    });
  }, [allVocab, vocabSearch, vocabLevelFilter]);

  const allQuizzes = useMemo(() => [...BUILTIN_QUIZZES, ...customQuizzes], [customQuizzes]);
  const filteredQuizzes = useMemo(() => {
    const searchLower = quizSearch.trim().toLowerCase();
    return allQuizzes.filter((q) => {
      if (quizFilter !== 'ALL' && q.category !== quizFilter) return false;
      if (quizLevelFilter !== 'ALL' && q.level !== quizLevelFilter) return false;
      if (!searchLower) return true;
      return (
        q.prompt.toLowerCase().includes(searchLower) ||
        q.explanation.toLowerCase().includes(searchLower) ||
        q.options.some((o) => o.toLowerCase().includes(searchLower))
      );
    });
  }, [allQuizzes, quizFilter, quizLevelFilter, quizSearch]);

  const activeQuizSet: QuizQuestion[] = useMemo(() => {
    if (filteredQuizzes.length === 0) return [];
    if (quizMode === 'BROWSE_20') {
      const start = quizPage * 20;
      return filteredQuizzes.slice(start, start + 20);
    }
    const count = quizMode === 'DRILL_25' ? 25 : 10;
    const copy = [...filteredQuizzes];
    // Deterministic seeded Fisher-Yates shuffle based on quizShuffleSeed
    let seed = quizShuffleSeed * 9301 + 49297;
    for (let i = copy.length - 1; i > 0; i--) {
      seed = (seed * 9301 + 49297) % 233280;
      const j = seed % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, Math.min(count, copy.length));
  }, [filteredQuizzes, quizMode, quizPage, quizShuffleSeed]);

  const totalQuizPages = Math.max(1, Math.ceil(filteredQuizzes.length / 20));
  const activeXrayTopic =
    FLUENCY_CHALLENGE_TOPICS.find((t) => t.id === xrayTopicId) || FLUENCY_CHALLENGE_TOPICS[0];

  const activeDrill =
    PRONUNCIATION_DRILLS.find((d) => d.id === selectedDrillId) || PRONUNCIATION_DRILLS[0];
  const targetPronText = customPronText.trim() || activeDrill.text;

  const playTts = async (text: string, speedOverride?: number) => {
    unlockBrowserAudio();
    try {
      await playTutorAudio({
        text,
        voiceGender,
        persona: 'FRIENDLY',
        speed: speedOverride ?? voiceSpeed,
      });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to play speech.');
    }
  };

  const runNativeBridge = async (textOverride?: string) => {
    const clean = (textOverride ?? bridgeInput).trim();
    if (!clean) return;
    setBridgeMicError(null);
    setBridgeLoading(true);
    try {
      const res = await translateNativeToEnglish({
        text: clean,
        nativeLanguage: bridgeLang,
      });
      setBridgeResult(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not translate sentence.');
    } finally {
      setBridgeLoading(false);
    }
  };

  const toggleBridgeMic = async () => {
    setBridgeMicError(null);
    if (bridgeRecording && captureRef.current) {
      setBridgeRecording(false);
      setBridgeLoading(true);
      try {
        const captured = await captureRef.current.stop();
        captureRef.current = null;
        const audioBase64 = captured.blob.size >= 300 ? await blobToBase64(captured.blob) : undefined;
        const fallbackText = captured.browserTranscript?.trim() || undefined;
        if (!audioBase64 && !fallbackText) {
          const msg = 'No speech detected. Hold mic closer, speak clearly in your language, then tap Stop.';
          setBridgeMicError(msg);
          onToast(msg);
          setBridgeLoading(false);
          return;
        }
        const res = await translateNativeToEnglish({
          audioBase64,
          mimeType: captured.mimeType,
          fallbackText,
          nativeLanguage: bridgeLang,
        });
        if (fallbackText && !bridgeInput.trim()) {
          setBridgeInput(fallbackText);
        }
        setBridgeResult(res);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Voice translation failed.';
        setBridgeMicError(msg);
        onToast(msg);
      } finally {
        setBridgeLoading(false);
      }
      return;
    }

    try {
      const session = new SpeechCaptureSession();
      const langMeta = getLanguageMeta(bridgeLang);
      await session.start(langMeta.speechLang);
      captureRef.current = session;
      setBridgeRecording(true);
    } catch {
      const msg = 'Microphone permission is required for voice translation.';
      setBridgeMicError(msg);
      onToast(msg);
    }
  };

  const stopXrayTimer = () => {
    if (xrayTimerRef.current !== null) {
      window.clearInterval(xrayTimerRef.current);
      xrayTimerRef.current = null;
    }
  };

  const submitFluencyXray = async (opts: {audioBase64?: string; mimeType?: string; fallbackText?: string; durationSec: number}) => {
    setXrayError(null);
    setXrayLoading(true);
    try {
      const res = await analyzeFluencyXray({
        audioBase64: opts.audioBase64,
        mimeType: opts.mimeType,
        fallbackText: opts.fallbackText,
        durationSec: opts.durationSec,
        explainLanguage,
        topicPrompt: `${activeXrayTopic.title}: ${activeXrayTopic.prompt}`,
      });
      setXrayResult(res);
      recordDailyPracticeCompleted(`Completed 60s Fluency X-Ray (${res.wpm} WPM)`);
      if (user?.emailVerified) {
        await recordSpeakingSession(`60s Fluency X-Ray (${res.cefrBand})`, 'PROFESSIONAL', 1, 1, res.improvedVersion);
        onToast(`Fluency X-Ray complete! Measured ${res.wpm} WPM · +25 XP earned.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Fluency X-Ray analysis failed.';
      setXrayError(msg);
      onToast(msg);
    } finally {
      setXrayLoading(false);
    }
  };

  const toggleXrayMic = async () => {
    setXrayError(null);
    if (xrayRecording && captureRef.current) {
      stopXrayTimer();
      setXrayRecording(false);
      const actualSec = Math.max(5, Math.round((Date.now() - xrayStartRef.current) / 1000));
      try {
        const captured = await captureRef.current.stop();
        captureRef.current = null;
        const audioBase64 = captured.blob.size >= 300 ? await blobToBase64(captured.blob) : undefined;
        const fallbackText = captured.browserTranscript?.trim() || xrayTextInput.trim() || undefined;
        if (!audioBase64 && !fallbackText) {
          const msg = 'No clear speech was detected. Hold mic closer, speak 10-60 seconds, and tap Finish.';
          setXrayError(msg);
          onToast(msg);
          return;
        }
        await submitFluencyXray({
          audioBase64,
          mimeType: captured.mimeType,
          fallbackText,
          durationSec: actualSec,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not finish recording.';
        setXrayError(msg);
        onToast(msg);
      }
      return;
    }

    try {
      const session = new SpeechCaptureSession();
      await session.start('en-US');
      captureRef.current = session;
      xrayStartRef.current = Date.now();
      setXrayElapsedSec(0);
      setXrayRecording(true);
      stopXrayTimer();
      xrayTimerRef.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - xrayStartRef.current) / 1000);
        setXrayElapsedSec(sec);
      }, 400);
    } catch {
      const msg = 'Microphone permission is required to record your 60s speaking pitch.';
      setXrayError(msg);
      onToast(msg);
    }
  };

  const shareFluencyResult = async () => {
    if (!xrayResult) return;
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const shareText = `I just tested my spoken English on SpeakMate AI Fluency X-Ray!\n• Speed: ${xrayResult.wpm} WPM (${xrayResult.wordCount} words)\n• Level: ${xrayResult.cefrBand}\n• Practice for free & get instant AI feedback: ${shareUrl}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'My SpeakMate AI 60s Fluency Score',
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // user dismissed or unsupported; fall back to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      onToast('Fluency X-Ray scorecard & app link copied! Share it anywhere.');
    } catch {
      onToast('Ready to share your Fluency X-Ray milestone!');
    }
  };

  const runGrammarCheck = async (sentenceOverride?: string) => {
    const text = (sentenceOverride ?? grammarInput).trim();
    if (!text) return;
    setGrammarLoading(true);
    try {
      const res = await checkGrammarWithAi({sentence: text, explainLanguage: grammarLang});
      setGrammarResult(res);
      if (!res.isCorrect && res.correctedSentence) {
        addMistakeToVault(user?.uid, {
          original: res.originalSentence || text,
          corrected: res.correctedSentence,
          explanation: `${res.grammarRule}: ${res.explanation}`,
          source: 'GRAMMAR',
        });
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Grammar check failed.');
    } finally {
      setGrammarLoading(false);
    }
  };

  const toggleGrammarMic = async () => {
    setGrammarMicError(null);
    if (grammarRecording && captureRef.current) {
      setGrammarRecording(false);
      setGrammarLoading(true);
      try {
        const captured = await captureRef.current.stop();
        captureRef.current = null;
        const audioBase64 = captured.blob.size >= 300 ? await blobToBase64(captured.blob) : undefined;
        const fallbackText = captured.browserTranscript?.trim() || undefined;
        if (!audioBase64 && !fallbackText) {
          const msg = 'No clear speech was detected. Please try speaking closer to the mic.';
          setGrammarMicError(msg);
          onToast(msg);
          setGrammarLoading(false);
          return;
        }
        const res = await checkGrammarWithAi({
          audioBase64,
          mimeType: captured.mimeType,
          fallbackText,
          explainLanguage: grammarLang,
        });
        if (res.originalSentence) setGrammarInput(res.originalSentence);
        setGrammarResult(res);
        if (!res.isCorrect && res.correctedSentence) {
          addMistakeToVault(user?.uid, {
            original: res.originalSentence || fallbackText || '',
            corrected: res.correctedSentence,
            explanation: `${res.grammarRule}: ${res.explanation}`,
            source: 'GRAMMAR',
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Voice grammar check failed.';
        setGrammarMicError(msg);
        onToast(msg);
      } finally {
        setGrammarLoading(false);
      }
      return;
    }
    try {
      const session = new SpeechCaptureSession();
      await session.start();
      captureRef.current = session;
      setGrammarRecording(true);
    } catch {
      const msg = 'Microphone permission is required for voice grammar input.';
      setGrammarMicError(msg);
      onToast(msg);
    }
  };

  const togglePronMic = async () => {
    setPronMicError(null);
    if (pronRecording && captureRef.current) {
      setPronRecording(false);
      setPronLoading(true);
      try {
        const captured = await captureRef.current.stop();
        captureRef.current = null;
        const audioBase64 = captured.blob.size >= 300 ? await blobToBase64(captured.blob) : undefined;
        const fb = await analyzePronunciationWithAi({
          targetText: targetPronText,
          audioBase64,
          mimeType: captured.mimeType,
          spokenText: captured.browserTranscript || undefined,
          explainLanguage,
        });
        setPronResult(fb);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Pronunciation analysis failed.';
        setPronMicError(msg);
        onToast(msg);
      } finally {
        setPronLoading(false);
      }
      return;
    }
    try {
      const session = new SpeechCaptureSession();
      await session.start();
      captureRef.current = session;
      setPronRecording(true);
    } catch {
      const msg = 'Microphone permission denied or unavailable.';
      setPronMicError(msg);
      onToast(msg);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-Module Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {MODULES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onChangeModule(m.id)}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              activeModule === m.id
                ? 'bg-teal-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* 0. NATIVE-LANGUAGE TO SPOKEN ENGLISH BRIDGE */}
      {activeModule === 'NATIVE_BRIDGE' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                <Globe className="w-4 h-4" />
                <span>Learn Spoken English From Your Own Language</span>
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                নিজের ভাষায় বলুন বা লিখুন → সাথে সাথে সুন্দর ইংরেজি শিখুন
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Speak or type in বাংলা, Banglish, हिन्दी, Hinglish, or any of 14 languages to get natural English, simple beginner English, native-script pronunciation, and instant voice playback.
              </p>
            </div>
          </div>

          {/* Language Selector (Quick Pills + All 14 Dropdown) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_BRIDGE_LANGS.map((langId) => {
                const meta = getLanguageMeta(langId);
                return (
                  <button
                    key={langId}
                    type="button"
                    onClick={() => setBridgeLang(langId)}
                    className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                      bridgeLang === langId
                        ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {meta.nativeLabel}
                  </button>
                );
              })}
              <select
                value={bridgeLang}
                onChange={(e) => setBridgeLang(e.target.value as ExplainLanguage)}
                aria-label="Select native language"
                className="min-h-[36px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nativeLabel}
                  </option>
                ))}
              </select>
            </div>

            {/* 1-Tap Everyday Prompts */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Quick Examples:
              </span>
              {getLanguageMeta(bridgeLang).quickPrompts.map((qp, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={bridgeLoading}
                  onClick={() => {
                    setBridgeInput(qp.nativeText);
                    void runNativeBridge(qp.nativeText);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-teal-500 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  {qp.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={3}
            value={bridgeInput}
            onChange={(e) => setBridgeInput(e.target.value)}
            placeholder={`Type or speak in ${getLanguageMeta(bridgeLang).nativeLabel} (e.g., "আমি কাল অফিসে একটু দেরিতে যাব" / "kal main office thoda late aunga")...`}
            className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={bridgeLoading || !bridgeInput.trim()}
              onClick={() => void runNativeBridge()}
              className="min-h-[44px] px-5 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {bridgeLoading ? 'Converting Fast...' : 'Speak This in English'}
            </button>
            <button
              type="button"
              disabled={bridgeLoading}
              onClick={toggleBridgeMic}
              className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer ${
                bridgeRecording
                  ? 'bg-rose-600 text-white'
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white'
              }`}
            >
              {bridgeRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {bridgeRecording ? 'Stop & Convert' : `Speak in ${getLanguageMeta(bridgeLang).name}`}
            </button>
          </div>

          {bridgeMicError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{bridgeMicError}</p>
          )}

          {bridgeResult && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Detected: <strong className="text-slate-800 dark:text-slate-200">{bridgeResult.detectedLanguage}</strong>
                </span>
                <span>1-Tap Audio &amp; Beginner Breakdown</span>
              </div>

              <div className="grid md:grid-cols-2 gap-3.5">
                {/* Natural Spoken English */}
                <div className="rounded-2xl bg-teal-500/10 border border-teal-500/35 p-4 space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                    Natural Spoken English
                  </div>
                  <p className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {bridgeResult.naturalEnglish}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void playTts(bridgeResult.naturalEnglish, 1.0)}
                      className="min-h-[34px] px-3 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Listen Normal
                    </button>
                    <button
                      type="button"
                      onClick={() => void playTts(bridgeResult.naturalEnglish, 0.8)}
                      className="min-h-[34px] px-3 rounded-lg border border-teal-500/40 text-teal-800 dark:text-teal-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Slow (0.8x)
                    </button>
                  </div>
                </div>

                {/* Simple Beginner English */}
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    Super-Easy Version
                  </div>
                  <p className="font-display text-base font-bold text-slate-900 dark:text-white leading-snug">
                    {bridgeResult.simpleEnglish}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void playTts(bridgeResult.simpleEnglish, 0.9)}
                      className="min-h-[34px] px-3 rounded-lg bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Hear Easy Line
                    </button>
                  </div>
                </div>
              </div>

              {/* Native-Script Pronunciation & Easy Explanation */}
              <div className="grid md:grid-cols-2 gap-3.5">
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    How to Pronounce ({getLanguageMeta(bridgeLang).name})
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {bridgeResult.pronunciationGuide}
                  </p>
                </div>
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Simple Meaning &amp; Tip
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-200">
                    {bridgeResult.nativeExplanation}
                  </p>
                </div>
              </div>

              {/* Word-by-Word Breakdown */}
              {bridgeResult.wordByWord.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Word-by-Word Meaning
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                    {bridgeResult.wordByWord.map((pair, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3"
                      >
                        <div className="text-xs font-bold text-teal-700 dark:text-teal-300">
                          {pair.english}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          {pair.nativeMeaning}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Practice Next in AI Tutor */}
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <span className="font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 block">
                    Next Conversation Question
                  </span>
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                    {bridgeResult.followUpQuestion}
                  </span>
                </div>
                {onPracticeInTutor && (
                  <button
                    type="button"
                    onClick={() => onPracticeInTutor(bridgeResult.naturalEnglish)}
                    className="min-h-[40px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Mic className="w-3.5 h-3.5" /> Practice in AI Tutor
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 0b. 60-SECOND FLUENCY X-RAY (Unique Signature Feature) */}
      {activeModule === 'FLUENCY_XRAY' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-600 dark:text-teal-400">
                <Activity className="w-4 h-4" />
                <span>SpeakMate Exclusive · 60-Second Fluency X-Ray</span>
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                Test Your Real Speaking Speed (WPM), Filler Words &amp; CEFR Band
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Pick a topic below and speak freely for 15–60 seconds. AI measures your exact words-per-minute, catches filler words (&ldquo;um&rdquo;, &ldquo;like&rdquo;, &ldquo;actually&rdquo;), upgrades your vocabulary, and rewrites a smooth native version you can shadow aloud.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-right">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">Timer</div>
              <div className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {String(Math.floor(xrayElapsedSec / 60)).padStart(2, '0')}:
                {String(xrayElapsedSec % 60).padStart(2, '0')} / 01:00
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {FLUENCY_CHALLENGE_TOPICS.map((tp) => {
              const active = tp.id === activeXrayTopic.id;
              return (
                <button
                  key={tp.id}
                  type="button"
                  onClick={() => setXrayTopicId(tp.id)}
                  className={`p-3.5 rounded-xl border text-left cursor-pointer transition-colors ${
                    active
                      ? 'border-teal-500 bg-teal-500/10'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-teal-600 dark:text-teal-400">{tp.level}</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{tp.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                    {explainLanguage === 'BENGALI'
                      ? tp.bnHint
                      : explainLanguage === 'HINDI'
                        ? tp.hiHint
                        : tp.prompt}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              Active Speaking Prompt
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{activeXrayTopic.prompt}</p>
            {(explainLanguage === 'BENGALI' || explainLanguage === 'HINDI') && (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {explainLanguage === 'BENGALI' ? activeXrayTopic.bnHint : activeXrayTopic.hiHint}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={xrayLoading}
              onClick={toggleXrayMic}
              className={`min-h-[46px] px-5 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                xrayRecording
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-teal-600 hover:bg-teal-500 text-white'
              }`}
            >
              {xrayRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {xrayLoading
                ? 'Running Fluency X-Ray...'
                : xrayRecording
                  ? `Finish & Analyze (${xrayElapsedSec}s)`
                  : 'Start 60s Speaking Check'}
            </button>
          </div>

          {/* Optional quiet text check */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
              Or paste/type a spoken paragraph to test Fluency X-Ray silently:
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                rows={2}
                value={xrayTextInput}
                onChange={(e) => setXrayTextInput(e.target.value)}
                placeholder="Write 3-5 sentences answering the prompt above..."
                className="flex-1 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                disabled={xrayLoading || xrayRecording || !xrayTextInput.trim()}
                onClick={() => {
                  const estSec = Math.max(12, Math.round(xrayTextInput.trim().split(/\s+/).length * 0.55));
                  void submitFluencyXray({fallbackText: xrayTextInput.trim(), durationSec: estSec});
                }}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer shrink-0"
              >
                Analyze Text Pitch
              </button>
            </div>
          </div>

          {xrayError && <p className="text-xs text-rose-600 dark:text-rose-400">{xrayError}</p>}

          {xrayResult && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase">Speaking Speed</div>
                  <div className="font-display text-2xl font-bold tabular-nums text-teal-600 dark:text-teal-400 mt-0.5">
                    {xrayResult.wpm} <span className="text-xs font-normal text-slate-500">WPM</span>
                  </div>
                </div>
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase">Words Spoken</div>
                  <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {xrayResult.wordCount} <span className="text-xs font-normal text-slate-500">in {xrayResult.durationSec}s</span>
                  </div>
                </div>
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase">CEFR Level</div>
                  <div className="font-display text-lg font-bold text-indigo-600 dark:text-indigo-400 mt-1">
                    {xrayResult.cefrBand}
                  </div>
                </div>
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase">Filler Words</div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1">
                    {xrayResult.fillerWordsFound.length > 0
                      ? xrayResult.fillerWordsFound.join(', ')
                      : 'Clean (0 detected)'}
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">What You Said</div>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{xrayResult.transcript}</p>
                  <p className="text-xs text-amber-700 dark:text-amber-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {xrayResult.grammarAccuracyNote}
                  </p>
                </div>
                <div className="rounded-xl bg-teal-500/10 border border-teal-500/35 p-4 space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                    Polished Fluent Rewrite (Shadow This!)
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
                    {xrayResult.improvedVersion}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void playTts(xrayResult.improvedVersion, 1.0)}
                      className="min-h-[34px] px-3 rounded-lg bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Listen Normal
                    </button>
                    <button
                      type="button"
                      onClick={() => void playTts(xrayResult.improvedVersion, 0.8)}
                      className="min-h-[34px] px-3 rounded-lg border border-teal-500/40 text-teal-800 dark:text-teal-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Slow (0.8x)
                    </button>
                    {onPracticeInTutor && (
                      <button
                        type="button"
                        onClick={() => onPracticeInTutor(xrayResult.improvedVersion)}
                        className="min-h-[34px] px-3 rounded-lg bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Mic className="w-3.5 h-3.5" /> Practice in AI Tutor
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {xrayResult.wordUpgrades.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Vocabulary Upgrades From Your Speech
                  </div>
                  <div className="grid md:grid-cols-3 gap-3">
                    {xrayResult.wordUpgrades.map((up, i) => (
                      <div
                        key={i}
                        className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-1"
                      >
                        <div className="text-xs text-slate-500 line-through">{up.basicPhrase}</div>
                        <div className="text-sm font-bold text-teal-700 dark:text-teal-300">→ {up.upgradedPhrase}</div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">{up.reason}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-700 dark:text-slate-200 flex-1 min-w-[220px]">
                  <span className="font-bold text-teal-600 dark:text-teal-400">Coach Takeaway: </span>
                  {xrayResult.nativeSummaryTip}
                </p>
                <button
                  type="button"
                  onClick={() => void shareFluencyResult()}
                  className="min-h-[40px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Share2 className="w-4 h-4" /> Share Score &amp; Invite Friends
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 0c. MY MISTAKE VAULT (Personal Audio Flashcards Built Automatically From Mistakes) */}
      {activeModule === 'MISTAKE_VAULT' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <BookMarked className="w-4 h-4" />
                <span>Smart Personal Revision Flashcards</span>
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                My Mistake Vault ({vaultItems.filter((v) => !v.mastered).length} To Practice)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Every grammar slip from AI Tutor, Grammar Checker, or 1,000+ Quizzes is saved here automatically so you can shadow the right sentence aloud until it becomes a habit.
              </p>
            </div>
            <div className="flex gap-1.5">
              {(['ACTIVE', 'MASTERED', 'ALL'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setVaultFilter(tab)}
                  className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                    vaultFilter === tab
                      ? 'border-teal-500 bg-teal-500/10 text-teal-700 dark:text-teal-300'
                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab === 'ACTIVE'
                    ? `To Review (${vaultItems.filter((v) => !v.mastered).length})`
                    : tab === 'MASTERED'
                      ? `Mastered (${vaultItems.filter((v) => v.mastered).length})`
                      : `All (${vaultItems.length})`}
                </button>
              ))}
            </div>
          </div>

          {vaultItems.filter((v) =>
            vaultFilter === 'ALL' ? true : vaultFilter === 'MASTERED' ? v.mastered : !v.mastered,
          ).length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {vaultItems.length === 0
                  ? 'No saved mistakes yet! Practice with the AI Tutor, check a sentence in Grammar AI, or solve a 10-Question Quick Drill—any slip you make will appear here automatically for quick audio mastery.'
                  : 'Great job! No items match this filter.'}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onChangeModule('QUIZZES')}
                  className="min-h-[40px] px-4 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Try 10-Question Quick Drill
                </button>
                <button
                  type="button"
                  onClick={() => onChangeModule('GRAMMAR')}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Open Grammar AI
                </button>
              </div>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {vaultItems
                .filter((v) =>
                  vaultFilter === 'ALL' ? true : vaultFilter === 'MASTERED' ? v.mastered : !v.mastered,
                )
                .map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-4 space-y-3 ${
                      item.mastered
                        ? 'border-teal-500/30 bg-teal-500/5'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="text-amber-600 dark:text-amber-400">
                        From {item.source} · {item.mastered ? 'Mastered' : 'Practice Aloud'}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeMistakeItem(user?.uid, item.id)}
                        aria-label="Remove mistake card"
                        className="text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs text-rose-600 dark:text-rose-400 line-through">
                        {item.original}
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.corrected}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                        {item.explanation}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void playTts(item.corrected, 1.0)}
                        className="min-h-[34px] px-3 rounded-lg bg-teal-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" /> Listen
                      </button>
                      <button
                        type="button"
                        onClick={() => void playTts(item.corrected, 0.8)}
                        className="min-h-[34px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        Slow 0.8x
                      </button>
                      {onPracticeInTutor && (
                        <button
                          type="button"
                          onClick={() => onPracticeInTutor(item.corrected)}
                          className="min-h-[34px] px-3 rounded-lg bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-xs font-semibold cursor-pointer"
                        >
                          Practice in Tutor
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleMistakeMastered(user?.uid, item.id)}
                        className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                          item.mastered
                            ? 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            : 'border-teal-500 text-teal-700 dark:text-teal-300'
                        }`}
                      >
                        {item.mastered ? 'Re-open' : 'Mark Mastered'}
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* 1. STRUCTURED COURSES */}
      {activeModule === 'COURSES' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {LEARNING_LEVEL_META.map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => setCourseLevel(lvl.id)}
                className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-colors ${
                  courseLevel === lvl.id
                    ? 'border-teal-500 bg-teal-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="font-display text-sm font-bold text-slate-900 dark:text-white">{lvl.label}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">{lvl.subtitle}</div>
              </button>
            ))}
          </div>

          <div className="grid lg:grid-cols-[280px_1fr] gap-5 items-start">
            <div className="space-y-2">
              {levelLessons.map((lesson) => {
                const done = profile?.completedLessonIds.includes(lesson.id);
                const selected = activeLesson?.id === lesson.id;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => setSelectedLessonId(lesson.id)}
                    className={`w-full p-3.5 rounded-2xl border text-left flex items-start justify-between gap-2 cursor-pointer transition-colors ${
                      selected
                        ? 'border-teal-500 bg-white dark:bg-slate-900 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 hover:bg-white dark:hover:bg-slate-900'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{lesson.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {lesson.objective}
                      </div>
                    </div>
                    {done && <CheckCircle2 className="w-4 h-4 text-teal-500 shrink-0 mt-0.5" />}
                  </button>
                );
              })}
            </div>

            {activeLesson && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                      {activeLesson.level} · Structured Lesson
                    </div>
                    <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                      {activeLesson.title}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{activeLesson.objective}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => playTts(`${activeLesson.title}. ${activeLesson.explanation}`)}
                    className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4 text-teal-500" /> Listen Lesson
                  </button>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 text-sm">
                  <p className="text-slate-800 dark:text-slate-100 leading-relaxed">{activeLesson.explanation}</p>
                  {activeLesson.bengaliNote && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <span className="font-semibold text-teal-700 dark:text-teal-300">বাংলা ব্যাখ্যা: </span>
                      {activeLesson.bengaliNote}
                    </p>
                  )}
                  {activeLesson.hindiNote && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold text-amber-700 dark:text-amber-300">हिन्दी व्याख्या: </span>
                      {activeLesson.hindiNote}
                    </p>
                  )}
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Examples
                  </h3>
                  <div className="space-y-2">
                    {activeLesson.examples.map((ex, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1 text-sm">
                          <div className="font-semibold text-slate-900 dark:text-white">{ex.en}</div>
                          {ex.bn && <div className="text-xs text-slate-500 dark:text-slate-400">বাংলা: {ex.bn}</div>}
                          {ex.hi && <div className="text-xs text-slate-500 dark:text-slate-400">हिन्दी: {ex.hi}</div>}
                        </div>
                        <button
                          type="button"
                          onClick={() => playTts(ex.en)}
                          aria-label="Play example sentence"
                          className="min-h-[36px] min-w-[36px] rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 text-sm">
                  <div className="font-semibold text-indigo-800 dark:text-indigo-200 text-xs uppercase tracking-wider">
                    Speaking Exercise
                  </div>
                  <p className="text-slate-800 dark:text-slate-100 mt-1">{activeLesson.exercisePrompt}</p>
                </div>

                {/* Lesson Quiz */}
                {activeLesson.quiz.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                      Lesson Check Quiz
                    </h3>
                    {activeLesson.quiz.map((q) => {
                      const picked = lessonAnswers[q.id];
                      const done = lessonSubmitted[activeLesson.id];
                      return (
                        <div key={q.id} className="space-y-2 rounded-xl bg-slate-50 dark:bg-slate-950 p-4 border border-slate-200 dark:border-slate-800">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{q.prompt}</div>
                          <div className="grid sm:grid-cols-2 gap-2">
                            {q.options.map((opt, oi) => {
                              const isSelected = picked === oi;
                              const isCorrect = q.correctIndex === oi;
                              let cls = 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900';
                              if (done && isCorrect) cls = 'border-teal-500 bg-teal-500/15 text-teal-800 dark:text-teal-200';
                              else if (done && isSelected && !isCorrect) cls = 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300';
                              else if (isSelected) cls = 'border-teal-500 bg-teal-500/10';
                              return (
                                <button
                                  key={oi}
                                  type="button"
                                  disabled={done}
                                  onClick={() => setLessonAnswers((prev) => ({...prev, [q.id]: oi}))}
                                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium text-left cursor-pointer ${cls}`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {done && <p className="text-xs text-slate-600 dark:text-slate-300">{q.explanation}</p>}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      setLessonSubmitted((prev) => ({...prev, [activeLesson.id]: true}));
                      const total = activeLesson.quiz.length;
                      const score = activeLesson.quiz.filter((q) => lessonAnswers[q.id] === q.correctIndex).length;
                      recordDailyPracticeCompleted(`Completed ${activeLesson.title}`);
                      if (user?.emailVerified) {
                        await recordLessonCompletion(activeLesson.id, activeLesson.level, score, Math.max(1, total));
                        onToast(`Lesson completed! Score ${score}/${Math.max(1, total)} saved to your XP.`);
                      } else {
                        onToast('Sign in with a verified email to save lesson completion.');
                      }
                    }}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {profile?.completedLessonIds.includes(activeLesson.id)
                      ? 'Completed · Re-submit Quiz'
                      : 'Complete Lesson & Save XP'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. AI GRAMMAR CHECKER */}
      {activeModule === 'GRAMMAR' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                AI Grammar Checker & Correction
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Type or speak an English sentence to see corrections, grammar rules, and natural alternatives.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ENGLISH', 'BENGALI', 'HINDI'] as ExplainLanguage[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setGrammarLang(lang)}
                  className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                    grammarLang === lang
                      ? 'border-teal-500 bg-teal-500/10 text-teal-700 dark:text-teal-300'
                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lang === 'ENGLISH' ? 'English' : lang === 'BENGALI' ? 'বাংলা' : 'हिन्दी'}
                </button>
              ))}
              <select
                value={grammarLang}
                onChange={(e) => setGrammarLang(e.target.value as ExplainLanguage)}
                aria-label="Grammar explanation language"
                className="min-h-[36px] px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nativeLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <textarea
            rows={3}
            value={grammarInput}
            onChange={(e) => setGrammarInput(e.target.value)}
            placeholder="Type an English sentence to check..."
            className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={grammarLoading || !grammarInput.trim()}
              onClick={() => runGrammarCheck()}
              className="min-h-[44px] px-5 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {grammarLoading ? 'Checking...' : 'Check Grammar'}
            </button>
            <button
              type="button"
              onClick={toggleGrammarMic}
              className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer ${
                grammarRecording
                  ? 'bg-rose-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100'
              }`}
            >
              {grammarRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4 text-teal-500" />}
              {grammarRecording ? 'Stop & Check' : 'Speak Sentence'}
            </button>
          </div>
          {grammarMicError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{grammarMicError}</p>
          )}

          {grammarResult && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">Original</div>
                  <p className="mt-1 text-sm text-slate-800 dark:text-slate-200">{grammarResult.originalSentence}</p>
                </div>
                <div className="rounded-xl bg-teal-500/10 border border-teal-500/35 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] uppercase tracking-wider font-semibold text-teal-700 dark:text-teal-300">
                      Corrected Sentence
                    </span>
                    <button
                      type="button"
                      onClick={() => playTts(grammarResult.correctedSentence)}
                      className="text-xs font-semibold text-teal-700 dark:text-teal-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Listen
                    </button>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {grammarResult.correctedSentence}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 text-sm">
                <div className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Rule: {grammarResult.grammarRule}
                </div>
                <p className="text-slate-700 dark:text-slate-200">{grammarResult.explanation}</p>
              </div>

              {grammarResult.naturalAlternatives.length > 0 && (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Natural Alternatives</div>
                  <ul className="list-disc pl-5 text-sm text-slate-700 dark:text-slate-200 space-y-1">
                    {grammarResult.naturalAlternatives.map((alt, i) => (
                      <li key={i}>{alt}</li>
                    ))}
                  </ul>
                </div>
              )}

              {grammarResult.additionalExamples.length > 0 && (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">More Examples</div>
                  <ul className="list-disc pl-5 text-sm text-slate-700 dark:text-slate-200 space-y-1">
                    {grammarResult.additionalExamples.map((ex, i) => (
                      <li key={i}>{ex}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. PRONUNCIATION PRACTICE */}
      {activeModule === 'PRONUNCIATION' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Pronunciation Practice Studio
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Listen to native-pace model speech, record yourself, and inspect word-by-word recognition feedback.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
            {PRONUNCIATION_DRILLS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setSelectedDrillId(d.id);
                  setCustomPronText('');
                  setPronResult(null);
                }}
                className={`p-3.5 rounded-xl border text-left cursor-pointer ${
                  selectedDrillId === d.id && !customPronText
                    ? 'border-teal-500 bg-teal-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="text-[11px] font-semibold text-teal-600 dark:text-teal-400">{d.level}</div>
                <div className="text-sm font-medium text-slate-900 dark:text-white mt-0.5">{d.text}</div>
              </button>
            ))}
          </div>

          <input
            type="text"
            value={customPronText}
            onChange={(e) => setCustomPronText(e.target.value)}
            placeholder="Or enter any custom English word or sentence to practice..."
            className="w-full min-h-[44px] px-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
          />

          <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">Target Phrase</div>
            <div className="font-display text-xl font-bold text-slate-900 dark:text-white">{targetPronText}</div>
            {!customPronText && (
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {activeDrill.phonetic} · Focus: {activeDrill.focus}
              </div>
            )}
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => playTts(targetPronText)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2 cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-teal-500" /> Listen Correct Speech
              </button>
              <button
                type="button"
                disabled={pronLoading}
                onClick={togglePronMic}
                className={`min-h-[44px] px-5 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer ${
                  pronRecording ? 'bg-rose-600 text-white' : 'bg-teal-600 hover:bg-teal-500 text-white'
                }`}
              >
                {pronRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {pronLoading ? 'Analyzing...' : pronRecording ? 'Stop & Compare' : 'Record Your Voice'}
              </button>
            </div>
            {pronRecording && (
              <p className="text-xs text-teal-700 dark:text-teal-300 font-medium">
                Listening... Speak the target sentence clearly, then tap "Stop & Compare".
              </p>
            )}
            {pronMicError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{pronMicError}</p>
            )}
          </div>

          {pronResult && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  Words Matched: <span className="tabular-nums text-teal-600 dark:text-teal-400">{pronResult.matchedWordCount} / {pronResult.totalWordCount}</span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Heard: "{pronResult.recognizedText || '(unclear)'}"
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {pronResult.wordBreakdown.map((wb, i) => (
                  <span
                    key={i}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      wb.matched
                        ? 'bg-teal-500/15 text-teal-800 dark:text-teal-200'
                        : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {wb.word}
                  </span>
                ))}
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-200">{pronResult.coachingTip}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold">Focus:</span> {pronResult.phoneticFocus}
              </p>
            </div>
          )}
        </div>
      )}

      {/* 4. REAL-LIFE SCENARIOS */}
      {activeModule === 'SCENARIOS' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CONVERSATION_SCENARIOS.map((sc) => {
            const locked = Boolean(sc.premiumOnly && profile?.planTier !== 'PREMIUM');
            return (
              <div
                key={sc.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-teal-600 dark:text-teal-400">
                    <span>{sc.category}</span>
                    {locked && (
                      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                        <Lock className="w-3 h-3" /> Premium
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">{sc.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{sc.description}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {explainLanguage === 'BENGALI'
                      ? sc.bengaliCue
                      : explainLanguage === 'HINDI'
                        ? sc.hindiCue
                        : sc.starterPrompt}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => (locked ? onOpenUpgrade() : onLaunchScenario(sc.id))}
                  className={`min-h-[42px] w-full px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                    locked
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                      : 'bg-teal-600 hover:bg-teal-500 text-white'
                  }`}
                >
                  <Compass className="w-4 h-4" />
                  {locked ? 'Unlock with Premium' : 'Practice with AI Tutor'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. VOCABULARY BUILDER */}
      {activeModule === 'VOCABULARY' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="grid md:grid-cols-2 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={vocabSearch}
                  onChange={(e) => setVocabSearch(e.target.value)}
                  placeholder="Filter library (English, বাংলা, हिन्दी)..."
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const q = aiWordQuery.trim();
                  if (!q) return;
                  const localHit = allVocab.find((v) => v.word.toLowerCase() === q.toLowerCase());
                  if (localHit) {
                    setAiWordResult({
                      word: localHit.word,
                      phonetic: localHit.phonetic,
                      partOfSpeech: localHit.partOfSpeech,
                      definition: localHit.definition,
                      bengaliMeaning: localHit.bengaliMeaning,
                      hindiMeaning: localHit.hindiMeaning,
                      examples: localHit.examples,
                      synonyms: localHit.synonyms,
                      antonyms: localHit.antonyms,
                    });
                    return;
                  }
                  setAiWordLoading(true);
                  try {
                    const data = await lookupVocabularyWithAi(q);
                    setAiWordResult(data);
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'Word lookup failed.');
                  } finally {
                    setAiWordLoading(false);
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={aiWordQuery}
                  onChange={(e) => setAiWordQuery(e.target.value)}
                  placeholder="Ask AI about any English word..."
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={aiWordLoading || !aiWordQuery.trim()}
                  className="min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  {aiWordLoading ? 'Looking up...' : 'AI Lookup'}
                </button>
              </form>
            </div>

            {aiWordResult && (
              <div className="rounded-xl border border-teal-500/40 bg-teal-500/10 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-display text-lg font-bold text-slate-900 dark:text-white">{aiWordResult.word}</span>
                    <span className="ml-2 text-xs font-mono text-slate-600 dark:text-slate-300">{aiWordResult.phonetic} · {aiWordResult.partOfSpeech}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => playTts(`${aiWordResult.word}. ${aiWordResult.examples[0] || aiWordResult.definition}`)}
                    className="text-xs font-semibold text-teal-700 dark:text-teal-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" /> Pronounce
                  </button>
                </div>
                <p className="text-sm text-slate-800 dark:text-slate-100">{aiWordResult.definition}</p>
                <div className="text-xs text-slate-700 dark:text-slate-300">
                  বাংলা: {aiWordResult.bengaliMeaning} · हिन्दी: {aiWordResult.hindiMeaning}
                </div>
                {aiWordResult.examples[0] && (
                  <div className="text-xs italic text-slate-600 dark:text-slate-300">
                    "{aiWordResult.examples[0]}"
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', 'BEGINNER', 'ELEMENTARY', 'INTERMEDIATE', 'ADVANCED'] as const).map((lvl) => {
                  const count = lvl === 'ALL' ? allVocab.length : allVocab.filter((v) => v.level === lvl).length;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setVocabLevelFilter(lvl)}
                      className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                        vocabLevelFilter === lvl
                          ? 'border-teal-500 bg-teal-500/10 text-teal-700 dark:text-teal-300'
                          : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {lvl === 'ALL' ? `All Words (${count})` : `${lvl[0]}${lvl.slice(1).toLowerCase()} (${count})`}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuizFilter('VOCABULARY');
                  setQuizScored(false);
                  onChangeModule('QUIZZES');
                }}
                className="min-h-[34px] px-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-700 dark:text-indigo-300 text-xs font-semibold cursor-pointer"
              >
                Take Vocabulary Quiz
              </button>
            </div>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400">
            Showing <span className="font-semibold text-slate-800 dark:text-slate-200">{filteredVocab.length}</span> of {allVocab.length} built-in & custom words
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {filteredVocab.map((v) => {
              const isFav = profile?.favoriteWords.includes(v.word);
              return (
                <div
                  key={v.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold text-teal-600 dark:text-teal-400">
                        {v.partOfSpeech} · {v.level}
                      </div>
                      <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">{v.word}</h3>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400">{v.phonetic}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => playTts(`${v.word}. ${v.examples[0] || v.definition}`)}
                        aria-label={`Listen to ${v.word}`}
                        className="min-h-[38px] min-w-[38px] rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!user?.emailVerified) {
                            onToast('Sign in to save favorite words.');
                            return;
                          }
                          void toggleFavoriteWord(v.word);
                        }}
                        aria-label={`Favorite ${v.word}`}
                        className={`min-h-[38px] min-w-[38px] rounded-xl border flex items-center justify-center cursor-pointer ${
                          isFav
                            ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                            : 'border-slate-200 dark:border-slate-800 text-slate-400'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-200">{v.definition}</p>
                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                    <div><span className="font-semibold">বাংলা:</span> {v.bengaliMeaning}</div>
                    <div><span className="font-semibold">हिन्दी:</span> {v.hindiMeaning}</div>
                  </div>
                  {(v.synonyms.length > 0 || v.antonyms.length > 0) && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
                      {v.synonyms.length > 0 && (
                        <span><span className="font-semibold">Syn:</span> {v.synonyms.slice(0, 3).join(', ')}</span>
                      )}
                      {v.antonyms.length > 0 && (
                        <span><span className="font-semibold">Ant:</span> {v.antonyms.slice(0, 3).join(', ')}</span>
                      )}
                    </div>
                  )}
                  {v.examples[0] && (
                    <div className="text-xs italic text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                      "{v.examples[0]}"
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. PRACTICE QUIZZES (1,035+ QUESTIONS BANK) */}
      {activeModule === 'QUIZZES' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-teal-500" />
                {allQuizzes.length.toLocaleString()}+ Interactive Practice Questions
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verb tenses, prepositions, South Asian L1 traps, idioms, translations &amp; vocabulary checks. Wrong answers save automatically to your Mistake Vault.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setQuizShuffleSeed((s) => s + 1);
                setQuizAnswers({});
                setQuizScored(false);
              }}
              className="min-h-[38px] px-3.5 rounded-xl border border-teal-500/40 bg-teal-500/10 hover:bg-teal-500/20 text-teal-700 dark:text-teal-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" /> Shuffle Fresh Questions
            </button>
          </div>

          {/* Search + Mode Switcher */}
          <div className="grid md:grid-cols-2 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={quizSearch}
                onChange={(e) => {
                  setQuizSearch(e.target.value);
                  setQuizPage(0);
                  setQuizScored(false);
                }}
                placeholder="Search 1,035+ questions (e.g., since, interview, বাংলা, verb)..."
                className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex flex-wrap gap-1.5 items-center">
              {(
                [
                  {id: 'DRILL_10', label: '10-Question Quick Drill'},
                  {id: 'DRILL_25', label: '25-Question Deep Drill'},
                  {id: 'BROWSE_20', label: 'Browse All (20/page)'},
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setQuizMode(m.id);
                    setQuizPage(0);
                    setQuizAnswers({});
                    setQuizScored(false);
                  }}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                    quizMode === m.id
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Category + Level Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'GRAMMAR_MCQ', 'FILL_BLANK', 'TRANSLATION', 'VOCABULARY'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setQuizFilter(cat);
                    setQuizPage(0);
                    setQuizScored(false);
                  }}
                  className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                    quizFilter === cat
                      ? 'border-teal-500 bg-teal-500/10 text-teal-700 dark:text-teal-300'
                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat.replace('_', ' ')}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'BEGINNER', 'ELEMENTARY', 'INTERMEDIATE', 'ADVANCED'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setQuizLevelFilter(lvl);
                    setQuizPage(0);
                    setQuizScored(false);
                  }}
                  className={`min-h-[34px] px-2.5 rounded-xl border text-[11px] font-semibold cursor-pointer ${
                    quizLevelFilter === lvl
                      ? 'border-amber-500 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lvl === 'ALL' ? 'All Levels' : lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Showing <strong className="text-slate-800 dark:text-slate-200">{activeQuizSet.length}</strong> of{' '}
              <strong className="text-slate-800 dark:text-slate-200">{filteredQuizzes.length}</strong> matching questions ({allQuizzes.length} total)
            </span>
            {quizMode === 'BROWSE_20' && totalQuizPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={quizPage === 0}
                  onClick={() => {
                    setQuizPage((p) => Math.max(0, p - 1));
                    setQuizScored(false);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <span className="font-mono tabular-nums">
                  Page {quizPage + 1} / {totalQuizPages}
                </span>
                <button
                  type="button"
                  disabled={quizPage + 1 >= totalQuizPages}
                  onClick={() => {
                    setQuizPage((p) => Math.min(totalQuizPages - 1, p + 1));
                    setQuizScored(false);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </div>

          <div className="space-y-4">
            {activeQuizSet.map((q, idx) => {
              const chosen = quizAnswers[q.id];
              const displayNumber = quizMode === 'BROWSE_20' ? quizPage * 20 + idx + 1 : idx + 1;
              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3"
                >
                  <div className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                    Question {displayNumber} · {q.level} · {q.category.replace('_', ' ')}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{q.prompt}</div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oi) => {
                      const isSel = chosen === oi;
                      const isCorrect = q.correctIndex === oi;
                      let cls = 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900';
                      if (quizScored && isCorrect) cls = 'border-teal-500 bg-teal-500/15 text-teal-800 dark:text-teal-200';
                      else if (quizScored && isSel && !isCorrect) cls = 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300';
                      else if (isSel) cls = 'border-teal-500 bg-teal-500/10';
                      return (
                        <button
                          key={oi}
                          type="button"
                          disabled={quizScored}
                          onClick={() => setQuizAnswers((prev) => ({...prev, [q.id]: oi}))}
                          className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-medium text-left cursor-pointer ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {quizScored && (
                    <div className="text-xs text-slate-600 dark:text-slate-300 pt-1 space-y-1">
                      <div>
                        <span className="font-semibold">Explanation:</span> {q.explanation}
                      </div>
                      {explainLanguage === 'BENGALI' && q.bengaliHint && (
                        <div className="text-teal-700 dark:text-teal-300">বাংলা: {q.bengaliHint}</div>
                      )}
                      {explainLanguage === 'HINDI' && q.hindiHint && (
                        <div className="text-amber-700 dark:text-amber-300">हिन्दी: {q.hindiHint}</div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {activeQuizSet.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              {!quizScored ? (
                <button
                  type="button"
                  onClick={async () => {
                    setQuizScored(true);
                    const total = activeQuizSet.length;
                    let score = 0;
                    for (const q of activeQuizSet) {
                      const picked = quizAnswers[q.id];
                      if (picked === q.correctIndex) {
                        score++;
                      } else if (picked !== undefined) {
                        addMistakeToVault(user?.uid, {
                          original: `${q.prompt} (${q.options[picked]})`,
                          corrected: q.options[q.correctIndex],
                          explanation: q.explanation,
                          source: 'QUIZ',
                        });
                      }
                    }
                    const xp = score * 10 + 10;
                    recordDailyPracticeCompleted(`Completed ${total}-question practice drill`);
                    if (user?.emailVerified) {
                      await recordQuizAttempt(`Practice (${quizFilter})`, quizFilter, score, total, xp);
                      onToast(`Quiz scored ${score}/${total}! Earned +${xp} XP.`);
                    } else {
                      onToast(`Scored ${score}/${total}. Sign in to save XP.`);
                    }
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer"
                >
                  Submit {activeQuizSet.length} Answers
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setQuizShuffleSeed((s) => s + 1);
                      setQuizAnswers({});
                      setQuizScored(false);
                    }}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer"
                  >
                    Next Random Set
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuizAnswers({});
                      setQuizScored(false);
                    }}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    Retry Same Set
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
