import React, {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import {
  FormattedAuthError,
  formatFirebaseAuthError,
  isAndroidWebView,
  useAuth,
} from '../contexts/AuthContext.tsx';

interface AuthViewProps {
  onClose?: () => void;
  onContinueAsGuest?: () => void;
  onSuccessToast: (msg: string) => void;
}

type AuthMode = 'LOGIN' | 'REGISTER' | 'RESET';

export const AuthView: React.FC<AuthViewProps> = ({
  onClose,
  onContinueAsGuest,
  onSuccessToast,
}) => {
  const {
    user,
    authRedirectError,
    clearAuthRedirectError,
    signInWithGoogle,
    signInWithGoogleRedirect,
    signInEmail,
    registerEmail,
    sendResetEmail,
    resendVerification,
    refreshAuthSession,
    logout,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('LOGIN');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState<FormattedAuthError | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const inAndroidWebView = isAndroidWebView();
  const externalChromeUrl =
    typeof window !== 'undefined' && window.location.protocol.startsWith('http')
      ? `intent://${window.location.host}${window.location.pathname}${window.location.search}#Intent;scheme=${window.location.protocol.replace(':', '')};package=com.android.chrome;end`
      : 'https://speakmateai-1-wskw.onrender.com';

  useEffect(() => {
    if (authRedirectError) {
      setAuthError({code: 'auth/redirect-error', message: authRedirectError});
    }
  }, [authRedirectError]);

  const error = authError?.message || null;
  const setError = (msg: string | null) => {
    setAuthError(msg ? {code: 'auth/custom', message: msg} : null);
  };

  if (user && !user.emailVerified) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl max-w-md w-full">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Verify Your Email Address
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              We sent a verification link to <span className="font-semibold">{user.email}</span>. Open the link in your inbox, then tap Refresh below to sync your progress.
            </p>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {info && (
          <div className="flex items-center gap-2 text-xs text-teal-700 dark:text-teal-300 bg-teal-500/10 border border-teal-500/30 rounded-xl p-3">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{info}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                const ok = await refreshAuthSession();
                if (ok) {
                  onSuccessToast('Email verified! Progress sync is active.');
                  onClose?.();
                } else {
                  setInfo('Verification not detected yet. Check your inbox and try again.');
                }
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Unable to refresh session.');
              } finally {
                setBusy(false);
              }
            }}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            I Verified — Refresh
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await resendVerification();
                setInfo('Verification email sent again.');
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Could not resend email.');
              } finally {
                setBusy(false);
              }
            }}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          >
            Resend Link
          </button>
        </div>

        <button
          type="button"
          onClick={() => logout()}
          className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer"
        >
          Sign out and use another account
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    clearAuthRedirectError();
    setInfo(null);
    setBusy(true);
    try {
      if (mode === 'LOGIN') {
        await signInEmail(email, password);
        onSuccessToast('Signed in to SpeakMate AI.');
        onClose?.();
      } else if (mode === 'REGISTER') {
        if (name.trim().length < 2) {
          throw new Error('Please enter your name (at least 2 characters).');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        await registerEmail(name, email, password);
        setInfo('Account created! Please open the verification email we sent you.');
      } else {
        await sendResetEmail(email);
        setInfo('Password reset link sent to your email.');
      }
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-xl max-w-md w-full">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            {mode === 'LOGIN' ? 'Sign In to SpeakMate AI' : mode === 'REGISTER' ? 'Create Account' : 'Reset Password'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Save XP, streaks, voice sessions, and completed lessons in Firebase.
          </p>
        </div>
        <ShieldCheck className="w-6 h-6 text-teal-600 dark:text-teal-400 shrink-0" />
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setAuthError(null);
          clearAuthRedirectError();
          setInfo(null);
          try {
            await signInWithGoogle();
            onSuccessToast('Signed in with Google.');
            onClose?.();
          } catch (err) {
            setAuthError(formatFirebaseAuthError(err));
          } finally {
            setBusy(false);
          }
        }}
        className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2.5 cursor-pointer transition-colors"
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z" />
        </svg>
        <span className="whitespace-nowrap">Continue with Google</span>
      </button>

      {inAndroidWebView && (
        <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2 leading-snug">
          Android APK mode: Google blocks OAuth popups inside WebViews. Use <strong>Email &amp; Password</strong> below or <strong>Continue as Guest</strong> for instant access.
        </p>
      )}

      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">or email</span>
        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {mode === 'REGISTER' && (
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Full Name</span>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Tanvir Hasan"
                className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
              />
            </div>
          </label>
        )}

        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Email</span>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              ref={emailInputRef}
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
            />
          </div>
        </label>

        {mode !== 'RESET' && (
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Password</span>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
              />
            </div>
          </label>
        )}

        {authError && (
          <div className="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 space-y-2.5">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{authError.message}</span>
            </div>
            {authError.unauthorizedHost && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <code className="px-2 py-1 rounded bg-white/70 dark:bg-slate-950/70 border border-rose-500/20 font-mono text-[11px] text-slate-800 dark:text-slate-200">
                  {authError.unauthorizedHost}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(authError.unauthorizedHost || '');
                    onSuccessToast('Domain copied. Add it in Firebase Authorized domains.');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Copy Domain
                </button>
              </div>
            )}
            {authError.isWebViewBlocked && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    emailInputRef.current?.focus();
                  }}
                  className="flex-1 min-h-[38px] px-3 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Use Email Login
                </button>
                <a
                  href={externalChromeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3 rounded-lg bg-slate-900 dark:bg-slate-800 hover:opacity-90 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open Chrome
                </a>
              </div>
            )}
            {authError.canRetryWithRedirect && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setAuthError(null);
                  try {
                    await signInWithGoogleRedirect();
                  } catch (err) {
                    setAuthError(formatFirebaseAuthError(err));
                    setBusy(false);
                  }
                }}
                className="w-full min-h-[40px] px-3 rounded-lg bg-slate-900 dark:bg-slate-800 hover:opacity-90 text-white text-xs font-semibold cursor-pointer"
              >
                Try Google Redirect Sign-In
              </button>
            )}
          </div>
        )}
        {info && (
          <div className="flex items-start gap-2 text-xs text-teal-700 dark:text-teal-300 bg-teal-500/10 border border-teal-500/30 rounded-xl p-3">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{info}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-colors"
        >
          {busy
            ? 'Working...'
            : mode === 'LOGIN'
              ? 'Sign In'
              : mode === 'REGISTER'
                ? 'Create Account'
                : 'Send Reset Link'}
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
        {mode === 'LOGIN' ? (
          <>
            <button
              type="button"
              onClick={() => {
                setMode('REGISTER');
                setError(null);
                setInfo(null);
              }}
              className="text-teal-600 dark:text-teal-400 font-medium hover:underline cursor-pointer"
            >
              Need an account? Register
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('RESET');
                setError(null);
                setInfo(null);
              }}
              className="text-slate-500 dark:text-slate-400 hover:underline cursor-pointer"
            >
              Forgot password?
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMode('LOGIN');
              setError(null);
              setInfo(null);
            }}
            className="text-teal-600 dark:text-teal-400 font-medium hover:underline cursor-pointer"
          >
            Back to Sign In
          </button>
        )}
      </div>

      {onContinueAsGuest && (
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            Continue as Guest without signing in
          </button>
        </div>
      )}
    </div>
  );
};
