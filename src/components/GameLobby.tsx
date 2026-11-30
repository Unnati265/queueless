import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Gamepad2,
  Loader2,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { createGameRoom, fetchActiveGameRooms, joinGameRoom, type GameRoom } from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import type { GameType } from '../types/queue';

interface GameLobbyProps {
  tokenNumber: string;
  customerName: string;
  locationId?: string;
  onClose: () => void;
  onGameStart: (room: GameRoom, playerRole: 'X' | 'O') => void;
}

const GAME_TYPES: { value: GameType; label: string; icon: string; desc: string }[] = [
  {
    value: 'tic_tac_toe',
    label: 'Tic-Tac-Toe',
    icon: '⭘✕',
    desc: 'Classic 3x3 grid. First to line up 3 wins.',
  },
  {
    value: 'rock_paper_scissors',
    label: 'Rock Paper Scissors',
    icon: '✊✋✌️',
    desc: 'Best of 3 rounds. Quick & fun!',
  },
];

export function GameLobby({ tokenNumber, customerName, locationId, onClose, onGameStart }: GameLobbyProps) {
  const [activeTab, setActiveTab] = useState<'create' | 'join' | 'browse'>('create');
  const [selectedGameType, setSelectedGameType] = useState<GameType>('tic_tac_toe');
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
      // Silently fail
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
        playerName: playerName.trim() || 'Guest',
        playerToken: tokenNumber,
        locationId,
      });
      onGameStart(room, 'X');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create game room');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const code = joinRoomCode.trim().toUpperCase();
    if (!code) return;
    setJoining(true);
    try {
      const rooms = await fetchActiveGameRooms(locationId);
      const room = rooms.find((r) => r.room_code === code && r.status === 'waiting_for_opponent');
      if (!room) {
        setError('Room not found or already full. Check the code and try again.');
        return;
      }
      const joinedRoom = await joinGameRoom({
        roomId: room.id,
        playerName: playerName.trim() || 'Challenger',
        playerToken: tokenNumber,
      });
      onGameStart(joinedRoom, 'O');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join game room');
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
        playerToken: tokenNumber,
      });
      onGameStart(joinedRoom, 'O');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join game room');
    } finally {
      setJoining(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E7E0D2] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center justify-center h-9 w-9 rounded-xl bg-[#0066FF]/10 text-[#0066FF]">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B1B3A]">Waiting Lounge Games</h2>
              <p className="text-xs text-[#0B1B3A]/55">Play with other waiting customers</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-xl p-1.5 text-[#0B1B3A]/50 hover:bg-[#FAF8F4] hover:text-[#0B1B3A]">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#E7E0D2] px-2">
          {(['create', 'browse', 'join'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => {
                setActiveTab(tab);
                if (tab === 'browse') loadActiveRooms();
              }}
              className={`flex-1 py-3 text-sm font-semibold uppercase tracking-wider transition ${
                activeTab === tab
                  ? 'text-[#0066FF] border-b-2 border-[#0066FF]'
                  : 'text-[#0B1B3A]/50 hover:text-[#0B1B3A]'
              }`}
            >
              {tab === 'create' && 'Create Game'}
              {tab === 'browse' && 'Open Games'}
              {tab === 'join' && 'Join by Code'}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-6">
          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}

          {/* Create Game Tab */}
          {activeTab === 'create' && (
            <form onSubmit={handleCreateRoom} className="space-y-5">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[#0B1B3A]/55">
                  Choose Game
                </label>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  {GAME_TYPES.map((game) => (
                    <button
                      key={game.value}
                      type="button"
                      onClick={() => setSelectedGameType(game.value)}
                      className={`relative rounded-2xl border p-4 text-left transition ${
                        selectedGameType === game.value
                          ? 'border-[#0066FF] bg-[#0066FF]/5 ring-2 ring-[#0066FF]/10'
                          : 'border-[#E7E0D2] bg-white hover:border-[#0066FF]/40'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{game.icon}</span>
                        <span className="font-semibold text-[#0B1B3A]">{game.label}</span>
                      </div>
                      <p className="mt-1 text-xs text-[#0B1B3A]/55">{game.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="player-name" className="text-xs font-bold uppercase tracking-wider text-[#0B1B3A]/55">
                  Your Display Name
                </label>
                <input
                  id="player-name"
                  type="text"
                  maxLength={30}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="e.g. Maya P."
                  className="mt-1 w-full rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#0B1B3A] outline-none transition focus:border-[#0066FF] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={creating || !isSupabaseConfigured}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0B1B3A] px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#0066FF] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {creating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating Room…
                  </>
                ) : (
                  <>
                    <Gamepad2 className="h-4 w-4" />
                    Create Game Room
                  </>
                )}
              </button>

              <p className="text-center text-xs text-[#0B1B3A]/50">
                Share the room code with other waiting customers to play together.
              </p>
            </form>
          )}

          {/* Browse Open Games Tab */}
          {activeTab === 'browse' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-[#0B1B3A]">Waiting for Opponent</h3>
                <button
                  onClick={loadActiveRooms}
                  disabled={loadingRooms}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D2] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1B3A] hover:border-[#0066FF]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {loadingRooms ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-[#0066FF]" />
                </div>
              ) : activeRooms.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#E7E0D2] bg-[#FAF8F4] p-8 text-center">
                  <Gamepad2 className="mx-auto h-10 w-10 text-[#0B1B3A]/30" />
                  <p className="mt-2 text-sm text-[#0B1B3A]/55">No open games right now.</p>
                  <p className="text-xs text-[#0B1B3A]/45">Create a new game or check back later!</p>
                </div>
              ) : (
                <div className="grid gap-3 max-h-64 overflow-y-auto">
                  {activeRooms.map((room) => (
                    <button
                      key={room.id}
                      onClick={() => handleJoinBrowse(room)}
                      disabled={joining}
                      className="relative flex items-center justify-between rounded-2xl border border-[#E7E0D2] bg-white p-4 hover:border-[#0066FF]/40 transition"
                    >
                      <div className="flex items-center gap-3">
                        <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#0066FF]/10 text-[#0066FF] text-xl">
                          {room.game_type === 'tic_tac_toe' ? '⭘✕' : '✊✋✌️'}
                        </div>
                        <div>
                          <div className="font-semibold text-[#0B1B3A]">
                            {room.game_type === 'tic_tac_toe' ? 'Tic-Tac-Toe' : 'Rock Paper Scissors'}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-[#0B1B3A]/55">
                            <Users className="h-3 w-3" />
                            <span>Player X: {room.player_x_name}</span>
                            <span className="text-amber-600">Waiting for Player O…</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#0B1B3A] bg-[#FAF8F4] px-2 py-1 rounded">
                          {room.room_code}
                        </span>
                        <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          Join Game
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Join by Code Tab */}
          {activeTab === 'join' && (
            <form onSubmit={handleJoinRoom} className="space-y-5">
              <div className="rounded-2xl border border-dashed border-[#E7E0D2] bg-[#FAF8F4] p-6 text-center">
                <div className="inline-flex items-center gap-2 text-3xl font-mono font-bold text-[#0B1B3A]/30">
                  QL-XXXX
                </div>
                <p className="mt-2 text-sm text-[#0B1B3A]/55">Enter the room code shared by another customer</p>
              </div>

              <div>
                <label htmlFor="room-code" className="text-xs font-bold uppercase tracking-wider text-[#0B1B3A]/55">
                  Room Code
                </label>
                <div className="mt-1 relative">
                  <input
                    id="room-code"
                    type="text"
                    maxLength={7}
                    value={joinRoomCode}
                    onChange={(e) => setJoinRoomCode(e.target.value.toUpperCase())}
                    placeholder="QL-A1B2"
                    className="w-full rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-mono text-[#0B1B3A] outline-none transition focus:border-[#0066FF] focus:bg-white uppercase tracking-widest pl-10"
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#0B1B3A]/40 font-mono text-sm">QL-</span>
                </div>
              </div>

              <div>
                <label htmlFor="join-player-name" className="text-xs font-bold uppercase tracking-wider text-[#0B1B3A]/55">
                  Your Display Name
                </label>
                <input
                  id="join-player-name"
                  type="text"
                  maxLength={30}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="e.g. Maya P."
                  className="mt-1 w-full rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#0B1B3A] outline-none transition focus:border-[#0066FF] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={joining || !joinRoomCode.trim() || !isSupabaseConfigured}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0066FF] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0052D4] disabled:cursor-not-allowed disabled:opacity-50"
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
      </div>
    </motion.div>
  );
}