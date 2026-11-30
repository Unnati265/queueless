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

        // Preselect location matching initial category if provided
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

  // Keep selectedServiceId valid whenever location/category filters change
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
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <span className="text-xs font-bold uppercase tracking-widest text-[#0066FF]">
          Digital Check-In
        </span>
        <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-[#0B1B3A] sm:text-4xl">
          Generate Your Queue Token
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#0B1B3A]/70">
          Pick your service center and counter. QueueLess automatically spots the least crowded counter and issues a live QR pass stored in PostgreSQL.
        </p>
      </div>

      {generatedToken ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-emerald-900">
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              Token {generatedToken.token_number} generated and synced with live queue!
            </div>
            <button
              type="button"
              onClick={() => setGeneratedToken(null)}
              className="rounded-xl border border-emerald-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100"
            >
              Generate Another Token
            </button>
          </div>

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
        <div className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr]">
          {/* FORM */}
          <motion.form
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handleSubmit}
            className="space-y-6 rounded-3xl border border-[#E7E0D2] bg-white p-6 shadow-sm sm:p-8"
          >
            {error && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {/* Category filter */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[#0B1B3A]/70">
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
                        if (firstMatch) {
                          setSelectedLocationId(firstMatch.location_id);
                        }
                      }
                    }}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                      selectedCategory === cat
                        ? 'border-[#0B1B3A] bg-[#0B1B3A] text-white'
                        : 'border-[#E7E0D2] bg-[#FAF8F4] text-[#0B1B3A] hover:border-[#0066FF]/40'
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
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B1B3A]/70"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#0066FF]" />
                  2. Location / Center
                </label>
                <select
                  id="location-select"
                  value={selectedLocationId}
                  onChange={(e) => setSelectedLocationId(e.target.value)}
                  disabled={loadingInit || locations.length === 0}
                  className="mt-2 w-full rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-medium text-[#0B1B3A] outline-none transition focus:border-[#0066FF] focus:bg-white"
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
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B1B3A]/70"
                >
                  <Building2 className="h-3.5 w-3.5 text-[#0066FF]" />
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
                  className="mt-2 w-full rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-medium text-[#0B1B3A] outline-none transition focus:border-[#0066FF] focus:bg-white"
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

            {/* Counter Selection with Smart Recommendation */}
            <div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B1B3A]/70">
                  <Sparkles className="h-3.5 w-3.5 text-[#0066FF]" />
                  4. Choose Counter (Smart Recommendation)
                </label>
                {loadingCounters && (
                  <span className="inline-flex items-center gap-1 text-xs text-[#0B1B3A]/55">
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
                      ? 'border-[#0066FF] bg-[#0066FF]/6 ring-2 ring-[#0066FF]/15'
                      : 'border-[#E7E0D2] bg-[#FAF8F4] hover:border-[#0B1B3A]/30'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-xs font-bold text-[#0052D4]">
                      Smart Auto-Assign
                    </span>
                    <span className="rounded-full bg-[#0066FF] px-2 py-0.5 text-[10px] font-bold text-white">
                      Fastest
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#0B1B3A]/70">
                    {recommendedCounter
                      ? `Assigns ${recommendedCounter.counter_name} (~${recommendedCounter.estimated_wait_minutes} min)`
                      : 'Routes you to the shortest active counter'}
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
                          ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-55'
                          : selectedCounterId === c.counter_id
                            ? 'border-[#0B1B3A] bg-white ring-2 ring-[#0B1B3A]/15'
                            : 'border-[#E7E0D2] bg-[#FAF8F4] hover:border-[#0B1B3A]/30'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-[#0B1B3A]">
                          {c.counter_name}
                        </span>
                        {c.is_recommended && c.status === 'open' ? (
                          <span className="shrink-0 rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-800">
                            Least Crowded
                          </span>
                        ) : (
                          <span className="shrink-0 text-[10px] font-semibold uppercase text-[#0B1B3A]/55">
                            {c.status}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center gap-3 text-[11px] text-[#0B1B3A]/65">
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
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B1B3A]/70"
                >
                  <User className="h-3.5 w-3.5 text-[#0066FF]" />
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
                  className="mt-2 w-full rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#0B1B3A] outline-none transition focus:border-[#0066FF] focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="customer-phone"
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B1B3A]/70"
                >
                  <Phone className="h-3.5 w-3.5 text-[#0066FF]" />
                  6. Phone Number
                </label>
                <input
                  id="customer-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. +1 415 555 0198"
                  className="mt-2 w-full rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#0B1B3A] outline-none transition focus:border-[#0066FF] focus:bg-white"
                />
              </div>
            </div>

            {/* Priority Selection */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B1B3A]/70">
                <Users className="h-3.5 w-3.5 text-[#0066FF]" />
                7. Priority Level
              </label>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {(['normal', 'senior', 'emergency'] as TokenPriority[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setSelectedPriority(p)}
                    className={`rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                      selectedPriority === p
                        ? 'border-[#0B1B3A] bg-[#0B1B3A] text-white shadow-md'
                        : 'border-[#E7E0D2] bg-[#FAF8F4] text-[#0B1B3A] hover:border-[#0066FF]/40'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      {p === 'emergency' && <ShieldAlert className="h-4 w-4 text-rose-500" />}
                      {p === 'senior' && <Users className="h-4 w-4 text-amber-500" />}
                      {p === 'normal' && <User className="h-4 w-4 text-[#0066FF]" />}
                      <span>{p.charAt(0).toUpperCase() + p.slice(1)}</span>
                    </div>
                    <div className="mt-1 text-[11px] opacity-80">
                      {p === 'emergency'
                        ? 'Medical emergencies & urgent cases'
                        : p === 'senior'
                        ? 'Senior citizens (60+ years)'
                        : 'Standard queue position'}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !isSupabaseConfigured || !selectedServiceId}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0B1B3A] px-6 py-3.5 text-sm font-semibold text-white shadow-md transition hover:bg-[#0066FF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Reserving Position in PostgreSQL…
                </>
              ) : (
                <>
                  <Ticket className="h-4 w-4 text-cyan-400" />
                  Confirm &amp; Generate Digital Token
                </>
              )}
            </button>
          </motion.form>

          {/* RIGHT SUMMARY CARD */}
          <aside className="space-y-5">
            <div className="rounded-3xl border border-[#E7E0D2] bg-white p-6 shadow-xs">
              <h2 className="font-display text-base font-bold text-[#0B1B3A]">
                Smart Queue Insights
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#0B1B3A]/65">
                Live counter availability updates automatically via Supabase Realtime before you confirm.
              </p>

              <div className="mt-5 space-y-3">
                {counters.length === 0 ? (
                  <div className="rounded-2xl bg-[#FAF8F4] p-4 text-xs text-[#0B1B3A]/60">
                    {loadingInit || loadingCounters
                      ? 'Loading live counter metrics…'
                      : 'Select an active service to inspect counter wait times.'}
                  </div>
                ) : (
                  counters.map((c) => (
                    <div
                      key={c.counter_id}
                      className="flex items-center justify-between rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] px-4 py-3"
                    >
                      <div>
                        <div className="text-xs font-bold text-[#0B1B3A]">
                          {c.counter_name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#0B1B3A]/60">
                          Serving:{' '}
                          <span className="font-mono font-semibold text-[#0B1B3A]">
                            {c.current_serving_token ?? 'Idle'}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#0052D4]">
                          <Clock className="h-3 w-3" />
                          {c.estimated_wait_minutes}m
                        </div>
                        <div className="text-[10px] text-[#0B1B3A]/55">
                          {c.waiting_count} in line
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-[#E7E0D2] bg-[#0B1B3A] p-6 text-white">
              <div className="text-xs font-bold uppercase tracking-widest text-cyan-400">
                Duplicate Protection
              </div>
              <p className="mt-2 text-xs leading-relaxed text-white/75">
                To keep queues fair, each phone number can hold one active token per service at a time. Lost your card? Look it up anytime on the Live Track page.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
