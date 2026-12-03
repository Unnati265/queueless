import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  Clock,
  Gamepad2,
  Headset,
  Landmark,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Ticket,
  Users,
} from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  fetchCounters,
  fetchLocations,
  fetchServices,
  fetchTodayPublicTokens,
} from '../lib/api';
import { useRealtimeQueue } from '../hooks/useRealtimeQueue';
import { StatusBadge } from '../components/StatusBadge';
import { BenefitsSection } from '../components/BenefitsSection';
import { SaaSSections } from '../components/SaaSSections';
import { AnimatedNumber, PageTransition, Skeleton } from '../components/MotionPrimitives';
import type { ServiceCategory, TokenRecord, TokenStatus } from '../types/queue';

const CATEGORIES: {
  name: ServiceCategory;
  subtitle: string;
  description: string;
  icon: typeof Stethoscope;
  accent: string;
}[] = [
  {
    name: 'Clinic',
    subtitle: 'OPD, Diagnostics & Labs',
    description:
      'Patients wait comfortably outside crowded waiting rooms until their doctor desk calls them.',
    icon: Stethoscope,
    accent: 'text-[#7857FF] bg-[#E9E5FF]',
  },
  {
    name: 'Bank',
    subtitle: 'Tellers, Loans & Wealth',
    description:
      'Route visitors to teller or advisory suites with transparent real-time wait forecasts.',
    icon: Landmark,
    accent: 'text-[#0C7A85] bg-[#38D9E6]/18',
  },
  {
    name: 'Government Office',
    subtitle: 'Passports, Permits & IDs',
    description:
      'Fair, sequence-locked ticketing with senior citizen and urgent priority fast-tracking.',
    icon: Building2,
    accent: 'text-[#101426] bg-[#101426]/8',
  },
  {
    name: 'Customer Service',
    subtitle: 'Repairs, Billing & Support',
    description:
      'Balance walk-in load automatically using smart least-crowded counter recommendations.',
    icon: Headset,
    accent: 'text-[#138A5E] bg-[#22C58B]/15',
  },
];

const DEMO_STAGES = [
  {
    step: 'Check-In',
    token: 'MED-1202-004',
    status: 'waiting' as TokenStatus,
    pos: '#3 in queue',
    wait: '~14 min',
    note: 'Smartly routed to Desk A2 (shortest line)',
  },
  {
    step: 'Turn Approaching',
    token: 'MED-1202-004',
    status: 'almost_your_turn' as TokenStatus,
    pos: '#1 next up',
    wait: '~4 min',
    note: 'Live alert triggered on customer tracker',
  },
  {
    step: 'Counter Call',
    token: 'MED-1202-004',
    status: 'serving' as TokenStatus,
    pos: 'Now Serving',
    wait: '0 min',
    note: 'QR pass verified at Desk A2',
  },
];

