import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'models/speakmate_models.dart';
import 'screens/ai_tutor_screen.dart';
import 'screens/auth_and_profile_screen.dart';
import 'screens/practice_screen.dart';
import 'services/firebase_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp();
  runApp(const SpeakMateApp());
}

class SpeakMateApp extends StatefulWidget {
  const SpeakMateApp({super.key});

  @override
  State<SpeakMateApp> createState() => _SpeakMateAppState();
}

class _SpeakMateAppState extends State<SpeakMateApp> {
  ThemeMode _themeMode = ThemeMode.dark;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'SpeakMate AI',
      debugShowCheckedModeBanner: false,
      themeMode: _themeMode,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF0D9488),
          brightness: Brightness.light,
        ),
        useMaterial3: true,
      ),
      darkTheme: ThemeData(
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF14B8A6),
          brightness: Brightness.dark,
        ),
        scaffoldBackgroundColor: const Color(0xFF0B0F17),
        useMaterial3: true,
      ),
      home: SpeakMateShell(
        onToggleTheme: () {
          setState(() {
            _themeMode = _themeMode == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark;
          });
        },
        isDark: _themeMode == ThemeMode.dark,
      ),
    );
  }
}

class SpeakMateShell extends StatefulWidget {
  final VoidCallback onToggleTheme;
  final bool isDark;

  const SpeakMateShell({
    super.key,
    required this.onToggleTheme,
    required this.isDark,
  });

  @override
  State<SpeakMateShell> createState() => _SpeakMateShellState();
}

class _SpeakMateShellState extends State<SpeakMateShell> {
  final FirebaseSpeakMateService _fb = FirebaseSpeakMateService();
  int _tabIndex = 0;

  @override
  Widget build(BuildContext context) {
    return StreamBuilder<User?>(
      stream: FirebaseAuth.instance.authStateChanges(),
      builder: (context, authSnap) {
        final user = authSnap.data;
        if (user == null) {
          return AuthScreen(firebaseService: _fb);
        }

        return StreamBuilder<SpeakMateProfile?>(
          stream: _fb.watchProfile(user.uid),
          builder: (context, profSnap) {
            final profile = profSnap.data ??
                SpeakMateProfile(
                  userId: user.uid,
                  displayName: user.displayName ?? 'Learner',
                );

            final screens = [
              HomeTab(
                profile: profile,
                onStartTutor: () => setState(() => _tabIndex = 1),
                onOpenPractice: () => setState(() => _tabIndex = 2),
              ),
              AiTutorScreen(profile: profile, firebaseService: _fb),
              PracticeScreen(profile: profile),
              ProgressTab(profile: profile),
              ProfileTab(
                profile: profile,
                firebaseService: _fb,
                onToggleTheme: widget.onToggleTheme,
                isDark: widget.isDark,
              ),
            ];

            return Scaffold(
              appBar: AppBar(
                title: const Text('SpeakMate AI', style: TextStyle(fontWeight: FontWeight.bold)),
                actions: [
                  IconButton(
                    icon: Icon(widget.isDark ? Icons.light_mode : Icons.dark_mode),
                    onPressed: widget.onToggleTheme,
                  ),
                ],
              ),
              body: IndexedStack(index: _tabIndex, children: screens),
              bottomNavigationBar: NavigationBar(
                selectedIndex: _tabIndex,
                onDestinationSelected: (idx) => setState(() => _tabIndex = idx),
                destinations: const [
                  NavigationDestination(icon: Icon(Icons.home_outlined), label: 'Home'),
                  NavigationDestination(icon: Icon(Icons.mic_none), label: 'AI Tutor'),
                  NavigationDestination(icon: Icon(Icons.menu_book_outlined), label: 'Practice'),
                  NavigationDestination(icon: Icon(Icons.bar_chart_outlined), label: 'Progress'),
                  NavigationDestination(icon: Icon(Icons.person_outline), label: 'Profile'),
                ],
              ),
            );
          },
        );
      },
    );
  }
}
