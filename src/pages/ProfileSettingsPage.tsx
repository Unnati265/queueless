import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Check,
  Gamepad2,
  LogIn,
  LogOut,
  ShieldCheck,
  Sliders,
  User,
  Volume2,
} from 'lucide-react';
import { PageTransition } from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { BOT_PROFILES, type BotDifficulty } from '../lib/gameBot';

export function ProfileSettingsPage() {
  const { user, profile, isStaffOrAdmin, signOut } = useAuth();
  const { prefs, updatePrefs, playAlertChime } = usePreferences();
  const [savedToast, setSavedToast] = useState(false);

  const notifySaved = () => {
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
  };

  const handleBrowserAlertsToggle = async () => {
    if (!prefs.browserAlerts && typeof Notification !== 'undefined') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return;
    }
    updatePrefs({ browserAlerts: !prefs.browserAlerts });
    notifySaved();
  };

  return (
    <PageTransition>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9E5FF] px-3 py-1 text-xs font-bold text-[#7857FF]">
              <Sliders className="h-3.5 w-3.5" />
              Account &amp; Preferences
            </span>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#101426]">
              Profile &amp; Settings
            </h1>
            <p className="mt-1 text-sm text-[#101426]/65">
              Manage your session details, live queue alert preferences, and Waiting Lounge bot defaults.
            </p>
          </div>

          {savedToast && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#22C58B]/15 px-3.5 py-1.5 text-xs font-bold text-[#138A5E]">
              <Check className="h-3.5 w-3.5" />
              Preferences saved
            </span>
          )}
        </div>

        {/* User / Staff Identity Card */}
        <div className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#101426] to-[#7857FF] text-white shadow-sm">
                {isStaffOrAdmin ? (
                  <ShieldCheck className="h-7 w-7 text-[#38D9E6]" />
                ) : (
                  <User className="h-7 w-7 text-[#38D9E6]" />
                )}
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#101426]">
                  {profile?.full_name ?? 'Guest Customer Session'}
                </h2>
                <p className="text-xs text-[#101426]/60">
                  {user?.email ?? 'No staff sign-in active — browsing as customer'}
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="rounded-full bg-[#E9E5FF] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#7857FF]">
                    Role: {profile?.role ?? 'Customer'}
                  </span>
                  {prefs.activeTokenNumber && (
                    <span className="rounded-full bg-[#38D9E6]/18 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#0C7A85]">
                      Pinned: {prefs.activeTokenNumber}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div>
              {user ? (
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF647C]/35 bg-[#FF647C]/10 px-4 py-2.5 text-xs font-semibold text-[#B52B42] transition hover:bg-[#FF647C]/20"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              ) : (
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#101426] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#7857FF]"
                >
                  <LogIn className="h-4 w-4 text-[#38D9E6]" />
                  Staff Sign In
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card sm:p-7">
          <div className="flex items-center gap-2 font-display text-base font-bold text-[#101426]">
            <Bell className="h-4 w-4 text-[#7857FF]" />
            Notification Settings
          </div>
          <p className="mt-1 text-xs text-[#101426]/60">
            Configure how QueueLess alerts you when your status transitions to Almost Your Turn or Serving Now.
          </p>

          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between rounded-2xl border border-[#101426]/8 bg-[#F7F8FC] p-4">
              <div>
                <div className="text-sm font-semibold text-[#101426]">
                  Audible Turn Chime
                </div>
                <div className="text-xs text-[#101426]/60">
                  Play a soft chime when your turn approaches or your counter calls you.
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={playAlertChime}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#101426]/12 bg-white px-3 py-1.5 text-xs font-semibold text-[#101426] hover:border-[#7857FF]/40"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#7857FF]" />
                  Test
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={prefs.soundAlerts}
                  onClick={() => {
                    updatePrefs({ soundAlerts: !prefs.soundAlerts });
                    notifySaved();
                  }}
                  className={`relative h-6 w-11 rounded-full transition ${
                    prefs.soundAlerts ? 'bg-[#7857FF]' : 'bg-[#101426]/20'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition ${
                      prefs.soundAlerts ? 'translate-x-5' : ''
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-[#101426]/8 bg-[#F7F8FC] p-4">
              <div>
                <div className="text-sm font-semibold text-[#101426]">
                  Browser Push Alerts
                </div>
                <div className="text-xs text-[#101426]/60">
                  Receive system notifications even when switching browser tabs.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.browserAlerts}
                onClick={handleBrowserAlertsToggle}
                className={`relative h-6 w-11 rounded-full transition ${
                  prefs.browserAlerts ? 'bg-[#7857FF]' : 'bg-[#101426]/20'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition ${
                    prefs.browserAlerts ? 'translate-x-5' : ''
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Game Lounge & Display Preferences */}
        <div className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card sm:p-7">
          <div className="flex items-center gap-2 font-display text-base font-bold text-[#101426]">
            <Gamepad2 className="h-4 w-4 text-[#7857FF]" />
            Waiting Lounge Bot Default
          </div>
          <p className="mt-1 text-xs text-[#101426]/60">
            Select your default AI bot difficulty when opening Play Against Bot.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {(['easy', 'medium', 'hard'] as BotDifficulty[]).map((lvl) => {
              const prof = BOT_PROFILES[lvl];
              const active = prefs.defaultBotDifficulty === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    updatePrefs({ defaultBotDifficulty: lvl });
                    notifySaved();
                  }}
                  className={`rounded-2xl border p-4 text-left transition ${
                    active
                      ? 'border-[#7857FF] bg-[#E9E5FF]/55 ring-2 ring-[#7857FF]/15'
                      : 'border-[#101426]/10 bg-[#F7F8FC] hover:border-[#7857FF]/35'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xl">{prof.avatarEmoji}</span>
                    <span className="text-[11px] font-bold uppercase text-[#7857FF]">
                      {lvl}
                    </span>
                  </div>
                  <div className="mt-2 text-sm font-bold text-[#101426]">{prof.name}</div>
                  <div className="text-[11px] text-[#101426]/60">{prof.title}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
