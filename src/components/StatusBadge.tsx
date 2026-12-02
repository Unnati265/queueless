import type { TokenPriority, TokenStatus } from '../types/queue';

const STATUS_STYLES: Record<
  TokenStatus,
  { label: string; badge: string; dot: string }
> = {
  waiting: {
    label: 'Waiting',
    badge: 'bg-[#F7F8FC] text-[#101426] border-[#101426]/12',
    dot: 'bg-[#101426]/40',
  },
  almost_your_turn: {
    label: 'Almost Your Turn',
    badge: 'bg-[#FFB84D]/15 text-[#996000] border-[#FFB84D]/45',
    dot: 'bg-[#FFB84D] animate-ping',
  },
  serving: {
    label: 'Serving Now',
    badge: 'bg-[#38D9E6]/15 text-[#0C7A85] border-[#38D9E6]/45',
    dot: 'bg-[#38D9E6] animate-pulse',
  },
  completed: {
    label: 'Completed',
    badge: 'bg-[#22C58B]/15 text-[#138A5E] border-[#22C58B]/35',
    dot: 'bg-[#22C58B]',
  },
  skipped: {
    label: 'Skipped',
    badge: 'bg-[#FF647C]/15 text-[#B52B42] border-[#FF647C]/35',
    dot: 'bg-[#FF647C]',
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
      <span className="inline-flex items-center rounded-full border border-[#FF647C]/45 bg-[#FF647C]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#B52B42]">
        Emergency
      </span>
    );
  }
  if (priority === 'senior') {
    return (
      <span className="inline-flex items-center rounded-full border border-[#FFB84D]/50 bg-[#FFB84D]/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#996000]">
        Senior (60+)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-[#7857FF]/35 bg-[#E9E5FF] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#7857FF]">
      Priority
    </span>
  );
}
