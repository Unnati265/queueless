import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  BellRing,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  LogOut,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SkipForward,
  Sliders,
  Sparkles,
  Users,
  Volume2,
} from 'lucide-react';
import { AnimatedNumber, PageTransition, Skeleton } from '../components/MotionPrimitives';
import { QrVerifierPanel } from '../components/QrVerifierPanel';
import { QueueAnalyticsCharts } from '../components/QueueAnalyticsCharts';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRealtimeQueue } from '../hooks/useRealtimeQueue';
import {
  callNextToken,
  completeToken,
  createServiceCounter,
  fetchAdminTodayTokens,
  fetchCounters,
  fetchLocations,
  fetchQueueSettings,
  fetchServices,
  formatApiError,
  generateQueueToken,
  recallToken,
  skipToken,
  toggleCounterStatus,
  toggleQueuePause,
  updateServiceDuration,
  updateTokenPriority,
} from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import type {
  CounterItem,
  CounterStatus,
  LocationItem,
  QueueSettingItem,
  ServiceItem,
  TokenPriority,
  TokenRecord,
  TokenStatus,
} from '../types/queue';

export function AdminDashboardPage() {
  const { user, profile, isStaffOrAdmin, loading: authLoading, signOut } = useAuth();

  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [counters, setCounters] = useState<CounterItem[]>([]);
  const [settings, setSettings] = useState<QueueSettingItem[]>([]);
  const [tokens, setTokens] = useState<TokenRecord[]>([]);

  const [selectedLocationId, setSelectedLocationId] = useState<string>('all');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<TokenStatus | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [durationDrafts, setDurationDrafts] = useState<Record<string, number>>({});

  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInServiceId, setWalkInServiceId] = useState('');
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInPriority, setWalkInPriority] = useState<TokenPriority>('priority');

  const [newCounterOpen, setNewCounterOpen] = useState(false);
  const [newCounterServiceId, setNewCounterServiceId] = useState('');
  const [newCounterName, setNewCounterName] = useState('');
  const [newCounterCode, setNewCounterCode] = useState('');
  const [newCounterStaff, setNewCounterStaff] = useState('');

  const loadAll = useCallback(async (silent = false) => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    try {
      const [locs, svcs, ctrs, qset, toks] = await Promise.all([
        fetchLocations(),
        fetchServices(),
        fetchCounters(),
        fetchQueueSettings(),
        fetchAdminTodayTokens(),
      ]);
      setLocations(locs);
      setServices(svcs);
      setCounters(ctrs);
      setSettings(qset);
      setTokens(toks);

      if (svcs.length > 0) {
        setWalkInServiceId((prev) => prev || svcs[0].id);
        setNewCounterServiceId((prev) => prev || svcs[0].id);
      }

      const drafts: Record<string, number> = {};
      for (const s of svcs) {
        const qs = qset.find((q) => q.service_id === s.id);
        drafts[s.id] = qs?.avg_service_minutes ?? s.avg_service_minutes;
      }
      setDurationDrafts(drafts);
    } catch (err) {
      setBanner({ type: 'error', text: formatApiError(err) });
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isStaffOrAdmin) {
      loadAll();
    }
  }, [isStaffOrAdmin, loadAll]);

  useRealtimeQueue({
    channelName: 'admin-console-realtime',
    onUpdate: () => {
      if (isStaffOrAdmin) loadAll(true);
    },
    enabled: isSupabaseConfigured && isStaffOrAdmin,
  });

  const visibleServices = useMemo(() => {
    return services.filter(
      (s) => selectedLocationId === 'all' || s.location_id === selectedLocationId
    );
  }, [services, selectedLocationId]);

  const visibleCounters = useMemo(() => {
    return counters.filter((c) => {
      const matchLoc =
        selectedLocationId === 'all' || c.location_id === selectedLocationId;
      const matchSvc =
        selectedServiceId === 'all' || c.service_id === selectedServiceId;
      return matchLoc && matchSvc;
    });
  }, [counters, selectedLocationId, selectedServiceId]);

  const filteredTokens = useMemo(() => {
    return tokens.filter((t) => {
      if (selectedLocationId !== 'all' && t.location_id !== selectedLocationId)
        return false;
      if (selectedServiceId !== 'all' && t.service_id !== selectedServiceId)
        return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const nameMatch =
          t.token_private_details?.customer_full_name.toLowerCase().includes(q) ||
          t.customer_display_name.toLowerCase().includes(q);
        const numMatch = t.token_number.toLowerCase().includes(q);
        const phoneMatch =
          t.token_private_details?.customer_phone.toLowerCase().includes(q) ?? false;
        if (!nameMatch && !numMatch && !phoneMatch) return false;
      }
      return true;
    });
  }, [tokens, selectedLocationId, selectedServiceId, statusFilter, searchTerm]);

  const kpis = useMemo(() => {
    const scopeTokens = tokens.filter((t) => {
      if (selectedLocationId !== 'all' && t.location_id !== selectedLocationId)
        return false;
      if (selectedServiceId !== 'all' && t.service_id !== selectedServiceId)
        return false;
      return true;
    });

    const totalToday = scopeTokens.length;
    const waiting = scopeTokens.filter((t) =>
      ['waiting', 'almost_your_turn'].includes(t.status)
    ).length;
    const serving = scopeTokens.filter((t) => t.status === 'serving').length;
    const completed = scopeTokens.filter((t) => t.status === 'completed').length;

    const waitedSamples = scopeTokens.filter((t) => t.called_at);
    const avgWait =
      waitedSamples.length > 0
        ? Math.round(
            waitedSamples.reduce((acc, t) => {
              const mins =
                (new Date(t.called_at!).getTime() -
                  new Date(t.created_at).getTime()) /
                60000;
              return acc + Math.max(0, mins);
            }, 0) / waitedSamples.length
          )
        : 0;

    return { totalToday, waiting, serving, completed, avgWait };
  }, [tokens, selectedLocationId, selectedServiceId]);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10">
        <Skeleton className="h-14 w-72" />
        <div className="grid gap-4 sm:grid-cols-5">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (!user || !isStaffOrAdmin) {
    return <Navigate to="/admin/login" replace />;
  }

  const runAction = async (key: string, fn: () => Promise<string | void>) => {
    setBusyAction(key);
    setBanner(null);
    try {
      const successMsg = await fn();
      await loadAll(true);
      if (successMsg) {
        setBanner({ type: 'success', text: successMsg });
      }
    } catch (err) {
      setBanner({ type: 'error', text: formatApiError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const svc = services.find((s) => s.id === walkInServiceId);
    if (!svc) return;
    await runAction('walkin', async () => {
      const res = await generateQueueToken({
        locationId: svc.location_id,
        serviceId: svc.id,
        counterId: null,
        customerName: walkInName,
        customerPhone: walkInPhone,
        priority: walkInPriority,
      });
      setWalkInName('');
      setWalkInPhone('');
      setWalkInOpen(false);
      return `Issued ${res.priority.toUpperCase()} token ${res.token_number} for ${walkInName}.`;
    });
  };

  const handleCreateCounter = async (e: React.FormEvent) => {
    e.preventDefault();
    const svc = services.find((s) => s.id === newCounterServiceId);
    if (!svc) return;
    await runAction('create-counter', async () => {
      const created = await createServiceCounter({
        locationId: svc.location_id,
        serviceId: svc.id,
        name: newCounterName,
        code: newCounterCode,
        staffName: newCounterStaff,
        avgServiceMinutes: svc.avg_service_minutes,
      });
      setNewCounterName('');
      setNewCounterCode('');
      setNewCounterStaff('');
      setNewCounterOpen(false);
      return `Added counter ${created.name}.`;
    });
  };

  const serviceNameMap = new Map(services.map((s) => [s.id, s]));
  const counterMap = new Map(counters.map((c) => [c.id, c]));
  const tokenMap = new Map(tokens.map((t) => [t.id, t]));

  return (
    <PageTransition>
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#101426] p-6 text-white shadow-elevated sm:px-8">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#38D9E6]">
              <Sparkles className="h-3.5 w-3.5" />
              QueueLess Operations Console
            </div>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              Live Queue Control Center
            </h1>
            <p className="mt-0.5 text-xs text-white/65">
              Signed in as <span className="font-semibold text-white">{profile?.full_name}</span> ({profile?.role}) • Realtime sync active
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setWalkInOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#7857FF] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#6542F5]"
            >
              <Flame className="h-3.5 w-3.5 text-[#38D9E6]" />
              Issue Priority / Senior / Emergency
            </button>
            <button
              type="button"
              onClick={() => loadAll()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => signOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF647C]/40 bg-[#FF647C]/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#FF647C]/25"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {banner && (
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
              banner.type === 'success'
                ? 'border-[#22C58B]/35 bg-[#22C58B]/12 text-[#101426]'
                : 'border-[#FF647C]/35 bg-[#FF647C]/12 text-[#B52B42]'
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C58B]" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-[#FF647C]" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs font-semibold opacity-65 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Priority Walk-in Form */}
        {walkInOpen && (
          <form
            onSubmit={handleCreateWalkIn}
            className="grid gap-3 rounded-3xl border border-[#7857FF]/30 bg-white p-5 shadow-card sm:grid-cols-5 sm:items-end"
          >
            <div>
              <label className="text-[11px] font-bold uppercase text-[#101426]/65">
                Service
              </label>
              <select
                value={walkInServiceId}
                onChange={(e) => setWalkInServiceId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2 text-xs font-medium"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-[#101426]/65">
                Priority Level
              </label>
              <select
                value={walkInPriority}
                onChange={(e) => setWalkInPriority(e.target.value as TokenPriority)}
                className="mt-1 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2 text-xs font-medium"
              >
                <option value="emergency">Emergency</option>
                <option value="senior">Senior Citizen (60+)</option>
                <option value="priority">Priority</option>
                <option value="normal">Normal</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-[#101426]/65">
                Customer Name
              </label>
              <input
                type="text"
                required
                value={walkInName}
                onChange={(e) => setWalkInName(e.target.value)}
                placeholder="Full name"
                className="mt-1 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-[#101426]/65">
                Phone
              </label>
              <input
                type="tel"
                required
                value={walkInPhone}
                onChange={(e) => setWalkInPhone(e.target.value)}
                placeholder="+1 415 555 0144"
                className="mt-1 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={busyAction === 'walkin'}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#7857FF] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#6542F5]"
            >
              {busyAction === 'walkin' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                'Issue Priority Token'
              )}
            </button>
          </form>
        )}

        {/* Scope Filters */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#101426]/8 bg-white px-4 py-3 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-[#101426]/55">
            Scope:
          </span>
          <select
            value={selectedLocationId}
            onChange={(e) => {
              setSelectedLocationId(e.target.value);
              setSelectedServiceId('all');
            }}
            className="rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-1.5 text-xs font-semibold text-[#101426]"
          >
            <option value="all">All Locations ({locations.length})</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <select
            value={selectedServiceId}
            onChange={(e) => setSelectedServiceId(e.target.value)}
            className="rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-1.5 text-xs font-semibold text-[#101426]"
          >
            <option value="all">All Services ({visibleServices.length})</option>
            {visibleServices.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {/* KPI GRID */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Total Tokens Today', value: kpis.totalToday, suffix: '', icon: Users, accent: 'text-[#101426]' },
            { label: 'Currently Waiting', value: kpis.waiting, suffix: '', icon: Clock, accent: 'text-[#996000]' },
            { label: 'Currently Serving', value: kpis.serving, suffix: '', icon: Activity, accent: 'text-[#7857FF]' },
            { label: 'Completed Tokens', value: kpis.completed, suffix: '', icon: CheckCircle2, accent: 'text-[#138A5E]' },
            { label: 'Avg Wait Time', value: kpis.avgWait, suffix: 'm', icon: Sliders, accent: 'text-[#0C7A85]' },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-2xl border border-[#101426]/8 bg-white p-5 shadow-card"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#101426]/60">
                    {card.label}
                  </span>
                  <Icon className={`h-4 w-4 ${card.accent}`} />
                </div>
                <div className={`mt-2 font-display text-3xl font-extrabold ${card.accent}`}>
                  <AnimatedNumber value={card.value} suffix={card.suffix} />
                </div>
              </div>
            );
          })}
        </div>

        {/* COUNTERS & CALL NEXT WORKBENCH */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#101426]">
                Service Counters &amp; Call Controls
              </h2>
              <p className="text-xs text-[#101426]/65">
                Call Next, Recall, Mark Completed, Skip, or change counter availability.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNewCounterOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#101426]/12 bg-white px-3.5 py-2 text-xs font-semibold text-[#101426] hover:border-[#7857FF]/40"
            >
              <Plus className="h-3.5 w-3.5 text-[#7857FF]" />
              Add Counter
            </button>
          </div>

          {newCounterOpen && (
            <form
              onSubmit={handleCreateCounter}
              className="grid gap-3 rounded-2xl border border-[#101426]/10 bg-white p-4 shadow-card sm:grid-cols-5 sm:items-end"
            >
              <div>
                <label className="text-[11px] font-bold uppercase text-[#101426]/65">
                  Service
                </label>
                <select
                  value={newCounterServiceId}
                  onChange={(e) => setNewCounterServiceId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2 text-xs"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-[#101426]/65">
                  Counter Name
                </label>
                <input
                  type="text"
                  required
                  value={newCounterName}
                  onChange={(e) => setNewCounterName(e.target.value)}
                  placeholder="Desk A3"
                  className="mt-1 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-[#101426]/65">
                  Code
                </label>
                <input
                  type="text"
                  required
                  value={newCounterCode}
                  onChange={(e) => setNewCounterCode(e.target.value)}
                  placeholder="A3"
                  className="mt-1 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2 text-xs uppercase"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase text-[#101426]/65">
                  Staff Name
                </label>
                <input
                  type="text"
                  value={newCounterStaff}
                  onChange={(e) => setNewCounterStaff(e.target.value)}
                  placeholder="Alex Rivera"
                  className="mt-1 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={busyAction === 'create-counter'}
                className="rounded-xl bg-[#7857FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6542F5]"
              >
                Create Counter
              </button>
            </form>
          )}

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {visibleCounters.map((counter) => {
              const svc = serviceNameMap.get(counter.service_id);
              const activeTok = counter.current_token_id
                ? tokenMap.get(counter.current_token_id)
                : undefined;
              const waitingForCounter = tokens.filter(
                (t) =>
                  t.service_id === counter.service_id &&
                  ['waiting', 'almost_your_turn'].includes(t.status) &&
                  (t.counter_id === counter.id || t.counter_id === null)
              ).length;

              return (
                <div
                  key={counter.id}
                  className="flex flex-col justify-between rounded-3xl border border-[#101426]/8 bg-white p-5 shadow-card"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#7857FF]">
                          {svc?.name ?? 'Service'}
                        </span>
                        <h3 className="mt-0.5 font-display text-base font-bold text-[#101426]">
                          {counter.name}
                        </h3>
                      </div>
                      <select
                        aria-label={`Status for ${counter.name}`}
                        value={counter.status}
                        onChange={(e) =>
                          runAction(`ctr-status-${counter.id}`, async () => {
                            const next = e.target.value as CounterStatus;
                            await toggleCounterStatus(counter.id, next);
                            return `${counter.name} marked ${next}.`;
                          })
                        }
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase ${
                          counter.status === 'open'
                            ? 'border-[#22C58B]/35 bg-[#22C58B]/15 text-[#138A5E]'
                            : counter.status === 'paused'
                              ? 'border-[#FFB84D]/45 bg-[#FFB84D]/20 text-[#996000]'
                              : 'border-[#101426]/15 bg-[#F7F8FC] text-[#101426]/60'
                        }`}
                      >
                        <option value="open">Open</option>
                        <option value="paused">Paused</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>

                    <div className="mt-4 rounded-2xl border border-[#101426]/8 bg-[#F7F8FC] p-3.5">
                      <div className="flex items-center justify-between text-[11px] text-[#101426]/60">
                        <span>Currently Serving</span>
                        <span>{waitingForCounter} eligible waiting</span>
                      </div>
                      {activeTok ? (
                        <div className="mt-1.5 flex items-center justify-between">
                          <div>
                            <div className="font-mono text-lg font-bold text-[#101426]">
                              {activeTok.token_number}
                            </div>
                            <div className="text-xs text-[#101426]/70">
                              {activeTok.token_private_details?.customer_full_name ??
                                activeTok.customer_display_name}
                            </div>
                          </div>
                          <PriorityBadge priority={activeTok.priority} />
                        </div>
                      ) : (
                        <div className="mt-1.5 text-xs font-medium text-[#101426]/50">
                          Counter idle — ready to call next
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={
                        busyAction === `call-${counter.id}` ||
                        counter.status !== 'open'
                      }
                      onClick={() =>
                        runAction(`call-${counter.id}`, async () => {
                          const res = await callNextToken(counter.id);
                          return res.called
                            ? `Now serving ${res.token_number} at ${counter.name}.`
                            : res.message ?? 'No waiting tokens left.';
                        })
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#7857FF] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#6542F5] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {busyAction === `call-${counter.id}` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5 text-[#38D9E6]" />
                      )}
                      Call Next
                    </button>

                    {activeTok && (
                      <>
                        <button
                          type="button"
                          disabled={busyAction === `recall-${activeTok.id}`}
                          onClick={() =>
                            runAction(`recall-${activeTok.id}`, async () => {
                              await recallToken(activeTok.id, activeTok.status);
                              return `Recalled ${activeTok.token_number} to ${counter.name}.`;
                            })
                          }
                          title="Recall Token"
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#7857FF]/30 bg-[#E9E5FF] px-2.5 py-2 text-xs font-semibold text-[#7857FF] hover:bg-[#E9E5FF]/80"
                        >
                          <BellRing className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyAction === `complete-${activeTok.id}`}
                          onClick={() =>
                            runAction(`complete-${activeTok.id}`, async () => {
                              await completeToken(activeTok.id);
                              return `Completed ${activeTok.token_number}.`;
                            })
                          }
                          title="Mark as Completed"
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#22C58B]/35 bg-[#22C58B]/15 px-2.5 py-2 text-xs font-semibold text-[#138A5E] hover:bg-[#22C58B]/25"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Done
                        </button>
                        <button
                          type="button"
                          disabled={busyAction === `skip-${activeTok.id}`}
                          onClick={() =>
                            runAction(`skip-${activeTok.id}`, async () => {
                              await skipToken(activeTok.id);
                              return `Skipped ${activeTok.token_number}.`;
                            })
                          }
                          title="Skip Token"
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#FF647C]/35 bg-[#FF647C]/12 px-2.5 py-2 text-xs font-semibold text-[#B52B42] hover:bg-[#FF647C]/20"
                        >
                          <SkipForward className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SERVICE QUEUE SETTINGS */}
        <section className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card">
          <h2 className="font-display text-lg font-bold text-[#101426]">
            Queue Timing &amp; Pause Controls
          </h2>
          <p className="mt-0.5 text-xs text-[#101426]/65">
            Pause/resume any service queue or update average service duration—wait estimates recalculate immediately.
          </p>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {visibleServices.map((svc) => {
              const qs = settings.find((q) => q.service_id === svc.id);
              const isPaused = qs?.is_paused ?? false;
              const draftMin = durationDrafts[svc.id] ?? svc.avg_service_minutes;

              return (
                <div
                  key={svc.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#101426]/8 bg-[#F7F8FC] p-4"
                >
                  <div>
                    <div className="text-xs font-bold text-[#101426]">{svc.name}</div>
                    <div className="text-[11px] text-[#101426]/60">
                      {svc.category} • {isPaused ? 'Paused' : 'Active'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 rounded-xl border border-[#101426]/12 bg-white px-2.5 py-1">
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={draftMin}
                        onChange={(e) =>
                          setDurationDrafts((prev) => ({
                            ...prev,
                            [svc.id]: Number(e.target.value),
                          }))
                        }
                        className="w-12 text-center font-mono text-xs font-bold text-[#101426] outline-none"
                      />
                      <span className="text-[11px] text-[#101426]/55">min</span>
                    </div>
                    <button
                      type="button"
                      disabled={busyAction === `dur-${svc.id}`}
                      onClick={() =>
                        runAction(`dur-${svc.id}`, async () => {
                          await updateServiceDuration(svc.id, draftMin);
                          return `Updated ${svc.name} duration to ${draftMin} min.`;
                        })
                      }
                      className="rounded-xl border border-[#101426]/12 bg-white px-3 py-1.5 text-xs font-semibold text-[#101426] hover:border-[#7857FF]"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      disabled={busyAction === `pause-${svc.id}`}
                      onClick={() =>
                        runAction(`pause-${svc.id}`, async () => {
                          await toggleQueuePause(
                            svc.id,
                            !isPaused,
                            !isPaused ? 'Temporary operational pause' : undefined
                          );
                          return !isPaused
                            ? `Paused ${svc.name} queue.`
                            : `Resumed ${svc.name} queue.`;
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-white transition ${
                        isPaused
                          ? 'bg-[#22C58B] hover:bg-[#19A975]'
                          : 'bg-[#FFB84D] text-[#101426] hover:bg-[#F2A738]'
                      }`}
                    >
                      {isPaused ? (
                        <>
                          <Play className="h-3 w-3" /> Resume
                        </>
                      ) : (
                        <>
                          <Pause className="h-3 w-3" /> Pause
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ANALYTICS CHARTS & QR VERIFICATION */}
        <QueueAnalyticsCharts tokens={tokens} services={visibleServices} />
        <QrVerifierPanel />

        {/* ALL TOKENS TABLE */}
        <section className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#101426]">
                Today&apos;s Token Ledger ({filteredTokens.length})
              </h2>
              <p className="text-xs text-[#101426]/65">
                Manage individual tokens, adjust priority (Emergency / Senior / Normal), complete, skip, or recall.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#101426]/45" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search token, name, phone…"
                  className="rounded-xl border border-[#101426]/12 bg-[#F7F8FC] py-2 pl-8 pr-3 text-xs outline-none focus:border-[#7857FF] focus:bg-white"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as TokenStatus | 'all')
                }
                className="rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2 text-xs font-semibold text-[#101426]"
              >
                <option value="all">All Statuses</option>
                <option value="waiting">Waiting</option>
                <option value="almost_your_turn">Almost Your Turn</option>
                <option value="serving">Serving</option>
                <option value="completed">Completed</option>
                <option value="skipped">Skipped</option>
              </select>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#101426]/10 text-[11px] uppercase tracking-wider text-[#101426]/55">
                  <th className="pb-3 pr-4">Token</th>
                  <th className="pb-3 pr-4">Customer</th>
                  <th className="pb-3 pr-4">Service / Counter</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4">Priority</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#101426]/6">
                {filteredTokens.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-center text-xs text-[#101426]/55"
                    >
                      No tokens match your current filters.
                    </td>
                  </tr>
                ) : (
                  filteredTokens.map((tok) => {
                    const svc = serviceNameMap.get(tok.service_id);
                    const ctr = tok.counter_id ? counterMap.get(tok.counter_id) : undefined;
                    const active = ['waiting', 'almost_your_turn', 'serving'].includes(
                      tok.status
                    );

                    return (
                      <tr key={tok.id} className="hover:bg-[#F7F8FC]">
                        <td className="py-3.5 pr-4 font-mono font-bold text-[#101426]">
                          {tok.token_number}
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-[#101426]">
                            {tok.token_private_details?.customer_full_name ??
                              tok.customer_display_name}
                          </div>
                          <div className="text-[11px] text-[#101426]/55">
                            {tok.token_private_details?.customer_phone ?? '—'}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="font-medium text-[#101426]">
                            {svc?.name ?? '—'}
                          </div>
                          <div className="text-[11px] text-[#101426]/55">
                            {ctr?.name ?? 'Auto / Unassigned'}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4">
                          <StatusBadge status={tok.status} />
                        </td>
                        <td className="py-3.5 pr-4">
                          <select
                            aria-label={`Priority for ${tok.token_number}`}
                            value={tok.priority}
                            disabled={!active}
                            onChange={(e) =>
                              runAction(`prio-${tok.id}`, async () => {
                                const next = e.target.value as TokenPriority;
                                await updateTokenPriority(tok.id, next);
                                return `Updated ${tok.token_number} priority to ${next}.`;
                              })
                            }
                            className="rounded-lg border border-[#101426]/12 bg-white px-2 py-1 text-[11px] font-semibold disabled:opacity-50"
                          >
                            <option value="normal">Normal</option>
                            <option value="senior">Senior (60+)</option>
                            <option value="priority">Priority</option>
                            <option value="emergency">Emergency</option>
                          </select>
                        </td>
                        <td className="py-3.5 text-right">
                          {active ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(`done-${tok.id}`, async () => {
                                    await completeToken(tok.id);
                                    return `Marked ${tok.token_number} completed.`;
                                  })
                                }
                                className="rounded-lg border border-[#22C58B]/35 bg-[#22C58B]/15 px-2.5 py-1 text-[11px] font-semibold text-[#138A5E] hover:bg-[#22C58B]/25"
                              >
                                Complete
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(`skip-row-${tok.id}`, async () => {
                                    await skipToken(tok.id);
                                    return `Skipped ${tok.token_number}.`;
                                  })
                                }
                                className="rounded-lg border border-[#FF647C]/35 bg-[#FF647C]/12 px-2.5 py-1 text-[11px] font-semibold text-[#B52B42] hover:bg-[#FF647C]/20"
                              >
                                Skip
                              </button>
                            </div>
                          ) : tok.status === 'skipped' ? (
                            <button
                              type="button"
                              onClick={() =>
                                runAction(`recall-row-${tok.id}`, async () => {
                                  await recallToken(tok.id, tok.status);
                                  return `Recalled ${tok.token_number} back to queue.`;
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#7857FF]/30 bg-[#E9E5FF] px-2.5 py-1 text-[11px] font-semibold text-[#7857FF] hover:bg-[#E9E5FF]/80"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Recall
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#101426]/45">
                              Archived
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </PageTransition>
  );
}
