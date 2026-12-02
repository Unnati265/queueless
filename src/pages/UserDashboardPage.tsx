import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Bell,
  Clock,
  Gamepad2,
  History,
  Search,
  Settings,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { AnimatedNumber, PageTransition, Skeleton } from '../components/MotionPrimitives';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useRealtimeQueue } from '../hooks/useRealtimeQueue';
import {
  fetchLocations,
  fetchServices,
  fetchTodayPublicTokens,
  getTokenTracking,
} from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import type {
  LiveTokenTracking,
  LocationItem,
  ServiceItem,
  TokenRecord,
} from '../types/queue';

function getTimeGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

export function UserDashboardPage() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { prefs, updatePrefs, playAlertChime } = usePreferences();

  const [tokenLookup, setTokenLookup] = useState(prefs.activeTokenNumber ?? '');
  const [activeTracking, setActiveTracking] = useState<LiveTokenTracking | null>(null);
  const [todayTokens, setTodayTokens] = useState<TokenRecord[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  const loadDashboard = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    try {
      const [locs, svcs, toks] = await Promise.all([
        fetchLocations(),
        fetchServices(),
        fetchTodayPublicTokens(),
      ]);
      setLocations(locs);
      setServices(svcs);
      setTodayTokens(toks);

      const targetToken =
        prefs.activeTokenNumber ??
        toks.find((t) => ['serving', 'almost_your_turn', 'waiting'].includes(t.status))
          ?.token_number ??
        null;

      if (targetToken) {
        const tracked = await getTokenTracking(targetToken);
        setActiveTracking((prev) => {
          if (
            prev &&
            tracked &&
            prev.status !== tracked.status &&
            (tracked.status === 'almost_your_turn' || tracked.status === 'serving')
          ) {
            playAlertChime();
          }
          return tracked;
        });
      } else {
        setActiveTracking(null);
      }
    } catch {
      // Handled smoothly in UI
    } finally {
      setLoading(false);
    }
  }, [prefs.activeTokenNumber, playAlertChime]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useRealtimeQueue({
    channelName: 'user-dashboard-realtime',
    onUpdate: loadDashboard,
    enabled: isSupabaseConfigured,
  });

  const handleSetActiveToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tokenLookup.trim().toUpperCase();
    if (!cleaned) return;
    updatePrefs({ activeTokenNumber: cleaned });
    const tracked = await getTokenTracking(cleaned);
    setActiveTracking(tracked);
  };

  const upcomingTokens = useMemo(
    () =>
      todayTokens.filter((t) =>
        ['waiting', 'almost_your_turn', 'serving'].includes(t.status)
      ),
    [todayTokens]
  );

  const completedHistory = useMemo(
    () =>
      todayTokens.filter((t) => ['completed', 'skipped'].includes(t.status)),
    [todayTokens]
  );

  const serviceMap = useMemo(
    () => new Map(services.map((s) => [s.id, s])),
    [services]
  );
  const locationMap = useMemo(
    () => new Map(locations.map((l) => [l.id, l])),
    [locations]
  );

  const greetingName =
    activeTracking?.customer_display_name ?? profile?.full_name ?? 'Guest';

  const progressPct =
    activeTracking?.status === 'completed'
      ? 100
      : activeTracking?.status === 'serving'
        ? 88
        : activeTracking?.status === 'almost_your_turn'
          ? 65
          : activeTracking?.status === 'waiting'
            ? Math.max(15, 48 - Math.min(30, activeTracking.people_ahead * 6))
            : 0;

  return (
    <PageTransition>
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        {/* Personalized Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9E5FF] px-3 py-1 text-xs font-bold text-[#7857FF]">
              <Sparkles className="h-3.5 w-3.5" />
              Personal Queue Overview
            </span>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#101426]">
              {getTimeGreeting()}, {greetingName}
            </h1>
            <p className="mt-1 text-sm text-[#101426]/65">
              Monitor your active ticket, real-time waiting estimates, and today&apos;s queue history.
            </p>
          </div>

          <form onSubmit={handleSetActiveToken} className="flex gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#101426]/45" />
              <input
                type="text"
                value={tokenLookup}
                onChange={(e) => setTokenLookup(e.target.value.toUpperCase())}
                placeholder="Pin Token ID…"
                className="w-44 rounded-xl border border-[#101426]/12 bg-white py-2 pl-8 pr-3 font-mono text-xs font-semibold uppercase text-[#101426] outline-none focus:border-[#7857FF]"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-[#101426] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#7857FF]"
            >
              Pin Token
            </button>
          </form>
        </div>

        {/* Top Active Queue Hero + Quick Actions */}
        <div className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
          {/* Active Token Panel */}
          <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#101426] via-[#191D3A] to-[#101426] p-6 text-white shadow-elevated sm:p-8">
            {loading ? (
              <div className="space-y-4">
                <Skeleton className="h-6 w-40 bg-white/10" />
                <Skeleton className="h-12 w-60 bg-white/10" />
                <Skeleton className="h-20 w-full bg-white/10" />
              </div>
            ) : activeTracking ? (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-widest text-[#38D9E6]">
                      Active Queue Token • {activeTracking.service_category}
                    </div>
                    <div className="mt-1.5 font-mono text-3xl font-extrabold tracking-tight sm:text-4xl">
                      {activeTracking.token_number}
                    </div>
                    <p className="mt-1 text-sm text-white/75">
                      {activeTracking.service_name} — {activeTracking.location_name}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <StatusBadge status={activeTracking.status} />
                    <PriorityBadge priority={activeTracking.priority} />
                  </div>
                </div>

                {/* Progress Bar */}
                <div>
                  <div className="flex items-center justify-between text-xs text-white/70">
                    <span>Live Turn Progression</span>
                    <span className="font-mono font-bold text-[#38D9E6]">
                      {progressPct}%
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${progressPct}%` }}
                      transition={{ duration: 0.5 }}
                      className="h-full rounded-full bg-gradient-to-r from-[#7857FF] to-[#38D9E6]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                    <div className="text-[11px] text-white/60">People Ahead</div>
                    <div className="mt-1 font-display text-2xl font-extrabold text-white">
                      <AnimatedNumber value={activeTracking.people_ahead} />
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                    <div className="text-[11px] text-white/60">Est. Wait</div>
                    <div className="mt-1 font-display text-2xl font-extrabold text-[#38D9E6]">
                      <AnimatedNumber value={activeTracking.estimated_wait_minutes} suffix="m" />
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                    <div className="text-[11px] text-white/60">Serving Now</div>
                    <div className="mt-1 truncate font-mono text-base font-bold text-white sm:text-lg">
                      {activeTracking.current_serving_token ?? 'Ready'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                  <Link
                    to={`/track/${encodeURIComponent(activeTracking.token_number)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#7857FF] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#6542F5]"
                  >
                    Open Live Tracker &amp; QR
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    to="/lounge"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
                  >
                    <Gamepad2 className="h-3.5 w-3.5 text-[#38D9E6]" />
                    Play While Waiting
                  </Link>
                </div>
              </div>
            ) : (
              <div className="py-6 text-center sm:text-left">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-[#38D9E6]">
                  <Ticket className="h-6 w-6" />
                </div>
                <h2 className="mt-4 font-display text-xl font-bold">
                  No Active Token Pinned
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-white/70">
                  Join a service queue to get an instant QR pass, or pin an existing token ID above to monitor live wait progress.
                </p>
                <Link
                  to="/get-token"
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#7857FF] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#6542F5]"
                >
                  <Ticket className="h-4 w-4 text-[#38D9E6]" />
                  Join a Queue
                </Link>
              </div>
            )}
          </div>

          {/* Notification Area + Quick Actions */}
          <div className="space-y-4">
            <div className="rounded-3xl border border-[#101426]/8 bg-white p-5 shadow-card">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#7857FF]">
                <Bell className="h-4 w-4" />
                Live Notification Center
              </div>
              <div className="mt-3 space-y-2.5 text-xs">
                {activeTracking?.status === 'serving' ? (
                  <div className="rounded-2xl border border-[#38D9E6]/45 bg-[#38D9E6]/15 p-3.5 font-medium text-[#101426]">
                    Your token <strong>{activeTracking.token_number}</strong> is being served now at{' '}
                    <strong>{activeTracking.counter_name ?? activeTracking.service_name}</strong>.
                  </div>
                ) : activeTracking?.status === 'almost_your_turn' ? (
                  <div className="rounded-2xl border border-[#FFB84D]/50 bg-[#FFB84D]/15 p-3.5 font-medium text-[#101426]">
                    Heads up! Only <strong>{activeTracking.people_ahead}</strong> ahead of{' '}
                    <strong>{activeTracking.token_number}</strong>.
                  </div>
                ) : activeTracking ? (
                  <div className="rounded-2xl bg-[#F7F8FC] p-3.5 text-[#101426]/70">
                    Watching <strong>{activeTracking.token_number}</strong> via Supabase Realtime. Sound alerts are{' '}
                    <strong>{prefs.soundAlerts ? 'enabled' : 'muted'}</strong>.
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#F7F8FC] p-3.5 text-[#101426]/60">
                    Turn alerts will appear automatically once you join or pin a queue token.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-[#101426]/8 bg-white p-5 shadow-card">
              <div className="text-xs font-bold uppercase tracking-wider text-[#101426]/55">
                Quick Actions
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <Link
                  to="/get-token"
                  className="flex flex-col gap-1.5 rounded-2xl border border-[#101426]/8 bg-[#F7F8FC] p-3 text-xs font-semibold text-[#101426] transition hover:border-[#7857FF]/40"
                >
                  <Ticket className="h-4 w-4 text-[#7857FF]" />
                  Join Queue
                </Link>
                <Link
                  to="/track"
                  className="flex flex-col gap-1.5 rounded-2xl border border-[#101426]/8 bg-[#F7F8FC] p-3 text-xs font-semibold text-[#101426] transition hover:border-[#7857FF]/40"
                >
                  <Activity className="h-4 w-4 text-[#38D9E6]" />
                  Live Tracker
                </Link>
                <Link
                  to="/lounge"
                  className="flex flex-col gap-1.5 rounded-2xl border border-[#101426]/8 bg-[#F7F8FC] p-3 text-xs font-semibold text-[#101426] transition hover:border-[#7857FF]/40"
                >
                  <Gamepad2 className="h-4 w-4 text-[#7857FF]" />
                  Game Lounge
                </Link>
                <Link
                  to="/settings"
                  className="flex flex-col gap-1.5 rounded-2xl border border-[#101426]/8 bg-[#F7F8FC] p-3 text-xs font-semibold text-[#101426] transition hover:border-[#7857FF]/40"
                >
                  <Settings className="h-4 w-4 text-[#101426]/70" />
                  Preferences
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Upcoming & Previous Queue History */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card">
            <div className="flex items-center justify-between border-b border-[#101426]/8 pb-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#7857FF]" />
                <h2 className="font-display text-base font-bold text-[#101426]">
                  Active &amp; Upcoming Queue ({upcomingTokens.length})
                </h2>
              </div>
            </div>

            {loading ? (
              <div className="mt-4 space-y-2.5">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : upcomingTokens.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#101426]/55">
                <Clock className="mx-auto h-8 w-8 text-[#101426]/25" />
                <p className="mt-2 font-semibold">No active tokens in queue right now</p>
              </div>
            ) : (
              <div className="mt-4 max-h-72 space-y-2.5 overflow-y-auto">
                {upcomingTokens.slice(0, 12).map((tok) => {
                  const svc = serviceMap.get(tok.service_id);
                  const loc = locationMap.get(tok.location_id);
                  return (
                    <button
                      key={tok.id}
                      type="button"
                      onClick={() => navigate(`/track/${encodeURIComponent(tok.token_number)}`)}
                      className="flex w-full items-center justify-between rounded-2xl border border-[#101426]/8 bg-[#F7F8FC] px-4 py-3 text-left transition hover:border-[#7857FF]/40"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#101426]">
                            {tok.token_number}
                          </span>
                          <PriorityBadge priority={tok.priority} />
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#101426]/60">
                          {svc?.name ?? 'Service'} • {loc?.name ?? 'Center'}
                        </div>
                      </div>
                      <StatusBadge status={tok.status} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card">
            <div className="flex items-center justify-between border-b border-[#101426]/8 pb-4">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#22C58B]" />
                <h2 className="font-display text-base font-bold text-[#101426]">
                  Previous Today ({completedHistory.length})
                </h2>
              </div>
            </div>

            {loading ? (
              <div className="mt-4 space-y-2.5">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : completedHistory.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#101426]/55">
                <History className="mx-auto h-8 w-8 text-[#101426]/25" />
                <p className="mt-2 font-semibold">No completed or skipped tokens yet today</p>
              </div>
            ) : (
              <div className="mt-4 max-h-72 space-y-2.5 overflow-y-auto">
                {completedHistory.slice(0, 12).map((tok) => {
                  const svc = serviceMap.get(tok.service_id);
                  return (
                    <div
                      key={tok.id}
                      className="flex items-center justify-between rounded-2xl border border-[#101426]/8 bg-[#F7F8FC] px-4 py-3"
                    >
                      <div>
                        <div className="font-mono text-xs font-bold text-[#101426]">
                          {tok.token_number}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#101426]/60">
                          {svc?.name ?? 'Service'} • {tok.customer_display_name}
                        </div>
                      </div>
                      <StatusBadge status={tok.status} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
