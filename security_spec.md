# SpeakMate AI — Security Specification

## 1. Data Invariants
1. A learner cannot create or modify another user's `/users/{userId}` profile or subcollections (`lesson_progress`, `quiz_attempts`, `conversations`).
2. Users cannot self-assign `planTier: "PREMIUM"`, `accountStatus: "BANNED"`, or unban themselves during profile creation or update; only the verified sole administrator (`isngaming039@gmail.com`) can grant/revoke `PREMIUM` or ban/unban accounts.
3. Unverified email sessions (`email_verified == false`) cannot bypass email verification gates to write user records or access admin controls, and secondary `/admins/{uid}` documents do NOT grant admin access.
4. All curriculum mutations (`/lessons`, `/vocabulary`, `/quizzes`, `/announcements`) are strictly restricted to `isAdmin()` (`isngaming039@gmail.com`).
5. Client-supplied timestamps are rejected; `createdAt` and `updatedAt` must equal `request.time`.
6. Once a `SubscriptionRequest` reaches a terminal status (`APPROVED` or `REJECTED`), non-admin updates are blocked and `reqId`/`userId`/`createdAt` remain immutable.
7. Banned accounts (`accountStatus == "BANNED"`) are blocked at Firestore rule level from mutating their profile or writing `lesson_progress`, `quiz_attempts`, `conversations`, or `subscription_requests`.
8. Gemini API calls run exclusively through the Express Node.js backend (`server.ts`) using `process.env.GEMINI_API_KEY`; no secret keys exist in frontend or Flutter client code.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Upgrade to PREMIUM on Create**: Creating `/users/{uid}` with `planTier: "PREMIUM"`.
2. **Self-Upgrade to PREMIUM on Update**: Updating `/users/{uid}` changing `planTier` from `"FREE"` to `"PREMIUM"`.
3. **Ghost Field Injection**: Creating `/users/{uid}` with an extra undocumented key `{ isAdmin: true }`.
4. **Cross-Tenant Profile Read/Write**: User B attempting to read or overwrite `/users/{userA}`.
5. **Fake Timestamp Injection**: Writing `/users/{uid}` with backdated `updatedAt`.
6. **Admin Spoofing (Unverified Email)**: Request with `email == 'isngaming039@gmail.com'` and `email_verified == false`.
7. **Unauthorized Lesson Creation**: Non-admin learner attempting to write `/lessons/{id}`.
8. **Unauthorized Vocabulary Deletion**: Non-admin learner attempting to delete `/vocabulary/{id}`.
9. **Oversized Array Injection**: Updating `favoriteWords` with > 100 items or non-string elements.
10. **ID Poisoning**: Document ID > 128 characters or containing invalid symbols (`../evil`).
11. **Subscription Approval Forgery**: Non-admin creating or updating `/subscription_requests/{reqId}` directly to `status: "APPROVED"`.
12. **Self-Unban / Ban Bypass**: Banned user updating `/users/{uid}` to reset `accountStatus: "ACTIVE"` or writing to `/users/{uid}/quiz_attempts/{id}`.
