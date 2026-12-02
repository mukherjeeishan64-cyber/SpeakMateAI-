import 'package:flutter/material.dart';
import '../models/speakmate_models.dart';
import '../services/firebase_service.dart';

class AuthScreen extends StatefulWidget {
  final FirebaseSpeakMateService firebaseService;

  const AuthScreen({super.key, required this.firebaseService});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  bool _register = false;
  bool _busy = false;
  String? _message;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Icon(Icons.record_voice_over, size: 56, color: Colors.teal),
              const SizedBox(height: 12),
              const Text('SpeakMate AI', textAlign: TextAlign.center, style: TextStyle(fontSize: 26, fontWeight: FontWeight.bold)),
              const SizedBox(height: 20),
              if (_register) ...[
                TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Full Name', border: OutlineInputBorder())),
                const SizedBox(height: 12),
              ],
              TextField(controller: _emailCtrl, decoration: const InputDecoration(labelText: 'Email', border: OutlineInputBorder())),
              const SizedBox(height: 12),
              TextField(controller: _passCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'Password', border: OutlineInputBorder())),
              const SizedBox(height: 14),
              if (_message != null) Text(_message!, style: const TextStyle(color: Colors.amber)),
              FilledButton(
                onPressed: _busy
                    ? null
                    : () async {
                        setState(() {
                          _busy = true;
                          _message = null;
                        });
                        try {
                          if (_register) {
                            await widget.firebaseService.registerEmail(_nameCtrl.text, _emailCtrl.text, _passCtrl.text);
                            _message = 'Verification link sent to your email.';
                          } else {
                            await widget.firebaseService.signInEmail(_emailCtrl.text, _passCtrl.text);
                          }
                        } catch (e) {
                          _message = e.toString();
                        } finally {
                          if (mounted) setState(() => _busy = false);
                        }
                      },
                child: Text(_register ? 'Create Account' : 'Sign In'),
              ),
              TextButton(
                onPressed: () => setState(() => _register = !_register),
                child: Text(_register ? 'Already have an account? Sign In' : 'Create a new account'),
              ),
              TextButton(
                onPressed: () async {
                  if (_emailCtrl.text.trim().isNotEmpty) {
                    await widget.firebaseService.sendPasswordReset(_emailCtrl.text);
                    setState(() => _message = 'Password reset link sent.');
                  }
                },
                child: const Text('Forgot Password?'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class HomeTab extends StatelessWidget {
  final SpeakMateProfile profile;
  final VoidCallback onStartTutor;
  final VoidCallback onOpenPractice;

  const HomeTab({
    super.key,
    required this.profile,
    required this.onStartTutor,
    required this.onOpenPractice,
  });

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Hello, ${profile.displayName}', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
                const SizedBox(height: 6),
                Text('Level: ${profile.learningLevel} · Explain: ${profile.explainLanguage} · ${profile.xpPoints} XP'),
                const SizedBox(height: 14),
                FilledButton.icon(
                  onPressed: onStartTutor,
                  icon: const Icon(Icons.mic),
                  label: const Text('Start AI Voice Session'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        OutlinedButton.icon(
          onPressed: onOpenPractice,
          icon: const Icon(Icons.menu_book),
          label: const Text('Open Courses & AI Grammar Checker'),
        ),
      ],
    );
  }
}

class ProgressTab extends StatelessWidget {
  final SpeakMateProfile profile;

  const ProgressTab({super.key, required this.profile});

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        ListTile(title: const Text('XP Points'), trailing: Text('${profile.xpPoints}')),
        ListTile(title: const Text('Daily Streak'), trailing: Text('${profile.streakDays} days')),
        ListTile(title: const Text('Completed Lessons'), trailing: Text('${profile.lessonsCompletedCount}')),
        ListTile(title: const Text('Speaking Minutes'), trailing: Text('${profile.speakingMinutes} min')),
        ListTile(title: const Text('Subscription Plan'), trailing: Text(profile.planTier)),
      ],
    );
  }
}

class ProfileTab extends StatelessWidget {
  final SpeakMateProfile profile;
  final FirebaseSpeakMateService firebaseService;
  final VoidCallback onToggleTheme;
  final bool isDark;

  const ProfileTab({
    super.key,
    required this.profile,
    required this.firebaseService,
    required this.onToggleTheme,
    required this.isDark,
  });

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        ListTile(
          title: Text(profile.displayName),
          subtitle: Text('Plan: ${profile.planTier} · Level: ${profile.learningLevel}'),
        ),
        SwitchListTile(
          title: const Text('Dark Mode'),
          value: isDark,
          onChanged: (_) => onToggleTheme(),
        ),
        const Divider(),
        ListTile(
          leading: const Icon(Icons.logout, color: Colors.redAccent),
          title: const Text('Sign Out'),
          onTap: () => firebaseService.logout(),
        ),
      ],
    );
  }
}
