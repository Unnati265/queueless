import { useMemo, useState } from 'react';
import { Calculator, Clock3, TrendingUp } from 'lucide-react';

const SECTORS = [
  { name: 'Clinic / Hospital', lobby: 38, cut: 0.72 },
  { name: 'Service & Licensing', lobby: 46, cut: 0.68 },
  { name: 'Public / Civic Office', lobby: 55, cut: 0.64 },
  { name: 'Bank Branch', lobby: 28, cut: 0.7 },
  { name: 'Campus / Customer Desk', lobby: 22, cut: 0.66 },
];

export function TimeSavingsCalculator() {
  const [sectorIndex, setSectorIndex] = useState(0);
  const [visits, setVisits] = useState(3);
  const [lobbyWait, setLobbyWait] = useState(35);
  const [people, setPeople] = useState(2);

  const sector = SECTORS[sectorIndex];

  const results = useMemo(() => {
    const minutesPerVisit = Math.round(lobbyWait * sector.cut);
    const annualHours = (visits * 12 * minutesPerVisit * people) / 60;
    const cutPercent = Math.round(sector.cut * 100);
    return {
      annualHours: Math.round(annualHours),
      cutPercent,
      workdays: Math.max(1, Math.round(annualHours / 8)),
    };
  }, [visits, lobbyWait, people, sector]);

  const handleSectorChange = (value: number) => {
    setSectorIndex(value);
    setLobbyWait(SECTORS[value].lobby);
  };

  return (
    <div className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card sm:p-7">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E9E5FF] text-[#7857FF]">
          <Calculator className="h-5 w-5" />
        </div>
        <div>
          <h3 className="font-display text-lg font-bold text-[#101426]">
            Waiting-time savings calculator
          </h3>
          <p className="mt-0.5 text-xs text-[#101426]/60">
            Estimate the hours your visitors and teams reclaim each year.
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        <div>
          <label htmlFor="calc-sector" className="text-[11px] font-bold uppercase tracking-wider text-[#101426]/60">
            Visit type / sector
          </label>
          <select
            id="calc-sector"
            value={sectorIndex}
            onChange={(event) => handleSectorChange(Number(event.target.value))}
            className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3 py-2.5 text-sm font-medium text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white"
          >
            {SECTORS.map((item, index) => (
              <option key={item.name} value={index}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#101426]/60">
            <label htmlFor="calc-visits">Visits per month</label>
            <span className="font-mono text-[#7857FF]">{visits}</span>
          </div>
          <input
            id="calc-visits"
            type="range"
            min={1}
            max={12}
            value={visits}
            onChange={(event) => setVisits(Number(event.target.value))}
            className="range-violet mt-2 w-full"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#101426]/60">
            <label htmlFor="calc-wait">Typical lobby wait</label>
            <span className="font-mono text-[#7857FF]">{lobbyWait} min</span>
          </div>
          <input
            id="calc-wait"
            type="range"
            min={10}
            max={120}
            step={5}
            value={Math.min(lobbyWait, 120)}
            onChange={(event) => setLobbyWait(Number(event.target.value))}
            className="range-violet mt-2 w-full"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#101426]/60">
            <label htmlFor="calc-people">People covered</label>
            <span className="font-mono text-[#7857FF]">{people}</span>
          </div>
          <input
            id="calc-people"
            type="range"
            min={1}
            max={6}
            value={people}
            onChange={(event) => setPeople(Number(event.target.value))}
            className="range-violet mt-2 w-full"
          />
        </div>
      </div>

      <div className="mt-6 grid gap-2.5 sm:grid-cols-3">
        <div className="rounded-2xl bg-[#101426] p-4 text-white">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-white/50">
            <Clock3 className="h-3 w-3 text-[#38D9E6]" />
            Annual hours
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-[#38D9E6]">
            {results.annualHours.toLocaleString()}
          </div>
          <div className="text-[10px] text-white/45">hours saved / year</div>
        </div>
        <div className="rounded-2xl bg-[#F7F8FC] p-4">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#101426]/50">
            <TrendingUp className="h-3 w-3 text-[#7857FF]" />
            Lobby cut
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-[#7857FF]">
            {results.cutPercent}%
          </div>
          <div className="text-[10px] text-[#101426]/45">waiting reduced</div>
        </div>
        <div className="rounded-2xl bg-[#F7F8FC] p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#101426]/50">
            Workdays gained
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-[#101426]">
            {results.workdays}
          </div>
          <div className="text-[10px] text-[#101426]/45">8-hour days reclaimed</div>
        </div>
      </div>
      <p className="mt-3 text-[10px] leading-relaxed text-[#101426]/45">
        Modelled on {sector.name.toLowerCase()} arrival patterns; directional estimate only.
      </p>
    </div>
  );
}
