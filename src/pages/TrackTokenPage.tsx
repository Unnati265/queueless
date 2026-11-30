import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Clock,
  Gamepad2,
  Loader2,
  PauseCircle,
  Radio,
  Search,
  Sparkles,
  Ticket,
  Users,
  XCircle,
} from 'lucide-react';
import { DigitalTokenCard } from '../components/DigitalTokenCard';
import { GameLobby } from '../components/GameLobby';
import { GameRoom } from '../components/GameRoom';
import { StatusBadge } from '../components/StatusBadge';
import {
  fetchTodayPublicTokens,
  formatApiError,
  getTokenTracking,
} from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import { useRealtimeQueue } from '../hooks/useRealtimeQueue';
import type { LiveTokenTracking, TokenRecord, TokenStatus } from '../types/queue';

const TIMELINE_STEPS: { key: TokenStatus; label: string; desc: string }[] = [
  { key: 'waiting', label: 'Checked In', desc: 'Token queued in PostgreSQL' },
  {
    key: 'almost_your_turn',
    label: 'Almost Your Turn',
    desc: 'Next 2 in line — head to lobby',
  },
  { key: 'serving', label: 'Serving Now', desc: 'Active at assigned counter' },
  { key: 'completed', label: 'Completed', desc: 'Service finished' },
];

function playSoftAlertTone() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore autoplay restrictions
  }
}

