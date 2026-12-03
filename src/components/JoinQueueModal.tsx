import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Phone,
  Sparkles,
  Ticket,
  User,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  fetchLocations,
  fetchServices,
  formatApiError,
  generateQueueToken,
} from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import { usePreferences } from '../context/PreferencesContext';
import type {
  GeneratedTokenResponse,
  LocationItem,
  ServiceCategory,
  ServiceItem,
  TokenPriority,
} from '../types/queue';

export interface JoinQueueModalProps {
  open: boolean;
  onClose: () => void;
  initialLocationId?: string;
  initialCategory?: ServiceCategory;
  onJoined?: (token: GeneratedTokenResponse) => void;
}

type Mode = 'now' | 'scheduled';

export function JoinQueueModal({
  open,
  onClose,
  initialLocationId,
  initialCategory,
  onJoined,
}: JoinQueueModalProps) {
  const { updatePrefs } = usePreferences();
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<Mode>('now');
  const [locationId, setLocationId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [slotTime, setSlotTime] = useState('11:30');
  const [visitorName, setVisitorName] = useState('');
  const [phone, setPhone] = useState('');
  const [travelBuffer, setTravelBuffer] = useState(15);
  const [priority, setPriority] = useState<'normal' | 'senior'>('normal');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<GeneratedTokenResponse | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    if (!open) return;
    setResult(null);
    setError(null);
    setFieldErrors({});
    setMode('now');
    setPriority('normal');
    setTravelBuffer(15);

    if (!isSupabaseConfigured) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([fetchLocations(), fetchServices()])
      .then(([locs, svcs]) => {
        if (cancelled) return;
        setLocations(locs);
        setServices(svcs);
        const preferred = initialLocationId
          ? locs.find((loc) => loc.id === initialLocationId)
          : undefined;
        const categoryService = initialCategory
          ? svcs.find((svc) => svc.category === initialCategory)
          : undefined;
        setLocationId(
          preferred?.id ?? categoryService?.location_id ?? locs[0]?.id ?? ''
        );
      })
      .catch((err) => {
        if (!cancelled) setError(formatApiError(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, initialLocationId, initialCategory]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredServices = useMemo(() => {
    const byLocation = services.filter(
      (svc) => !locationId || svc.location_id === locationId
    );
    return byLocation.length > 0 ? byLocation : services;
  }, [services, locationId]);

  useEffect(() => {
    if (filteredServices.length === 0) {
      setServiceId('');
      return;
    }
    if (!filteredServices.some((svc) => svc.id === serviceId)) {
      setServiceId(
        initialCategory
          ? filteredServices.find((svc) => svc.category === initialCategory)?.id ??
              filteredServices[0].id
          : filteredServices[0].id
      );
    }
  }, [filteredServices, serviceId, initialCategory]);

  const selectedService = filteredServices.find((svc) => svc.id === serviceId);
  const selectedLocation = locations.find((loc) => loc.id === locationId);

  const etaMinutes = selectedService
    ? Math.max(4, Math.round(selectedService.avg_service_minutes * 1.8))
    : 0;
  const departure = useMemo(() => {
    const leaveAt = new Date(Date.now() + Math.max(0, etaMinutes - travelBuffer) * 60000);
    return leaveAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }, [etaMinutes, travelBuffer]);

  const validate = () => {
    const next: Record<string, string> = {};
    const digits = phone.replace(/[^0-9]/g, '');
    if (visitorName.trim().length < 2) {
      next.name = 'Enter your full name (at least 2 characters).';
    }
    if (digits.length < 7 || digits.length > 15) {
      next.phone = 'Enter a valid phone number with 7–15 digits.';
    }
    if (!selectedLocation) next.location = 'Choose a location.';
    if (!selectedService) next.service = 'Choose a service desk.';
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!validate()) return;
    if (!isSupabaseConfigured) {
      setError('Live queue engine is not connected yet. Add Supabase credentials to join a real queue.');
      return;
    }
    setSubmitting(true);
    try {
      const token = await generateQueueToken({
        locationId: selectedLocation!.id,
        serviceId: selectedService!.id,
        counterId: null,
        customerName: visitorName.trim(),
        customerPhone: phone.trim(),
        priority: priority as TokenPriority,
      });
      setResult(token);
      updatePrefs({ activeTokenNumber: token.token_number });
      notify(`Token ${token.token_number} confirmed.`);
      onJoined?.(token);
      setVisitorName('');
      setPhone('');
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto bg-[#101426]/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="join-queue-title"
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22 }}
            onClick={(event) => event.stopPropagation()}
            className="relative w-full max-w-2xl overflow-hidden rounded-t-3xl border border-white/12 bg-white shadow-elevated sm:rounded-3xl"
          >
            <div className="relative overflow-hidden bg-[#101426] px-6 py-5 text-white">
              <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-[#7857FF]/35 blur-3xl" />
              <div className="relative flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#38D9E6]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Digital Check-In
                  </span>
                  <h2 id="join-queue-title" className="mt-1 font-display text-xl font-extrabold">
                    Join a live queue
                  </h2>
                  <p className="mt-1 text-xs text-white/65">
                    A real token is reserved in PostgreSQL and syncs instantly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close join queue"
                  className="rounded-xl border border-white/15 bg-white/5 p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {result ? (
              <div className="p-6 sm:p-8">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#22C58B]/15 text-[#138A5E]">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#101426]">
                      You&apos;re in the queue
                    </h3>
                    <p className="text-xs text-[#101426]/60">{result.location_name}</p>
                  </div>
                </div>

                <div className="mt-5 rounded-2xl border border-[#7857FF]/25 bg-[#E9E5FF]/45 p-5">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#7857FF]">
                    Your token
                  </span>
                  <div className="mt-1 font-mono text-3xl font-extrabold tracking-tight text-[#101426]">
                    {result.token_number}
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-white p-2.5">
                      <div className="text-[10px] font-semibold text-[#101426]/55">Position</div>
                      <div className="mt-0.5 font-mono text-base font-bold text-[#101426]">
                        #{result.queue_position}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white p-2.5">
                      <div className="text-[10px] font-semibold text-[#101426]/55">Est. wait</div>
                      <div className="mt-0.5 font-mono text-base font-bold text-[#7857FF]">
                        ~{result.estimated_wait_minutes}m
                      </div>
                    </div>
                    <div className="rounded-xl bg-white p-2.5">
                      <div className="text-[10px] font-semibold text-[#101426]/55">Ahead</div>
                      <div className="mt-0.5 font-mono text-base font-bold text-[#101426]">
                        {result.people_ahead}
                      </div>
                    </div>
                  </div>
                  {mode === 'scheduled' && (
                    <p className="mt-3 rounded-xl bg-white/70 px-3 py-2 text-[11px] font-medium text-[#101426]/70">
                      Reserved arrival window: <strong className="font-mono">{slotTime}</strong>. Your
                      live place is held — arrive by then.
                    </p>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap gap-2.5">
                  <Link
                    to={`/track/${encodeURIComponent(result.token_number)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#7857FF] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#8E72FF]"
                  >
                    Track live pass
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#101426]/12 bg-white px-4 py-2.5 text-xs font-bold text-[#101426] transition hover:border-[#7857FF]/40"
                  >
                    Open dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl px-4 py-2.5 text-xs font-semibold text-[#101426]/60 hover:text-[#101426]"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="max-h-[70vh] overflow-y-auto p-6 sm:p-7">
                {error && (
                  <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#FF647C]/35 bg-[#FF647C]/10 px-3.5 py-2.5 text-xs font-medium text-[#B52B42]">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="flex rounded-xl border border-[#101426]/10 bg-[#F7F8FC] p-1">
                  {[
                    { id: 'now' as Mode, label: 'Join live queue now' },
                    { id: 'scheduled' as Mode, label: 'Schedule a slot today' },
                  ].map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setMode(option.id)}
                      className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold transition ${
                        mode === option.id
                          ? 'bg-white text-[#101426] shadow-xs'
                          : 'text-[#101426]/55 hover:text-[#101426]'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="join-location" className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#101426]/65">
                      <MapPin className="h-3.5 w-3.5 text-[#7857FF]" /> Location
                    </label>
                    <select
                      id="join-location"
                      value={locationId}
                      onChange={(event) => {
                        setLocationId(event.target.value);
                        setServiceId('');
                      }}
                      disabled={loading}
                      className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2.5 text-sm font-medium text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white"
                    >
                      {loading && <option value="">Loading live centres…</option>}
                      {!loading && locations.length === 0 && (
                        <option value="">No centres available</option>
                      )}
                      {locations.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name} — {loc.city}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.location && (
                      <p className="mt-1 text-[11px] font-medium text-[#B52B42]">{fieldErrors.location}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="join-service" className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#101426]/65">
                      <Ticket className="h-3.5 w-3.5 text-[#7857FF]" /> Service desk
                    </label>
                    <select
                      id="join-service"
                      value={serviceId}
                      onChange={(event) => setServiceId(event.target.value)}
                      disabled={loading || filteredServices.length === 0}
                      className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2.5 text-sm font-medium text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white"
                    >
                      {filteredServices.length === 0 && <option value="">No services available</option>}
                      {filteredServices.map((svc) => (
                        <option key={svc.id} value={svc.id}>
                          {svc.name} ({svc.category})
                        </option>
                      ))}
                    </select>
                    {fieldErrors.service && (
                      <p className="mt-1 text-[11px] font-medium text-[#B52B42]">{fieldErrors.service}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="join-name" className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#101426]/65">
                      <User className="h-3.5 w-3.5 text-[#7857FF]" /> Visitor name
                    </label>
                    <input
                      id="join-name"
                      value={visitorName}
                      onChange={(event) => setVisitorName(event.target.value)}
                      placeholder="e.g. Maya Patel"
                      maxLength={80}
                      className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2.5 text-sm text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white"
                    />
                    {fieldErrors.name && (
                      <p className="mt-1 text-[11px] font-medium text-[#B52B42]">{fieldErrors.name}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="join-phone" className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#101426]/65">
                      <Phone className="h-3.5 w-3.5 text-[#7857FF]" /> Phone / alert contact
                    </label>
                    <input
                      id="join-phone"
                      type="tel"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="+1 415 555 0198"
                      className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2.5 text-sm text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white"
                    />
                    {fieldErrors.phone && (
                      <p className="mt-1 text-[11px] font-medium text-[#B52B42]">{fieldErrors.phone}</p>
                    )}
                  </div>
                </div>

                {mode === 'scheduled' && (
                  <div className="mt-3.5">
                    <label htmlFor="join-slot" className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#101426]/65">
                      <Clock className="h-3.5 w-3.5 text-[#7857FF]" /> Preferred arrival slot
                    </label>
                    <input
                      id="join-slot"
                      type="time"
                      value={slotTime}
                      onChange={(event) => setSlotTime(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2.5 font-mono text-sm text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white"
                    />
                  </div>
                )}

                <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="join-travel" className="text-[11px] font-bold uppercase tracking-wider text-[#101426]/65">
                      Travel time buffer · <span className="font-mono text-[#7857FF]">{travelBuffer} min</span>
                    </label>
                    <input
                      id="join-travel"
                      type="range"
                      min={5}
                      max={40}
                      step={5}
                      value={travelBuffer}
                      onChange={(event) => setTravelBuffer(Number(event.target.value))}
                      className="range-violet mt-2.5 w-full"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setPriority(priority === 'senior' ? 'normal' : 'senior')}
                    aria-pressed={priority === 'senior'}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition ${
                      priority === 'senior'
                        ? 'border-[#FFB84D] bg-[#FFB84D]/15'
                        : 'border-[#101426]/12 bg-[#F7F8FC] hover:border-[#FFB84D]/50'
                    }`}
                  >
                    <span>
                      <span className="flex items-center gap-1.5 text-xs font-bold text-[#101426]">
                        <Users className="h-3.5 w-3.5 text-[#996000]" />
                        Accessibility / Senior
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[#101426]/55">
                        60+ and accessibility priority tag
                      </span>
                    </span>
                    <span
                      className={`relative h-5 w-9 rounded-full transition ${
                        priority === 'senior' ? 'bg-[#FFB84D]' : 'bg-[#101426]/20'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition ${
                          priority === 'senior' ? 'translate-x-4' : ''
                        }`}
                      />
                    </span>
                  </button>
                </div>

                <div className="mt-4 flex items-center justify-between rounded-xl bg-[#101426] px-4 py-3 text-xs text-white/70">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#38D9E6]" />
                    Live ETA <strong className="font-mono text-white">~{etaMinutes}m</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    Leave around{' '}
                    <strong className="font-mono text-[#38D9E6]">{departure}</strong>
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting || loading || !isSupabaseConfigured}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#7857FF] px-5 py-3 text-sm font-bold text-white shadow-md shadow-[#7857FF]/25 transition hover:bg-[#8E72FF] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Reserving your spot…
                    </>
                  ) : (
                    <>
                      <Ticket className="h-4 w-4 text-[#38D9E6]" />
                      {mode === 'scheduled' ? 'Reserve my slot' : 'Claim my spot'}
                    </>
                  )}
                </button>
                {!isSupabaseConfigured && (
                  <p className="mt-2 text-center text-[11px] text-[#101426]/50">
                    Preview mode — connect Supabase credentials to reserve a real token.
                  </p>
                )}
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            role="status"
            className="fixed bottom-5 left-1/2 z-[95] -translate-x-1/2 rounded-xl bg-[#101426] px-4 py-2.5 text-xs font-semibold text-white shadow-elevated"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </AnimatePresence>
  );
}
