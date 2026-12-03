import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pause, Play, Plus, Radio } from 'lucide-react';
import {
  fetchCounters,
  fetchLocations,
  fetchServices,
  fetchTodayPublicTokens,
  getTokenTracking,
} from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import { useRealtimeQueue } from '../hooks/useRealtimeQueue';
import { usePreferences } from '../context/PreferencesContext';
import { JoinQueueModal } from './JoinQueueModal';
import type {
  CounterItem,
  LiveTokenTracking,
  LocationItem,
  ServiceItem,
  TokenRecord,
} from '../types/queue';

interface TickerChip {
  id: string;
  label: string;
  detail: string;
  tone: 'spot' | 'live' | 'quiet';
  to?: string;
  locationId?: string;
}

function spotClock(minutesFromNow: number): string {
  const at = new Date(Date.now() + minutesFromNow * 60000);
  return at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function LiveTickerBar() {
  const { prefs } = usePreferences();
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [counters, setCounters] = useState<CounterItem[]>([]);
  const [tokens, setTokens] = useState<TokenRecord[]>([]);
  const [activePass, setActivePass] = useState<LiveTokenTracking | null>(null);
  const [paused, setPaused] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalLocation, setModalLocation] = useState<string | undefined>(undefined);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) return;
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
      setTokens(toks);
      if (prefs.activeTokenNumber) {
        const tracked = await getTokenTracking(prefs.activeTokenNumber);
        setActivePass(tracked);
      } else {
        setActivePass(null);
      }
    } catch {
      // Ticker degrades silently; other surfaces show details
    }
  }, [prefs.activeTokenNumber]);

  useEffect(() => {
    load();
    const interval = window.setInterval(load, 60000);
    return () => window.clearInterval(interval);
  }, [load]);

  useRealtimeQueue({
    channelName: 'global-live-ticker',
    onUpdate: load,
    enabled: isSupabaseConfigured,
  });

  const chips = useMemo<TickerChip[]>(() => {
    const list: TickerChip[] = [];

    if (activePass) {
      list.push({
        id: 'my-spot',
        label: 'YOUR SPOT',
        detail: `${activePass.token_number} • ${
          activePass.counter_name ?? 'Counter pending'
        } • Wait ~${activePass.estimated_wait_minutes}m`,
        tone: 'spot',
        to: `/track/${encodeURIComponent(activePass.token_number)}`,
      });
    }

    locations.forEach((loc) => {
      const locServices = services.filter((svc) => svc.location_id === loc.id);
      const waiting = tokens.filter(
        (tok) =>
          tok.location_id === loc.id &&
          (tok.status === 'waiting' || tok.status === 'almost_your_turn')
      );
      const open = counters.filter(
        (counter) => counter.location_id === loc.id && counter.status === 'open'
      ).length;
      const avg =
        waiting.length > 0
          ? Math.max(
              3,
              Math.round(
                waiting.reduce((sum, tok) => sum + tok.estimated_wait_minutes, 0) /
                  waiting.length
              )
            )
          : locServices.length > 0
            ? Math.round(
                locServices.reduce((sum, svc) => sum + svc.avg_service_minutes, 0) /
                  locServices.length
              )
            : 6;

      list.push({
        id: `loc-${loc.id}`,
        label: loc.name,
        detail: `${waiting.length} waiting • ~${avg}m • ${open} open counters • spot ~${spotClock(avg)}`,
        tone: avg <= 10 ? 'quiet' : 'live',
        locationId: loc.id,
      });
    });

    if (list.length === 0) {
      return [
        {
          id: 'preview-1',
          label: 'City Care General',
          detail: 'OPD & Diagnostics • ~12m • 4 open counters',
          tone: 'live',
        },
        {
          id: 'preview-2',
          label: 'Metro Civic Centre',
          detail: 'Passports & Permits • ~19m • 5 open windows',
          tone: 'live',
        },
        {
          id: 'preview-3',
          label: 'Apex Downtown Bank',
          detail: 'Tellers & Advisory • ~8m • 4 open counters',
          tone: 'quiet',
        },
      ];
    }
    return list;
  }, [activePass, locations, services, counters, tokens]);

  const handleChip = (chip: TickerChip) => {
    if (chip.locationId) {
      setModalLocation(chip.locationId);
      setModalOpen(true);
    }
  };

  const renderRun = (run: string) => (
    <div className="flex shrink-0 items-center gap-2.5 pr-2.5" key={run}>
      {chips.map((chip) => {
        const inner = (
          <>
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                chip.tone === 'spot'
                  ? 'bg-[#38D9E6] animate-pulse'
                  : chip.tone === 'quiet'
                    ? 'bg-[#22C58B]'
                    : 'bg-[#7857FF]'
              }`}
            />
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                chip.tone === 'spot' ? 'text-[#38D9E6]' : 'text-white/45'
              }`}
            >
              {chip.label}
            </span>
            <span className="text-[11px] font-medium text-white/70">{chip.detail}</span>
            {chip.locationId && (
              <Plus className="h-3 w-3 text-[#7857FF]" aria-hidden="true" />
            )}
          </>
        );

        return chip.to ? (
          <Link
            key={`${run}-${chip.id}`}
            to={chip.to}
            className="flex items-center gap-2 rounded-full border border-[#38D9E6]/30 bg-[#38D9E6]/10 px-3 py-1 transition hover:border-[#38D9E6]/60"
          >
            {inner}
          </Link>
        ) : (
          <button
            key={`${run}-${chip.id}`}
            type="button"
            onClick={() => handleChip(chip)}
            className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 transition hover:border-[#7857FF]/50 hover:bg-white/[0.07]"
          >
            {inner}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <div className="no-print sticky top-16 z-30 border-b border-white/10 bg-[#101426] text-white">
        <div className="mx-auto flex max-w-[1600px] items-center gap-3 px-3 sm:px-5">
          <span className="flex shrink-0 items-center gap-1.5 py-2 text-[10px] font-bold uppercase tracking-widest text-[#38D9E6]">
            <Radio className="h-3.5 w-3.5 animate-pulse" />
            Live
          </span>
          <div className="relative h-9 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_2%,black_98%,transparent)]">
            <div
              className="marquee-track absolute inset-y-0 left-0 flex items-center"
              data-paused={paused}
            >
              {renderRun('a')}
              <div aria-hidden="true" className="flex items-center">
                {renderRun('b')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            aria-label={paused ? 'Resume live ticker' : 'Pause live ticker'}
            aria-pressed={paused}
            className="shrink-0 rounded-lg border border-white/12 bg-white/5 px-2 py-1.5 font-mono text-[10px] text-white/70 transition hover:border-[#7857FF]/55 hover:text-white"
          >
            {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          </button>
        </div>
      </div>

      <JoinQueueModal
        open={modalOpen}
        initialLocationId={modalLocation}
        onClose={() => setModalOpen(false)}
      />
    </>
  );
}
