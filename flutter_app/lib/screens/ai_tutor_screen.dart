import 'dart:convert';
import 'dart:io';
import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:record/record.dart';
import '../models/speakmate_models.dart';
import '../services/api_service.dart';
import '../services/firebase_service.dart';

class AiTutorScreen extends StatefulWidget {
  final SpeakMateProfile profile;
  final FirebaseSpeakMateService firebaseService;

  const AiTutorScreen({
    super.key,
    required this.profile,
    required this.firebaseService,
  });

  @override
  State<AiTutorScreen> createState() => _AiTutorScreenState();
}

class _AiTutorScreenState extends State<AiTutorScreen> {
  final SpeakMateApiService _api = SpeakMateApiService();
  final AudioRecorder _recorder = AudioRecorder();
  final AudioPlayer _player = AudioPlayer();
  final TextEditingController _textCtrl = TextEditingController();

  final List<TutorMessage> _messages = [];
  String _persona = 'FRIENDLY';
  String _voiceGender = 'FEMALE';
  String _explainLang = 'ENGLISH';
  String _scenario = 'Daily Life English';
  double _speed = 1.0;
  bool _recording = false;
  bool _busy = false;
  DateTime? _sessionStart;

  @override
  void initState() {
    super.initState();
    _persona = widget.profile.preferredPersona;
    _voiceGender = widget.profile.preferredVoice;
    _explainLang = widget.profile.explainLanguage;
    _speed = widget.profile.voiceSpeed;
  }

  @override
  void dispose() {
    _recorder.dispose();
    _player.dispose();
    _textCtrl.dispose();
    super.dispose();
  }

  Future<void> _playSpeech(String text) async {
    final b64 = await _api.synthesizeSpeechBase64(
      text: text,
      voiceGender: _voiceGender,
      persona: _persona,
    );
    final dir = await getTemporaryDirectory();
    final file = File('${dir.path}/tutor_reply.wav');
    await file.writeAsBytes(base64Decode(b64));
    await _player.setPlaybackRate(_speed);
    await _player.play(DeviceFileSource(file.path));
  }

  Future<void> _sendTurn(String userText) async {
    final clean = userText.trim();
    if (clean.isEmpty || _busy) return;
    _sessionStart ??= DateTime.now();

    setState(() {
      _messages.add(TutorMessage(role: 'user', text: clean));
      _busy = true;
    });
    _textCtrl.clear();

    try {
      final reply = await _api.askTutor(
        message: clean,
        history: _messages,
        level: widget.profile.learningLevel,
        explainLanguage: _explainLang,
        persona: _persona,
        scenario: _scenario,
      );
      setState(() => _messages.add(reply));
      await _playSpeech(reply.text);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _toggleMic() async {
    if (_recording) {
      final path = await _recorder.stop();
      setState(() => _recording = false);
      if (path != null) {
        setState(() => _busy = true);
        try {
          final bytes = await File(path).readAsBytes();
          final transcript = await _api.transcribeAudio(bytes, mimeType: 'audio/m4a');
          setState(() => _busy = false);
          if (transcript.isNotEmpty) {
            await _sendTurn(transcript);
          }
        } catch (e) {
          setState(() => _busy = false);
        }
      }
      return;
    }

    final status = await Permission.microphone.request();
    if (!status.isGranted) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Microphone permission is required to speak.')),
        );
      }
      return;
    }

    final dir = await getTemporaryDirectory();
    final path = '${dir.path}/speech_input.m4a';
    await _recorder.start(const RecordConfig(encoder: AudioEncoder.aacLc), path: path);
    setState(() => _recording = true);
  }

  Future<void> _endAndSaveSession() async {
    await _player.stop();
    if (_messages.length >= 2) {
      final mins = _sessionStart == null
          ? 1
          : DateTime.now().difference(_sessionStart!).inMinutes.clamp(1, 180);
      await widget.firebaseService.recordSpeakingSession(
        uid: widget.profile.userId,
        scenario: _scenario,
        persona: _persona,
        messageCount: _messages.length,
        durationMinutes: mins,
        preview: _messages.last.text,
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Conversation saved to Firebase.')),
        );
      }
    }
    setState(() {
      _messages.clear();
      _sessionStart = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: Row(
            children: [
              DropdownButton<String>(
                value: _persona,
                items: const [
                  DropdownMenuItem(value: 'FRIENDLY', child: Text('Friendly Teacher')),
                  DropdownMenuItem(value: 'PROFESSIONAL', child: Text('Professional Teacher')),
                  DropdownMenuItem(value: 'PARTNER', child: Text('Conversation Partner')),
                ],
                onChanged: (v) => setState(() => _persona = v ?? 'FRIENDLY'),
              ),
              const SizedBox(width: 12),
              DropdownButton<String>(
                value: _voiceGender,
                items: const [
                  DropdownMenuItem(value: 'FEMALE', child: Text('Female Voice')),
                  DropdownMenuItem(value: 'MALE', child: Text('Male Voice')),
                ],
                onChanged: (v) => setState(() => _voiceGender = v ?? 'FEMALE'),
              ),
              const SizedBox(width: 12),
              DropdownButton<String>(
                value: _explainLang,
                items: const [
                  DropdownMenuItem(value: 'ENGLISH', child: Text('Explain: EN')),
                  DropdownMenuItem(value: 'BENGALI', child: Text('Explain: বাংলা')),
                  DropdownMenuItem(value: 'HINDI', child: Text('Explain: हिन्दी')),
                ],
                onChanged: (v) => setState(() => _explainLang = v ?? 'ENGLISH'),
              ),
              const SizedBox(width: 12),
              TextButton.icon(
                onPressed: _endAndSaveSession,
                icon: const Icon(Icons.call_end, color: Colors.redAccent),
                label: const Text('End'),
              ),
            ],
          ),
        ),
        Expanded(
          child: ListView.builder(
            padding: const EdgeInsets.all(14),
            itemCount: _messages.length,
            itemBuilder: (context, idx) {
              final m = _messages[idx];
              final isUser = m.role == 'user';
              return Align(
                alignment: isUser ? Alignment.centerRight : Alignment.centerLeft,
                child: Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: isUser ? Colors.teal.shade700 : Theme.of(context).colorScheme.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        m.text,
                        style: TextStyle(color: isUser ? Colors.white : null),
                      ),
                      if (m.hasMistake && m.correctedSentence.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        Text(
                          'Correction: "${m.correctedSentence}"\n${m.grammarExplanation}',
                          style: const TextStyle(fontSize: 12, color: Colors.amber),
                        ),
                      ],
                    ],
                  ),
                ),
              );
            },
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              FloatingActionButton.small(
                onPressed: _busy ? null : _toggleMic,
                backgroundColor: _recording ? Colors.red : Colors.teal,
                child: Icon(_recording ? Icons.stop : Icons.mic, color: Colors.white),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: TextField(
                  controller: _textCtrl,
                  decoration: const InputDecoration(
                    hintText: 'Speak or type your English sentence...',
                    border: OutlineInputBorder(),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              IconButton(
                onPressed: _busy ? null : () => _sendTurn(_textCtrl.text),
                icon: const Icon(Icons.send),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
