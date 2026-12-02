import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import '../models/speakmate_models.dart';

class FirebaseSpeakMateService {
  final FirebaseAuth _auth = FirebaseAuth.instance;
  final FirebaseFirestore _db = FirebaseFirestore.instance;

  User? get currentUser => _auth.currentUser;

  Future<void> signInEmail(String email, String password) async {
    await _auth.signInWithEmailAndPassword(email: email.trim(), password: password);
  }

  Future<void> registerEmail(String name, String email, String password) async {
    final cred = await _auth.createUserWithEmailAndPassword(
      email: email.trim(),
      password: password,
    );
    await cred.user?.updateDisplayName(name.trim());
    await cred.user?.sendEmailVerification();
  }

  Future<void> sendPasswordReset(String email) async {
    await _auth.sendPasswordResetEmail(email: email.trim());
  }

  Future<void> logout() async => _auth.signOut();

  Stream<SpeakMateProfile?> watchProfile(String uid) {
    return _db.collection('users').doc(uid).snapshots().map((snap) {
      if (!snap.exists || snap.data() == null) return null;
      return SpeakMateProfile.fromMap(snap.data()!, uid);
    });
  }

  Future<void> ensureProfileExists(User user) async {
    if (!user.emailVerified) return;
    final ref = _db.collection('users').doc(user.uid);
    final snap = await ref.get();
    if (!snap.exists) {
      await ref.set({
        'userId': user.uid,
        'displayName': user.displayName?.trim().isNotEmpty == true
            ? user.displayName!.trim()
            : 'Learner',
        'learningLevel': 'BEGINNER',
        'explainLanguage': 'ENGLISH',
        'preferredPersona': 'FRIENDLY',
        'preferredVoice': 'FEMALE',
        'voiceSpeed': 1.0,
        'themeMode': 'DARK',
        'xpPoints': 20,
        'streakDays': 1,
        'lessonsCompletedCount': 0,
        'wordsLearnedCount': 0,
        'speakingMinutes': 0,
        'weeklyGoalMinutes': 60,
        'completedLessonIds': <String>[],
        'favoriteWords': <String>[],
        'earnedBadges': <String>['first_step'],
        'planTier': 'FREE',
        'createdAt': FieldValue.serverTimestamp(),
        'updatedAt': FieldValue.serverTimestamp(),
      });
    }
  }

  Future<void> updateSettings(String uid, Map<String, dynamic> patch) async {
    await _db.collection('users').doc(uid).update({
      ...patch,
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  Future<void> recordSpeakingSession({
    required String uid,
    required String scenario,
    required String persona,
    required int messageCount,
    required int durationMinutes,
    required String preview,
  }) async {
    final sessionId = 'conv_${DateTime.now().millisecondsSinceEpoch}';
    await _db
        .collection('users')
        .doc(uid)
        .collection('conversations')
        .doc(sessionId)
        .set({
      'sessionId': sessionId,
      'userId': uid,
      'scenario': scenario,
      'persona': persona,
      'messageCount': messageCount,
      'durationMinutes': durationMinutes,
      'lastTurnPreview': preview,
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }
}
