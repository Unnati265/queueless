import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  BellRing,
  Bot,
  CheckCircle2,
  Clock,
  Gamepad2,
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
import { PageTransition, Skeleton } from '../components/MotionPrimitives';
import { PriorityBadge, StatusBadge } from '../components/StatusBadge';
import { usePreferences } from '../context/PreferencesContext';
import {
  fetchTodayPublicTokens,
  formatApiError,
  getTokenTracking,
} from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import { useRealtimeQueue } from '../hooks/useRealtimeQueue';
import type {
  GameRoom as GameRoomType,
  LiveTokenTracking,
  TokenRecord,
  TokenStatus,
} from '../types/queue';

const TIMELINE_STEPS: { key: TokenStatus; label: string; desc: string }[] = [
  { key: 'waiting', label: 'Checked In', desc: 'Token queued in PostgreSQL' },
  {
    key: 'almost_your_turn',
    label: 'Almost Your Turn',
    desc: 'Next up — head toward lobby',
  },
  { key: 'serving', label: 'Serving Now', desc: 'Active at assigned counter' },
  { key: 'completed', label: 'Completed', desc: 'Service finished' },
];

export function TrackTokenPage() {
  const { tokenNumber: paramToken } = useParams<{ tokenNumber?: string }>();
  const navigate = useNavigate();
  const { updatePrefs, playAlertChime } = usePreferences();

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
    room: GameRoomType;
    playerRole: 'X' | 'O';
  } | null>(null);

  const prevStatusRef = useRef<TokenStatus | null>(null);

  const loadToken = useCallback(
    async (tokenNum: string, silent = false) => {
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
          updatePrefs({ activeTokenNumber: result.token_number });

          const prev = prevStatusRef.current;
          if (prev && prev !== result.status) {
            if (result.status === 'almost_your_turn') {
              setLiveAlert({
                title: 'Almost Your Turn!',
                message: `Token ${result.token_number} is now #${result.queue_position} in line. Proceed toward ${result.counter_name ?? result.service_name}.`,
                tone: 'warning',
              });
              playAlertChime();
            } else if (result.status === 'serving') {
              setLiveAlert({
                title: 'Your Token Is Being Served Now!',
                message: `Proceed immediately to ${result.counter_name ?? 'the service counter'}.`,
                tone: 'active',
              });
              playAlertChime();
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
    },
    [playAlertChime, updatePrefs]
  );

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

  const progressPct =
    tracking?.status === 'completed'
      ? 100
      : tracking?.status === 'serving'
        ? 85
        : tracking?.status === 'almost_your_turn'
          ? 62
          : tracking?.status === 'waiting'
            ? Math.max(15, 45 - Math.min(30, tracking.people_ahead * 5))
            : 0;

  return (
    <PageTransition>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#38D9E6]/18 px-3 py-1 text-xs font-bold text-[#0C7A85]">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Supabase Realtime Live Tracker
            </div>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#101426] sm:text-4xl">
              Live Queue Tracking
            </h1>
            <p className="mt-1.5 text-sm text-[#101426]/68">
              Track your exact position, currently serving token, and wait forecast without refreshing.
            </p>
          </div>

          <Link
            to="/get-token"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#7857FF] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#6542F5]"
          >
            <Ticket className="h-3.5 w-3.5 text-[#38D9E6]" />
            Need a New Token?
          </Link>
        </div>

        {/* SEARCH BAR */}
        <form
          onSubmit={handleSearch}
          className="mt-7 flex flex-col gap-3 rounded-3xl border border-[#101426]/8 bg-white p-4 shadow-card sm:flex-row sm:items-center sm:p-5"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#101426]/40" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value.toUpperCase())}
              placeholder="Enter Token ID (e.g. MED-1202-004)"
              className="w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] py-3 pl-10 pr-4 font-mono text-sm font-semibold uppercase text-[#101426] outline-none transition focus:border-[#7857FF] focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={!queryInput.trim() || !isSupabaseConfigured}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#101426] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#7857FF] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Track Live
          </button>
        </form>

        {/* ACTIVE TODAY QUICK PICKS */}
        {recentPublicTokens.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#101426]/55">
              Active today:
            </span>
            {recentPublicTokens.slice(0, 6).map((tok) => (
              <button
                key={tok.id}
                type="button"
                onClick={() => navigate(`/track/${encodeURIComponent(tok.token_number)}`)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold transition ${
                  tracking?.token_number === tok.token_number
                    ? 'border-[#7857FF] bg-[#7857FF] text-white'
                    : 'border-[#101426]/10 bg-white text-[#101426] hover:border-[#7857FF]/45'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    tok.status === 'serving'
                      ? 'bg-[#38D9E6]'
                      : tok.status === 'almost_your_turn'
                        ? 'bg-[#FFB84D]'
                        : 'bg-[#101426]/40'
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
                  ? 'border-[#38D9E6] bg-[#38D9E6]/15 text-[#101426]'
                  : 'border-[#FFB84D] bg-[#FFB84D]/18 text-[#101426]'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${
                    liveAlert.tone === 'active' ? 'bg-[#7857FF]' : 'bg-[#FFB84D]'
                  }`}
                >
                  <BellRing className="h-4 w-4 animate-bounce" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold">{liveAlert.title}</h3>
                  <p className="mt-0.5 text-xs text-[#101426]/80">{liveAlert.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLiveAlert(null)}
                className="text-xs font-semibold text-[#101426]/60 hover:text-[#101426]"
              >
                Dismiss
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* LOADING SKELETON */}
        {loading && (
          <div className="mt-8 space-y-5 rounded-3xl border border-[#101426]/8 bg-white p-8 shadow-card">
            <Skeleton className="h-8 w-52" />
            <Skeleton className="h-3 w-full" />
            <div className="grid gap-4 sm:grid-cols-4">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
            <Skeleton className="h-64 w-full" />
          </div>
        )}

        {error && !loading && (
          <div className="mt-6 flex items-center gap-2.5 rounded-2xl border border-[#FF647C]/35 bg-[#FF647C]/10 px-5 py-4 text-sm text-[#B52B42]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {notFound && !loading && (
          <div className="mt-8 rounded-3xl border border-[#101426]/8 bg-white p-10 text-center shadow-card">
            <XCircle className="mx-auto h-10 w-10 text-[#FF647C]" />
            <h2 className="mt-3 font-display text-lg font-bold text-[#101426]">
              Token Not Found
            </h2>
            <p className="mt-1 text-sm text-[#101426]/65">
              No queue token matching{' '}
              <span className="font-mono font-bold">{paramToken}</span> was found.
            </p>
          </div>
        )}

        {!loading && !tracking && !notFound && !error && (
          <div className="mt-8 rounded-3xl border border-dashed border-[#7857FF]/30 bg-white p-10 text-center shadow-card">
            <Sparkles className="mx-auto h-9 w-9 text-[#7857FF]" />
            <h2 className="mt-3 font-display text-lg font-bold text-[#101426]">
              Enter or Select a Token to Begin Live Tracking
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#101426]/65">
              Changes made by staff in the Admin Console sync here instantaneously via Supabase Realtime.
            </p>
          </div>
        )}

        {/* TRACKING DASHBOARD */}
        {tracking && !loading && (
          <div className="mt-8 space-y-6">
            {/* Hero Token Progress Card */}
            <div className="rounded-3xl border border-[#101426]/8 bg-white p-6 shadow-card sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#101426]/8 pb-5">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#101426]/55">
                    Live Queue Progression
                  </span>
                  <div className="mt-1 flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-2xl font-extrabold text-[#101426] sm:text-3xl">
                      {tracking.token_number}
                    </span>
                    <StatusBadge status={tracking.status} />
                    <PriorityBadge priority={tracking.priority} />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#101426]/70">
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#F7F8FC] px-3 py-1.5 font-semibold">
                    <Users className="h-3.5 w-3.5 text-[#7857FF]" />
                    {tracking.total_waiting_in_service} waiting in service
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#F7F8FC] px-3 py-1.5 font-semibold">
                    <Clock className="h-3.5 w-3.5 text-[#38D9E6]" />
                    Avg {tracking.avg_service_minutes}m / customer
                  </span>
                </div>
              </div>

              {/* Interactive Progress Bar */}
              {tracking.status !== 'skipped' && (
                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#101426]/65">
                    <span>Queue Progress</span>
                    <span className="font-mono text-[#7857FF]">{progressPct}%</span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#F7F8FC]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${progressPct}%` }}
                      transition={{ duration: 0.55, ease: 'easeOut' }}
                      className="h-full rounded-full bg-gradient-to-r from-[#7857FF] to-[#38D9E6]"
                    />
                  </div>
                </div>
              )}

              {tracking.status === 'skipped' ? (
                <div className="mt-5 flex items-center gap-3 rounded-2xl border border-[#FF647C]/35 bg-[#FF647C]/10 p-4 text-sm text-[#B52B42]">
                  <XCircle className="h-5 w-5 shrink-0" />
                  <div>
                    <span className="font-bold">This token was marked as Skipped.</span>{' '}
                    Please speak with the service desk to be recalled or generate a new token.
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
                            ? 'border-[#7857FF] bg-[#E9E5FF]/55'
                            : done
                              ? 'border-[#22C58B]/35 bg-[#22C58B]/10'
                              : 'border-[#101426]/8 bg-[#F7F8FC] opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#101426]">
                            {step.label}
                          </span>
                          {done ? (
                            <CheckCircle2 className="h-4 w-4 text-[#22C58B]" />
                          ) : active ? (
                            <span className="h-2.5 w-2.5 rounded-full bg-[#7857FF] animate-pulse" />
                          ) : null}
                        </div>
                        <p className="mt-1 text-[11px] text-[#101426]/65">
                          {step.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {tracking.is_queue_paused && (
                <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-[#FFB84D]/45 bg-[#FFB84D]/15 px-4 py-3 text-xs font-medium text-[#101426]">
                  <PauseCircle className="h-4 w-4 shrink-0 text-[#996000]" />
                  Queue is currently paused
                  {tracking.pause_reason ? ` (${tracking.pause_reason})` : ''}. Estimated wait time includes a pause buffer.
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

            {/* Waiting Lounge Games (Multiplayer + Play Against Bot) */}
            {['waiting', 'almost_your_turn'].includes(tracking.status) && (
              <div className="overflow-hidden rounded-3xl border border-[#101426]/8 bg-white shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#101426] to-[#191D3A] px-6 py-5 text-white">
                  <div className="flex items-center gap-3.5">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#7857FF] text-white">
                      <Gamepad2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold">
                        Waiting Lounge Games
                      </h3>
                      <p className="text-xs text-white/70">
                        Play multiplayer with waiting customers or challenge our Minimax AI Bot
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowGameLobby(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#7857FF] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#6542F5]"
                    >
                      <Bot className="h-3.5 w-3.5 text-[#38D9E6]" />
                      Play vs Bot or Friend
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs text-[#101426]/65">
                  <span>
                    Current position:{' '}
                    <strong className="font-mono text-[#7857FF]">
                      #{tracking.queue_position}
                    </strong>{' '}
                    • {tracking.people_ahead}{' '}
                    {tracking.people_ahead === 1 ? 'person' : 'people'} ahead • ~
                    {tracking.estimated_wait_minutes} min wait
                  </span>
                  <Link
                    to="/lounge"
                    className="font-semibold text-[#7857FF] hover:underline"
                  >
                    Open full-screen lounge →
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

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

        {gameRoom && tracking && (
          <GameRoom
            room={gameRoom.room}
            playerRole={gameRoom.playerRole}
            tokenNumber={tracking.token_number}
            customerName={tracking.customer_display_name}
            onClose={() => setGameRoom(null)}
            onReturnToMenu={() => {
              setGameRoom(null);
              setShowGameLobby(true);
            }}
          />
        )}
      </div>
    </PageTransition>
  );
}
