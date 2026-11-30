import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Gamepad2,
  Headset,
  Landmark,
  QrCode,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Ticket,
  TrendingDown,
  Users,
  Zap,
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
      'Patients wait comfortably from home or nearby cafes until their consultation window opens.',
    icon: Stethoscope,
    accent: 'text-[#0066FF] bg-[#0066FF]/10',
  },
  {
    name: 'Bank',
    subtitle: 'Tellers, Loans & Wealth',
    description:
      'Route customers to specialized advisory or teller desks with real-time wait transparency.',
    icon: Landmark,
    accent: 'text-[#0B1B3A] bg-[#0B1B3A]/10',
  },
  {
    name: 'Government Office',
    subtitle: 'Passports, Permits & IDs',
    description:
      'Eliminate packed waiting halls with fair, sequence-locked digital ticketing and QR check-in.',
    icon: Building2,
    accent: 'text-cyan-700 bg-cyan-500/15',
  },
  {
    name: 'Customer Service',
    subtitle: 'Repairs, Billing & Support',
    description:
      'Balance walk-in load across service bays with smart least-crowded counter recommendations.',
    icon: Headset,
    accent: 'text-indigo-700 bg-indigo-500/10',
  },
];

export function LandingPage() {
  const [liveTokens, setLiveTokens] = useState<TokenRecord[]>([]);
  const [locationCount, setLocationCount] = useState<number>(0);
  const [counterCount, setCounterCount] = useState<number>(0);
  const [serviceCount, setServiceCount] = useState<number>(0);
  const [loadingStats, setLoadingStats] = useState<boolean>(isSupabaseConfigured);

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
      // Errors handled gracefully; banner prompts configuration if needed
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    loadLiveSnapshot();
  }, [loadLiveSnapshot]);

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

  return (
    <div className="overflow-hidden">
      {/* HERO SECTION */}
      <section className="relative bg-architectural-grid border-b border-[#E7E0D2] py-16 sm:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E7E0D2] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B1B3A] shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-[#06B6D4] animate-pulse" />
              Real-Time PostgreSQL Queue Engine
            </div>

            <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-[#0B1B3A] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
              Skip the Line.{' '}
              <span className="bg-gradient-to-r from-[#0066FF] to-[#06B6D4] bg-clip-text text-transparent">
                Not Your Time.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#0B1B3A]/72 sm:text-lg">
              QueueLess replaces physical waiting rooms at clinics, banks, civic offices, and service hubs with instant QR digital tokens, live Supabase Realtime tracking, and smart wait-time forecasting.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/get-token"
                className="inline-flex items-center gap-2 rounded-2xl bg-[#0B1B3A] px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#0B1B3A]/15 transition hover:bg-[#0066FF]"
              >
                <Ticket className="h-4 w-4 text-cyan-400" />
                Get Your Token
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/track"
                className="inline-flex items-center gap-2 rounded-2xl border border-[#E7E0D2] bg-white px-6 py-3.5 text-sm font-semibold text-[#0B1B3A] shadow-xs transition hover:border-[#0066FF]/40 hover:text-[#0066FF]"
              >
                <Activity className="h-4 w-4 text-[#0066FF]" />
                Track Live Queue
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-[#E7E0D2] pt-6 sm:max-w-lg">
              <div>
                <div className="font-display text-2xl font-extrabold tabular-nums text-[#0B1B3A]">
                  {isSupabaseConfigured ? (loadingStats ? '…' : locationCount) : '4+'}
                </div>
                <div className="text-xs font-medium text-[#0B1B3A]/60">
                  Service Centers
                </div>
              </div>
              <div>
                <div className="font-display text-2xl font-extrabold tabular-nums text-[#0066FF]">
                  {isSupabaseConfigured ? (loadingStats ? '…' : counterCount) : '10+'}
                </div>
                <div className="text-xs font-medium text-[#0B1B3A]/60">
                  Open Counters
                </div>
              </div>
              <div>
                <div className="font-display text-2xl font-extrabold tabular-nums text-[#0B1B3A]">
                  &lt; 2s
                </div>
                <div className="text-xs font-medium text-[#0B1B3A]/60">
                  Realtime Sync
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right Live Telemetry Preview Panel */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="relative"
          >
            <div className="rounded-3xl border border-[#E7E0D2] bg-white p-6 shadow-[0_24px_60px_-24px_rgba(11,27,58,0.18)] sm:p-7">
              <div className="flex items-center justify-between border-b border-[#E7E0D2] pb-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#0066FF]">
                    Live Floor Telemetry
                  </span>
                  <h2 className="mt-0.5 font-display text-lg font-bold text-[#0B1B3A]">
                    Active Queue Pulse
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  {isSupabaseConfigured ? 'Connected' : 'Ready to Connect'}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-[#FAF8F4] p-3.5">
                  <div className="text-[11px] font-medium text-[#0B1B3A]/60">
                    Waiting
                  </div>
                  <div className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#0B1B3A]">
                    {isSupabaseConfigured ? activeWaiting : '—'}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#0066FF]/8 p-3.5">
                  <div className="text-[11px] font-medium text-[#0052D4]">
                    Serving
                  </div>
                  <div className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#0052D4]">
                    {isSupabaseConfigured ? currentlyServing.length : '—'}
                  </div>
                </div>
                <div className="rounded-2xl bg-cyan-500/10 p-3.5">
                  <div className="text-[11px] font-medium text-cyan-800">
                    Completed
                  </div>
                  <div className="mt-1 font-display text-2xl font-extrabold tabular-nums text-cyan-800">
                    {isSupabaseConfigured ? completedToday : '—'}
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#0B1B3A]/65">
                  <span>Now Calling</span>
                  <span>{serviceCount > 0 ? `${serviceCount} active services` : 'PostgreSQL Live'}</span>
                </div>

                {currentlyServing.length > 0 ? (
                  currentlyServing.slice(0, 3).map((tok) => (
                    <Link
                      key={tok.id}
                      to={`/track/${encodeURIComponent(tok.token_number)}`}
                      className="flex items-center justify-between rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] px-4 py-3 transition hover:border-[#0066FF]/40"
                    >
                      <div className="flex items-center gap-3">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#06B6D4] animate-pulse" />
                        <div>
                          <div className="font-mono text-sm font-bold text-[#0B1B3A]">
                            {tok.token_number}
                          </div>
                          <div className="text-xs text-[#0B1B3A]/60">
                            {tok.customer_display_name}
                          </div>
                        </div>
                      </div>
                      <span className="rounded-lg bg-[#0B1B3A] px-2.5 py-1 text-[11px] font-semibold text-white">
                        Serving
                      </span>
                    </Link>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-[#E7E0D2] bg-[#FAF8F4] px-4 py-5 text-center text-xs text-[#0B1B3A]/65">
                    {isSupabaseConfigured
                      ? 'No tokens currently at a counter. Generate a token or call next from the Staff Console.'
                      : 'Configure Supabase in .env and run schema.sql + seed.sql to stream live tokens here.'}
                  </div>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#E7E0D2] pt-4 text-xs text-[#0B1B3A]/65">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#0066FF]" />
                  Smart counter load balancing active
                </span>
                <Link
                  to="/get-token"
                  className="font-semibold text-[#0066FF] hover:underline"
                >
                  Issue token →
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-widest text-[#0066FF]">
            How QueueLess Works
          </span>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#0B1B3A]">
            Three steps from arrival to counter
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Choose Center & Smart Counter',
              desc: 'Select your clinic, bank, or civic office. QueueLess inspects live counter loads and recommends the fastest counter automatically.',
              icon: Sparkles,
            },
            {
              step: '02',
              title: 'Receive Atomic QR Token',
              desc: 'PostgreSQL assigns a collision-free sequence number and cryptographic QR pass while preventing duplicate active tickets.',
              icon: QrCode,
            },
            {
              step: '03',
              title: 'Track Live & Arrive on Cue',
              desc: 'Watch people ahead drop in real time. Receive instant in-app alerts when your status switches to Almost Your Turn.',
              icon: Zap,
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.08 }}
                className="rounded-3xl border border-[#E7E0D2] bg-white p-7 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0B1B3A] text-cyan-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-sm font-bold text-[#0B1B3A]/35">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-[#0B1B3A]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#0B1B3A]/68">
                  {item.desc}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* SUPPORTED CATEGORIES */}
      <section className="border-y border-[#E7E0D2] bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#0066FF]">
                Supported Service Categories
              </span>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#0B1B3A]">
                Purpose-built for high-traffic lobbies
              </h2>
            </div>
            <Link
              to="/get-token"
              className="text-sm font-semibold text-[#0066FF] hover:underline"
            >
              Browse all locations →
            </Link>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.name}
                  to={`/get-token?category=${encodeURIComponent(cat.name)}`}
                  className="group flex flex-col justify-between rounded-3xl border border-[#E7E0D2] bg-[#FAF8F4] p-6 transition hover:-translate-y-0.5 hover:border-[#0066FF]/40 hover:bg-white hover:shadow-md"
                >
                  <div>
                    <div
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${cat.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-bold text-[#0B1B3A]">
                      {cat.name}
                    </h3>
                    <div className="mt-0.5 text-xs font-semibold text-[#0066FF]">
                      {cat.subtitle}
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#0B1B3A]/68">
                      {cat.description}
                    </p>
                  </div>
                  <div className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#0B1B3A] group-hover:text-[#0066FF]">
                    Get {cat.name} Token
                    <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* STATISTICS & BENEFITS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 rounded-3xl bg-[#0B1B3A] p-8 text-white sm:p-12 lg:grid-cols-2 lg:items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-cyan-400">
              Operational Impact
            </span>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight">
              Designed for calm lobbies and faster throughput
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-white/75">
              Staff gain one-click queue progression, emergency priority escalation, pause/resume controls, and QR verification backed by PostgreSQL Row Level Security.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-white/85">
              {[
                'Atomic sequence locks eliminate duplicate or skipped numbers under peak load',
                'Dynamic wait estimation reacts immediately when queues pause or priorities shift',
                'Role-protected Staff Console with live hourly throughput & wait analytics',
              ].map((benefit) => (
                <li key={benefit} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {[
              {
                icon: TrendingDown,
                value: '68%',
                label: 'Less Lobby Crowding',
                sub: 'Customers wait remotely',
              },
              {
                icon: Clock,
                value: 'Real-Time',
                label: 'Wait Estimation',
                sub: 'Per-counter speed aware',
              },
              {
                icon: ShieldCheck,
                value: 'RLS + RPC',
                label: 'Bank-Grade Integrity',
                sub: 'Protected staff operations',
              },
              {
                icon: QrCode,
                value: 'Instant QR',
                label: 'Counter Verification',
                sub: 'Tamper-checked tokens',
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-white/10 bg-white/5 p-5"
                >
                  <Icon className="h-5 w-5 text-cyan-400" />
                  <div className="mt-3 font-display text-2xl font-extrabold text-white">
                    {stat.value}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-cyan-200">
                    {stat.label}
                  </div>
                  <div className="mt-1 text-[11px] text-white/60">{stat.sub}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* LIVE TOKEN DASHBOARD */}
      <section className="border-y border-[#E7E0D2] bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#0066FF]">
                Live Queue Dashboard
              </span>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#0B1B3A]">
                Real-time token status across all centers
              </h2>
            </div>
            <Link
              to="/track"
              className="text-sm font-semibold text-[#0066FF] hover:underline"
            >
              View full tracker →
            </Link>
          </div>

          {/* KPI Cards */}
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: 'Waiting', value: liveTokens.filter(t => t.status === 'waiting').length, icon: Users, color: 'text-amber-700', bg: 'bg-amber-50' },
              { label: 'Almost Your Turn', value: liveTokens.filter(t => t.status === 'almost_your_turn').length, icon: Clock, color: 'text-amber-700', bg: 'bg-amber-50' },
              { label: 'Serving Now', value: liveTokens.filter(t => t.status === 'serving').length, icon: Activity, color: 'text-[#0066FF]', bg: 'bg-[#0066FF]/10' },
              { label: 'Completed', value: liveTokens.filter(t => t.status === 'completed').length, icon: CheckCircle2, color: 'text-emerald-700', bg: 'bg-emerald-50' },
              { label: 'Total Today', value: liveTokens.length, icon: Ticket, color: 'text-[#0B1B3A]', bg: 'bg-[#FAF8F4]' },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div key={stat.label} className="rounded-2xl border border-[#E7E0D2] bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0B1B3A]/60">{stat.label}</span>
                    <Icon className={`h-4 w-4 ${stat.color}`} />
                  </div>
                  <div className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[#0B1B3A]">{stat.value}</div>
                </div>
              );
            })}
          </div>

          {/* Live Token Feed */}
          <div className="mt-8 rounded-3xl border border-[#E7E0D2] bg-white overflow-hidden">
            <div className="bg-[#FAF8F4] px-6 py-4 border-b border-[#E7E0D2]">
              <h3 className="font-display text-lg font-bold text-[#0B1B3A]">Live Token Feed</h3>
              <p className="mt-0.5 text-xs text-[#0B1B3A]/55">Updates in real-time via Supabase Realtime</p>
            </div>
            <div className="divide-y divide-[#E7E0D2] max-h-96 overflow-y-auto">
              {liveTokens.length === 0 ? (
                <div className="p-8 text-center text-[#0B1B3A]/55">
                  <Ticket className="mx-auto h-10 w-10 text-[#0B1B3A]/30" />
                  <p className="mt-2">No tokens today. Generate a token to see live data.</p>
                </div>
              ) : (
                liveTokens.slice(0, 20).map((tok) => (
                  <Link
                    key={tok.id}
                    to={`/track/${encodeURIComponent(tok.token_number)}`}
                    className="flex items-center justify-between p-4 hover:bg-[#FAF8F4] transition"
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-2 h-2 rounded-full ${tok.status === 'serving' ? 'bg-cyan-400 animate-pulse' : tok.status === 'almost_your_turn' ? 'bg-amber-400' : tok.status === 'waiting' ? 'bg-slate-400' : 'bg-emerald-400'}`} />
                      <div>
                        <div className="font-mono text-sm font-bold text-[#0B1B3A]">{tok.token_number}</div>
                        <div className="text-xs text-[#0B1B3A]/55">{tok.customer_display_name}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-medium text-[#0B1B3A]/60 hidden sm:inline">{tok.status.replace('_', ' ')}</span>
                      <StatusBadge status={tok.status as TokenStatus} />
                    </div>
                  </Link>
                ))
              )}
            </div>
            {liveTokens.length > 20 && (
              <div className="p-4 text-center border-t border-[#E7E0D2]">
                <Link to="/track" className="text-sm font-semibold text-[#0066FF] hover:underline">
                  View all {liveTokens.length} tokens →
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* WAITING LOUNGE GAMES */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-widest text-[#0066FF]">
            Waiting Lounge Games
          </span>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#0B1B3A]">
            Turn wait time into play time
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#0B1B3A]/70">
            Customers waiting for their turn can challenge each other to quick, fun games right from their queue tracker. No app install needed — just tap "Open Game Lounge" on your live token page.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="rounded-3xl border border-[#E7E0D2] bg-white p-7 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                <span className="text-2xl">⭘✕</span>
              </div>
              <span className="font-mono text-sm font-bold text-[#0B1B3A]/35">01</span>
            </div>
            <h3 className="mt-5 font-display text-lg font-bold text-[#0B1B3A]">Tic-Tac-Toe</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#0B1B3A]/68">
              Classic 3×3 grid. First to line up three wins. Perfect for a quick match while you wait — games last under 30 seconds.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-[#0B1B3A]/68">
              {[
                'Real-time multiplayer via Supabase Realtime',
                'Visual win-line highlight & draw detection',
                'Instant rematch with one tap',
              ].map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.08 }}
            className="rounded-3xl border border-[#E7E0D2] bg-white p-7 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
                <span className="text-2xl">✊✋✌️</span>
              </div>
              <span className="font-mono text-sm font-bold text-[#0B1B3A]/35">02</span>
            </div>
            <h3 className="mt-5 font-display text-lg font-bold text-[#0B1B3A]">Rock Paper Scissors</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#0B1B3A]/68">
              Best of 3 rounds. Lock in your choice, wait for your opponent, and see who wins the round. Fast, fair, and fun.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-[#0B1B3A]/68">
              {[
                'Best-of-3 format with round history',
                'Sealed choices prevent cheating',
                'Score tracking & auto-advance to next round',
              ].map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>

        <div className="mt-8 rounded-3xl border border-[#E7E0D2] bg-[#FAF8F4] p-6 sm:p-8">
          <div className="flex flex-col items-center justify-center gap-4 text-center sm:flex-row sm:text-left">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0B1B3A]">
                How It Works
              </h3>
              <p className="mt-1 text-sm text-[#0B1B3A]/60">
                1. Get your digital token &nbsp;2. Tap "Open Game Lounge" on the live tracker &nbsp;3. Create or join a room &nbsp;4. Play while you wait!
              </p>
            </div>
            <Link
              to="/get-token"
              className="inline-flex items-center gap-2 rounded-2xl bg-[#0066FF] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0052D4]"
            >
              <Gamepad2 className="h-4 w-4" />
              Try Game Lounge
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
