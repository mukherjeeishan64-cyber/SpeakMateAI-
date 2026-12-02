class SpeakMateProfile {
  final String userId;
  final String displayName;
  final String learningLevel; // BEGINNER, ELEMENTARY, INTERMEDIATE, ADVANCED
  final String explainLanguage; // ENGLISH, BENGALI, HINDI
  final String preferredPersona; // FRIENDLY, PROFESSIONAL, PARTNER
  final String preferredVoice; // FEMALE, MALE
  final double voiceSpeed;
  final String themeMode; // DARK, LIGHT
  final int xpPoints;
  final int streakDays;
  final int lessonsCompletedCount;
  final int wordsLearnedCount;
  final int speakingMinutes;
  final int weeklyGoalMinutes;
  final List<String> completedLessonIds;
  final List<String> favoriteWords;
  final String planTier; // FREE, PREMIUM

  const SpeakMateProfile({
    required this.userId,
    required this.displayName,
    this.learningLevel = 'BEGINNER',
    this.explainLanguage = 'ENGLISH',
    this.preferredPersona = 'FRIENDLY',
    this.preferredVoice = 'FEMALE',
    this.voiceSpeed = 1.0,
    this.themeMode = 'DARK',
    this.xpPoints = 20,
    this.streakDays = 1,
    this.lessonsCompletedCount = 0,
    this.wordsLearnedCount = 0,
    this.speakingMinutes = 0,
    this.weeklyGoalMinutes = 60,
    this.completedLessonIds = const [],
    this.favoriteWords = const [],
    this.planTier = 'FREE',
  });

  factory SpeakMateProfile.fromMap(Map<String, dynamic> map, String uid) {
    return SpeakMateProfile(
      userId: (map['userId'] ?? uid).toString(),
      displayName: (map['displayName'] ?? 'Learner').toString(),
      learningLevel: (map['learningLevel'] ?? 'BEGINNER').toString(),
      explainLanguage: (map['explainLanguage'] ?? 'ENGLISH').toString(),
      preferredPersona: (map['preferredPersona'] ?? 'FRIENDLY').toString(),
      preferredVoice: (map['preferredVoice'] ?? 'FEMALE').toString(),
      voiceSpeed: (map['voiceSpeed'] is num) ? (map['voiceSpeed'] as num).toDouble() : 1.0,
      themeMode: (map['themeMode'] ?? 'DARK').toString(),
      xpPoints: (map['xpPoints'] as int?) ?? 0,
      streakDays: (map['streakDays'] as int?) ?? 1,
      lessonsCompletedCount: (map['lessonsCompletedCount'] as int?) ?? 0,
      wordsLearnedCount: (map['wordsLearnedCount'] as int?) ?? 0,
      speakingMinutes: (map['speakingMinutes'] as int?) ?? 0,
      weeklyGoalMinutes: (map['weeklyGoalMinutes'] as int?) ?? 60,
      completedLessonIds: List<String>.from(map['completedLessonIds'] ?? const []),
      favoriteWords: List<String>.from(map['favoriteWords'] ?? const []),
      planTier: (map['planTier'] ?? 'FREE').toString(),
    );
  }
}

class TutorMessage {
  final String role; // 'user' | 'assistant'
  final String text;
  final bool hasMistake;
  final String correctedSentence;
  final String grammarExplanation;
  final String naturalAlternative;
  final List<String> suggestedReplies;

  const TutorMessage({
    required this.role,
    required this.text,
    this.hasMistake = false,
    this.correctedSentence = '',
    this.grammarExplanation = '',
    this.naturalAlternative = '',
    this.suggestedReplies = const [],
  });
}

class GrammarReport {
  final String originalSentence;
  final String correctedSentence;
  final bool isCorrect;
  final String explanation;
  final String grammarRule;
  final List<String> naturalAlternatives;

  const GrammarReport({
    required this.originalSentence,
    required this.correctedSentence,
    required this.isCorrect,
    required this.explanation,
    required this.grammarRule,
    required this.naturalAlternatives,
  });

  factory GrammarReport.fromJson(Map<String, dynamic> json) {
    return GrammarReport(
      originalSentence: (json['originalSentence'] ?? '').toString(),
      correctedSentence: (json['correctedSentence'] ?? '').toString(),
      isCorrect: json['isCorrect'] == true,
      explanation: (json['explanation'] ?? '').toString(),
      grammarRule: (json['grammarRule'] ?? '').toString(),
      naturalAlternatives: List<String>.from(json['naturalAlternatives'] ?? const []),
    );
  }
}
