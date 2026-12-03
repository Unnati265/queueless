import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Coffee,
  Gamepad2,
  Landmark,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Ticket,
  Users,
  Zap,
} from 'lucide-react';
import { AnimatedNumber, PageTransition, Skeleton } from '../components/MotionPrimitives';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useRealtimeQueue } from '../hooks/useRealtimeQueue';
import {
  fetchLocations,
  fetchServices,
  fetchCounters,
  fetchTodayPublicTokens,
  getTokenTracking,
} from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import type {
  LiveTokenTracking,
  LocationItem,
  ServiceItem,
  CounterItem,
  TokenRecord,
} from '../types/queue';

function getTimeGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Clinic: Stethoscope,
  'Government Office': Landmark,
  'Customer Service': Coffee,
  Bank: ShieldCheck,
};

const CATEGORY_COLORS: Record<string, string> = {
  Clinic: 'bg-[#7857FF]/15 text-[#7857FF] border-[#7857FF]/30',
  'Government Office': 'bg-[#38D9E6]/15 text-[#0C7A85] border-[#38D9E6]/30',
  'Customer Service': 'bg-[#FFB84D]/15 text-[#996000] border-[#FFB84D]/30',
  Bank: 'bg-[#22C58B]/15 text-[#138A5E] border-[#22C58B]/30',
};

