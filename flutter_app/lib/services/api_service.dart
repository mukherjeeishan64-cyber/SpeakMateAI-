import 'dart:convert';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;
import '../models/speakmate_models.dart';

class SpeakMateApiService {
  // Secure Node.js proxy URL — GEMINI_API_KEY never lives in the APK.
  static const String baseUrl = String.fromEnvironment(
    'SPEAKMATE_BACKEND_URL',
    defaultValue: 'https://ais-pre-hpsvinbqgiwx4ppt66z2ys-1007748316864.asia-southeast1.run.app',
  );

  Future<Map<String, String>> _headers() async {
    final headers = <String, String>{'Content-Type': 'application/json'};
    final user = FirebaseAuth.instance.currentUser;
    if (user != null) {
      final token = await user.getIdToken();
      if (token != null && token.isNotEmpty) {
        headers['Authorization'] = 'Bearer $token';
      }
    }
    return headers;
  }

  Future<Map<String, dynamic>> _post(String path, Map<String, dynamic> body) async {
    final uri = Uri.parse('$baseUrl$path');
    final resp = await http.post(uri, headers: await _headers(), body: jsonEncode(body));
    final decoded = jsonDecode(resp.body) as Map<String, dynamic>;
    if (resp.statusCode < 200 || resp.statusCode >= 300) {
      throw Exception(decoded['error'] ?? 'Request failed (${resp.statusCode})');
    }
    return decoded;
  }

  Future<TutorMessage> askTutor({
    required String message,
    required List<TutorMessage> history,
    required String level,
    required String explainLanguage,
    required String persona,
    required String scenario,
  }) async {
    final data = await _post('/api/ai/tutor', {
      'message': message,
      'history': history.map((m) => {'role': m.role, 'text': m.text}).toList(),
      'level': level,
      'explainLanguage': explainLanguage,
      'persona': persona,
      'scenario': scenario,
    });

    return TutorMessage(
      role: 'assistant',
      text: (data['reply'] ?? '').toString(),
      hasMistake: data['hasMistake'] == true,
      correctedSentence: (data['correctedSentence'] ?? '').toString(),
      grammarExplanation: (data['grammarExplanation'] ?? '').toString(),
      naturalAlternative: (data['naturalAlternative'] ?? '').toString(),
      suggestedReplies: List<String>.from(data['suggestedReplies'] ?? const []),
    );
  }

  Future<String> transcribeAudio(List<int> bytes, {String mimeType = 'audio/m4a'}) async {
    final data = await _post('/api/ai/transcribe', {
      'audioBase64': base64Encode(bytes),
      'mimeType': mimeType,
    });
    return (data['text'] ?? '').toString();
  }

  Future<String> synthesizeSpeechBase64({
    required String text,
    required String voiceGender,
    required String persona,
  }) async {
    final data = await _post('/api/ai/tts', {
      'text': text,
      'voiceGender': voiceGender,
      'persona': persona,
    });
    return (data['audioBase64'] ?? '').toString();
  }

  Future<GrammarReport> checkGrammar({
    required String sentence,
    required String explainLanguage,
  }) async {
    final data = await _post('/api/ai/grammar-check', {
      'sentence': sentence,
      'explainLanguage': explainLanguage,
    });
    return GrammarReport.fromJson(data);
  }
}
