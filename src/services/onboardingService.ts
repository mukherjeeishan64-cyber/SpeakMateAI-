import {ALL_EXPLAIN_LANGUAGES} from '../shared/languages.ts';
import {
  ExplainLanguage,
  LearningGoal,
  LearningLevel,
  PracticeModule,
  SpeakingChallenge,
  TutorPersona,
  VoiceGender,
} from '../shared/speakmateTypes.ts';

export interface LocalOnboardingState {
  completed: boolean;
  displayName: string;
  explainLanguage: ExplainLanguage;
  learningGoal: LearningGoal;
  learningLevel: LearningLevel;
  speakingChallenge: SpeakingChallenge;
  dailyMinutes: number;
  preferredVoice: VoiceGender;
  preferredPersona: TutorPersona;
  reminderTime: string;
  reminderEnabled: boolean;
}

const ONBOARDING_STORAGE_KEY = 'speakmate_onboarding_v1';
const ONBOARDING_EVENT = 'speakmate:onboarding-changed';

export const DEFAULT_ONBOARDING_STATE: LocalOnboardingState = {
  completed: false,
  displayName: '',
  explainLanguage: 'BENGALI',
  learningGoal: 'DAILY_SPEAKING',
  learningLevel: 'BEGINNER',
  speakingChallenge: 'CONFIDENCE',
  dailyMinutes: 10,
  preferredVoice: 'FEMALE',
  preferredPersona: 'FRIENDLY',
  reminderTime: '19:00',
  reminderEnabled: true,
};

export function getLocalOnboardingState(): LocalOnboardingState {
  if (typeof window === 'undefined') return {...DEFAULT_ONBOARDING_STATE};
  try {
    const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return {...DEFAULT_ONBOARDING_STATE};
    const parsed = JSON.parse(raw) as Partial<LocalOnboardingState>;
    return {
      completed: Boolean(parsed.completed),
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName.slice(0, 40) : '',
      explainLanguage: ALL_EXPLAIN_LANGUAGES.includes(parsed.explainLanguage as ExplainLanguage)
        ? (parsed.explainLanguage as ExplainLanguage)
        : DEFAULT_ONBOARDING_STATE.explainLanguage,
      learningGoal:
        parsed.learningGoal === 'CAREER' ||
        parsed.learningGoal === 'DAILY_SPEAKING' ||
        parsed.learningGoal === 'SOCIAL_TRAVEL' ||
        parsed.learningGoal === 'EXAMS_ACADEMIC'
          ? parsed.learningGoal
          : DEFAULT_ONBOARDING_STATE.learningGoal,
      learningLevel:
        parsed.learningLevel === 'BEGINNER' ||
        parsed.learningLevel === 'ELEMENTARY' ||
        parsed.learningLevel === 'INTERMEDIATE' ||
        parsed.learningLevel === 'ADVANCED'
          ? parsed.learningLevel
          : DEFAULT_ONBOARDING_STATE.learningLevel,
      speakingChallenge:
        parsed.speakingChallenge === 'CONFIDENCE' ||
        parsed.speakingChallenge === 'GRAMMAR' ||
        parsed.speakingChallenge === 'VOCABULARY' ||
        parsed.speakingChallenge === 'PRONUNCIATION'
          ? parsed.speakingChallenge
          : DEFAULT_ONBOARDING_STATE.speakingChallenge,
      dailyMinutes:
        typeof parsed.dailyMinutes === 'number' && parsed.dailyMinutes >= 5 && parsed.dailyMinutes <= 60
          ? parsed.dailyMinutes
          : DEFAULT_ONBOARDING_STATE.dailyMinutes,
      preferredVoice: parsed.preferredVoice === 'MALE' ? 'MALE' : 'FEMALE',
      preferredPersona:
        parsed.preferredPersona === 'PROFESSIONAL' ||
        parsed.preferredPersona === 'PARTNER' ||
        parsed.preferredPersona === 'FRIENDLY'
          ? parsed.preferredPersona
          : DEFAULT_ONBOARDING_STATE.preferredPersona,
      reminderTime:
        typeof parsed.reminderTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(parsed.reminderTime)
          ? parsed.reminderTime
          : DEFAULT_ONBOARDING_STATE.reminderTime,
      reminderEnabled:
        parsed.reminderEnabled !== undefined ? Boolean(parsed.reminderEnabled) : true,
    };
  } catch {
    return {...DEFAULT_ONBOARDING_STATE};
  }
}

export function saveLocalOnboardingState(patch: Partial<LocalOnboardingState>): LocalOnboardingState {
  const current = getLocalOnboardingState();
  const next: LocalOnboardingState = {
    ...current,
    ...patch,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(ONBOARDING_EVENT, {detail: next}));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function subscribeLocalOnboardingState(
  listener: (state: LocalOnboardingState) => void,
): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = (e: Event) => {
    listener((e as CustomEvent<LocalOnboardingState>).detail ?? getLocalOnboardingState());
  };
  window.addEventListener(ONBOARDING_EVENT, handler);
  return () => window.removeEventListener(ONBOARDING_EVENT, handler);
}

export function getRecommendedScenarioForGoal(goal: LearningGoal): {
  scenarioId: string;
  scenarioTitle: string;
  recommendedPersona: TutorPersona;
} {
  switch (goal) {
    case 'CAREER':
      return {
        scenarioId: 'sc_interview',
        scenarioTitle: 'Job Interview & Office English',
        recommendedPersona: 'PROFESSIONAL',
      };
    case 'SOCIAL_TRAVEL':
      return {
        scenarioId: 'sc_new_people',
        scenarioTitle: 'Meeting New People & Travel',
        recommendedPersona: 'PARTNER',
      };
    case 'EXAMS_ACADEMIC':
      return {
        scenarioId: 'sc_school',
        scenarioTitle: 'School, College & Presentations',
        recommendedPersona: 'FRIENDLY',
      };
    case 'DAILY_SPEAKING':
    default:
      return {
        scenarioId: 'sc_daily',
        scenarioTitle: 'Everyday English Conversation',
        recommendedPersona: 'FRIENDLY',
      };
  }
}

export function getRecommendedModuleForChallenge(challenge: SpeakingChallenge): {
  module: PracticeModule;
  label: string;
} {
  switch (challenge) {
    case 'GRAMMAR':
      return {module: 'GRAMMAR', label: 'Grammar & Sentence Builder'};
    case 'VOCABULARY':
      return {module: 'VOCABULARY', label: 'Daily Word Stock Builder'};
    case 'PRONUNCIATION':
      return {module: 'PRONUNCIATION', label: 'Pronunciation & Accent Coach'};
    case 'CONFIDENCE':
    default:
      return {module: 'SCENARIOS', label: 'Real-Life Speaking Roleplays'};
  }
}
