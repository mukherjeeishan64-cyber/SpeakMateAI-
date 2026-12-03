import React, {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  BookMarked,
  Brain,
  CheckCircle2,
  Lock,
  Mic,
  MicOff,
  PhoneOff,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import femaleCoachImg from '../assets/images/speakmate_coach_female_1796110805322.jpg';
import maleCoachImg from '../assets/images/speakmate_coach_male_1796110805066.jpg';
import {useAuth} from '../contexts/AuthContext.tsx';
import {
  askAiVoiceTurn,
  blobToBase64,
  playTutorAudio,
  streamAiTutor,
  unlockBrowserAudio,
} from '../services/aiApi.ts';
import {recordDailyPracticeCompleted} from '../services/localNotificationService.ts';
import {addMistakeToVault} from '../services/mistakeVaultService.ts';
import {getLocalOnboardingState} from '../services/onboardingService.ts';
import {SpeechCaptureSession, formatMicError} from '../utils/audioRecorder.ts';
import {CONVERSATION_SCENARIOS} from '../shared/curriculumData.ts';
import {SUPPORTED_LANGUAGES, getLanguageMeta} from '../shared/languages.ts';
import {
  ExplainLanguage,
  LearningLevel,
  TutorKnowledgeMode,
  TutorPersona,
  TutorSpeedMode,
  TutorTurnMessage,
  VoiceGender,
} from '../shared/speakmateTypes.ts';

interface AiTutorViewProps {
  initialScenarioId?: string | null;
  onClearInitialScenario?: () => void;
  initialPracticePhrase?: string | null;
  onClearInitialPracticePhrase?: () => void;
  onOpenNativeBridge?: () => void;
  onOpenUpgrade: () => void;
  onToast: (msg: string) => void;
}

const PERSONAS: {id: TutorPersona; title: string; desc: string}[] = [
  {id: 'FRIENDLY', title: 'Friendly Teacher', desc: 'Warm, simple explanations'},
  {id: 'PROFESSIONAL', title: 'Professional Teacher', desc: 'Structured & formal grammar'},
  {id: 'PARTNER', title: 'Conversation Partner', desc: 'Natural everyday fluency'},
];

const QUICK_LANGUAGES: {id: ExplainLanguage; label: string}[] = [
  {id: 'ENGLISH', label: 'English'},
  {id: 'BENGALI', label: 'বাংলা'},
  {id: 'HINDI', label: 'हिन्दी'},
];

const KNOWLEDGE_MODES: {id: TutorKnowledgeMode; label: string; desc: string}[] = [
  {id: 'GENERAL_FLUENCY', label: 'Daily Fluency', desc: 'Everyday expressions & natural rhythm'},
  {id: 'GRAMMAR_SURGEON', label: 'Grammar Surgeon', desc: 'Deep tense, article & L1 slip fixes'},
  {id: 'INTERVIEW_CAREER', label: 'Job Interview Pro', desc: 'STAR structure & leadership verbs'},
  {id: 'IELTS_EXAMINER', label: 'IELTS Band 8+', desc: 'Complex clauses & high-band vocab'},
  {id: 'IDIOMS_NATIVE', label: 'Idioms & Phrasals', desc: 'Sound like a confident native speaker'},
  {id: 'OFFICE_EMAIL_PRO', label: 'Office & Business', desc: 'Meetings, clients & polite diplomacy'},
];

export const AiTutorView: React.FC<AiTutorViewProps> = ({
  initialScenarioId,
  onClearInitialScenario,
  initialPracticePhrase,
  onClearInitialPracticePhrase,
  onOpenNativeBridge,
  onOpenUpgrade,
  onToast,
}) => {
  const {user, profile, updateProfileFields, recordSpeakingSession, conversations} = useAuth();
  const initialOnboarding = getLocalOnboardingState();

  const [persona, setPersona] = useState<TutorPersona>(
    profile?.preferredPersona ?? initialOnboarding.preferredPersona,
  );
  const [voiceGender, setVoiceGender] = useState<VoiceGender>(
    profile?.preferredVoice ?? initialOnboarding.preferredVoice,
  );
  const [voiceSpeed, setVoiceSpeed] = useState<number>(profile?.voiceSpeed ?? 1.0);
  const [explainLanguage, setExplainLanguage] = useState<ExplainLanguage>(
    profile?.explainLanguage ?? initialOnboarding.explainLanguage,
  );
  const [level, setLevel] = useState<LearningLevel>(
    profile?.learningLevel ?? initialOnboarding.learningLevel,
  );
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    initialScenarioId || CONVERSATION_SCENARIOS[0].id,
  );
  const [speedMode, setSpeedMode] = useState<TutorSpeedMode>('FAST');
  const [knowledgeMode, setKnowledgeMode] = useState<TutorKnowledgeMode>('GENERAL_FLUENCY');

  const [sessionActive, setSessionActive] = useState(false);
  const [sessionStartedAt, setSessionStartedAt] = useState<number>(Date.now());
  const [messages, setMessages] = useState<TutorTurnMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [thinking, setThinking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [micPermission, setMicPermission] = useState<'UNKNOWN' | 'GRANTED' | 'DENIED'>('UNKNOWN');
  const [micError, setMicError] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [lastPromptRetry, setLastPromptRetry] = useState<string | null>(null);
  const [coachImgError, setCoachImgError] = useState(false);

  const captureRef = useRef<SpeechCaptureSession | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const scrollBottomRef = useRef<HTMLDivElement | null>(null);

  const selectedScenario =
    CONVERSATION_SCENARIOS.find((s) => s.id === selectedScenarioId) || CONVERSATION_SCENARIOS[0];

  useEffect(() => {
    if (profile) {
      setPersona(profile.preferredPersona);
      setVoiceGender(profile.preferredVoice);
      setVoiceSpeed(profile.voiceSpeed);
      setExplainLanguage(profile.explainLanguage);
      setLevel(profile.learningLevel);
    }
  }, [profile]);

  useEffect(() => {
    if (initialScenarioId) {
      setSelectedScenarioId(initialScenarioId);
      onClearInitialScenario?.();
    }
  }, [initialScenarioId, onClearInitialScenario]);

  useEffect(() => {
    if (initialPracticePhrase) {
      setInputText(initialPracticePhrase);
      setSessionActive(true);
      onClearInitialPracticePhrase?.();
    }
  }, [initialPracticePhrase, onClearInitialPracticePhrase]);

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages, thinking]);

  useEffect(() => {
    return () => {
      activeAudioRef.current?.pause();
      captureRef.current?.abort();
    };
  }, []);

  const stopAudio = () => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  const speakText = async (text: string, instantOverride?: boolean) => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    unlockBrowserAudio();
    try {
      await playTutorAudio({
        text,
        voiceGender,
        persona,
        speed: voiceSpeed,
        preferInstantVoice: instantOverride ?? speedMode === 'FAST',
        onStart: () => setSpeaking(true),
        onEnd: () => setSpeaking(false),
        onAudioCreated: (a) => {
          activeAudioRef.current = a;
        },
      });
    } catch (err) {
      setSpeaking(false);
      onToast(err instanceof Error ? err.message : 'Unable to play AI voice.');
    }
  };

  const startConversation = async () => {
    unlockBrowserAudio();
    if (selectedScenario.premiumOnly && profile?.planTier !== 'PREMIUM') {
      onToast('This scenario requires SpeakMate Premium.');
      onOpenUpgrade();
      return;
    }
    const starter: TutorTurnMessage = {
      id: `msg_${Date.now()}`,
      role: 'assistant',
      text: selectedScenario.starterPrompt,
      suggestedReplies: [
        'Hello! I am excited to practice.',
        'Could you repeat that more slowly?',
      ],
      timestampMs: Date.now(),
    };
    setMessages([starter]);
    setSessionStartedAt(Date.now());
    setSessionActive(true);
    if (autoSpeak) {
      void speakText(starter.text);
    }
  };

  const endConversation = async () => {
    stopAudio();
    if (recording && captureRef.current) {
      captureRef.current.abort();
      captureRef.current = null;
      setRecording(false);
    }
    setSessionActive(false);
    if (messages.length >= 2) {
      recordDailyPracticeCompleted(`Practiced ${selectedScenario.title} with AI Coach`);
    }
    if (messages.length >= 2 && user && user.emailVerified) {
      const elapsedMin = Math.max(1, Math.round((Date.now() - sessionStartedAt) / 60000));
      const lastTurn = messages[messages.length - 1]?.text || selectedScenario.title;
      await recordSpeakingSession(selectedScenario.title, persona, messages.length, elapsedMin, lastTurn);
      onToast('Conversation saved to your Progress & XP (+25 XP).');
    }
  };

  const sendTurn = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || thinking) return;

    unlockBrowserAudio();
    if (!sessionActive) {
      setSessionStartedAt(Date.now());
      setSessionActive(true);
    }

    const now = Date.now();
    const userMsg: TutorTurnMessage = {
      id: `usr_${now}`,
      role: 'user',
      text: clean,
      timestampMs: now,
    };
    const streamMsgId = `ai_${now + 1}`;
    const placeholderAssistant: TutorTurnMessage = {
      id: streamMsgId,
      role: 'assistant',
      text: '',
      timestampMs: now + 1,
    };

    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, placeholderAssistant]);
    setInputText('');
    setAiError(null);
    setLastPromptRetry(clean);
    setThinking(true);

    try {
      const ai = await streamAiTutor({
        message: clean,
        history: nextHistory,
        level,
        explainLanguage,
        persona,
        scenario: selectedScenario.title,
        speedMode,
        knowledgeMode,
        onPartialReply: (partialText) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === streamMsgId ? {...m, text: partialText} : m)),
          );
        },
      });

      setMessages((prev) =>
        prev.map((m) =>
          m.id === streamMsgId
            ? {
                ...m,
                text: ai.reply,
                hasMistake: ai.hasMistake,
                correctedSentence: ai.correctedSentence,
                grammarExplanation: ai.grammarExplanation,
                naturalAlternative: ai.naturalAlternative,
                idiomTip: ai.idiomTip,
                pronunciationTip: ai.pronunciationTip,
                suggestedReplies: ai.suggestedReplies,
              }
            : m,
        ),
      );
      setThinking(false);
      setLastPromptRetry(null);
      recordDailyPracticeCompleted(`Practiced ${selectedScenario.title} with AI Tutor`);

      if (ai.hasMistake && ai.correctedSentence) {
        addMistakeToVault(user?.uid, {
          original: clean,
          corrected: ai.correctedSentence,
          explanation: ai.grammarExplanation || ai.naturalAlternative || 'Practice repeating the natural version aloud.',
          source: 'TUTOR',
        });
      }

      if (autoSpeak) {
        const spokenParts = [ai.reply];
        if (ai.hasMistake && ai.correctedSentence) {
          spokenParts.push(`You can say: ${ai.correctedSentence}`);
        }
        void speakText(spokenParts.join(' '));
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'AI Tutor could not respond.';
      setMessages((prev) => prev.filter((m) => m.id !== streamMsgId || m.text.trim().length > 0));
      setAiError(errMsg);
      onToast(errMsg);
    } finally {
      setThinking(false);
    }
  };

  const toggleRecording = async () => {
    setMicError(null);
    unlockBrowserAudio();
    if (recording && captureRef.current) {
      setRecording(false);
      setThinking(true);
      try {
        const captured = await captureRef.current.stop();
        captureRef.current = null;

        const audioBase64 = captured.blob.size >= 300 ? await blobToBase64(captured.blob) : '';
        const fallbackText = captured.browserTranscript?.trim() || '';

        if (!audioBase64 && !fallbackText) {
          const msg = 'No clear speech was heard. Tap Speak, wait 1 second, speak clearly, then tap Stop & Send.';
          setMicError(msg);
          onToast(msg);
          setThinking(false);
          return;
        }

        if (!sessionActive) {
          setSessionStartedAt(Date.now());
          setSessionActive(true);
        }

        const ai = await askAiVoiceTurn({
          audioBase64: audioBase64 || undefined,
          mimeType: captured.mimeType,
          fallbackText: fallbackText || undefined,
          history: messages,
          level,
          explainLanguage,
          persona,
          scenario: selectedScenario.title,
          speedMode,
          knowledgeMode,
        });

        const heard = (ai.transcript || fallbackText).trim();
        if (!heard) {
          const msg = 'No clear speech was heard. Tap Speak, wait 1 second, speak clearly, then tap Stop & Send.';
          setMicError(msg);
          onToast(msg);
          setThinking(false);
          return;
        }

        const now = Date.now();
        const userMsg: TutorTurnMessage = {
          id: `usr_${now}`,
          role: 'user',
          text: heard,
          timestampMs: now,
        };
        const assistantMsg: TutorTurnMessage = {
          id: `ai_${now + 1}`,
          role: 'assistant',
          text: ai.reply,
          hasMistake: ai.hasMistake,
          correctedSentence: ai.correctedSentence,
          grammarExplanation: ai.grammarExplanation,
          naturalAlternative: ai.naturalAlternative,
          idiomTip: ai.idiomTip,
          pronunciationTip: ai.pronunciationTip,
          suggestedReplies: ai.suggestedReplies,
          timestampMs: now + 1,
        };
        setMessages((prev) => [...prev, userMsg, assistantMsg]);
        setThinking(false);
        recordDailyPracticeCompleted(`Spoke with AI Tutor (${selectedScenario.title})`);

        if (ai.hasMistake && ai.correctedSentence) {
          addMistakeToVault(user?.uid, {
            original: heard,
            corrected: ai.correctedSentence,
            explanation: ai.grammarExplanation || ai.naturalAlternative || 'Repeat aloud cleanly.',
            source: 'TUTOR',
          });
        }

        if (autoSpeak) {
          const spokenParts = [ai.reply];
          if (ai.hasMistake && ai.correctedSentence) {
            spokenParts.push(`You can say: ${ai.correctedSentence}`);
          }
          void speakText(spokenParts.join(' '));
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Voice conversation failed.';
        setAiError(msg);
        onToast(msg);
        setThinking(false);
      }
      return;
    }

    stopAudio();
    setAiError(null);
    try {
      const session = new SpeechCaptureSession();
      await session.start();
      captureRef.current = session;
      setMicPermission('GRANTED');
      setRecording(true);
    } catch (err) {
      setMicPermission('DENIED');
      const msg = formatMicError(err);
      setMicError(msg);
      onToast(msg);
    }
  };

  return (
    <div className="grid lg:grid-cols-[320px_1fr] gap-5 items-start">
      {/* Left Coach & Controls Panel */}
      <aside className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        {/* Coach Portrait + Status */}
        <div className="flex items-center gap-3.5">
          <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 border border-slate-300 dark:border-slate-700">
            {!coachImgError ? (
              <img
                src={voiceGender === 'FEMALE' ? femaleCoachImg : maleCoachImg}
                alt={voiceGender === 'FEMALE' ? 'Female AI English Coach' : 'Male AI English Coach'}
                referrerPolicy="no-referrer"
                onError={() => setCoachImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-teal-500">
                <Sparkles className="w-6 h-6" />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-slate-900 dark:text-white truncate">
              {voiceGender === 'FEMALE' ? 'Maya AI' : 'Arjun AI'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {PERSONAS.find((p) => p.id === persona)?.title} · {level}
            </div>
            <div className="mt-1.5 flex items-center gap-1 h-4">
              {speaking || recording ? (
                <>
                  <span className={`w-1 h-3 rounded-full mic-bar-animate ${recording ? 'bg-rose-500' : 'bg-teal-500'}`} />
                  <span className={`w-1 h-4 rounded-full mic-bar-animate ${recording ? 'bg-rose-500' : 'bg-teal-500'}`} style={{animationDelay: '120ms'}} />
                  <span className={`w-1 h-2.5 rounded-full mic-bar-animate ${recording ? 'bg-rose-500' : 'bg-teal-500'}`} style={{animationDelay: '240ms'}} />
                  <span className="text-[11px] font-medium ml-1 text-slate-600 dark:text-slate-300">
                    {recording ? 'Listening...' : 'Speaking...'}
                  </span>
                </>
              ) : (
                <span className="text-[11px] text-slate-400">
                  {thinking ? 'Thinking...' : sessionActive ? 'Session active' : 'Ready to start'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Reply Speed & Specialist Knowledge Brain */}
        <div className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Reply Speed &amp; Knowledge Mode
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSpeedMode('FAST')}
              className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-left cursor-pointer transition-colors ${
                speedMode === 'FAST'
                  ? 'border-teal-500 bg-teal-500/10 text-teal-800 dark:text-teal-200'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <div className="text-xs font-semibold flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-amber-500" /> Fast Reply
              </div>
              <div className="text-[10px] opacity-80">Live streaming &lt;1s</div>
            </button>
            <button
              type="button"
              onClick={() => setSpeedMode('DEEP')}
              className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-left cursor-pointer transition-colors ${
                speedMode === 'DEEP'
                  ? 'border-indigo-500 bg-indigo-500/10 text-indigo-800 dark:text-indigo-200'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <div className="text-xs font-semibold flex items-center gap-1">
                <Brain className="w-3.5 h-3.5 text-indigo-500" /> Deep Coach
              </div>
              <div className="text-[10px] opacity-80">Rich nuance &amp; neural voice</div>
            </button>
          </div>

          <select
            value={knowledgeMode}
            onChange={(e) => setKnowledgeMode(e.target.value as TutorKnowledgeMode)}
            aria-label="Choose AI specialist knowledge mode"
            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100"
          >
            {KNOWLEDGE_MODES.map((km) => (
              <option key={km.id} value={km.id}>
                {km.label} — {km.desc}
              </option>
            ))}
          </select>
        </div>

        {/* Persona Selection */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Teacher Personality
          </div>
          <div className="space-y-1.5">
            {PERSONAS.map((p) => {
              const active = persona === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPersona(p.id);
                    if (user?.emailVerified) void updateProfileFields({preferredPersona: p.id});
                  }}
                  className={`w-full px-3 py-2 rounded-xl border text-left cursor-pointer transition-colors ${
                    active
                      ? 'border-teal-500 bg-teal-500/10 text-teal-900 dark:text-teal-100'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="text-xs font-semibold">{p.title}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{p.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Voice Gender + Speed */}
        <div className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Voice & Speed
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['FEMALE', 'MALE'] as VoiceGender[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setVoiceGender(g);
                  setCoachImgError(false);
                  if (user?.emailVerified) void updateProfileFields({preferredVoice: g});
                }}
                className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  voiceGender === g
                    ? 'border-teal-500 bg-teal-500/10 text-teal-700 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {g === 'FEMALE' ? 'Female Voice' : 'Male Voice'}
              </button>
            ))}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>Speed</span>
              <span className="font-mono tabular-nums font-semibold">{voiceSpeed.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.5}
              step={0.05}
              value={voiceSpeed}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVoiceSpeed(v);
                if (user?.emailVerified) void updateProfileFields({voiceSpeed: v});
              }}
              className="w-full accent-teal-600 cursor-pointer"
            />
          </div>
        </div>

        {/* Explanation Language (14 Trained Languages) */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Tutor &amp; Explanation Language
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {QUICK_LANGUAGES.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => {
                  setExplainLanguage(l.id);
                  if (user?.emailVerified) void updateProfileFields({explainLanguage: l.id});
                }}
                className={`min-h-[38px] rounded-xl border text-xs font-semibold cursor-pointer ${
                  explainLanguage === l.id
                    ? 'border-teal-500 bg-teal-500/10 text-teal-700 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <select
            value={explainLanguage}
            onChange={(e) => {
              const nextLang = e.target.value as ExplainLanguage;
              setExplainLanguage(nextLang);
              if (user?.emailVerified) void updateProfileFields({explainLanguage: nextLang});
            }}
            aria-label="Choose tutor explanation language"
            className="w-full min-h-[38px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nativeLabel}
              </option>
            ))}
          </select>
        </div>

        {/* Scenario Selector */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Topic / Scenario
          </div>
          <select
            value={selectedScenarioId}
            onChange={(e) => setSelectedScenarioId(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100"
          >
            {CONVERSATION_SCENARIOS.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.title} {sc.premiumOnly && profile?.planTier !== 'PREMIUM' ? '(Premium)' : ''}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {explainLanguage === 'BENGALI'
              ? selectedScenario.bengaliCue
              : explainLanguage === 'HINDI'
                ? selectedScenario.hindiCue
                : selectedScenario.description}
          </p>
        </div>

        {/* Recent Saved Sessions */}
        {conversations.length > 0 && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Recent History
            </div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {conversations.slice(0, 4).map((c) => (
                <div
                  key={c.sessionId}
                  className="text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5"
                >
                  <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">{c.scenario}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {c.durationMinutes}m · {c.messageCount} turns · {c.lastTurnPreview}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>

      {/* Main Voice & Chat Stage */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col min-h-[600px] overflow-hidden">
        {/* Session Header Bar */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <span>{selectedScenario.category}</span>
              <span>·</span>
              <span>{selectedScenario.title}</span>
              {selectedScenario.premiumOnly && profile?.planTier !== 'PREMIUM' && (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                  <Lock className="w-3 h-3" /> Premium
                </span>
              )}
            </div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Live AI Voice Conversation
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                unlockBrowserAudio();
                if (autoSpeak) {
                  stopAudio();
                  setAutoSpeak(false);
                  onToast('AI voice muted.');
                } else {
                  setAutoSpeak(true);
                  const lastAi = [...messages].reverse().find((m) => m.role === 'assistant');
                  void speakText(lastAi?.text || 'AI voice is now on.');
                }
              }}
              className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                autoSpeak
                  ? 'border-teal-500/50 bg-teal-500/10 text-teal-700 dark:text-teal-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
              title="Toggle automatic AI voice playback"
            >
              {autoSpeak ? <Volume2 className="w-4 h-4 text-teal-500" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
              {autoSpeak ? 'Voice On' : 'Muted'}
            </button>

            {!sessionActive ? (
              <button
                type="button"
                onClick={startConversation}
                className="min-h-[40px] px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                Start Conversation
              </button>
            ) : (
              <button
                type="button"
                onClick={endConversation}
                className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                End & Save
              </button>
            )}
          </div>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[500px]">
          {messages.length === 0 ? (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <Mic className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Press "Start Conversation" or Speak Below
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Speak in English, বাংলা, Banglish, हिन्दी, Hinglish, or any of 14 languages. SpeakMate AI replies fast with natural speech and explains everything in {getLanguageMeta(explainLanguage).nativeLabel}.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={startConversation}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer"
                >
                  Begin "{selectedScenario.title}"
                </button>
                {onOpenNativeBridge && (
                  <button
                    type="button"
                    onClick={onOpenNativeBridge}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-semibold cursor-pointer"
                  >
                    Say in Your Language → English
                  </button>
                )}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} space-y-2`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-teal-600 text-white rounded-br-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                  }`}
                >
                  <p>{msg.text || (thinking ? 'Typing fast...' : '')}</p>
                  {msg.role === 'assistant' && msg.text && (
                    <button
                      type="button"
                      onClick={() => speakText(msg.text, false)}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Replay HD Voice
                    </button>
                  )}
                </div>

                {/* Inline Grammar, Idiom & Pronunciation Coaching Card */}
                {msg.role === 'assistant' &&
                  ((msg.hasMistake && msg.correctedSentence) || msg.idiomTip || msg.pronunciationTip) && (
                    <div
                      className={`max-w-[85%] rounded-2xl border p-3.5 text-xs space-y-1.5 ${
                        msg.hasMistake && msg.correctedSentence
                          ? 'border-amber-500/35 bg-amber-500/10'
                          : 'border-teal-500/30 bg-teal-500/10'
                      }`}
                    >
                      {msg.hasMistake && msg.correctedSentence && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>Say in English: "{msg.correctedSentence}"</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => speakText(msg.correctedSentence || '', false)}
                            className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-900 dark:text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Volume2 className="w-3 h-3" /> Hear
                          </button>
                        </div>
                      )}
                      {msg.grammarExplanation && (
                        <p className="text-slate-700 dark:text-slate-200">{msg.grammarExplanation}</p>
                      )}
                      {msg.naturalAlternative && (
                        <p className="text-slate-600 dark:text-slate-300">
                          <span className="font-semibold">Natural phrasing:</span> {msg.naturalAlternative}
                        </p>
                      )}
                      {msg.idiomTip && (
                        <p className="text-indigo-800 dark:text-indigo-300">
                          <span className="font-semibold">Pro Idiom / Phrase:</span> {msg.idiomTip}
                        </p>
                      )}
                      {msg.pronunciationTip && (
                        <p className="text-teal-800 dark:text-teal-300">
                          <span className="font-semibold">Pronunciation Focus:</span> {msg.pronunciationTip}
                        </p>
                      )}
                      {msg.hasMistake && msg.correctedSentence && (
                        <div className="pt-1 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <BookMarked className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                          <span>Saved to Mistake Vault for quick audio review</span>
                        </div>
                      )}
                    </div>
                  )}

                {/* Clickable Suggested Replies */}
                {msg.role === 'assistant' && msg.suggestedReplies && msg.suggestedReplies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 max-w-[90%]">
                    {msg.suggestedReplies.map((sr, i) => (
                      <button
                        key={i}
                        type="button"
                        disabled={thinking}
                        onClick={() => sendTurn(sr)}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-teal-500 text-xs text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                      >
                        "{sr}"
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}

          {thinking && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Sparkles className="w-3.5 h-3.5 text-teal-500" />
              SpeakMate AI is coaching...
            </div>
          )}
          <div ref={scrollBottomRef} />
        </div>

        {/* Input & Microphone Bar */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2">
          {aiError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-1.5 min-w-0 flex-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span className="leading-snug">{aiError}</span>
              </div>
              {lastPromptRetry && !thinking && (
                <button
                  type="button"
                  onClick={() => void sendTurn(lastPromptRetry)}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3 h-3" /> Retry
                </button>
              )}
            </div>
          )}
          {(micPermission === 'DENIED' || micError) && (
            <div className="text-xs text-rose-600 dark:text-rose-400 flex items-start gap-1.5">
              <MicOff className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span className="leading-snug">
                {micError ||
                  'Microphone access is blocked. Allow microphone permission in your browser/app settings to use voice mode, or type below.'}
              </span>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendTurn(inputText);
            }}
            className="flex items-center gap-2 w-full"
          >
            <button
              type="button"
              onClick={toggleRecording}
              disabled={thinking}
              className={`min-h-[46px] px-3 sm:px-4 rounded-xl font-semibold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
                recording
                  ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-500/25'
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white'
              }`}
            >
              {recording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{recording ? 'Stop' : 'Speak'}</span>
            </button>

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Type in English, বাংলা, Banglish, हिन्दी, Hinglish..."
              className="flex-1 min-w-0 w-full min-h-[46px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
            />

            <button
              type="submit"
              disabled={!inputText.trim() || thinking}
              aria-label="Send message"
              className="min-h-[46px] px-3.5 sm:px-4 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-45 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