export function LandingPage() {
  const [liveTokens, setLiveTokens] = useState<TokenRecord[]>([]);
  const [locationCount, setLocationCount] = useState<number>(0);
  const [counterCount, setCounterCount] = useState<number>(0);
  const [serviceCount, setServiceCount] = useState<number>(0);
  const [loadingStats, setLoadingStats] = useState<boolean>(isSupabaseConfigured);
  const [demoIndex, setDemoIndex] = useState(0);

  const loadLiveSnapshot = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoadingStats(false);
      return;
    }
    try {
      const [locs, svcs, ctrs, toks] = await Promise.all([
        fetchLocations(),
        fetchServices(),
        fetchCounters(),
        fetchTodayPublicTokens(),
      ]);
      setLocationCount(locs.length);
      setServiceCount(svcs.length);
      setCounterCount(ctrs.filter((c) => c.status === 'open').length);
      setLiveTokens(toks);
    } catch {
      // Handled gracefully
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    loadLiveSnapshot();
  }, [loadLiveSnapshot]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setDemoIndex((i) => (i + 1) % DEMO_STAGES.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, []);

  useRealtimeQueue({
    channelName: 'landing-live-snapshot',
    onUpdate: loadLiveSnapshot,
    enabled: isSupabaseConfigured,
  });

  const activeWaiting = liveTokens.filter(
    (t) => t.status === 'waiting' || t.status === 'almost_your_turn'
  ).length;
  const currentlyServing = liveTokens.filter((t) => t.status === 'serving');
  const completedToday = liveTokens.filter((t) => t.status === 'completed').length;
  const currentDemo = DEMO_STAGES[demoIndex];

  return (
    <PageTransition>
      <div className="overflow-hidden">
        {/* DARK MIDNIGHT HERO */}
        <section className="relative bg-[#101426] bg-architectural-grid py-16 text-white sm:py-24">
          <div
            className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-[#7857FF]/22 blur-[110px]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-[#38D9E6]/18 blur-[110px]"
            aria-hidden="true"
          />

          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.12fr_0.88fr] lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-[#38D9E6] backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-[#38D9E6] animate-pulse" />
                Live PostgreSQL &amp; Supabase Realtime Queue Engine
              </div>

              <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.5rem] lg:leading-[1.06]">
                Skip the Line.{' '}
                <span className="bg-gradient-to-r from-[#7857FF] via-[#A992FF] to-[#38D9E6] bg-clip-text text-transparent">
                  Not Your Time.
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
                Replace crowded waiting rooms with atomic QR tokens, senior &amp; emergency fast-track priority, real-time wait forecasts, and an interactive Waiting Lounge with live multiplayer &amp; Minimax AI bots.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/get-token"
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#7857FF] px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#7857FF]/30 transition hover:bg-[#6542F5] active:scale-[0.98]"
                >
                  <Ticket className="h-4 w-4 text-[#38D9E6]" />
                  Join a Queue
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#features"
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-md transition hover:border-[#38D9E6]/50 hover:bg-white/10"
                >
                  <Sparkles className="h-4 w-4 text-[#38D9E6]" />
                  Explore Features
                </a>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-6 sm:max-w-lg">
                <div>
                  <div className="font-display text-2xl font-extrabold text-white">
                    {isSupabaseConfigured ? (
                      loadingStats ? '…' : <AnimatedNumber value={locationCount} />
                    ) : (
                      '4'
                    )}
                  </div>
                  <div className="text-xs font-medium text-white/60">
                    Service Centers
                  </div>
                </div>
                <div>
                  <div className="font-display text-2xl font-extrabold text-[#38D9E6]">
                    {isSupabaseConfigured ? (
                      loadingStats ? '…' : <AnimatedNumber value={counterCount} />
                    ) : (
                      '10'
                    )}
                  </div>
                  <div className="text-xs font-medium text-white/60">
                    Open Counters
                  </div>
                </div>
                <div>
                  <div className="font-display text-2xl font-extrabold text-white">
                    {isSupabaseConfigured ? (
                      loadingStats ? '…' : <AnimatedNumber value={serviceCount} />
                    ) : (
                      '8'
                    )}
                  </div>
                  <div className="text-xs font-medium text-white/60">
                    Active Desks
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Interactive Animated Queue Demo + Live Pulse Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="space-y-4"
            >
              {/* Animated Queue Lifecycle Preview */}
              <div className="rounded-3xl border border-white/12 bg-[#191D3A]/90 p-6 shadow-elevated backdrop-blur-xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#38D9E6]">
                      Interactive Workflow Demo
                    </span>
                    <h2 className="mt-0.5 font-display text-base font-bold text-white">
                      {currentDemo.step}
                    </h2>
                  </div>
                  <div className="flex gap-1.5">
                    {DEMO_STAGES.map((st, i) => (
                      <button
                        key={st.step}
                        type="button"
                        onClick={() => setDemoIndex(i)}
                        aria-label={`Preview step ${st.step}`}
                        className={`h-2 rounded-full transition-all ${
                          i === demoIndex
                            ? 'w-7 bg-[#38D9E6]'
                            : 'w-2 bg-white/25 hover:bg-white/45'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="mt-5 rounded-2xl border border-white/10 bg-[#101426] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-white/50">
                        Sample Digital Pass
                      </div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-white">
                        {currentDemo.token}
                      </div>
                    </div>
                    <StatusBadge status={currentDemo.status} />
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-white/5 px-3 py-2">
                      <span className="text-white/55">Position</span>
                      <div className="mt-0.5 font-bold text-white">{currentDemo.pos}</div>
                    </div>
                    <div className="rounded-xl bg-white/5 px-3 py-2">
                      <span className="text-white/55">Est. Wait</span>
                      <div className="mt-0.5 font-bold text-[#38D9E6]">{currentDemo.wait}</div>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-white/70">{currentDemo.note}</p>
                </div>

                {/* Live Floor Counters from Supabase */}
                <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-2xl bg-white/5 p-3">
                    <div className="text-[11px] text-white/55">Waiting</div>
                    <div className="mt-0.5 font-display text-xl font-extrabold text-white">
                      {isSupabaseConfigured ? <AnimatedNumber value={activeWaiting} /> : '—'}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#7857FF]/25 p-3">
                    <div className="text-[11px] text-[#E9E5FF]">Serving</div>
                    <div className="mt-0.5 font-display text-xl font-extrabold text-[#38D9E6]">
                      {isSupabaseConfigured ? (
                        <AnimatedNumber value={currentlyServing.length} />
                      ) : (
                        '—'
                      )}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#22C58B]/15 p-3">
                    <div className="text-[11px] text-[#22C58B]">Completed</div>
                    <div className="mt-0.5 font-display text-xl font-extrabold text-white">
                      {isSupabaseConfigured ? <AnimatedNumber value={completedToday} /> : '—'}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* SUPPORTED SERVICE CATEGORIES */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#7857FF]">
                Multi-Industry Architecture
              </span>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#101426]">
                Built for clinics, banks, civic desks &amp; support hubs
              </h2>
            </div>
            <Link
              to="/get-token"
              className="text-sm font-semibold text-[#7857FF] hover:underline"
            >
              Join a live queue →
            </Link>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.name}
                  to={`/get-token?category=${encodeURIComponent(cat.name)}`}
                  className="group flex flex-col justify-between rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card transition hover:-translate-y-1 hover:border-[#7857FF]/40"
                >
                  <div>
                    <div
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${cat.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-bold text-[#101426]">
                      {cat.name}
                    </h3>
                    <div className="mt-0.5 text-xs font-semibold text-[#7857FF]">
                      {cat.subtitle}
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#101426]/65">
                      {cat.description}
                    </p>
                  </div>
                  <div className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#101426] group-hover:text-[#7857FF]">
                    Get {cat.name} Token
                    <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <BenefitsSection />

        {/* HOW IT WORKS & PRIORITY FAIRNESS */}
        <section className="border-y border-[#101426]/8 bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-center">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-[#7857FF]">
                  How QueueLess Works
                </span>
                <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#101426]">
                  Intelligent flow from digital check-in to counter verification
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#101426]/68">
                  Every queue mutation runs inside atomic PostgreSQL RPC transactions—eliminating race conditions while keeping Emergency and Senior Citizen (60+) visitors prioritized automatically.
                </p>

                <div className="mt-6 space-y-4">
                  {[
                    {
                      icon: Sparkles,
                      title: 'Smart Least-Crowded Counter Routing',
                      desc: 'Inspects real-time counter queue depth and average handling times before issuing your pass.',
                    },
                    {
                      icon: ShieldAlert,
                      title: 'Emergency & Senior (60+) Priority Tiers',
                      desc: 'Urgent medical cases and senior citizens are automatically ranked ahead of standard queues.',
                    },
                    {
                      icon: QrCode,
                      title: 'Cryptographic QR Verification',
                      desc: 'Staff verify authentic tokens instantaneously at the counter with zero manual lookup errors.',
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.title} className="flex items-start gap-3.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E9E5FF] text-[#7857FF]">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="font-display text-sm font-bold text-[#101426]">
                            {item.title}
                          </h3>
                          <p className="mt-0.5 text-xs leading-relaxed text-[#101426]/65">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Illustrative Product Scenarios (explicitly labeled illustrative) */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-3xl border border-[#101426]/8 bg-[#F7F8FC] p-6">
                  <span className="rounded-full bg-[#E9E5FF] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#7857FF]">
                    Product Scenario • Clinic
                  </span>
                  <h3 className="mt-3 font-display text-base font-bold text-[#101426]">
                    Zero-Crowding Outpatient Lobby
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#101426]/65">
                    Senior visitors check in with 60+ priority from reception or mobile, track their exact queue position remotely, and step in only when alerted.
                  </p>
                </div>

                <div className="rounded-3xl border border-[#101426]/8 bg-[#F7F8FC] p-6">
                  <span className="rounded-full bg-[#38D9E6]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0C7A85]">
                    Product Scenario • Bank
                  </span>
                  <h3 className="mt-3 font-display text-base font-bold text-[#101426]">
                    Balanced Teller Throughput
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#101426]/65">
                    When Teller 1 handles a complex wire transfer, Smart Auto-Assign routes incoming deposits to Teller 2 automatically.
                  </p>
                </div>

                <div className="rounded-3xl border border-[#101426]/8 bg-[#101426] p-6 text-white sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-widest text-[#38D9E6]">
                        Waiting Lounge Experience
                      </span>
                      <h3 className="mt-1 font-display text-lg font-bold">
                        Multiplayer &amp; Minimax AI Bot Games
                      </h3>
                      <p className="mt-1 max-w-md text-xs text-white/70">
                        Waiting customers can challenge each other over Supabase Realtime or face Pip, Nova, and Cipher (Minimax AI) while keeping live queue turn alerts pinned.
                      </p>
                    </div>
                    <Link
                      to="/lounge"
                      className="inline-flex items-center gap-2 rounded-xl bg-[#7857FF] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#6542F5]"
                    >
                      <Gamepad2 className="h-4 w-4 text-[#38D9E6]" />
                      Open Game Lounge
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* LIVE TOKEN BOARD FROM SUPABASE */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#7857FF]">
                Live PostgreSQL Feed
              </span>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#101426]">
                Today&apos;s Real-Time Queue Activity
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <Link
                to="/dashboard"
                className="text-sm font-semibold text-[#101426]/75 hover:text-[#7857FF]"
              >
                User Dashboard
              </Link>
              <Link
                to="/track"
                className="text-sm font-semibold text-[#7857FF] hover:underline"
              >
                Full Live Tracker →
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                label: 'Waiting',
                value: liveTokens.filter((t) => t.status === 'waiting').length,
                icon: Users,
                color: 'text-[#101426]',
              },
              {
                label: 'Almost Your Turn',
                value: liveTokens.filter((t) => t.status === 'almost_your_turn').length,
                icon: Clock,
                color: 'text-[#996000]',
              },
              {
                label: 'Serving Now',
                value: currentlyServing.length,
                icon: Activity,
                color: 'text-[#0C7A85]',
              },
              {
                label: 'Completed',
                value: completedToday,
                icon: CheckCircle2,
                color: 'text-[#138A5E]',
              },
              {
                label: 'Total Today',
                value: liveTokens.length,
                icon: Ticket,
                color: 'text-[#7857FF]',
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-[#101426]/8 bg-white p-5 shadow-card"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#101426]/60">
                      {stat.label}
                    </span>
                    <Icon className={`h-4 w-4 ${stat.color}`} />
                  </div>
                  <div
                    className={`mt-2 font-display text-3xl font-extrabold ${stat.color}`}
                  >
                    {loadingStats ? (
                      <Skeleton className="h-8 w-14" />
                    ) : (
                      <AnimatedNumber value={stat.value} />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 overflow-hidden rounded-3xl border border-[#101426]/8 bg-white shadow-card">
            <div className="flex items-center justify-between border-b border-[#101426]/8 bg-[#F7F8FC] px-6 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#101426]">
                  Live Token Feed
                </h3>
                <p className="text-xs text-[#101426]/55">
                  Synchronized directly from Supabase PostgreSQL
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#22C58B]/15 px-3 py-1 text-xs font-bold text-[#138A5E]">
                <span className="h-2 w-2 rounded-full bg-[#22C58B] animate-pulse" />
                Live
              </span>
            </div>

            {loadingStats ? (
              <div className="space-y-3 p-6">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : liveTokens.length === 0 ? (
              <div className="p-10 text-center">
                <Ticket className="mx-auto h-10 w-10 text-[#101426]/25" />
                <p className="mt-3 text-sm font-semibold text-[#101426]/70">
                  No tokens issued yet today
                </p>
                <p className="mt-1 text-xs text-[#101426]/50">
                  Join a queue to generate the first live token in PostgreSQL.
                </p>
                <Link
                  to="/get-token"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#7857FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6542F5]"
                >
                  Join a Queue
                </Link>
              </div>
            ) : (
              <div className="max-h-80 divide-y divide-[#101426]/6 overflow-y-auto">
                {liveTokens.slice(0, 15).map((tok) => (
                  <Link
                    key={tok.id}
                    to={`/track/${encodeURIComponent(tok.token_number)}`}
                    className="flex items-center justify-between px-6 py-3.5 transition hover:bg-[#F7F8FC]"
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          tok.status === 'serving'
                            ? 'bg-[#38D9E6] animate-pulse'
                            : tok.status === 'almost_your_turn'
                              ? 'bg-[#FFB84D]'
                              : tok.status === 'completed'
                                ? 'bg-[#22C58B]'
                                : 'bg-[#101426]/30'
                        }`}
                      />
                      <div>
                        <div className="font-mono text-sm font-bold text-[#101426]">
                          {tok.token_number}
                        </div>
                        <div className="text-xs text-[#101426]/55">
                          {tok.customer_display_name}
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={tok.status as TokenStatus} />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* GAME SHOWCASE CTA */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="grid gap-6 rounded-3xl bg-gradient-to-br from-[#101426] via-[#191D3A] to-[#101426] p-8 text-white sm:p-10 lg:grid-cols-3 lg:items-center">
            <div className="lg:col-span-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#38D9E6]">
                <Bot className="h-3.5 w-3.5" />
                Waiting Lounge • Multiplayer &amp; AI Bots
              </div>
              <h2 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">
                Challenge a friend or play against our Minimax AI Bot
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-white/75">
                Pick Tic-Tac-Toe or Rock Paper Scissors in multiplayer rooms or solo matches against Pip (Easy), Nova (Medium), and Cipher (Hard Minimax AI).
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <Link
                to="/lounge"
                className="inline-flex items-center gap-2 rounded-2xl bg-[#7857FF] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-[#7857FF]/30 transition hover:bg-[#6542F5]"
              >
                <Gamepad2 className="h-4 w-4 text-[#38D9E6]" />
                Play Now
              </Link>
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                <ShieldCheck className="h-4 w-4 text-[#38D9E6]" />
                Staff Console
              </Link>
            </div>
          </div>
        </section>

        <SaaSSections />
      </div>
    </PageTransition>
  );
}
