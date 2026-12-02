import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BellRing,
  Bot,
  Gamepad2,
  Sparkles,
  Users,
} from 'lucide-react';
import { GameLobby } from '../components/GameLobby';
import { GameRoom } from '../components/GameRoom';
import { PageTransition } from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useRealtimeQueue } from '../hooks/useRealtimeQueue';
import { getTokenTracking, type GameRoom as GameRoomType } from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import type { LiveTokenTracking } from '../types/queue';

export function GameLoungePage() {
  const { profile } = useAuth();
  const { prefs, playAlertChime } = usePreferences();

  const [activeTracking, setActiveTracking] = useState<LiveTokenTracking | null>(null);
  const [gameRoom, setGameRoom] = useState<{
    room: GameRoomType;
    playerRole: 'X' | 'O';
  } | null>(null);

  const loadToken = useCallback(async () => {
    if (!isSupabaseConfigured || !prefs.activeTokenNumber) return;
    try {
      const data = await getTokenTracking(prefs.activeTokenNumber);
      setActiveTracking((prev) => {
        if (
          prev &&
          data &&
          prev.status !== data.status &&
          (data.status === 'almost_your_turn' || data.status === 'serving')
        ) {
          playAlertChime();
        }
        return data;
      });
    } catch {
      // Non-critical banner
    }
  }, [prefs.activeTokenNumber, playAlertChime]);

  useEffect(() => {
    loadToken();
  }, [loadToken]);

  useRealtimeQueue({
    channelName: `lounge-token-${activeTracking?.service_id ?? 'global'}`,
    serviceId: activeTracking?.service_id,
    onUpdate: loadToken,
    enabled: isSupabaseConfigured && Boolean(prefs.activeTokenNumber),
  });

  const displayName =
    activeTracking?.customer_display_name ?? profile?.full_name ?? 'Guest Player';

  return (
    <PageTransition>
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        {/* Top Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#7857FF]/25 bg-[#E9E5FF] px-3 py-1 text-xs font-bold text-[#7857FF]">
              <Gamepad2 className="h-3.5 w-3.5" />
              QueueLess Entertainment Lounge
            </div>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#101426] sm:text-4xl">
              Play While You Wait
            </h1>
            <p className="mt-1.5 text-sm text-[#101426]/65">
              Challenge fellow waiting customers in real time or test your strategy against our Minimax &amp; adaptive AI bots.
            </p>
          </div>

          <Link
            to={
              activeTracking
                ? `/track/${encodeURIComponent(activeTracking.token_number)}`
                : '/track'
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#101426]/12 bg-white px-4 py-2.5 text-xs font-semibold text-[#101426] transition hover:border-[#7857FF]/40"
          >
            <Activity className="h-3.5 w-3.5 text-[#7857FF]" />
            {activeTracking ? `Back to ${activeTracking.token_number}` : 'Track a Token'}
          </Link>
        </div>

        {/* Live Queue Pin Banner when user has an active tracked token */}
        {activeTracking && (
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
              activeTracking.status === 'serving'
                ? 'border-[#38D9E6] bg-[#38D9E6]/15 text-[#101426]'
                : activeTracking.status === 'almost_your_turn'
                  ? 'border-[#FFB84D] bg-[#FFB84D]/15 text-[#101426]'
                  : 'border-[#101426]/10 bg-white text-[#101426]'
            }`}
          >
            <div className="flex items-center gap-3">
              <BellRing className="h-5 w-5 text-[#7857FF]" />
              <div className="text-xs sm:text-sm">
                <span className="font-mono font-bold">{activeTracking.token_number}</span>
                {' • '}
                {activeTracking.status === 'serving' ? (
                  <span className="font-bold text-[#0C7A85]">
                    Serving Now at {activeTracking.counter_name ?? activeTracking.service_name}!
                  </span>
                ) : activeTracking.status === 'almost_your_turn' ? (
                  <span className="font-bold text-[#996000]">
                    Almost your turn! Position #{activeTracking.queue_position} (~{activeTracking.estimated_wait_minutes} min)
                  </span>
                ) : (
                  <span>
                    Position #{activeTracking.queue_position} ({activeTracking.people_ahead} ahead • ~{activeTracking.estimated_wait_minutes} min)
                  </span>
                )}
              </div>
            </div>
            <Link
              to={`/track/${encodeURIComponent(activeTracking.token_number)}`}
              className="rounded-xl bg-[#101426] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7857FF]"
            >
              View Ticket
            </Link>
          </div>
        )}

        {/* Feature Highlights */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-2xl border border-[#101426]/8 bg-white p-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#38D9E6]/20 text-[#0C7A85]">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#101426]">Live Multiplayer</div>
              <div className="text-[11px] text-[#101426]/60">Synced over Supabase Realtime</div>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-[#101426]/8 bg-white p-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E9E5FF] text-[#7857FF]">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#101426]">3 Smart AI Bots</div>
              <div className="text-[11px] text-[#101426]/60">Pip, Nova &amp; Cipher (Minimax)</div>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-[#101426]/8 bg-white p-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#22C58B]/15 text-[#138A5E]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#101426]">Turn-Safe Alerts</div>
              <div className="text-[11px] text-[#101426]/60">Never miss your counter call</div>
            </div>
          </div>
        </div>

        {/* Embedded Interactive Hub */}
        <GameLobby
          embedded
          tokenNumber={activeTracking?.token_number ?? ''}
          customerName={displayName}
          locationId={activeTracking?.location_id}
          onGameStart={(room, playerRole) => setGameRoom({ room, playerRole })}
        />

        {gameRoom && (
          <GameRoom
            room={gameRoom.room}
            playerRole={gameRoom.playerRole}
            tokenNumber={activeTracking?.token_number ?? ''}
            customerName={displayName}
            onClose={() => setGameRoom(null)}
            onReturnToMenu={() => setGameRoom(null)}
          />
        )}
      </div>
    </PageTransition>
  );
}