export function UserDashboardPage() {
  const { profile } = useAuth();
  const { prefs, updatePrefs, playAlertChime } = usePreferences();

  const [tokenLookup, setTokenLookup] = useState(prefs.activeTokenNumber ?? '');
  const [activeTracking, setActiveTracking] = useState<LiveTokenTracking | null>(null);
  const [todayTokens, setTodayTokens] = useState<TokenRecord[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [counters, setCounters] = useState<CounterItem[]>([]);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  const loadDashboard = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    try {
      const [locs, svcs, ctrs, toks] = await Promise.all([
        fetchLocations(),
        fetchServices(),
        fetchCounters(),
        fetchTodayPublicTokens(),
      ]);
      setLocations(locs);
      setServices(svcs);
      setCounters(ctrs);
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
  const counterMap = useMemo(
    () => new Map(counters.map((c) => [c.id, c])),
    [counters]
  );

  const greetingName =
    activeTracking?.customer_display_name ?? profile?.full_name ?? 'Guest';

  // Global KPIs
  const globalWaiting = upcomingTokens.filter((t) => ['waiting', 'almost_your_turn'].includes(t.status)).length;
  const globalServing = upcomingTokens.filter((t) => t.status === 'serving').length;
  const globalCompleted = completedHistory.filter((t) => t.status === 'completed').length;
  const globalTotal = todayTokens.length;

  const waitedSamples = todayTokens.filter((t) => t.called_at && t.status === 'completed');
  const avgWait =
    waitedSamples.length > 0
      ? Math.round(
          waitedSamples.reduce((acc, t) => {
            const mins =
              (new Date(t.called_at!).getTime() - new Date(t.created_at).getTime()) / 60000;
            return acc + Math.max(0, mins);
          }, 0) / waitedSamples.length
        )
      : 0;

  // Location breakdown data
  const locationBreakdown = useMemo(() => {
    return locations.map((loc) => {
      const locServices = services.filter((s) => s.location_id === loc.id);
      const locCounters = counters.filter((c) => c.location_id === loc.id);
      const locTokens = todayTokens.filter((t) => t.location_id === loc.id);

      const waiting = locTokens.filter((t) => ['waiting', 'almost_your_turn'].includes(t.status)).length;
      const serving = locTokens.filter((t) => t.status === 'serving').length;
      const completed = locTokens.filter((t) => t.status === 'completed').length;
      const openCounters = locCounters.filter((c) => c.status === 'open').length;

      const currentServingTokens = locTokens
        .filter((t) => t.status === 'serving')
        .map((t) => ({
          token: t.token_number,
          service: serviceMap.get(t.service_id)?.name ?? 'Service',
          counter: counterMap.get(t.counter_id ?? '')?.name ?? 'Counter',
        }));

      const queueDepth = locTokens.filter((t) => ['waiting', 'almost_your_turn'].includes(t.status)).length;
      const estWait = locTokens
        .filter((t) => ['waiting', 'almost_your_turn'].includes(t.status))
        .reduce((sum, t) => sum + t.estimated_wait_minutes, 0);

      const avgEstWait = queueDepth > 0 ? Math.round(estWait / queueDepth) : 0;

      return {
        location: loc,
        services: locServices.length,
        openCounters,
        waiting,
        serving,
        completed,
        currentServing: currentServingTokens,
        queueDepth,
        avgEstWait,
        totalTokens: locTokens.length,
      };
    });
  }, [locations, services, counters, todayTokens, serviceMap, counterMap]);

  // Service breakdown data
  const serviceBreakdown = useMemo(() => {
    return services.map((svc) => {
      const svcCounters = counters.filter((c) => c.service_id === svc.id);
      const svcTokens = todayTokens.filter((t) => t.service_id === svc.id);

      const waiting = svcTokens.filter((t) => ['waiting', 'almost_your_turn'].includes(t.status)).length;
      const serving = svcTokens.filter((t) => t.status === 'serving').length;
      const completed = svcTokens.filter((t) => t.status === 'completed').length;
      const openCounters = svcCounters.filter((c) => c.status === 'open').length;

      const currentServingTokens = svcTokens
        .filter((t) => t.status === 'serving')
        .map((t) => ({
          token: t.token_number,
          counter: counterMap.get(t.counter_id ?? '')?.name ?? 'Counter',
        }));

      const queueDepth = svcTokens.filter((t) => ['waiting', 'almost_your_turn'].includes(t.status)).length;
      const estWait = svcTokens
        .filter((t) => ['waiting', 'almost_your_turn'].includes(t.status))
        .reduce((sum, t) => sum + t.estimated_wait_minutes, 0);

      const avgEstWait = queueDepth > 0 ? Math.round(estWait / queueDepth) : 0;

      const Icon = CATEGORY_ICONS[svc.category] || Building2;
      const colorClass = CATEGORY_COLORS[svc.category] || 'bg-[#101426]/15 text-[#101426] border-[#101426]/30';

      return {
        service: svc,
        counters: svcCounters.length,
        openCounters,
        waiting,
        serving,
        completed,
        currentServing: currentServingTokens,
        queueDepth,
        avgEstWait,
        totalTokens: svcTokens.length,
        Icon,
        colorClass,
      };
    });
  }, [services, counters, todayTokens, counterMap]);

  // Recent activity feed (last 20 events from today's tokens)
  const recentActivity = useMemo(() => {
    return todayTokens
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 20);
  }, [todayTokens]);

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
              Operations Command Center
            </span>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#101426]">
              {getTimeGreeting()}, {greetingName}
            </h1>
            <p className="mt-1 text-sm text-[#101426]/65">
              Live queue intelligence across all locations — powered by Supabase Realtime.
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

        {/* Global KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Total Tokens Today', value: globalTotal, suffix: '', icon: Ticket, accent: 'text-[#101426]', bg: 'bg-white' },
            { label: 'People Waiting', value: globalWaiting, suffix: '', icon: Users, accent: 'text-[#996000]', bg: 'bg-[#FFB84D]/10' },
            { label: 'Currently Serving', value: globalServing, suffix: '', icon: Activity, accent: 'text-[#7857FF]', bg: 'bg-[#7857FF]/10' },
            { label: 'Completed', value: globalCompleted, suffix: '', icon: CheckCircle2, accent: 'text-[#138A5E]', bg: 'bg-[#22C58B]/10' },
            { label: 'Avg Wait Time', value: avgWait, suffix: 'm', icon: Clock, accent: 'text-[#0C7A85]', bg: 'bg-[#38D9E6]/10' },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className={`rounded-2xl border border-[#101426]/8 ${card.bg} p-5 shadow-card`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#101426]/60">{card.label}</span>
                  <Icon className={`h-4 w-4 ${card.accent}`} />
                </div>
                <div className={`mt-2 font-display text-3xl font-extrabold ${card.accent}`}>
                  <AnimatedNumber value={card.value} suffix={card.suffix} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Token Hero Panel */}
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#101426] via-[#191D3A] to-[#101426] p-6 text-white shadow-elevated sm:p-8">
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-6 w-48 bg-white/10" />
              <Skeleton className="h-12 w-72 bg-white/10" />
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
                  <span className="font-mono font-bold text-[#38D9E6]">{progressPct}%</span>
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
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-[#38D9E6] mx-auto mb-4 sm:mx-0">
                <Ticket className="h-6 w-6" />
              </div>
              <h2 className="mt-4 font-display text-xl font-bold">No Active Token Pinned</h2>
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

        {/* Location Breakdown Cards */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-bold text-[#101426]">Location Overview</h2>
            <Link to="/admin" className="text-xs font-semibold text-[#7857FF] hover:underline">Manage in Staff Console →</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {locationBreakdown.map((loc) => (
              <motion.div
                key={loc.location.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="rounded-3xl border border-[#101426]/8 bg-white p-5 shadow-card"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[#101426]/55">{loc.location.city}</span>
                    <h3 className="mt-0.5 font-display text-base font-bold text-[#101426]">{loc.location.name}</h3>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E9E5FF] px-2 py-0.5 text-[10px] font-bold text-[#7857FF]">
                    {loc.services} services
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#F7F8FC] p-3">
                    <div className="text-[10px] font-semibold text-[#101426]/55">Open Counters</div>
                    <div className="mt-0.5 font-display text-xl font-bold text-[#101426]">{loc.openCounters}</div>
                  </div>
                  <div className="rounded-2xl bg-[#F7F8FC] p-3">
                    <div className="text-[10px] font-semibold text-[#101426]/55">Total Tokens</div>
                    <div className="mt-0.5 font-display text-xl font-bold text-[#101426]">{loc.totalTokens}</div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-[#FFB84D]/15 p-2.5 text-center">
                    <div className="text-[10px] font-semibold text-[#996000]">Waiting</div>
                    <div className="font-mono text-lg font-bold text-[#996000]">{loc.waiting}</div>
                  </div>
                  <div className="rounded-xl bg-[#7857FF]/15 p-2.5 text-center">
                    <div className="text-[10px] font-semibold text-[#7857FF]">Serving</div>
                    <div className="font-mono text-lg font-bold text-[#7857FF]">{loc.serving}</div>
                  </div>
                  <div className="rounded-xl bg-[#22C58B]/15 p-2.5 text-center">
                    <div className="text-[10px] font-semibold text-[#138A5E]">Done</div>
                    <div className="font-mono text-lg font-bold text-[#138A5E]">{loc.completed}</div>
                  </div>
                </div>

                {loc.currentServing.length > 0 ? (
                  <div className="mt-4 space-y-2">
                    <div className="text-xs font-semibold text-[#101426]/60">Currently Serving</div>
                    {loc.currentServing.map((cs) => (
                      <div key={cs.token} className="flex items-center justify-between rounded-xl bg-[#F7F8FC] px-3 py-2 text-[11px]">
                        <span className="font-mono font-semibold text-[#101426]">{cs.token}</span>
                        <span className="text-[#101426]/60">{cs.service} · {cs.counter}</span>
                      </div>
                    ))}
                  </div>
                ) : loc.openCounters > 0 ? (
                  <div className="mt-4 text-center">
                    <p className="text-xs text-[#101426]/50">All counters idle — ready for next</p>
                    <Link to="/get-token" className="mt-2 inline-flex items-center gap-1 rounded-xl border border-[#7857FF]/40 bg-[#E9E5FF]/50 px-3 py-1.5 text-xs font-semibold text-[#7857FF] hover:bg-[#E9E5FF]">
                      <ArrowRight className="h-3 w-3" />
                      Join Queue
                    </Link>
                  </div>
                ) : (
                  <div className="mt-4 text-center">
                    <p className="text-xs text-[#101426]/50">No open counters</p>
                    <Link to="/admin" className="mt-2 inline-flex items-center gap-1 rounded-xl border border-[#101426]/12 bg-white px-3 py-1.5 text-xs font-semibold text-[#101426] hover:border-[#7857FF]/40">
                      <ShieldCheck className="h-3 w-3" />
                      Staff Console
                    </Link>
                  </div>
                )}

                <div className="mt-4 pt-3 border-t border-[#101426]/8 flex items-center justify-between text-[10px] text-[#101426]/60">
                  <span>Queue depth: <strong className="font-mono text-[#101426]">{loc.queueDepth}</strong></span>
                  <span>Avg est. wait: <strong className="font-mono text-[#0C7A85]">{loc.avgEstWait}m</strong></span>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Service Breakdown Cards */}
        <section className="mt-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-bold text-[#101426]">Service Queues</h2>
            <Link to="/admin" className="text-xs font-semibold text-[#7857FF] hover:underline">Manage in Staff Console →</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {serviceBreakdown.map((svc) => (
              <motion.div
                key={svc.service.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="rounded-3xl border border-[#101426]/8 bg-white p-5 shadow-card"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${svc.colorClass}`}>
                      <svc.Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#101426]">{svc.service.name}</h3>
                      <p className="text-[10px] text-[#101426]/55">{svc.service.category}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E9E5FF] px-2 py-0.5 text-[10px] font-bold text-[#7857FF]">
                    {svc.counters} counters
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#F7F8FC] p-3">
                    <div className="text-[10px] font-semibold text-[#101426]/55">Open Counters</div>
                    <div className="mt-0.5 font-display text-xl font-bold text-[#101426]">{svc.openCounters}</div>
                  </div>
                  <div className="rounded-2xl bg-[#F7F8FC] p-3">
                    <div className="text-[10px] font-semibold text-[#101426]/55">Tokens Today</div>
                    <div className="mt-0.5 font-display text-xl font-bold text-[#101426]">{svc.totalTokens}</div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-[#FFB84D]/15 p-2.5 text-center">
                    <div className="text-[10px] font-semibold text-[#996000]">Waiting</div>
                    <div className="font-mono text-lg font-bold text-[#996000]">{svc.waiting}</div>
                  </div>
                  <div className="rounded-xl bg-[#7857FF]/15 p-2.5 text-center">
                    <div className="text-[10px] font-semibold text-[#7857FF]">Serving</div>
                    <div className="font-mono text-lg font-bold text-[#7857FF]">{svc.serving}</div>
                  </div>
                  <div className="rounded-xl bg-[#22C58B]/15 p-2.5 text-center">
                    <div className="text-[10px] font-semibold text-[#138A5E]">Done</div>
                    <div className="font-mono text-lg font-bold text-[#138A5E]">{svc.completed}</div>
                  </div>
                </div>

                {svc.currentServing.length > 0 ? (
                  <div className="mt-4 space-y-1.5">
                    <div className="text-xs font-semibold text-[#101426]/60">Now Serving</div>
                    {svc.currentServing.map((cs) => (
                      <div key={cs.token} className="flex items-center justify-between rounded-xl bg-[#F7F8FC] px-3 py-2 text-[11px]">
                        <span className="font-mono font-semibold text-[#101426]">{cs.token}</span>
                        <span className="text-[#101426]/60">{cs.counter}</span>
                      </div>
                    ))}
                  </div>
                ) : svc.openCounters > 0 ? (
                  <div className="mt-4 text-center">
                    <p className="text-xs text-[#101426]/50">Counters open — no one being served</p>
                    <Link to="/get-token" className="mt-2 inline-flex items-center gap-1 rounded-xl border border-[#7857FF]/40 bg-[#E9E5FF]/50 px-3 py-1.5 text-xs font-semibold text-[#7857FF] hover:bg-[#E9E5FF]">
                      <ArrowRight className="h-3 w-3" />
                      Join Queue
                    </Link>
                  </div>
                ) : (
                  <div className="mt-4 text-center">
                    <p className="text-xs text-[#101426]/50">All counters closed</p>
                    <Link to="/admin" className="mt-2 inline-flex items-center gap-1 rounded-xl border border-[#101426]/12 bg-white px-3 py-1.5 text-xs font-semibold text-[#101426] hover:border-[#7857FF]/40">
                      <ShieldCheck className="h-3 w-3" />
                      Staff Console
                    </Link>
                  </div>
                )}

                <div className="mt-4 pt-3 border-t border-[#101426]/8 flex items-center justify-between text-[10px] text-[#101426]/60">
                  <span>Queue: <strong className="font-mono text-[#101426]">{svc.queueDepth}</strong></span>
                  <span>Est. wait: <strong className="font-mono text-[#0C7A85]">{svc.avgEstWait}m</strong></span>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Live Recent Token Activity Feed */}
        <section className="mt-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-bold text-[#101426]">
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-[#38D9E6] animate-pulse" />
              </span>
              Live Recent Activity
            </h2>
          </div>
          <div className="rounded-3xl border border-[#101426]/8 bg-white shadow-card overflow-hidden">
            <div className="bg-[#F7F8FC] px-6 py-4 border-b border-[#101426]/8">
              <div className="flex items-center justify-between text-xs font-semibold text-[#101426]/60">
                <span>Token</span>
                <span>Customer</span>
                <span>Service / Location</span>
                <span>Status</span>
                <span>Priority</span>
                <span>Time</span>
              </div>
            </div>
            <div className="divide-y divide-[#101426]/6 max-h-96 overflow-y-auto">
              {recentActivity.length === 0 ? (
                <div className="p-8 text-center text-[#101426]/55">
                  <Ticket className="mx-auto h-10 w-10 text-[#101426]/25" />
                  <p className="mt-2 font-semibold">No token activity today</p>
                  <p className="text-xs">Generate a token to see live feed</p>
                </div>
              ) : (
                recentActivity.map((tok) => (
                  <Link
                    key={tok.id}
                    to={`/track/${encodeURIComponent(tok.token_number)}`}
                    className="flex items-center justify-between p-4 hover:bg-[#F7F8FC] transition"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className={`w-2 h-2 rounded-full ${tok.status === 'serving' ? 'bg-[#38D9E6] animate-pulse' : tok.status === 'almost_your_turn' ? 'bg-[#FFB84D]' : tok.status === 'waiting' ? 'bg-[#101426]/40' : tok.status === 'completed' ? 'bg-[#22C58B]' : 'bg-[#FF647C]'}`} />
                      <div>
                        <div className="font-mono text-sm font-bold text-[#101426]">{tok.token_number}</div>
                        <div className="text-[11px] text-[#101426]/60">{tok.customer_display_name}</div>
                      </div>
                    </div>
                    <div className="text-right min-w-[140px] text-[11px] text-[#101426]/60">
                      <div className="font-medium text-[#101426]">{serviceMap.get(tok.service_id)?.name ?? 'Service'}</div>
                      <div>{locationMap.get(tok.location_id)?.name ?? 'Center'}</div>
                    </div>
                    <div className="min-w-[80px]">
                      <StatusBadge status={tok.status} />
                    </div>
                    <div className="min-w-[70px] text-center">
                      <PriorityBadge priority={tok.priority} />
                    </div>
                    <div className="min-w-[80px] text-right text-[10px] text-[#101426]/50">
                      {new Date(tok.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Quick Actions */}
        <section className="mt-8">
          <h2 className="font-display text-xl font-bold text-[#101426] mb-4">Quick Actions</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link to="/get-token" className="flex flex-col gap-2 rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card hover:border-[#7857FF]/40 transition">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#7857FF]/15 text-[#7857FF]">
                <Ticket className="h-6 w-6" />
              </div>
              <h3 className="font-display text-base font-bold text-[#101426]">Join a Queue</h3>
              <p className="text-xs text-[#101426]/60">Get a digital token instantly</p>
            </Link>
            <Link to="/track" className="flex flex-col gap-2 rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card hover:border-[#7857FF]/40 transition">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#38D9E6]/15 text-[#0C7A85]">
                <Activity className="h-6 w-6" />
              </div>
              <h3 className="font-display text-base font-bold text-[#101426]">Live Tracker</h3>
              <p className="text-xs text-[#101426]/60">Monitor any token in real-time</p>
            </Link>
            <Link to="/lounge" className="flex flex-col gap-2 rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card hover:border-[#7857FF]/40 transition">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFB84D]/15 text-[#996000]">
                <Gamepad2 className="h-6 w-6" />
              </div>
              <h3 className="font-display text-base font-bold text-[#101426]">Game Lounge</h3>
              <p className="text-xs text-[#101426]/60">Play while you wait</p>
            </Link>
            <Link to="/settings" className="flex flex-col gap-2 rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card hover:border-[#7857FF]/40 transition">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#22C58B]/15 text-[#138A5E]">
                <Settings className="h-6 w-6" />
              </div>
              <h3 className="font-display text-base font-bold text-[#101426]">Preferences</h3>
              <p className="text-xs text-[#101426]/60">Alerts, theme, and more</p>
            </Link>
          </div>
        </section>
      </div>
    </PageTransition>
  );
}