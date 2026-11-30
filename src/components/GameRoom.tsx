import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Copy,
  Gamepad2,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react';
import { playGameMove, rematchGameRoom, fetchGameRoom, type GameRoom } from '../lib/api';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface GameRoomProps {
  room: GameRoom;
  playerRole: 'X' | 'O';
  tokenNumber: string;
  customerName: string;
  onClose: () => void;
}

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function getWinningLine(board: string[]): number[] | null {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return line;
    }
  }
  return null;
}

export function GameRoom({ room, playerRole, tokenNumber: _tokenNumber, customerName, onClose }: GameRoomProps) {
  const [currentRoom, setCurrentRoom] = useState(room);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copyAlert, setCopyAlert] = useState(false);

  const isMyTurn = currentRoom.current_turn === playerRole;
  const isGameFinished = currentRoom.status === 'finished';
  const isWaitingForOpponent = currentRoom.status === 'waiting_for_opponent';
  const opponentName = playerRole === 'X' ? currentRoom.player_o_name : currentRoom.player_x_name;

  useEffect(() => {
    if (!isSupabaseConfigured || currentRoom.status === 'finished' || !supabase) return;

    const channel = supabase
      .channel(`game-room-${currentRoom.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'game_rooms',
          filter: `id=eq.${currentRoom.id}`,
        },
        async () => {
          try {
            const updated = await fetchGameRoom(currentRoom.id);
            if (updated) {
              setCurrentRoom(updated);
            }
          } catch {
            // Silently fail
          }
        }
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [currentRoom.id]);

  const handleCellClick = async (index: number) => {
    if (
      currentRoom.game_type !== 'tic_tac_toe' ||
      isGameFinished ||
      !isMyTurn ||
      playing ||
      (currentRoom.board as string[])[index] !== ''
    ) {
      return;
    }

    setPlaying(true);
    setError(null);
    try {
      const updated = await playGameMove({
        roomId: currentRoom.id,
        playerRole,
        move: { index },
      });
      setCurrentRoom(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid move');
    } finally {
      setPlaying(false);
    }
  };

  const handleRpsChoice = async (choice: 'rock' | 'paper' | 'scissors') => {
    if (
      currentRoom.game_type !== 'rock_paper_scissors' ||
      isGameFinished ||
      !isMyTurn ||
      playing
    ) {
      return;
    }

    const board = currentRoom.board as { xPick?: string; oPick?: string };
    if (playerRole === 'X' && board.xPick) return;
    if (playerRole === 'O' && board.oPick) return;

    setPlaying(true);
    setError(null);
    try {
      const updated = await playGameMove({
        roomId: currentRoom.id,
        playerRole,
        move: { choice },
      });
      setCurrentRoom(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid move');
    } finally {
      setPlaying(false);
    }
  };

  const handleRematch = async () => {
    setPlaying(true);
    try {
      const updated = await rematchGameRoom(currentRoom.id);
      setCurrentRoom(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start rematch');
    } finally {
      setPlaying(false);
    }
  };

  const copyRoomCode = async () => {
    await navigator.clipboard.writeText(currentRoom.room_code);
    setCopyAlert(true);
    setTimeout(() => setCopyAlert(false), 2000);
  };

  const getStatusText = () => {
    if (isWaitingForOpponent) return 'Waiting for opponent to join...';
    if (isGameFinished) {
      if (currentRoom.winner === 'draw') return "It's a draw!";
      if (currentRoom.winner === playerRole) return 'You won! 🎉';
      return `${opponentName ?? 'Opponent'} won!`;
    }
    return isMyTurn ? 'Your turn' : `Waiting for ${opponentName ?? 'opponent'}...`;
  };

  const renderTicTacToe = () => {
    const board = (currentRoom.board as string[]) || Array(9).fill('');
    const winningLine = isGameFinished ? getWinningLine(board) : null;

    return (
      <div className="grid grid-cols-3 gap-1.5 max-w-xs mx-auto">
        {board.map((cell, index) => (
          <motion.button
            key={index}
            onClick={() => handleCellClick(index)}
            disabled={isGameFinished || !isMyTurn || playing || cell !== ''}
            whileTap={{ scale: 0.95 }}
            className={`relative aspect-square rounded-xl border-2 font-bold text-4xl transition ${
              winningLine?.includes(index)
                ? 'bg-emerald-100 border-emerald-400'
                : cell === 'X'
                ? 'text-rose-600 border-rose-200 bg-rose-50'
                : cell === 'O'
                ? 'text-cyan-600 border-cyan-200 bg-cyan-50'
                : 'border-[#E7E0D2] bg-white hover:border-[#0066FF]/40'
            } ${isGameFinished || !isMyTurn || playing ? 'cursor-not-allowed opacity-70' : ''}`}
          >
            {cell}
          </motion.button>
        ))}
      </div>
    );
  };

  const renderRockPaperScissors = () => {
    const board = currentRoom.board as {
      round?: number;
      xScore?: number;
      oScore?: number;
      xPick?: string;
      oPick?: string;
      lastRound?: { round: number; x: string; o: string; winner: string };
    };
    const choices = ['rock', 'paper', 'scissors'] as const;
    const emojis = { rock: '✊', paper: '✋', scissors: '✌️' };

    const myPick = playerRole === 'X' ? board.xPick : board.oPick;
    const opponentPick = playerRole === 'X' ? board.oPick : board.xPick;
    const myScore = playerRole === 'X' ? (board.xScore ?? 0) : (board.oScore ?? 0);
    const opponentScore = playerRole === 'X' ? (board.oScore ?? 0) : (board.xScore ?? 0);
    const round = board.round ?? 1;

    return (
      <div className="space-y-6 max-w-md mx-auto">
        {/* Score */}
        <div className="flex items-center justify-between text-center">
          <div>
            <div className="text-xs font-semibold text-[#0B1B3A]/55">You</div>
            <div className="font-display text-3xl font-bold text-[#0B1B3A]">{myScore}</div>
          </div>
          <div className="text-xl text-[#0B1B3A]/55">vs</div>
          <div>
            <div className="text-xs font-semibold text-[#0B1B3A]/55">{opponentName ?? 'Opponent'}</div>
            <div className="font-display text-3xl font-bold text-[#0B1B3A]">{opponentScore}</div>
          </div>
        </div>

        <div className="text-center text-sm text-[#0B1B3A]/55">First to 2 wins • Round {round} of 3</div>

        {/* Choice buttons */}
        <div className="grid grid-cols-3 gap-3">
          {choices.map((choice) => (
            <motion.button
              key={choice}
              onClick={() => handleRpsChoice(choice)}
              disabled={
                isGameFinished ||
                !isMyTurn ||
                playing ||
                myPick !== undefined
              }
              whileTap={{ scale: 0.95 }}
              className={`relative aspect-square rounded-2xl border-2 p-4 text-4xl transition ${
                myPick === choice
                  ? 'bg-[#0066FF]/10 border-[#0066FF] ring-2 ring-[#0066FF]/20'
                  : 'border-[#E7E0D2] bg-white hover:border-[#0066FF]/40'
              } ${!isMyTurn || playing || myPick !== undefined ? 'cursor-not-allowed opacity-70' : ''}`}
            >
              {emojis[choice]}
              {myPick === choice && (
                <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/80">
                  <span className="text-xs font-bold text-[#0066FF]">LOCKED</span>
                </div>
              )}
            </motion.button>
          ))}
        </div>

        {/* Status */}
        <div className="text-center">
          {myPick && !opponentPick && (
            <p className="text-sm text-[#0066FF] font-medium">Choice locked! Waiting for opponent...</p>
          )}
          {myPick && opponentPick && !isGameFinished && (
            <p className="text-sm text-amber-600 font-medium">Both locked! Resolving round...</p>
          )}
        </div>

        {/* Last round result */}
        {board.lastRound && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl border p-4 bg-[#FAF8F4]"
          >
            <div className="flex items-center justify-center gap-4 text-2xl">
              <span>{emojis[board.lastRound.x as keyof typeof emojis]}</span>
              <span className="text-xl font-bold text-[#0B1B3A]">vs</span>
              <span>{emojis[board.lastRound.o as keyof typeof emojis]}</span>
            </div>
            <div className="mt-2 text-center text-sm font-semibold">
              {board.lastRound.winner === 'draw'
                ? "Round draw!"
                : board.lastRound.winner === playerRole
                ? 'You won this round!'
                : `${opponentName ?? 'Opponent'} won this round!`}
            </div>
          </motion.div>
        )}
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E7E0D2] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center justify-center h-9 w-9 rounded-xl bg-[#0066FF]/10 text-[#0066FF]">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B1B3A]">
                {currentRoom.game_type === 'tic_tac_toe' ? 'Tic-Tac-Toe' : 'Rock Paper Scissors'}
              </h2>
              <p className="text-xs text-[#0B1B3A]/55">Room: {currentRoom.room_code}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={copyRoomCode}
              className="rounded-xl p-2 text-[#0B1B3A]/50 hover:bg-[#FAF8F4] hover:text-[#0B1B3A]"
              title="Copy room code"
            >
              <Copy className="h-4 w-4" />
            </button>
            {copyAlert && (
              <motion.span
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                className="absolute right-10 top-1/2 -translate-y-1/2 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-1 rounded"
              >
                Copied!
              </motion.span>
            )}
            <button onClick={onClose} className="rounded-xl p-1.5 text-[#0B1B3A]/50 hover:bg-[#FAF8F4] hover:text-[#0B1B3A]">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Player Info */}
        <div className="flex items-center justify-between gap-4 border-b border-[#E7E0D2] px-6 py-4 bg-[#FAF8F4]">
          <div className={`flex items-center gap-2 ${playerRole === 'X' ? '' : 'flex-row-reverse'}`}>
            <div className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold ${
              playerRole === 'X' ? 'bg-rose-100 text-rose-800' : 'bg-cyan-100 text-cyan-800'
            }`}>
              You: Player {playerRole}
            </div>
            <span className="text-sm font-medium text-[#0B1B3A]">{customerName}</span>
          </div>
          <div className={`flex items-center gap-2 ${playerRole === 'O' ? '' : 'flex-row-reverse'}`}>
            <span className="text-sm text-[#0B1B3A]/55">{opponentName ?? 'Waiting...'}</span>
            <div className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold ${
              playerRole === 'O' ? 'bg-rose-100 text-rose-800' : 'bg-cyan-100 text-cyan-800'
            }`}>
              Player {playerRole === 'X' ? 'O' : 'X'}
            </div>
          </div>
        </div>

        {/* Game Area */}
        <div className="p-6">
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              {error}
            </motion.div>
          )}

          {/* Status */}
          <AnimatePresence mode="wait">
            <motion.div
              key={getStatusText()}
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              className="mb-6 text-center"
            >
              <div className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${
                isGameFinished
                  ? currentRoom.winner === playerRole
                    ? 'bg-emerald-100 text-emerald-800'
                    : currentRoom.winner === 'draw'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
                  : isMyTurn
                  ? 'bg-[#0066FF]/10 text-[#0066FF]'
                  : 'bg-[#FAF8F4] text-[#0B1B3A]/60'
              }`}>
                {isMyTurn && !isGameFinished && !isWaitingForOpponent && (
                  <span className="relative flex h-2 w-2">
                    <span className="inline-flex h-2 w-2 rounded-full bg-[#0066FF] animate-pulse" />
                  </span>
                )}
                {getStatusText()}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Game Board */}
          {currentRoom.game_type === 'tic_tac_toe' ? renderTicTacToe() : renderRockPaperScissors()}

          {/* Rematch / New Game */}
          {isGameFinished && (
            <AnimatePresence>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="mt-6 flex flex-wrap items-center justify-center gap-3"
              >
                <button
                  onClick={handleRematch}
                  disabled={playing || !opponentName}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0B1B3A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0066FF] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {playing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Starting…
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-4 w-4" />
                      Rematch
                    </>
                  )}
                </button>
                {opponentName ? null : (
                  <button
                    onClick={onClose}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#E7E0D2] bg-white px-5 py-2.5 text-sm font-semibold text-[#0B1B3A] hover:border-[#0066FF]/40"
                  >
                    <Gamepad2 className="h-4 w-4" />
                    New Game
                  </button>
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>
    </motion.div>
  );
}