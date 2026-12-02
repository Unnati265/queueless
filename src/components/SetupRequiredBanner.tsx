import { Database, ExternalLink, Terminal } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';

export function SetupRequiredBanner() {
  if (isSupabaseConfigured) return null;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-[#FFB84D]/50 bg-[#FFB84D]/10 p-5 text-[#101426] shadow-xs">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#101426] text-[#38D9E6]">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#101426]">
                Supabase Backend Configuration Required
              </h3>
              <p className="mt-1 text-sm text-[#101426]/75">
                QueueLess connects directly to PostgreSQL &amp; Supabase Realtime—no mock data or LocalStorage fallback is active. Configure your project credentials to enable live token generation, queue tracking, multiplayer games, and staff controls.
              </p>
              <div className="mt-3 grid gap-2 text-xs text-[#101426]/85 sm:grid-cols-3">
                <div className="rounded-xl border border-[#FFB84D]/35 bg-white/90 px-3 py-2">
                  <span className="font-semibold">1. Run Schema &amp; Seed</span>
                  <p className="mt-0.5 text-[#101426]/65">
                    Execute <code className="font-mono font-semibold">supabase/schema.sql</code> then{' '}
                    <code className="font-mono font-semibold">supabase/seed.sql</code> in Supabase SQL Editor.
                  </p>
                </div>
                <div className="rounded-xl border border-[#FFB84D]/35 bg-white/90 px-3 py-2">
                  <span className="font-semibold">2. Add .env Credentials</span>
                  <p className="mt-0.5 text-[#101426]/65">
                    Copy <code className="font-mono font-semibold">.env.example</code> to{' '}
                    <code className="font-mono font-semibold">.env</code> with{' '}
                    <code className="font-mono">VITE_SUPABASE_URL</code> &amp;{' '}
                    <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>.
                  </p>
                </div>
                <div className="rounded-xl border border-[#FFB84D]/35 bg-white/90 px-3 py-2">
                  <span className="font-semibold">3. Create Staff User</span>
                  <p className="mt-0.5 text-[#101426]/65">
                    Add a user in Supabase Auth and set <code className="font-mono">role = 'admin'</code> in{' '}
                    <code className="font-mono">public.profiles</code>.
                  </p>
                </div>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 self-start">
            <a
              href="https://supabase.com/dashboard"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#101426] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#7857FF]"
            >
              <Terminal className="h-3.5 w-3.5 text-[#38D9E6]" />
              Supabase Console
              <ExternalLink className="h-3 w-3 opacity-70" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
