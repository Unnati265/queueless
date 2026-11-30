import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, KeyRound, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatApiError } from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';

export function AdminLoginPage() {
  const { user, profile, isStaffOrAdmin, loading, signIn, signOut } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && user && isStaffOrAdmin) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full rounded-3xl border border-[#E7E0D2] bg-white p-7 shadow-lg shadow-[#0B1B3A]/6 sm:p-8"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0B1B3A] text-cyan-400">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-extrabold text-[#0B1B3A]">
          Staff &amp; Admin Portal
        </h1>
        <p className="mt-1.5 text-sm text-[#0B1B3A]/65">
          Sign in with your Supabase staff account to manage queues, call tokens, and verify QR passes.
        </p>

        {user && profile && !isStaffOrAdmin ? (
          <div className="mt-6 space-y-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
            <div className="flex items-start gap-2">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <p className="font-bold">Account Pending Staff Approval</p>
                <p className="mt-1 opacity-85">
                  Signed in as <span className="font-mono font-semibold">{user.email}</span>, but your role is currently <code className="font-mono font-bold">{profile.role}</code>. Ask an administrator to run:
                </p>
                <pre className="mt-2 overflow-x-auto rounded-lg bg-[#0B1B3A] p-2.5 font-mono text-[11px] text-cyan-300">
                  {`UPDATE public.profiles SET role = 'admin' WHERE id = '${user.id}';`}
                </pre>
              </div>
            </div>
            <button
              type="button"
              onClick={() => signOut()}
              className="w-full rounded-xl border border-amber-300 bg-white py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              Sign Out
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="staff-email"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B1B3A]/70"
              >
                <Mail className="h-3.5 w-3.5 text-[#0066FF]" />
                Staff Email
              </label>
              <input
                id="staff-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@queueless.app"
                className="mt-1.5 w-full rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#0B1B3A] outline-none focus:border-[#0066FF] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B1B3A]/70"
              >
                <Lock className="h-3.5 w-3.5 text-[#0066FF]" />
                Password
              </label>
              <input
                id="staff-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#0B1B3A] outline-none focus:border-[#0066FF] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !isSupabaseConfigured}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0B1B3A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0066FF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Authenticating…
                </>
              ) : (
                'Sign In to Staff Console'
              )}
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}
