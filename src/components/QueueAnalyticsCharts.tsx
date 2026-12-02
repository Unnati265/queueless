import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Clock } from 'lucide-react';
import type { ServiceItem, TokenRecord } from '../types/queue';

interface QueueAnalyticsChartsProps {
  tokens: TokenRecord[];
  services: ServiceItem[];
}

export function QueueAnalyticsCharts({
  tokens,
  services,
}: QueueAnalyticsChartsProps) {
  const hourlyStats = useMemo(() => {
    const map = new Map<number, { hour: number; total: number; completed: number }>();
    const currentHour = new Date().getHours();
    const startHour = Math.max(8, currentHour - 6);
    const endHour = Math.min(21, Math.max(startHour + 6, currentHour));

    for (let h = startHour; h <= endHour; h++) {
      map.set(h, { hour: h, total: 0, completed: 0 });
    }

    for (const tok of tokens) {
      const h = new Date(tok.created_at).getHours();
      const bucket = map.get(h) ?? { hour: h, total: 0, completed: 0 };
      bucket.total += 1;
      if (tok.status === 'completed') bucket.completed += 1;
      map.set(h, bucket);
    }

    return Array.from(map.values()).sort((a, b) => a.hour - b.hour);
  }, [tokens]);

  const maxHourly = Math.max(1, ...hourlyStats.map((h) => h.total));

  const peakHour = useMemo(() => {
    return hourlyStats.reduce(
      (best, cur) => (cur.total > best.total ? cur : best),
      hourlyStats[0] ?? { hour: 9, total: 0, completed: 0 }
    );
  }, [hourlyStats]);

  const serviceBreakdown = useMemo(() => {
    return services
      .map((svc) => {
        const svcTokens = tokens.filter((t) => t.service_id === svc.id);
        const completed = svcTokens.filter((t) => t.status === 'completed');
        const avgWait =
          completed.length > 0
            ? Math.round(
                completed.reduce((acc, t) => {
                  if (!t.called_at) return acc + svc.avg_service_minutes;
                  const diffMin =
                    (new Date(t.called_at).getTime() -
                      new Date(t.created_at).getTime()) /
                    60000;
                  return acc + Math.max(1, diffMin);
                }, 0) / completed.length
              )
            : svc.avg_service_minutes;

        return {
          id: svc.id,
          name: svc.name,
          category: svc.category,
          total: svcTokens.length,
          waiting: svcTokens.filter((t) =>
            ['waiting', 'almost_your_turn'].includes(t.status)
          ).length,
          avgWait,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [tokens, services]);

  const maxSvcTotal = Math.max(1, ...serviceBreakdown.map((s) => s.total));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Peak Hour Volume Chart */}
      <div className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#7857FF]">
              <BarChart3 className="h-3.5 w-3.5" />
              Peak-Hour Statistics
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-[#101426]">
              Hourly Token Volume &amp; Completion
            </h3>
          </div>
          <div className="rounded-xl bg-[#F7F8FC] px-3 py-1.5 text-right">
            <div className="text-[10px] font-semibold uppercase text-[#101426]/55">
              Peak Hour
            </div>
            <div className="font-mono text-xs font-bold text-[#101426]">
              {String(peakHour.hour).padStart(2, '0')}:00 ({peakHour.total})
            </div>
          </div>
        </div>

        <div className="mt-6 flex h-44 items-end gap-2.5 border-b border-[#101426]/8 pb-3">
          {hourlyStats.map((slot) => {
            const totalPct = Math.round((slot.total / maxHourly) * 100);
            const compPct =
              slot.total > 0 ? Math.round((slot.completed / slot.total) * 100) : 0;
            return (
              <div
                key={slot.hour}
                className="group flex flex-1 flex-col items-center gap-2"
              >
                <div className="relative flex h-32 w-full max-w-[34px] items-end overflow-hidden rounded-t-xl bg-[#F7F8FC]">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(totalPct, slot.total > 0 ? 12 : 4)}%` }}
                    transition={{ duration: 0.45 }}
                    className="relative w-full rounded-t-xl bg-[#7857FF]/30"
                    title={`${slot.total} total, ${slot.completed} completed`}
                  >
                    <div
                      style={{ height: `${compPct}%` }}
                      className="absolute bottom-0 left-0 right-0 rounded-t-lg bg-[#101426]"
                    />
                  </motion.div>
                </div>
                <span className="font-mono text-[11px] font-medium text-[#101426]/65">
                  {String(slot.hour).padStart(2, '0')}h
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex items-center gap-5 text-xs text-[#101426]/65">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#7857FF]/40" />
            Issued Tokens
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#101426]" />
            Completed
          </span>
        </div>
      </div>

      {/* Service Load & Average Wait Times */}
      <div className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0C7A85]">
              <Clock className="h-3.5 w-3.5" />
              Service Throughput
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-[#101426]">
              Load &amp; Average Wait by Desk
            </h3>
          </div>
        </div>

        <div className="mt-5 space-y-3.5">
          {serviceBreakdown.length === 0 ? (
            <div className="rounded-2xl bg-[#F7F8FC] p-6 text-center text-xs text-[#101426]/60">
              No service activity recorded yet today.
            </div>
          ) : (
            serviceBreakdown.slice(0, 5).map((svc) => {
              const barWidth = Math.round((svc.total / maxSvcTotal) * 100);
              return (
                <div key={svc.id}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#101426]">
                      {svc.name}
                    </span>
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span className="text-[#101426]/60">
                        {svc.waiting} waiting / {svc.total} total
                      </span>
                      <span className="rounded-md bg-[#E9E5FF] px-2 py-0.5 font-bold text-[#7857FF]">
                        ~{svc.avgWait}m
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F7F8FC]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(barWidth, svc.total > 0 ? 6 : 0)}%` }}
                      transition={{ duration: 0.45 }}
                      className="h-full rounded-full bg-gradient-to-r from-[#101426] via-[#7857FF] to-[#38D9E6]"
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
