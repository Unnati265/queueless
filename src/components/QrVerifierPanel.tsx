import { useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  QrCode,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { formatApiError, verifyTokenQr } from '../lib/api';
import type { QrVerificationResult } from '../types/queue';
import { PriorityBadge, StatusBadge } from './StatusBadge';

export function QrVerifierPanel() {
  const [rawInput, setRawInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QrVerificationResult | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    const trimmed = rawInput.trim();
    if (!trimmed) return;

    let tokenNumber = trimmed;
    let qrSecret: string | undefined;

    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as { token?: string; secret?: string };
        if (parsed.token) tokenNumber = parsed.token;
        if (parsed.secret) qrSecret = parsed.secret;
      } catch {
        // Treat as raw token number
      }
    }

    setVerifying(true);
    try {
      const res = await verifyTokenQr(tokenNumber, qrSecret);
      setResult(res);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="rounded-3xl border border-[#E7E0D2] bg-white p-6 shadow-xs">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B1B3A] text-cyan-400">
          <QrCode className="h-4 w-4" />
        </div>
        <div>
          <h3 className="font-display text-base font-bold text-[#0B1B3A]">
            QR Code &amp; Token Verification
          </h3>
          <p className="text-xs text-[#0B1B3A]/60">
            Paste scanned QR JSON payload or enter a Token ID to verify authenticity in PostgreSQL.
          </p>
        </div>
      </div>

      <form onSubmit={handleVerify} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        <input
          type="text"
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          placeholder='Token ID (MED-1130-004) or scanned QR JSON {"token":"...","secret":"..."}'
          className="flex-1 rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] px-3.5 py-2.5 font-mono text-xs text-[#0B1B3A] outline-none focus:border-[#0066FF] focus:bg-white"
        />
        <button
          type="submit"
          disabled={verifying || !rawInput.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0066FF] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0052D4] disabled:opacity-50"
        >
          {verifying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Verify Token'}
        </button>
      </form>

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {result && (
        <div
          className={`mt-4 rounded-2xl border p-4 ${
            result.valid
              ? 'border-emerald-200 bg-emerald-50/70'
              : 'border-rose-200 bg-rose-50/70'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0B1B3A]">
              {result.valid ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              ) : (
                <XCircle className="h-5 w-5 text-rose-600" />
              )}
              <span>{result.reason}</span>
            </div>
            {result.status && <StatusBadge status={result.status} />}
          </div>

          {result.token_number && (
            <div className="mt-3 grid gap-2 text-xs text-[#0B1B3A]/80 sm:grid-cols-3">
              <div>
                <span className="block text-[10px] uppercase text-[#0B1B3A]/50">
                  Token / Priority
                </span>
                <span className="font-mono font-bold">{result.token_number}</span>{' '}
                {result.priority && <PriorityBadge priority={result.priority} />}
              </div>
              <div>
                <span className="block text-[10px] uppercase text-[#0B1B3A]/50">
                  Customer
                </span>
                <span className="font-semibold">{result.customer_full_name}</span>{' '}
                <span className="text-[#0B1B3A]/60">({result.customer_phone})</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-[#0B1B3A]/50">
                  Destination
                </span>
                <span>
                  {result.service_name} {result.counter_name ? `• ${result.counter_name}` : ''}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
