export type LearningLevel = 'BEGINNER' | 'ELEMENTARY' | 'INTERMEDIATE' | 'ADVANCED';
export type ExplainLanguage =
  | 'ENGLISH'
  | 'BENGALI'
  | 'HINDI'
  | 'URDU'
  | 'MARATHI'
  | 'TAMIL'
  | 'TELUGU'
  | 'GUJARATI'
  | 'PUNJABI'
  | 'NEPALI'
  | 'ARABIC'
  | 'INDONESIAN'
  | 'SPANISH'
  | 'FRENCH';
export type TutorPersona = 'FRIENDLY' | 'PROFESSIONAL' | 'PARTNER';
export type VoiceGender = 'FEMALE' | 'MALE';
export type ThemeMode = 'DARK' | 'LIGHT';
export type PlanTier = 'FREE' | 'PREMIUM';
export type AccountStatus = 'ACTIVE' | 'BANNED';
export type AppTab = 'HOME' | 'TUTOR' | 'PRACTICE' | 'PROGRESS' | 'PROFILE';
export type PracticeModule =
  | 'NATIVE_BRIDGE'
  | 'FLUENCY_XRAY'
  | 'MISTAKE_VAULT'
  | 'COURSES'
  | 'GRAMMAR'
  | 'PRONUNCIATION'
  | 'SCENARIOS'
  | 'VOCABULARY'
  | 'QUIZZES';

export type TutorSpeedMode = 'FAST' | 'DEEP';

export type TutorKnowledgeMode =
  | 'GENERAL_FLUENCY'
  | 'GRAMMAR_SURGEON'
  | 'INTERVIEW_CAREER'
  | 'IELTS_EXAMINER'
  | 'IDIOMS_NATIVE'
  | 'OFFICE_EMAIL_PRO';

export interface NativeBridgeWordPair {
  english: string;
  nativeMeaning: string;
}

export interface NativeBridgeResponse {
  detectedLanguage: string;
  naturalEnglish: string;
  simpleEnglish: string;
  pronunciationGuide: string;
  nativeExplanation: string;
  wordByWord: NativeBridgeWordPair[];
  followUpQuestion: string;
}

export interface FluencyUpgradePair {
  basicPhrase: string;
  upgradedPhrase: string;
  reason: string;
}

export interface FluencyXrayResponse {
  transcript: string;
  wordCount: number;
  durationSec: number;
  wpm: number;
  cefrBand: string;
  fillerWordsFound: string[];
  grammarAccuracyNote: string;
  improvedVersion: string;
  nativeSummaryTip: string;
  wordUpgrades: FluencyUpgradePair[];
}

export interface MistakeVaultItem {
  id: string;
  original: string;
  corrected: string;
  explanation: string;
  source: 'TUTOR' | 'GRAMMAR' | 'QUIZ';
  mastered: boolean;
  createdAtMs: number;
}

export type LearningGoal = 'CAREER' | 'DAILY_SPEAKING' | 'SOCIAL_TRAVEL' | 'EXAMS_ACADEMIC';
export type SpeakingChallenge = 'CONFIDENCE' | 'GRAMMAR' | 'VOCABULARY' | 'PRONUNCIATION';

export interface UserProfile {
  userId: string;
  playerUid?: string;
  displayName: string;
  learningLevel: LearningLevel;
  explainLanguage: ExplainLanguage;
  preferredPersona: TutorPersona;
  preferredVoice: VoiceGender;
  voiceSpeed: number;
  themeMode: ThemeMode;
  xpPoints: number;
  streakDays: number;
  lessonsCompletedCount: number;
  wordsLearnedCount: number;
  speakingMinutes: number;
  weeklyGoalMinutes: number;
  completedLessonIds: string[];
  favoriteWords: string[];
  earnedBadges: string[];
  planTier: PlanTier;
  accountStatus?: AccountStatus;
  banReason?: string;
  reminderEnabled?: boolean;
  reminderTime?: string;
  reminderDays?: number[];
  reminderMessage?: string;
  learningGoal?: LearningGoal;
  speakingChallenge?: SpeakingChallenge;
  onboardingCompleted?: boolean;
}

export interface QuizQuestion {
  id: string;
  level: LearningLevel;
  category: 'GRAMMAR_MCQ' | 'FILL_BLANK' | 'TRANSLATION' | 'VOCABULARY';
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  bengaliHint?: string;
  hindiHint?: string;
}

export interface LessonItem {
  id: string;
  level: LearningLevel;
  title: string;
  objective: string;
  explanation: string;
  bengaliNote: string;
  hindiNote: string;
  examples: {en: string; bn: string; hi: string}[];
  exercisePrompt: string;
  quiz: QuizQuestion[];
  isCustom?: boolean;
}

export interface VocabItem {
  id: string;
  word: string;
  phonetic: string;
  partOfSpeech: string;
  definition: string;
  bengaliMeaning: string;
  hindiMeaning: string;
  examples: string[];
  synonyms: string[];
  antonyms: string[];
  level: LearningLevel;
}

export interface ScenarioItem {
  id: string;
  title: string;
  category: string;
  description: string;
  starterPrompt: string;
  bengaliCue: string;
  hindiCue: string;
  premiumOnly?: boolean;
}

export interface TutorTurnMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  correctedSentence?: string;
  grammarExplanation?: string;
  naturalAlternative?: string;
  idiomTip?: string;
  pronunciationTip?: string;
  hasMistake?: boolean;
  suggestedReplies?: string[];
  timestampMs: number;
}

export interface GrammarCheckResponse {
  originalSentence: string;
  correctedSentence: string;
  isCorrect: boolean;
  explanation: string;
  grammarRule: string;
  naturalAlternatives: string[];
  additionalExamples: string[];
}

export interface PronunciationFeedbackResponse {
  targetText: string;
  recognizedText: string;
  matchedWordCount: number;
  totalWordCount: number;
  wordBreakdown: {word: string; matched: boolean}[];
  coachingTip: string;
  phoneticFocus: string;
}

export interface SubscriptionRequestDoc {
  reqId: string;
  userId: string;
  planRequested: 'PREMIUM';
  paymentReference: string;
  status: 'PENDING_VERIFICATION' | 'APPROVED' | 'REJECTED';
}

export interface AnnouncementDoc {
  noteId: string;
  title: string;
  body: string;
  active: boolean;
}

export interface ConversationSummaryDoc {
  sessionId: string;
  userId: string;
  scenario: string;
  persona: TutorPersona;
  messageCount: number;
  durationMinutes: number;
  lastTurnPreview: string;
}

export interface LessonProgressDoc {
  lessonId: string;
  userId: string;
  level: LearningLevel;
  completed: boolean;
  quizScore: number;
  totalQuestions: number;
}

export interface QuizAttemptDoc {
  attemptId: string;
  userId: string;
  quizTitle: string;
  category: string;
  score: number;
  totalQuestions: number;
  xpEarned: number;
}

export type NotificationCategory =
  | 'DAILY_PRACTICE'
  | 'STREAK_SAVER'
  | 'MISTAKE_REVIEW'
  | 'WORD_OF_DAY'
  | 'ANNOUNCEMENT'
  | 'ACHIEVEMENT';

export interface NotificationActionTarget {
  tab: AppTab;
  practiceModule?: PracticeModule;
  label: string;
}

export interface AppNotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  createdAtMs: number;
  read: boolean;
  action?: NotificationActionTarget;
}

