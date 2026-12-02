import React, {useState} from 'react';
import {Award, BookOpen, CheckCircle2, Clock, Crown, Flame, MessageSquare, Sparkles} from 'lucide-react';
import {useAuth} from '../contexts/AuthContext.tsx';

interface ProgressViewProps {
  onOpenAuth: () => void;
  onToast: (msg: string) => void;
}

const BADGE_CATALOG: {id: string; title: string; desc: string}[] = [
  {id: 'first_step', title: 'First Step', desc: 'Created your SpeakMate AI learning profile'},
  {id: 'lesson_scholar', title: 'Lesson Scholar', desc: 'Completed 3+ structured English lessons'},
  {id: 'fluent_voice', title: 'Fluent Voice', desc: 'Logged 10+ minutes of AI speaking practice'},
  {id: 'quiz_ace', title: 'Quiz Ace', desc: 'Scored 100% on a practice quiz'},
];

export const ProgressView: React.FC<ProgressViewProps> = ({onOpenAuth, onToast}) => {
  const {user, profile, conversations, mySubRequests, submitUpgradeRequest} = useAuth();
  const [paymentRef, setPaymentRef] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const earned = new Set(profile?.earnedBadges ?? []);
  const weeklyGoal = profile?.weeklyGoalMinutes ?? 60;
  const speakingMins = profile?.speakingMinutes ?? 0;
  const goalPct = Math.min(100, Math.round((speakingMins / Math.max(1, weeklyGoal)) * 100));

  return (
    <div className="space-y-6">
      {!user && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-slate-800 dark:text-slate-100">
            Sign in with a verified email to save your XP, streaks, speaking time, and badges in Firebase.
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="min-h-[42px] px-4 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer"
          >
            Sign In / Register
          </button>
        </div>
      )}

      {/* KPI Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>XP Points</span>
            <Sparkles className="w-4 h-4 text-teal-500" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {profile?.xpPoints ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Daily Streak</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {profile?.streakDays ?? 1}d
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Lessons Done</span>
            <BookOpen className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {profile?.lessonsCompletedCount ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Words Saved</span>
            <Award className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {profile?.wordsLearnedCount ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Speaking Time</span>
            <Clock className="w-4 h-4 text-teal-500" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {speakingMins} min
          </div>
        </div>
      </section>

      {/* Weekly Goal + Achievements */}
      <section className="grid lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Weekly Speaking Goal</h2>
            <span className="text-xs font-semibold tabular-nums text-teal-600 dark:text-teal-400">
              {speakingMins} / {weeklyGoal} min ({goalPct}%)
            </span>
          </div>
          <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-teal-500 rounded-full transition-all" style={{width: `${goalPct}%`}} />
          </div>

          <div className="space-y-2 pt-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Recent AI Speaking Sessions
            </h3>
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Complete an AI Tutor session and tap "End & Save" to log speaking minutes here.
              </p>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {conversations.slice(0, 6).map((c) => (
                  <div
                    key={c.sessionId}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                        <span className="truncate">{c.scenario}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {c.lastTurnPreview}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                      {c.durationMinutes}m · {c.messageCount} turns
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">Achievement Badges</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {BADGE_CATALOG.map((b) => {
              const unlocked = earned.has(b.id);
              return (
                <div
                  key={b.id}
                  className={`rounded-xl border p-3.5 flex items-start gap-3 ${
                    unlocked
                      ? 'border-teal-500/40 bg-teal-500/10'
                      : 'border-slate-200 dark:border-slate-800 opacity-60'
                  }`}
                >
                  <CheckCircle2 className={`w-5 h-5 shrink-0 mt-0.5 ${unlocked ? 'text-teal-500' : 'text-slate-400'}`} />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{b.title}</div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{b.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Free vs Premium Plan */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Crown className="w-5 h-5 text-amber-500" /> Free vs. SpeakMate Premium
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Current Plan: <span className="font-semibold text-teal-600 dark:text-teal-400">{profile?.planTier ?? 'FREE'}</span>
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-2">
            <div className="font-display font-bold text-base text-slate-900 dark:text-white">Free Starter</div>
            <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-disc pl-4">
              <li>All 4 Course Levels, Grammar AI Checker & Vocabulary Builder</li>
              <li>Daily Voice Coaching & Pronunciation Practice</li>
              <li>8 Real-life Conversation Scenarios</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5 space-y-3">
            <div className="font-display font-bold text-base text-slate-900 dark:text-white">
              SpeakMate Premium
            </div>
            <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-disc pl-4">
              <li>Unlocks Job Interviews & Executive Telephone Scenarios</li>
              <li>Unlimited AI Tutor Roleplay & Extended Feedback Reports</li>
              <li>Verified activation only after payment confirmation</li>
            </ul>

            {profile?.planTier !== 'PREMIUM' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!user?.emailVerified) {
                    onOpenAuth();
                    return;
                  }
                  setSubmitting(true);
                  try {
                    await submitUpgradeRequest(paymentRef);
                    setPaymentRef('');
                    onToast('Upgrade verification request submitted for admin confirmation.');
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'Unable to submit upgrade request.');
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="flex flex-col sm:flex-row gap-2 pt-1"
              >
                <input
                  type="text"
                  required
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="Enter verified Transaction / Receipt ID"
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[42px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer shrink-0"
                >
                  {submitting ? 'Submitting...' : 'Verify & Request Upgrade'}
                </button>
              </form>
            )}
          </div>
        </div>

        {mySubRequests.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">Your Upgrade Requests</div>
            {mySubRequests.map((req) => (
              <div
                key={req.reqId}
                className="text-xs rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between"
              >
                <span>Ref: <span className="font-mono font-semibold">{req.paymentReference}</span></span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">{req.status}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
