import 'package:flutter/material.dart';
import '../models/speakmate_models.dart';
import '../services/api_service.dart';

class PracticeScreen extends StatefulWidget {
  final SpeakMateProfile profile;

  const PracticeScreen({super.key, required this.profile});

  @override
  State<PracticeScreen> createState() => _PracticeScreenState();
}

class _PracticeScreenState extends State<PracticeScreen> {
  final SpeakMateApiService _api = SpeakMateApiService();
  final TextEditingController _grammarCtrl = TextEditingController(
    text: 'I am go to school yesterday.',
  );
  GrammarReport? _report;
  bool _checking = false;

  @override
  void dispose() {
    _grammarCtrl.dispose();
    super.dispose();
  }

  Future<void> _runCheck() async {
    if (_grammarCtrl.text.trim().isEmpty) return;
    setState(() => _checking = true);
    try {
      final res = await _api.checkGrammar(
        sentence: _grammarCtrl.text.trim(),
        explainLanguage: widget.profile.explainLanguage,
      );
      setState(() => _report = res);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
      }
    } finally {
      if (mounted) setState(() => _checking = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('AI Grammar Checker', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
        const SizedBox(height: 8),
        TextField(
          controller: _grammarCtrl,
          maxLines: 3,
          decoration: const InputDecoration(
            border: OutlineInputBorder(),
            hintText: 'Enter an English sentence to check...',
          ),
        ),
        const SizedBox(height: 10),
        FilledButton.icon(
          onPressed: _checking ? null : _runCheck,
          icon: const Icon(Icons.auto_fix_high),
          label: Text(_checking ? 'Checking...' : 'Check Grammar with AI'),
        ),
        if (_report != null) ...[
          const SizedBox(height: 14),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Corrected: ${_report!.correctedSentence}',
                      style: const TextStyle(fontWeight: FontWeight.bold)),
                  const SizedBox(height: 6),
                  Text('Rule: ${_report!.grammarRule}'),
                  const SizedBox(height: 6),
                  Text(_report!.explanation),
                ],
              ),
            ),
          ),
        ],
        const SizedBox(height: 20),
        const Text('4 Structured Course Levels', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
        const ListTile(title: Text('Beginner'), subtitle: Text('Alphabet, Basic Words, Greetings, Am/Is/Are')),
        const ListTile(title: Text('Elementary'), subtitle: Text('Daily Conversations, Tenses, Prepositions')),
        const ListTile(title: Text('Intermediate'), subtitle: Text('Speaking Fluency, Storytelling, Listening')),
        const ListTile(title: Text('Advanced'), subtitle: Text('Job Interviews, Public Speaking, Business English')),
      ],
    );
  }
}
