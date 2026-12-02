import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Phone,
  ShieldAlert,
  Sparkles,
  Ticket,
  User,
  Users,
} from 'lucide-react';
import { DigitalTokenCard } from '../components/DigitalTokenCard';
import { PageTransition, Skeleton } from '../components/MotionPrimitives';
import { usePreferences } from '../context/PreferencesContext';
import {
  fetchLocations,
  fetchServices,
  fetchSmartCounterRecommendations,
  formatApiError,
  generateQueueToken,
} from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import { useRealtimeQueue } from '../hooks/useRealtimeQueue';
import type {
  GeneratedTokenResponse,
  LocationItem,
  ServiceCategory,
  ServiceItem,
  SmartCounterRecommendation,
  TokenPriority,
} from '../types/queue';

const ALL_CATEGORIES: ServiceCategory[] = [
  'Clinic',
  'Bank',
  'Government Office',
  'Customer Service',
];

export function GetTokenPage() {
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') as ServiceCategory | null;
  const { updatePrefs } = usePreferences();

  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [counters, setCounters] = useState<SmartCounterRecommendation[]>([]);

  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<ServiceCategory | 'All'>(
    initialCategory && ALL_CATEGORIES.includes(initialCategory)
      ? initialCategory
      : 'All'
  );
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedCounterId, setSelectedCounterId] = useState<string>('auto');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selectedPriority, setSelectedPriority] = useState<TokenPriority>('normal');

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingCounters, setLoadingCounters] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedToken, setGeneratedToken] =
    useState<GeneratedTokenResponse | null>(null);

  useEffect(() => {
    async function loadBase() {
      if (!isSupabaseConfigured) {
        setLoadingInit(false);
        return;
      }
      setLoadingInit(true);
      setError(null);
      try {
        const [locs, svcs] = await Promise.all([
          fetchLocations(),
          fetchServices(),
        ]);
        setLocations(locs);
        setServices(svcs);

        if (initialCategory && ALL_CATEGORIES.includes(initialCategory)) {
          const matchingService = svcs.find((s) => s.category === initialCategory);
          if (matchingService) {
            setSelectedLocationId(matchingService.location_id);
            setSelectedServiceId(matchingService.id);
            return;
          }
        }
        if (locs.length > 0) {
          setSelectedLocationId(locs[0].id);
        }
      } catch (err) {
        setError(formatApiError(err));
      } finally {
        setLoadingInit(false);
      }
    }
    loadBase();
  }, [initialCategory]);

  const filteredServices = useMemo(() => {
    return services.filter((s) => {
      const matchLoc = !selectedLocationId || s.location_id === selectedLocationId;
      const matchCat =
        selectedCategory === 'All' || s.category === selectedCategory;
      return matchLoc && matchCat;
    });
  }, [services, selectedLocationId, selectedCategory]);

  useEffect(() => {
    if (filteredServices.length === 0) {
      setSelectedServiceId('');
      setCounters([]);
      return;
    }
    if (!filteredServices.some((s) => s.id === selectedServiceId)) {
      setSelectedServiceId(filteredServices[0].id);
    }
  }, [filteredServices, selectedServiceId]);

  const loadRecommendations = useCallback(async () => {
    if (!isSupabaseConfigured || !selectedServiceId) {
      setCounters([]);
      return;
    }
    setLoadingCounters(true);
    try {
      const recs = await fetchSmartCounterRecommendations(selectedServiceId);
      setCounters(recs);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setLoadingCounters(false);
    }
  }, [selectedServiceId]);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  useRealtimeQueue({
    channelName: `get-token-recs-${selectedServiceId || 'none'}`,
    serviceId: selectedServiceId || undefined,
    onUpdate: loadRecommendations,
    enabled: isSupabaseConfigured && Boolean(selectedServiceId),
  });

  const recommendedCounter = useMemo(
    () => counters.find((c) => c.is_recommended) ?? counters.find((c) => c.status === 'open'),
    [counters]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured) {
      setError('Supabase credentials are not configured yet.');
      return;
    }

    if (!selectedLocationId || !selectedServiceId) {
      setError('Please select a location and service.');
      return;
    }

    const effectiveCounterId =
      selectedCounterId === 'auto'
        ? recommendedCounter?.counter_id ?? null
        : selectedCounterId === 'any'
          ? null
          : selectedCounterId;

    setSubmitting(true);
    try {
      const token = await generateQueueToken({
        locationId: selectedLocationId,
        serviceId: selectedServiceId,
        counterId: effectiveCounterId,
        customerName,
        customerPhone,
        priority: selectedPriority,
      });
      setGeneratedToken(token);
      updatePrefs({ activeTokenNumber: token.token_number });
      setCustomerName('');
      setCustomerPhone('');
      await loadRecommendations();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9E5FF] px-3 py-1 text-xs font-bold text-[#7857FF]">
            <Sparkles className="h-3.5 w-3.5" />
            Digital Check-In
          </span>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#101426] sm:text-4xl">
            Join a Queue
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#101426]/68">
            Select your center, service desk, and priority tier. QueueLess spots the fastest counter automatically and reserves your QR pass in PostgreSQL.
          </p>
        </div>

        {generatedToken ? (
          <div className="space-y-6">
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#22C58B]/35 bg-[#22C58B]/12 px-5 py-4 text-[#101426]"
            >
              <div className="flex items-center gap-2.5 text-sm font-semibold">
                <CheckCircle2 className="h-5 w-5 text-[#22C58B]" />
                Token <span className="font-mono font-bold">{generatedToken.token_number}</span> confirmed and synced live!
              </div>
              <button
                type="button"
                onClick={() => setGeneratedToken(null)}
                className="rounded-xl border border-[#101426]/12 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#101426] transition hover:border-[#7857FF]/40"
              >
                Generate Another Token
              </button>
            </motion.div>

            <DigitalTokenCard
              tokenNumber={generatedToken.token_number}
              qrSecret={generatedToken.qr_code_secret}
              status={generatedToken.status}
              priority={generatedToken.priority}
              customerDisplayName={generatedToken.customer_display_name}
              locationName={generatedToken.location_name}
              locationAddress={generatedToken.location_address}
              serviceName={generatedToken.service_name}
              serviceCategory={generatedToken.service_category}
              counterName={generatedToken.counter_name}
              queuePosition={generatedToken.queue_position}
              peopleAhead={generatedToken.people_ahead}
              estimatedWaitMinutes={generatedToken.estimated_wait_minutes}
              currentServingToken={generatedToken.current_serving_token}
              isQueuePaused={generatedToken.is_queue_paused}
              pauseReason={generatedToken.pause_reason}
            />
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1.28fr_0.72fr]">
            <form
              onSubmit={handleSubmit}
              className="space-y-6 rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card sm:p-8"
            >
              {error && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-[#FF647C]/40 bg-[#FF647C]/10 px-4 py-3.5 text-sm text-[#B52B42]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Category filter */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#101426]/65">
                  1. Service Category
                </label>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {(['All', ...ALL_CATEGORIES] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat);
                        if (cat !== 'All') {
                          const firstMatch = services.find((s) => s.category === cat);
                          if (firstMatch) setSelectedLocationId(firstMatch.location_id);
                        }
                      }}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                        selectedCategory === cat
                          ? 'border-[#7857FF] bg-[#7857FF] text-white shadow-xs'
                          : 'border-[#101426]/10 bg-[#F7F8FC] text-[#101426] hover:border-[#7857FF]/40'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Location & Service */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="location-select"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#101426]/65"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#7857FF]" />
                    2. Location / Center
                  </label>
                  <select
                    id="location-select"
                    value={selectedLocationId}
                    onChange={(e) => setSelectedLocationId(e.target.value)}
                    disabled={loadingInit || locations.length === 0}
                    className="mt-2 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3.5 py-2.5 text-sm font-medium text-[#101426] outline-none transition focus:border-[#7857FF] focus:bg-white"
                  >
                    {locations.length === 0 ? (
                      <option value="">
                        {loadingInit ? 'Loading locations…' : 'No locations available'}
                      </option>
                    ) : (
                      locations.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name} ({loc.city})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="service-select"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#101426]/65"
                  >
                    <Building2 className="h-3.5 w-3.5 text-[#7857FF]" />
                    3. Service Desk
                  </label>
                  <select
                    id="service-select"
                    value={selectedServiceId}
                    onChange={(e) => {
                      setSelectedServiceId(e.target.value);
                      setSelectedCounterId('auto');
                    }}
                    disabled={loadingInit || filteredServices.length === 0}
                    className="mt-2 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3.5 py-2.5 text-sm font-medium text-[#101426] outline-none transition focus:border-[#7857FF] focus:bg-white"
                  >
                    {filteredServices.length === 0 ? (
                      <option value="">No services match this filter</option>
                    ) : (
                      filteredServices.map((svc) => (
                        <option key={svc.id} value={svc.id}>
                          {svc.name} (~{svc.avg_service_minutes}m)
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {/* Counter Selection */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#101426]/65">
                    <Sparkles className="h-3.5 w-3.5 text-[#7857FF]" />
                    4. Choose Counter (Smart Routing)
                  </label>
                  {loadingCounters && (
                    <span className="inline-flex items-center gap-1 text-xs text-[#101426]/55">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Checking loads
                    </span>
                  )}
                </div>

                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCounterId('auto')}
                    className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition ${
                      selectedCounterId === 'auto'
                        ? 'border-[#7857FF] bg-[#E9E5FF]/45 ring-2 ring-[#7857FF]/15'
                        : 'border-[#101426]/10 bg-[#F7F8FC] hover:border-[#7857FF]/40'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-xs font-bold text-[#7857FF]">
                        Smart Auto-Assign
                      </span>
                      <span className="rounded-full bg-[#7857FF] px-2 py-0.5 text-[10px] font-bold text-white">
                        Fastest
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#101426]/70">
                      {recommendedCounter
                        ? `Assigns ${recommendedCounter.counter_name} (~${recommendedCounter.estimated_wait_minutes} min)`
                        : 'Routes you to the shortest open counter'}
                    </p>
                  </button>

                  {counters.map((c) => {
                    const disabled = c.status === 'closed';
                    return (
                      <button
                        key={c.counter_id}
                        type="button"
                        disabled={disabled}
                        onClick={() => setSelectedCounterId(c.counter_id)}
                        className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition ${
                          disabled
                            ? 'cursor-not-allowed border-[#101426]/8 bg-slate-50 opacity-50'
                            : selectedCounterId === c.counter_id
                              ? 'border-[#101426] bg-white ring-2 ring-[#101426]/15'
                              : 'border-[#101426]/10 bg-[#F7F8FC] hover:border-[#7857FF]/40'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold text-[#101426]">
                            {c.counter_name}
                          </span>
                          {c.is_recommended && c.status === 'open' ? (
                            <span className="shrink-0 rounded-full bg-[#38D9E6]/20 px-2 py-0.5 text-[10px] font-bold text-[#0C7A85]">
                              Least Crowded
                            </span>
                          ) : (
                            <span className="shrink-0 text-[10px] font-semibold uppercase text-[#101426]/55">
                              {c.status}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex items-center gap-3 text-[11px] text-[#101426]/65">
                          <span>{c.waiting_count} waiting</span>
                          <span>•</span>
                          <span>~{c.estimated_wait_minutes} min</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Customer Info */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="customer-name"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#101426]/65"
                  >
                    <User className="h-3.5 w-3.5 text-[#7857FF]" />
                    5. Full Name
                  </label>
                  <input
                    id="customer-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Maya Patel"
                    className="mt-2 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3.5 py-2.5 text-sm text-[#101426] outline-none transition focus:border-[#7857FF] focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="customer-phone"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#101426]/65"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#7857FF]" />
                    6. Phone Number
                  </label>
                  <input
                    id="customer-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. +1 415 555 0198"
                    className="mt-2 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3.5 py-2.5 text-sm text-[#101426] outline-none transition focus:border-[#7857FF] focus:bg-white"
                  />
                </div>
              </div>

              {/* Priority Selection (Normal / Senior Citizen 60+ / Emergency) */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#101426]/65">
                  <Users className="h-3.5 w-3.5 text-[#7857FF]" />
                  7. Priority Category
                </label>
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                  {(
                    [
                      {
                        value: 'normal' as TokenPriority,
                        label: 'Standard',
                        desc: 'Regular queue sequence',
                        icon: User,
                        active: 'border-[#7857FF] bg-[#E9E5FF]/55 text-[#101426]',
                      },
                      {
                        value: 'senior' as TokenPriority,
                        label: 'Senior Citizen (60+)',
                        desc: 'Old age priority assistance',
                        icon: Users,
                        active: 'border-[#FFB84D] bg-[#FFB84D]/18 text-[#101426]',
                      },
                      {
                        value: 'emergency' as TokenPriority,
                        label: 'Emergency',
                        desc: 'Urgent care & critical cases',
                        icon: ShieldAlert,
                        active: 'border-[#FF647C] bg-[#FF647C]/15 text-[#101426]',
                      },
                    ]
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const selected = selectedPriority === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setSelectedPriority(opt.value)}
                        className={`rounded-2xl border p-3.5 text-left transition ${
                          selected
                            ? `${opt.active} ring-2 ring-[#7857FF]/15`
                            : 'border-[#101426]/10 bg-[#F7F8FC] text-[#101426] hover:border-[#7857FF]/35'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <Icon
                            className={`h-4 w-4 ${
                              opt.value === 'emergency'
                                ? 'text-[#FF647C]'
                                : opt.value === 'senior'
                                  ? 'text-[#996000]'
                                  : 'text-[#7857FF]'
                            }`}
                          />
                          <span>{opt.label}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#101426]/65">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !isSupabaseConfigured || !selectedServiceId}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#7857FF] px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#7857FF]/25 transition hover:bg-[#6542F5] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Reserving Position in PostgreSQL…
                  </>
                ) : (
                  <>
                    <Ticket className="h-4 w-4 text-[#38D9E6]" />
                    Confirm &amp; Generate Digital Token
                  </>
                )}
              </button>
            </form>

            {/* RIGHT SUMMARY SIDEBAR */}
            <aside className="space-y-5">
              <div className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card">
                <h2 className="font-display text-base font-bold text-[#101426]">
                  Live Counter Wait Times
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#101426]/60">
                  Real-time load across open counters for the selected service.
                </p>

                <div className="mt-5 space-y-3">
                  {loadingInit || loadingCounters ? (
                    <div className="space-y-2.5">
                      <Skeleton className="h-16 w-full" />
                      <Skeleton className="h-16 w-full" />
                    </div>
                  ) : counters.length === 0 ? (
                    <div className="rounded-2xl bg-[#F7F8FC] p-4 text-xs text-[#101426]/60">
                      Select an active service to inspect counter wait times.
                    </div>
                  ) : (
                    counters.map((c) => (
                      <div
                        key={c.counter_id}
                        className="flex items-center justify-between rounded-2xl border border-[#101426]/8 bg-[#F7F8FC] px-4 py-3"
                      >
                        <div>
                          <div className="text-xs font-bold text-[#101426]">
                            {c.counter_name}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#101426]/60">
                            Serving:{' '}
                            <span className="font-mono font-semibold text-[#101426]">
                              {c.current_serving_token ?? 'Idle'}
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#7857FF]">
                            <Clock className="h-3 w-3" />
                            {c.estimated_wait_minutes}m
                          </div>
                          <div className="text-[10px] text-[#101426]/55">
                            {c.waiting_count} in line
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-3xl bg-[#101426] p-6 text-white">
                <div className="text-xs font-bold uppercase tracking-widest text-[#38D9E6]">
                  Fairness &amp; Priority Rules
                </div>
                <p className="mt-2 text-xs leading-relaxed text-white/75">
                  Each phone number holds one active token per service to prevent hoarding. Emergency and Senior Citizen (60+) passes automatically advance ahead of standard waiting tokens.
                </p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
