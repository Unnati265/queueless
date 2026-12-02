import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bot,
  Cpu,
  Gamepad2,
  Loader2,
  RefreshCw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  createGameRoom,
  fetchActiveGameRooms,
  formatApiError,
  joinGameRoom,
  type GameRoom,
} from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import { BOT_PROFILES, type BotDifficulty } from '../lib/gameBot';
import { usePreferences } from '../context/PreferencesContext';
import type { GameType } from '../types/queue';
import { BotGameArena } from './BotGameArena';

interface GameLobbyProps {
  tokenNumber: string;
  customerName: string;
  locationId?: string;
  onClose?: () => void;
  onGameStart: (room: GameRoom, playerRole: 'X' | 'O') => void;
  embedded?: boolean;
}

const GAME_TYPES: { value: GameType; label: string; icon: string; desc: string }[] = [
  {
    value: 'tic_tac_toe',
    label: 'Tic-Tac-Toe',
    icon: '⭘✕',
    desc: 'Classic 3×3 grid. Strategic turns — 3 in a row wins.',
  },
  {
    value: 'rock_paper_scissors',
    label: 'Rock Paper Scissors',
    icon: '✊✋✌️',
    desc: 'Best of 3 showdown. Outsmart your opponent!',
  },
];

export function GameLobby({
  tokenNumber,
  customerName,
  locationId,
  onClose,
  onGameStart,
  embedded = false,
}: GameLobbyProps) {
  const { prefs } = usePreferences();

  const [mode, setMode] = useState<'select' | 'multiplayer' | 'bot_setup' | 'bot_playing'>(
    'select'
  );
  const [activeTab, setActiveTab] = useState<'create' | 'browse' | 'join'>('create');
  const [selectedGameType, setSelectedGameType] = useState<GameType>('tic_tac_toe');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>(
    prefs.defaultBotDifficulty
  );
  const [playerName, setPlayerName] = useState(customerName);
  const [joinRoomCode, setJoinRoomCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeRooms, setActiveRooms] = useState<GameRoom[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  const loadActiveRooms = async () => {
    if (!isSupabaseConfigured) return;
    setLoadingRooms(true);
    try {
      const rooms = await fetchActiveGameRooms(locationId);
      setActiveRooms(rooms);
    } catch {
      // Non-critical
    } finally {
      setLoadingRooms(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const room = await createGameRoom({
        gameType: selectedGameType,
        playerName: playerName.trim() || 'Guest Player',
        playerToken: tokenNumber || undefined,
        locationId,
      });
      onGameStart(room, 'X');
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const normalized = joinRoomCode.trim().toUpperCase();
    const code = normalized.startsWith('QL-') ? normalized : `QL-${normalized}`;
    if (!normalized) return;
    setJoining(true);
    try {
      const rooms = await fetchActiveGameRooms(locationId);
      const room = rooms.find(
        (r) => r.room_code === code && r.status === 'waiting_for_opponent'
      );
      if (!room) {
        setError('Room not found or already full. Verify the code and try again.');
        return;
      }
      const joinedRoom = await joinGameRoom({
        roomId: room.id,
        playerName: playerName.trim() || 'Challenger',
        playerToken: tokenNumber || undefined,
      });
      onGameStart(joinedRoom, 'O');
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setJoining(false);
    }
  };

  const handleJoinBrowse = async (room: GameRoom) => {
    setError(null);
    setJoining(true);
    try {
      const joinedRoom = await joinGameRoom({
        roomId: room.id,
        playerName: playerName.trim() || 'Challenger',
        playerToken: tokenNumber || undefined,
      });
      onGameStart(joinedRoom, 'O');
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setJoining(false);
    }
  };

  const cardBody = (
    <div
      className={
        embedded
          ? 'w-full overflow-hidden rounded-3xl border border-[#101426]/10 bg-white shadow-card'
          : 'relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#101426]/10 bg-white shadow-elevated'
      }
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#101426]/8 bg-[#101426] px-6 py-4 text-white">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#7857FF] text-white">
            <Gamepad2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold sm:text-lg">
              Waiting Lounge Game Hub
            </h2>
            <p className="text-xs text-white/65">
              {mode === 'select'
                ? 'Choose Multiplayer or Play Against Bot'
                : mode === 'multiplayer'
                  ? 'Real-time matches with waiting customers'
                  : 'Play against QueueLess AI opponents'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {mode !== 'select' && (
            <button
              type="button"
              onClick={() => {
                setMode('select');
                setError(null);
              }}
              className="rounded-xl border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/85 hover:bg-white/10"
            >
              Game Menu
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close game lounge"
              className="rounded-xl p-1.5 text-white/65 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {/* Mode Selection Screen */}
      {mode === 'select' && (
        <div className="space-y-6 p-6 sm:p-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setMode('multiplayer')}
              className="group flex flex-col justify-between rounded-2xl border-2 border-[#101426]/10 bg-[#F7F8FC] p-5 text-left transition hover:border-[#38D9E6] hover:bg-white hover:shadow-md"
            >
              <div>
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#38D9E6]/20 text-[#0C7A85]">
                  <Users className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-[#101426]">
                  Play with Friend / Multiplayer
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#101426]/65">
                  Create a room code, browse open lobby matches, and challenge fellow customers in real time via Supabase Realtime.
                </p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#0C7A85]">
                Enter Multiplayer Lobby →
              </div>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setMode('bot_setup')}
              className="group flex flex-col justify-between rounded-2xl border-2 border-[#7857FF]/25 bg-gradient-to-br from-[#E9E5FF]/55 to-white p-5 text-left transition hover:border-[#7857FF] hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#7857FF] text-white">
                    <Bot className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-[#7857FF]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#7857FF]">
                    Minimax AI
                  </span>
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-[#101426]">
                  Play Against Bot
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#101426]/65">
                  Instant solo match against Pip (Easy), Nova (Medium), or Cipher (Hard Minimax AI) — zero wait for an opponent.
                </p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#7857FF]">
                Choose Bot &amp; Difficulty →
              </div>
            </motion.button>
          </div>
        </div>
      )}

      {/* Bot Setup */}
      {mode === 'bot_setup' && (
        <div className="space-y-5 p-6 sm:p-7">
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-[#101426]/60">
              1. Pick Your Game
            </label>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {GAME_TYPES.map((game) => (
                <button
                  key={game.value}
                  type="button"
                  onClick={() => setSelectedGameType(game.value)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    selectedGameType === game.value
                      ? 'border-[#7857FF] bg-[#E9E5FF]/45 ring-2 ring-[#7857FF]/15'
                      : 'border-[#101426]/10 bg-[#F7F8FC] hover:border-[#7857FF]/35'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{game.icon}</span>
                    <span className="font-display text-sm font-bold text-[#101426]">
                      {game.label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#101426]/60">{game.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#101426]/60">
              <Cpu className="h-3.5 w-3.5 text-[#7857FF]" />
              2. Select Bot Opponent &amp; Difficulty
            </label>
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              {(['easy', 'medium', 'hard'] as BotDifficulty[]).map((lvl) => {
                const prof = BOT_PROFILES[lvl];
                const selected = botDifficulty === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setBotDifficulty(lvl)}
                    className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                      selected
                        ? 'border-[#7857FF] bg-[#E9E5FF]/45 ring-2 ring-[#7857FF]/15'
                        : 'border-[#101426]/10 bg-white hover:border-[#7857FF]/35'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-2xl">{prof.avatarEmoji}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${prof.badgeColor}`}
                      >
                        {lvl}
                      </span>
                    </div>
                    <div className="mt-2.5 font-display text-sm font-bold text-[#101426]">
                      {prof.name}
                    </div>
                    <div className="text-[11px] font-semibold text-[#7857FF]">
                      {prof.title}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[#101426]/60">
                      {prof.tagline}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="bot-player-name"
              className="text-xs font-bold uppercase tracking-wider text-[#101426]/60"
            >
              3. Your Display Name
            </label>
            <input
              id="bot-player-name"
              type="text"
              maxLength={30}
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="e.g. Maya P."
              className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3.5 py-2.5 text-sm text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white"
            />
          </div>

          <button
            type="button"
            onClick={() => setMode('bot_playing')}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#7857FF] px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#7857FF]/25 transition hover:bg-[#6542F5]"
          >
            <Sparkles className="h-4 w-4" />
            Start Match vs {BOT_PROFILES[botDifficulty].name}
          </button>
        </div>
      )}

      {/* Active Bot Game */}
      {mode === 'bot_playing' && (
        <div className="p-6 sm:p-7">
          <BotGameArena
            gameType={selectedGameType}
            difficulty={botDifficulty}
            playerName={playerName.trim() || 'Guest Player'}
            onReturnToMenu={() => setMode('select')}
            onChangeDifficulty={setBotDifficulty}
          />
        </div>
      )}

      {/* Multiplayer Lobby */}
      {mode === 'multiplayer' && (
        <>
          <div className="flex border-b border-[#101426]/8 px-2">
            {(['create', 'browse', 'join'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setActiveTab(tab);
                  setError(null);
                  if (tab === 'browse') loadActiveRooms();
                }}
                className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition sm:text-sm ${
                  activeTab === tab
                    ? 'border-b-2 border-[#7857FF] text-[#7857FF]'
                    : 'text-[#101426]/55 hover:text-[#101426]'
                }`}
              >
                {tab === 'create' && 'Create Room'}
                {tab === 'browse' && 'Open Rooms'}
                {tab === 'join' && 'Join by Code'}
              </button>
            ))}
          </div>

          <div className="p-6">
            {error && (
              <div className="mb-4 rounded-xl border border-[#FF647C]/35 bg-[#FF647C]/10 px-4 py-3 text-xs font-medium text-[#B52B42]">
                {error}
              </div>
            )}

            {activeTab === 'create' && (
              <form onSubmit={handleCreateRoom} className="space-y-5">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-[#101426]/60">
                    Choose Game
                  </label>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    {GAME_TYPES.map((game) => (
                      <button
                        key={game.value}
                        type="button"
                        onClick={() => setSelectedGameType(game.value)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          selectedGameType === game.value
                            ? 'border-[#7857FF] bg-[#E9E5FF]/45 ring-2 ring-[#7857FF]/15'
                            : 'border-[#101426]/10 bg-white hover:border-[#7857FF]/40'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-2xl">{game.icon}</span>
                          <span className="font-semibold text-[#101426]">
                            {game.label}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#101426]/60">{game.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="player-name"
                    className="text-xs font-bold uppercase tracking-wider text-[#101426]/60"
                  >
                    Your Display Name
                  </label>
                  <input
                    id="player-name"
                    type="text"
                    maxLength={30}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="e.g. Maya P."
                    className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3.5 py-2.5 text-sm text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={creating || !isSupabaseConfigured}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#101426] px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#7857FF] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {creating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating Room…
                    </>
                  ) : (
                    <>
                      <Gamepad2 className="h-4 w-4 text-[#38D9E6]" />
                      Create Multiplayer Room
                    </>
                  )}
                </button>
              </form>
            )}

            {activeTab === 'browse' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-[#101426]">Waiting for Opponent</h3>
                  <button
                    type="button"
                    onClick={loadActiveRooms}
                    disabled={loadingRooms}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#101426]/12 bg-white px-3 py-1.5 text-xs font-semibold text-[#101426] hover:border-[#7857FF]"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${loadingRooms ? 'animate-spin' : ''}`}
                    />
                    Refresh
                  </button>
                </div>

                {loadingRooms ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-[#7857FF]" />
                  </div>
                ) : activeRooms.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#101426]/15 bg-[#F7F8FC] p-8 text-center">
                    <Gamepad2 className="mx-auto h-10 w-10 text-[#101426]/30" />
                    <p className="mt-2 text-sm font-semibold text-[#101426]/70">
                      No open multiplayer rooms right now.
                    </p>
                    <p className="mt-1 text-xs text-[#101426]/50">
                      Create a new room or challenge our Minimax Bot while you wait!
                    </p>
                  </div>
                ) : (
                  <div className="grid max-h-64 gap-3 overflow-y-auto">
                    {activeRooms.map((room) => (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => handleJoinBrowse(room)}
                        disabled={joining || room.status !== 'waiting_for_opponent'}
                        className="flex items-center justify-between rounded-2xl border border-[#101426]/10 bg-white p-4 text-left transition hover:border-[#7857FF]/45 disabled:opacity-60"
                      >
                        <div className="flex items-center gap-3">
                          <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E9E5FF] text-xl text-[#7857FF]">
                            {room.game_type === 'tic_tac_toe' ? '⭘✕' : '✊✋✌️'}
                          </div>
                          <div>
                            <div className="font-semibold text-[#101426]">
                              {room.game_type === 'tic_tac_toe'
                                ? 'Tic-Tac-Toe'
                                : 'Rock Paper Scissors'}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-[#101426]/60">
                              <Users className="h-3 w-3" />
                              <span>Host: {room.player_x_name}</span>
                              {room.status === 'waiting_for_opponent' ? (
                                <span className="text-[#996000]">Open seat</span>
                              ) : (
                                <span className="text-[#101426]/45">In progress</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-[#F7F8FC] px-2 py-1 font-mono text-xs font-bold text-[#101426]">
                            {room.room_code}
                          </span>
                          {room.status === 'waiting_for_opponent' && (
                            <span className="rounded-full bg-[#22C58B]/15 px-2.5 py-0.5 text-xs font-bold text-[#138A5E]">
                              Join
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'join' && (
              <form onSubmit={handleJoinRoom} className="space-y-5">
                <div>
                  <label
                    htmlFor="room-code"
                    className="text-xs font-bold uppercase tracking-wider text-[#101426]/60"
                  >
                    Room Code
                  </label>
                  <input
                    id="room-code"
                    type="text"
                    maxLength={8}
                    value={joinRoomCode}
                    onChange={(e) => setJoinRoomCode(e.target.value.toUpperCase())}
                    placeholder="QL-A1B2"
                    className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3.5 py-2.5 font-mono text-sm uppercase tracking-widest text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="join-player-name"
                    className="text-xs font-bold uppercase tracking-wider text-[#101426]/60"
                  >
                    Your Display Name
                  </label>
                  <input
                    id="join-player-name"
                    type="text"
                    maxLength={30}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="e.g. Maya P."
                    className="mt-1.5 w-full rounded-xl border border-[#101426]/12 bg-[#F7F8FC] px-3.5 py-2.5 text-sm text-[#101426] outline-none focus:border-[#7857FF] focus:bg-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={joining || !joinRoomCode.trim() || !isSupabaseConfigured}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#7857FF] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#6542F5] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {joining ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Joining Room…
                    </>
                  ) : (
                    <>
                      <Users className="h-4 w-4" />
                      Join Game Room
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </>
      )}
    </div>
  );

  if (embedded) return cardBody;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101426]/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      {cardBody}
    </motion.div>
  );
}
