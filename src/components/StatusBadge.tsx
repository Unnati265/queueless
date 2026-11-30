import type { TokenPriority, TokenStatus } from '../types/queue';

const STATUS_STYLES: Record<
  TokenStatus,
  { label: string; badge: string; dot: string }
> = {
  waiting: {
    label: 'Waiting',
    badge: 'bg-slate-100 text-[#0B1B3A] border-slate-200',
    dot: 'bg-slate-400',
  },
  almost_your_turn: {
    label: 'Almost Your Turn',
    badge: 'bg-amber-50 text-amber-800 border-amber-300',
    dot: 'bg-amber-500 animate-ping',
  },
  serving: {
    label: 'Serving Now',
    badge: 'bg-cyan-50 text-[#0052D4] border-cyan-300',
    dot: 'bg-[#06B6D4] animate-pulse',
  },
  completed: {
    label: 'Completed',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  skipped: {
    label: 'Skipped',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
  },
};

export function StatusBadge({ status }: { status: TokenStatus }) {
  const cfg = STATUS_STYLES[status] ?? STATUS_STYLES.waiting;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${cfg.badge}`}
    >
      <span className="relative flex h-2 w-2">
        <span className={`inline-flex h-2 w-2 rounded-full ${cfg.dot}`} />
      </span>
      {cfg.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TokenPriority }) {
  if (priority === 'normal') return null;
  if (priority === 'emergency') {
    return (
      <span className="inline-flex items-center rounded-full border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-700">
        Emergency
      </span>
    );
  }
  if (priority === 'senior') {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-700">
        Senior
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-[#0066FF]/30 bg-[#0066FF]/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#0052D4]">
      Priority
    </span>
  );
}
