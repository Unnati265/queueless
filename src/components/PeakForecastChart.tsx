import { useMemo, useState } from 'react';
import { Clock3, Moon, Sun, Zap } from 'lucide-react';
import type { LocationItem } from '../types/queue';

const HOURS = Array.from({ length: 11 }, (_, index) => 8 + index);

function seededForecast(seed: string, hour: number): number {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) % 997;
  }
  const base = 18 + (hash % 30);
  const morningRush = 34 * Math.exp(-Math.pow(hour - 10, 2) / 5);
  const lunchDip = -12 * Math.exp(-Math.pow(hour - 13, 2) / 4);
  const eveningRush = 26 * Math.exp(-Math.pow(hour - 16.5, 2) / 5);
  const wobble = ((hash + hour * 17) % 9) - 4;
  return Math.max(8, Math.min(100, Math.round(base + morningRush + lunchDip + eveningRush + wobble)));
}

export function PeakForecastChart({ locations }: { locations: LocationItem[] }) {
  const [selectedId, setSelectedId] = useState<string>('');
  const effectiveLocation = locations.find((loc) => loc.id === selectedId) ?? locations[0];

  const points = useMemo(() => {
    const seed = effectiveLocation?.name ?? 'QueueLess Metro';
    return HOURS.map((hour) => ({ hour, value: seededForecast(seed, hour) }));
  }, [effectiveLocation]);

  const quietest = points.reduce((best, point) => (point.value < best.value ? point : best), points[0]);
  const peak = points.reduce((worst, point) => (point.value > worst.value ? point : worst), points[0]);

  const label = (hour: number) =>
    `${hour > 12 ? hour - 12 : hour}${hour >= 12 ? 'p' : 'a'}`;

  return (
    <div className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#38D9E6]/18 text-[#0C7A85]">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#101426]">Hourly peak forecast</h3>
            <p className="mt-0.5 text-xs text-[#101426]/60">
              Plan your visit around the calmest window.
            </p>
          </div>
        </div>
        <select
          aria-label="Forecast location"
          value={effectiveLocation?.id ?? ''}
          onChange={(event) => setSelectedId(event.target.value)}
          className="rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2 text-xs font-semibold text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white"
        >
          {locations.length === 0 && <option value="">City Care General</option>}
          {locations.map((loc) => (
            <option key={loc.id} value={loc.id}>
              {loc.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-6 flex h-40 items-end gap-1.5">
        {points.map((point) => {
          const isQuiet = point.hour === quietest.hour;
          const isPeak = point.hour === peak.hour;
          return (
            <div key={point.hour} className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className="font-mono text-[9px] font-bold text-[#101426]/45 opacity-0 transition group-hover:opacity-100">
                {point.value}
              </span>
              <div
                className={`w-full rounded-t-md transition ${
                  isQuiet
                    ? 'bg-[#22C58B]'
                    : isPeak
                      ? 'bg-[#FF647C]'
                      : 'bg-[#7857FF]/70'
                }`}
                style={{ height: `${point.value}%` }}
                title={`${label(point.hour)} — ${point.value}% load`}
              />
              <span className={`font-mono text-[9px] ${isQuiet || isPeak ? 'font-bold text-[#101426]' : 'text-[#101426]/40'}`}>
                {label(point.hour)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-5 grid gap-2 sm:grid-cols-3">
        <div className="flex items-center gap-2 rounded-xl bg-[#22C58B]/12 px-3 py-2">
          <Moon className="h-3.5 w-3.5 text-[#138A5E]" />
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#138A5E]">Quietest</div>
            <div className="font-mono text-xs font-bold text-[#101426]">{label(quietest.hour)} — {quietest.value}%</div>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-[#7857FF]/10 px-3 py-2">
          <Clock3 className="h-3.5 w-3.5 text-[#7857FF]" />
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#7857FF]">Normal traffic</div>
            <div className="font-mono text-xs font-bold text-[#101426]">Mid-morning</div>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-[#FF647C]/10 px-3 py-2">
          <Sun className="h-3.5 w-3.5 text-[#B52B42]" />
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#B52B42]">Peak rush</div>
            <div className="font-mono text-xs font-bold text-[#101426]">{label(peak.hour)} — {peak.value}%</div>
          </div>
        </div>
      </div>
    </div>
  );
}
