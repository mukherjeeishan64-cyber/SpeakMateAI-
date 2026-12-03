import React from 'react';
import {Globe, Mic, Moon, ShieldCheck, Sun} from 'lucide-react';
import speakmateLogo from '../assets/images/speakmate_logo.png';
import {useAuth} from '../contexts/AuthContext.tsx';
import {AuthView} from './AuthView.tsx';
import {PWAInstallButton} from './PWAInstallButton.tsx';

interface LaunchLoginViewProps {
  onContinueAsGuest: () => void;
  onSuccessToast: (msg: string) => void;
}

export const LaunchLoginView: React.FC<LaunchLoginViewProps> = ({
  onContinueAsGuest,
  onSuccessToast,
}) => {
  const {themeMode, setThemeMode} = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Compact Top Bar */}
      <header className="border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#0B0F17]/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <img
              src={speakmateLogo}
              alt="SpeakMate AI Logo"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-cover shadow-sm border border-teal-500/30"
            />
            <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              SpeakMate AI
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact onInstalledToast={onSuccessToast} />
            <button
              type="button"
              onClick={() => void setThemeMode(themeMode === 'DARK' ? 'LIGHT' : 'DARK')}
              aria-label="Toggle color theme"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {themeMode === 'DARK' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Launch Login Stage */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
        <div className="w-full max-w-5xl grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          {/* Left Studio Column */}
          <section className="space-y-6 text-center lg:text-left">
            <div className="flex flex-col items-center lg:items-start gap-4">
              <img
                src={speakmateLogo}
                alt="SpeakMate AI Emblem"
                referrerPolicy="no-referrer"
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover shadow-md border border-teal-500/30"
              />
              <div className="text-xs font-medium text-teal-600 dark:text-teal-400 flex flex-wrap items-center justify-center lg:justify-start gap-2">
                <span>AI Speaking Coach</span>
                <span aria-hidden="true">·</span>
                <span>14 Languages</span>
                <span aria-hidden="true">·</span>
                <span>Daily Progress Sync</span>
              </div>
              <h1
                className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight max-w-xl"
                style={{textWrap: 'balance'}}
              >
                Speak English with clarity every single day
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-lg leading-relaxed">
                Sign in to unlock your personal AI voice tutor, save XP streaks across devices, and get instant explanations in Bengali, Hindi, or English.
              </p>
            </div>

            <div className="hidden sm:grid gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 max-w-lg mx-auto lg:mx-0 text-left">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Mic className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Real-Time Voice Conversations
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Practice interviews, daily life talks, and pronunciation with Maya or Arjun.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Globe className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Learn From Your Native Language
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Speak or type in Bengali, Hindi, Urdu, or Banglish and hear natural English instantly.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Synced Streaks &amp; Study Plan
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Your XP, completed lessons, favorite words, and daily reminders stay saved safely.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Right Auth Form Column */}
          <section className="flex justify-center lg:justify-end">
            <AuthView
              onContinueAsGuest={onContinueAsGuest}
              onSuccessToast={onSuccessToast}
            />
          </section>
        </div>
      </main>
    </div>
  );
};
