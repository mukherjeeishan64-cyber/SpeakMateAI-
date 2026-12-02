# SpeakMate AI — Native Flutter Android Project & APK Build Guide

This directory (`/flutter_app/`) contains the native Flutter + Dart Android source code for **SpeakMate AI**, pre-configured for Android (`applicationId = "com.speakmate.ai"`, `minSdk = 24`, `targetSdk = 35`), Firebase Authentication/Firestore, microphone audio capture, WAV speech playback, and secure integration with the Node.js Gemini backend (`/api/ai/*` — no `GEMINI_API_KEY` is stored in the APK).

## Why an `.apk` binary is not pre-built inside this web sandbox
This cloud sandbox does not include the Flutter SDK, Dart SDK, Java JDK, or Android SDK (`which flutter dart java gradle` are not installed). To compile an installable `.apk` from this Flutter source code:

## Step-by-Step APK Build Instructions

1. **Install Prerequisites** (on macOS, Windows, Linux, or GitHub Actions):
   - Flutter SDK 3.24+ (`flutter doctor`)
   - Android SDK Platform 35 & Build Tools

2. **Configure Firebase Android App**:
   - In Firebase Console (`ffgiftstore-9b95e`), add an Android app with package name `com.speakmate.ai`.
   - Download `google-services.json` and place it at `/flutter_app/android/app/google-services.json`.
   - In Firebase Console -> **Authentication -> Sign-in method**, ensure **Email/Password** and **Google** providers are enabled.

3. **Fetch Packages & Generate Android Platform Folders (if needed)**:
   ```bash
   cd flutter_app
   flutter pub get
   ```

4. **Point to Your Deployed Backend URL**:
   ```bash
   flutter build apk --release \
     --dart-define=SPEAKMATE_BACKEND_URL=https://ais-pre-hpsvinbqgiwx4ppt66z2ys-1007748316864.asia-southeast1.run.app
   ```

5. **Locate Your APK**:
   - The compiled APK will be generated at:
     `flutter_app/build/app/outputs/flutter-apk/app-release.apk`
   - For Google Play release signing, configure `android/key.properties` and update `signingConfig` in `android/app/build.gradle.kts`.
