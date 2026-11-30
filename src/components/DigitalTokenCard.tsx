import { QRCodeSVG } from 'qrcode.react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Clock,
  MapPin,
  PauseCircle,
  Printer,
  Share2,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PriorityBadge, StatusBadge } from './StatusBadge';
import type {
  ServiceCategory,
  TokenPriority,
  TokenStatus,
} from '../types/queue';

export interface DigitalTokenCardProps {
  tokenNumber: string;
  qrSecret?: string | null;
  status: TokenStatus;
  priority: TokenPriority;
  customerDisplayName: string;
  locationName: string;
  locationAddress?: string;
  serviceName: string;
  serviceCategory: ServiceCategory;
  counterName?: string | null;
  queuePosition: number;
  peopleAhead: number;
  estimatedWaitMinutes: number;
  currentServingToken: string | null;
  isQueuePaused?: boolean;
  pauseReason?: string | null;
  showTrackAction?: boolean;
}

export function DigitalTokenCard({
  tokenNumber,
  qrSecret,
  status,
  priority,
  customerDisplayName,
  locationName,
  locationAddress,
  serviceName,
  serviceCategory,
  counterName,
  queuePosition,
  peopleAhead,
  estimatedWaitMinutes,
  currentServingToken,
  isQueuePaused,
  pauseReason,
  showTrackAction = true,
}: DigitalTokenCardProps) {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://queueless.app';

  const qrPayload = JSON.stringify({
    app: 'QueueLess',
    token: tokenNumber,
    secret: qrSecret ?? undefined,
    trackUrl: `${origin}/track/${encodeURIComponent(tokenNumber)}`,
  });

  const handleCopyLink = async () => {
    const url = `${origin}/track/${encodeURIComponent(tokenNumber)}`;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="overflow-hidden rounded-3xl border border-[#E7E0D2] bg-white shadow-[0_20px_50px_-20px_rgba(11,27,58,0.16)]"
    >
      {/* Top Navy Ticket Header */}
      <div className="relative bg-gradient-to-br from-[#0B1B3A] via-[#10264F] to-[#0B1B3A] px-6 py-6 text-white sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-cyan-300">
              <span>{serviceCategory}</span>
              <span>•</span>
              <span>{customerDisplayName}</span>
            </div>
            <div className="mt-2 font-mono text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {tokenNumber}
            </div>
            <p className="mt-1 text-sm text-white/75">{serviceName}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <StatusBadge status={status} />
            <PriorityBadge priority={priority} />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-4 text-xs text-white/80">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-cyan-400" />
            {locationName}
            {locationAddress ? ` — ${locationAddress}` : ''}
          </span>
          {counterName && (
            <span className="rounded-md bg-white/10 px-2 py-0.5 font-medium text-cyan-200">
              {counterName}
            </span>
          )}
        </div>
      </div>

      {/* Pause Notice if active */}
      {isQueuePaused && (
        <div className="flex items-center gap-2.5 border-b border-amber-200 bg-amber-50 px-6 py-3 text-xs font-medium text-amber-900 sm:px-8">
          <PauseCircle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Queue is temporarily paused by staff
            {pauseReason ? `: ${pauseReason}` : '. Estimates include pause buffer.'}
          </span>
        </div>
      )}

      {/* Main Ticket Body */}
      <div className="grid gap-6 p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#0B1B3A]/60">
              <Users className="h-3.5 w-3.5 text-[#0066FF]" />
              Queue Position
            </div>
            <div className="mt-1.5 font-display text-2xl font-extrabold tabular-nums text-[#0B1B3A]">
              {status === 'serving'
                ? 'Now'
                : status === 'completed' || status === 'skipped'
                  ? '—'
                  : `#${queuePosition}`}
            </div>
            <div className="mt-0.5 text-[11px] text-[#0B1B3A]/55">
              {status === 'waiting' || status === 'almost_your_turn'
                ? `${peopleAhead} ${peopleAhead === 1 ? 'person' : 'people'} ahead`
                : status === 'serving'
                  ? 'Proceed to counter'
                  : 'Session closed'}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#0B1B3A]/60">
              <Clock className="h-3.5 w-3.5 text-[#06B6D4]" />
              Est. Wait Time
            </div>
            <div className="mt-1.5 font-display text-2xl font-extrabold tabular-nums text-[#0052D4]">
              {status === 'serving'
                ? '0 min'
                : status === 'completed' || status === 'skipped'
                  ? '—'
                  : `~${estimatedWaitMinutes} min`}
            </div>
            <div className="mt-0.5 text-[11px] text-[#0B1B3A]/55">
              Live calculation
            </div>
          </div>

          <div className="col-span-2 flex items-center justify-between rounded-2xl border border-[#E7E0D2] bg-white px-4 py-3">
            <span className="text-xs font-medium text-[#0B1B3A]/65">
              Currently Serving
            </span>
            <span className="font-mono text-sm font-bold text-[#0B1B3A]">
              {currentServingToken ?? 'Ready for next call'}
            </span>
          </div>
        </div>

        {/* QR Code Verification Block */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E7E0D2] bg-[#FAF8F4] p-4">
          <div className="rounded-xl bg-white p-2.5 shadow-xs">
            <QRCodeSVG
              value={qrPayload}
              size={128}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#0B1B3A"
            />
          </div>
          <span className="mt-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#0B1B3A]/60">
            Staff Check-In QR
          </span>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E0D2] bg-[#FAF8F4]/70 px-6 py-4 sm:px-8">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D2] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1B3A] transition hover:border-[#0B1B3A]/30"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Pass
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D2] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1B3A] transition hover:border-[#0B1B3A]/30"
          >
            <Share2 className="h-3.5 w-3.5" />
            Copy Track Link
          </button>
        </div>

        {showTrackAction && (
          <Link
            to={`/track/${encodeURIComponent(tokenNumber)}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0052D4]"
          >
            Open Live Tracker
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </motion.div>
  );
}