export function TrackTokenPage() {
  const { tokenNumber: paramToken } = useParams<{ tokenNumber?: string }>();
  const navigate = useNavigate();

  const [queryInput, setQueryInput] = useState(paramToken ?? '');
  const [tracking, setTracking] = useState<LiveTokenTracking | null>(null);
  const [recentPublicTokens, setRecentPublicTokens] = useState<TokenRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(paramToken));
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveAlert, setLiveAlert] = useState<{
    title: string;
    message: string;
    tone: 'warning' | 'active';
  } | null>(null);

  const [showGameLobby, setShowGameLobby] = useState(false);
  const [gameRoom, setGameRoom] = useState<{
    room: import('../types/queue').GameRoom;
    playerRole: 'X' | 'O';
  } | null>(null);

  const prevStatusRef = useRef<TokenStatus | null>(null);

  const loadToken = useCallback(async (tokenNum: string, silent = false) => {
    if (!isSupabaseConfigured || !tokenNum.trim()) return;
    if (!silent) {
      setLoading(true);
      setError(null);
      setNotFound(false);
    }
    try {
      const result = await getTokenTracking(tokenNum);
      if (!result) {
        setTracking(null);
        setNotFound(true);
        prevStatusRef.current = null;
      } else {
        setTracking(result);
        setNotFound(false);

        const prev = prevStatusRef.current;
        if (prev && prev !== result.status) {
          if (result.status === 'almost_your_turn') {
            setLiveAlert({
              title: 'Almost Your Turn!',
              message: `Token ${result.token_number} is now #${result.queue_position} in line. Please proceed toward ${result.counter_name ?? result.service_name}.`,
              tone: 'warning',
            });
            playSoftAlertTone();
          } else if (result.status === 'serving') {
            setLiveAlert({
              title: 'Your Token Is Being Served Now!',
              message: `Please proceed immediately to ${result.counter_name ?? 'the service counter'}.`,
              tone: 'active',
            });
            playSoftAlertTone();
          }
        } else if (!prev && result.status === 'almost_your_turn') {
          setLiveAlert({
            title: 'Turn Approaching Soon',
            message: `Only ${result.people_ahead} ${result.people_ahead === 1 ? 'person' : 'people'} ahead of you.`,
            tone: 'warning',
          });
        } else if (!prev && result.status === 'serving') {
          setLiveAlert({
            title: 'Now Serving Your Token',
            message: `Proceed to ${result.counter_name ?? result.service_name}.`,
            tone: 'active',
          });
        }
        prevStatusRef.current = result.status;
      }
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const loadPublicActiveList = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const toks = await fetchTodayPublicTokens();
      setRecentPublicTokens(
        toks.filter((t) =>
          ['waiting', 'almost_your_turn', 'serving'].includes(t.status)
        )
      );
    } catch {
      // Non-critical helper chips
    }
  }, []);

  useEffect(() => {
    loadPublicActiveList();
  }, [loadPublicActiveList]);

  useEffect(() => {
    if (paramToken) {
      setQueryInput(paramToken);
      loadToken(paramToken);
    } else {
      setTracking(null);
      setNotFound(false);
      prevStatusRef.current = null;
    }
  }, [paramToken, loadToken]);

  useRealtimeQueue({
    channelName: `track-token-${tracking?.service_id ?? 'global'}`,
    serviceId: tracking?.service_id,
    onUpdate: () => {
      if (tracking?.token_number) {
        loadToken(tracking.token_number, true);
      }
      loadPublicActiveList();
    },
    enabled: isSupabaseConfigured,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = queryInput.trim().toUpperCase();
    if (!trimmed) return;
    navigate(`/track/${encodeURIComponent(trimmed)}`);
  };

  const currentStepIndex = tracking
    ? TIMELINE_STEPS.findIndex((s) => s.key === tracking.status)
    : -1;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#0066FF]">
            <Radio className="h-3.5 w-3.5 animate-pulse" />
            Supabase Realtime Live Tracker
          </div>
          <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-[#0B1B3A] sm:text-4xl">
            Live Queue Tracking
          </h1>
          <p className="mt-1.5 text-sm text-[#0B1B3A]/70">
            Enter your token ID to track live queue position, people ahead, and counter calls without refreshing.
          </p>
        </div>

        <Link
          to="/get-token"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1B3A] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0066FF]"
        >
          <Ticket className="h-3.5 w-3.5 text-cyan-400" />
          Need a New Token?
        </Link>
      </div>

      {/* SEARCH BAR */}
      <form
        onSubmit={handleSearch}
        className="mt-7 flex flex-col gap-3 rounded-3xl border border-[#E7E0D2] bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:p-5"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B1B3A]/45" />
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value.toUpperCase())}
            placeholder="Enter Token ID (e.g. MED-1130-004)"
            className="w-full rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] py-3 pl-10 pr-4 font-mono text-sm font-semibold text-[#0B1B3A] uppercase outline-none transition focus:border-[#0066FF] focus:bg-white"
          />
        </div>
        <button
          type="submit"
          disabled={!queryInput.trim() || !isSupabaseConfigured}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066FF] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0052D4] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Track Live
        </button>
      </form>

      {/* ACTIVE TODAY QUICK PICKS */}
      {recentPublicTokens.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#0B1B3A]/60">
            Active today:
          </span>
          {recentPublicTokens.slice(0, 6).map((tok) => (
            <button
              key={tok.id}
              type="button"
              onClick={() => navigate(`/track/${encodeURIComponent(tok.token_number)}`)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold transition ${
                tracking?.token_number === tok.token_number
                  ? 'border-[#0066FF] bg-[#0066FF] text-white'
                  : 'border-[#E7E0D2] bg-white text-[#0B1B3A] hover:border-[#0066FF]/40'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  tok.status === 'serving'
                    ? 'bg-cyan-400'
                    : tok.status === 'almost_your_turn'
                      ? 'bg-amber-400'
                      : 'bg-slate-400'
                }`}
              />
              {tok.token_number}
            </button>
          ))}
        </div>
      )}

      {/* LIVE ALERT NOTIFICATION */}
      <AnimatePresence>
        {liveAlert && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            className={`mt-6 flex items-start justify-between gap-4 rounded-2xl border p-4 shadow-sm ${
              liveAlert.tone === 'active'
                ? 'border-cyan-300 bg-cyan-50 text-[#0B1B3A]'
                : 'border-amber-300 bg-amber-50 text-amber-950'
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  liveAlert.tone === 'active'
                    ? 'bg-[#0066FF] text-white'
                    : 'bg-amber-500 text-white'
                }`}
              >
                <BellRing className="h-4 w-4 animate-bounce" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold">{liveAlert.title}</h3>
                <p className="mt-0.5 text-xs opacity-85">{liveAlert.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLiveAlert(null)}
              className="text-xs font-semibold opacity-60 hover:opacity-100"
            >
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LOADING / ERROR / NOT FOUND / EMPTY */}
      {loading && (
        <div className="mt-10 flex flex-col items-center justify-center rounded-3xl border border-[#E7E0D2] bg-white py-16 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#0066FF]" />
          <p className="mt-3 text-sm font-medium text-[#0B1B3A]/70">
            Fetching live queue state from PostgreSQL…
          </p>
        </div>
      )}

      {error && !loading && (
        <div className="mt-6 flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {notFound && !loading && (
        <div className="mt-8 rounded-3xl border border-[#E7E0D2] bg-white p-10 text-center">
          <XCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h2 className="mt-3 font-display text-lg font-bold text-[#0B1B3A]">
            Token Not Found
          </h2>
          <p className="mt-1 text-sm text-[#0B1B3A]/65">
            No queue token matching <span className="font-mono font-bold">{paramToken}</span> was found. Check the spelling or generate a new token.
          </p>
        </div>
      )}

      {!loading && !tracking && !notFound && !error && (
        <div className="mt-8 rounded-3xl border border-dashed border-[#E7E0D2] bg-white/70 p-10 text-center">
          <Sparkles className="mx-auto h-9 w-9 text-[#0066FF]" />
          <h2 className="mt-3 font-display text-lg font-bold text-[#0B1B3A]">
            Enter or Select a Token to Begin Live Tracking
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#0B1B3A]/65">
            Any updates made by staff in the Admin Console—calling next, prioritizing, pausing, or completing—sync here instantly via Supabase Realtime.
          </p>
        </div>
      )}

      {/* TRACKING DASHBOARD */}
      {tracking && !loading && (
        <div className="mt-8 space-y-6">
          {/* Status Progress Timeline */}
          <div className="rounded-3xl border border-[#E7E0D2] bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E0D2] pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#0B1B3A]/55">
                  Queue Progression
                </span>
                <div className="mt-1 flex items-center gap-2.5">
                  <span className="font-mono text-lg font-bold text-[#0B1B3A]">
                    {tracking.token_number}
                  </span>
                  <StatusBadge status={tracking.status} />
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs text-[#0B1B3A]/70">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-[#0066FF]" />
                  {tracking.total_waiting_in_service} total waiting in service
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[#06B6D4]" />
                  Avg {tracking.avg_service_minutes}m / customer
                </span>
              </div>
            </div>

            {tracking.status === 'skipped' ? (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
                <div>
                  <span className="font-bold">This token was marked as Skipped.</span> Please speak with the service desk or generate a new token.
                </div>
              </div>
            ) : (
              <div className="mt-5 grid gap-3 sm:grid-cols-4">
                {TIMELINE_STEPS.map((step, idx) => {
                  const done = currentStepIndex > idx;
                  const active = currentStepIndex === idx;
                  return (
                    <div
                      key={step.key}
                      className={`rounded-2xl border p-3.5 transition ${
                        active
                          ? 'border-[#0066FF] bg-[#0066FF]/6'
                          : done
                            ? 'border-emerald-200 bg-emerald-50/70'
                            : 'border-[#E7E0D2] bg-[#FAF8F4]/70 opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0B1B3A]">
                          {step.label}
                        </span>
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : active ? (
                          <span className="h-2.5 w-2.5 rounded-full bg-[#0066FF] animate-pulse" />
                        ) : null}
                      </div>
                      <p className="mt-1 text-[11px] text-[#0B1B3A]/65">
                        {step.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {tracking.is_queue_paused && (
              <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
                <PauseCircle className="h-4 w-4 shrink-0 text-amber-600" />
                Queue is currently paused{tracking.pause_reason ? ` (${tracking.pause_reason})` : ''}. Estimated wait time includes a pause buffer.
              </div>
            )}
          </div>

          {/* Digital Token Card */}
          <DigitalTokenCard
            tokenNumber={tracking.token_number}
            qrSecret={tracking.qr_code_secret}
            status={tracking.status}
            priority={tracking.priority}
            customerDisplayName={tracking.customer_display_name}
            locationName={tracking.location_name}
            locationAddress={tracking.location_address}
            serviceName={tracking.service_name}
            serviceCategory={tracking.service_category}
            counterName={tracking.counter_name}
            queuePosition={tracking.queue_position}
            peopleAhead={tracking.people_ahead}
            estimatedWaitMinutes={tracking.estimated_wait_minutes}
            currentServingToken={tracking.current_serving_token}
            isQueuePaused={tracking.is_queue_paused}
            pauseReason={tracking.pause_reason}
            showTrackAction={false}
          />

          {/* Gaming Section - Only for waiting customers */}
          {tracking && ['waiting', 'almost_your_turn'].includes(tracking.status) && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-8 rounded-3xl border border-[#E7E0D2] bg-white shadow-sm overflow-hidden"
            >
              <div className="bg-gradient-to-r from-[#0066FF]/5 to-[#06B6D4]/5 px-6 py-4 border-b border-[#E7E0D2]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-center justify-center h-9 w-9 rounded-xl bg-[#0066FF]/10 text-[#0066FF]">
                      <Gamepad2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold text-[#0B1B3A]">
                        Play Games While You Wait
                      </h3>
                      <p className="text-xs text-[#0B1B3A]/55">
                        Challenge other waiting customers to a quick game
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowGameLobby(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0052D4]"
                  >
                    <Gamepad2 className="h-3.5 w-3.5" />
                    Open Game Lounge
                  </button>
                </div>
              </div>

              <div className="p-6">
                <p className="text-sm text-[#0B1B3A]/60 text-center">
                  Your position: <span className="font-mono font-bold text-[#0066FF]">#{tracking.queue_position}</span> •{' '}
                  {tracking.people_ahead} {tracking.people_ahead === 1 ? 'person' : 'people'} ahead •{' '}
                  ~{tracking.estimated_wait_minutes} min wait
                </p>
                <p className="mt-2 text-xs text-[#0B1B3A]/50 text-center">
                  Games are synced in real-time. Create a room and share the code, or join an open game!
                </p>
              </div>
            </motion.div>
          )}

        </div>
      )}

      {/* Game Lobby Modal */}
      {showGameLobby && tracking && (
        <GameLobby
          tokenNumber={tracking.token_number}
          customerName={tracking.customer_display_name}
          locationId={tracking.location_id}
          onClose={() => setShowGameLobby(false)}
          onGameStart={(room, playerRole) => {
            setShowGameLobby(false);
            setGameRoom({ room, playerRole });
          }}
        />
      )}

      {/* Game Room Modal */}
      {gameRoom && tracking && (
        <GameRoom
          room={gameRoom.room}
          playerRole={gameRoom.playerRole}
          tokenNumber={tracking.token_number}
          customerName={tracking.customer_display_name}
          onClose={() => setGameRoom(null)}
        />
      )}
    </div>
  );
}
