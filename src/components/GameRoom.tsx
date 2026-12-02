import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Copy,
  Gamepad2,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  fetchGameRoom,
  formatApiError,
  playGameMove,
  rematchGameRoom,
  type GameRoom as GameRoomType,
} from '../lib/api';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface GameRoomProps {
  room: GameRoomType;
  playerRole: 'X' | 'O';
  tokenNumber: string;
  customerName: string;
  onClose: () => void;
  onReturnToMenu?: () => void;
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

export function GameRoom({
  room,
  playerRole,
  tokenNumber: _tokenNumber,
  customerName,
  onClose,
  onReturnToMenu,
}: GameRoomProps) {
  const [currentRoom, setCurrentRoom] = useState(room);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copyAlert, setCopyAlert] = useState(false);

  const isMyTurn = currentRoom.current_turn === playerRole;
  const isGameFinished = currentRoom.status === 'finished';
  const isWaitingForOpponent = currentRoom.status === 'waiting_for_opponent';
  const opponentName =
    playerRole === 'X' ? currentRoom.player_o_name : currentRoom.player_x_name;

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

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
            // Silently ignore transient fetch errors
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
      isWaitingForOpponent ||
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
      setError(formatApiError(err));
    } finally {
      setPlaying(false);
    }
  };

  const handleRpsChoice = async (choice: 'rock' | 'paper' | 'scissors') => {
    if (
      currentRoom.game_type !== 'rock_paper_scissors' ||
      isWaitingForOpponent ||
      isGameFinished ||
      playing
    ) {
      return;
    }

    const board = currentRoom.board as { xPick?: string | null; oPick?: string | null };
    const existingPick = playerRole === 'X' ? board.xPick : board.oPick;
    if (existingPick) return;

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
      setError(formatApiError(err));
    } finally {
      setPlaying(false);
    }
  };

  const handleRematch = async () => {
    setPlaying(true);
    setError(null);
    try {
      const updated = await rematchGameRoom(currentRoom.id);
      setCurrentRoom(updated);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setPlaying(false);
    }
  };

  const copyRoomCode = async () => {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(currentRoom.room_code);
      setCopyAlert(true);
      setTimeout(() => setCopyAlert(false), 1800);
    }
  };

  const getStatusText = () => {
    if (isWaitingForOpponent) return 'Waiting for opponent to join…';
    if (isGameFinished) {
      if (currentRoom.winner === 'draw') return "It's a draw!";
      if (currentRoom.winner === playerRole) return 'You won the match!';
      return `${opponentName ?? 'Opponent'} won the match!`;
    }
    if (currentRoom.game_type === 'rock_paper_scissors') {
      return 'Simultaneous round — lock in your throw!';
    }
    return isMyTurn ? 'Your turn' : `Waiting for ${opponentName ?? 'opponent'}…`;
  };

  const renderTicTacToe = () => {
    const board = (currentRoom.board as string[]) || Array(9).fill('');
    const winningLine = isGameFinished ? getWinningLine(board) : null;

    return (
      <div className="mx-auto grid max-w-[300px] grid-cols-3 gap-2.5">
        {board.map((cell, index) => {
          const canClick =
            !isWaitingForOpponent && !isGameFinished && isMyTurn && !playing && cell === '';
          return (
            <motion.button
              key={index}
              type="button"
              onClick={() => handleCellClick(index)}
              disabled={!canClick}
              whileHover={canClick ? { scale: 1.03 } : undefined}
              whileTap={canClick ? { scale: 0.94 } : undefined}
              className={`relative flex aspect-square items-center justify-center rounded-2xl border-2 font-display text-4xl font-extrabold transition ${
                winningLine?.includes(index)
                  ? 'border-[#22C58B] bg-[#22C58B]/15 text-[#138A5E]'
                  : cell === 'X'
                    ? 'border-[#7857FF]/30 bg-[#E9E5FF]/55 text-[#7857FF]'
                    : cell === 'O'
                      ? 'border-[#38D9E6]/40 bg-[#38D9E6]/15 text-[#0C7A85]'
                      : canClick
                        ? 'border-[#101426]/12 bg-white hover:border-[#7857FF]/60'
                        : 'border-[#101426]/8 bg-white/75 opacity-70'
              }`}
            >
              {cell && (
                <motion.span
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 440, damping: 22 }}
                >
                  {cell}
                </motion.span>
              )}
            </motion.button>
          );
        })}
      </div>
    );
  };

  const renderRockPaperScissors = () => {
    const board = currentRoom.board as {
      round?: number;
      xScore?: number;
      oScore?: number;
      xPick?: string | null;
      oPick?: string | null;
      lastRound?: { round: number; x: string; o: string; winner: string } | null;
    };
    const choices = ['rock', 'paper', 'scissors'] as const;
    const emojis = { rock: '✊', paper: '✋', scissors: '✌️' };

    const myPick = (playerRole === 'X' ? board.xPick : board.oPick) ?? null;
    const opponentPick = (playerRole === 'X' ? board.oPick : board.xPick) ?? null;
    const myScore = playerRole === 'X' ? (board.xScore ?? 0) : (board.oScore ?? 0);
    const opponentScore = playerRole === 'X' ? (board.oScore ?? 0) : (board.xScore ?? 0);
    const round = board.round ?? 1;

    return (
      <div className="mx-auto max-w-md space-y-5">
        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="rounded-2xl border border-[#7857FF]/20 bg-[#E9E5FF]/40 p-3.5">
            <div className="text-[11px] font-bold uppercase text-[#7857FF]">You</div>
            <div className="mt-1 font-display text-3xl font-extrabold text-[#101426]">
              {myScore}
            </div>
          </div>
          <div className="rounded-2xl border border-[#101426]/10 bg-[#F7F8FC] p-3.5">
            <div className="text-[11px] font-bold uppercase text-[#101426]/65">
              {opponentName ?? 'Opponent'}
            </div>
            <div className="mt-1 font-display text-3xl font-extrabold text-[#101426]">
              {opponentScore}
            </div>
          </div>
        </div>

        <div className="text-center text-xs font-semibold text-[#101426]/60">
          First to 2 wins • Round {round} of 3
        </div>

        <div className="grid grid-cols-3 gap-3">
          {choices.map((choice) => {
            const disabled =
              isWaitingForOpponent || isGameFinished || playing || Boolean(myPick);
            return (
              <motion.button
                key={choice}
                type="button"
                onClick={() => handleRpsChoice(choice)}
                disabled={disabled}
                whileTap={!disabled ? { scale: 0.94 } : undefined}
                className={`relative flex aspect-square flex-col items-center justify-center rounded-2xl border-2 p-4 text-4xl transition ${
                  myPick === choice
                    ? 'border-[#7857FF] bg-[#E9E5FF]/50 ring-2 ring-[#7857FF]/20'
                    : 'border-[#101426]/10 bg-white hover:border-[#7857FF]/45'
                } ${disabled ? 'cursor-not-allowed opacity-70' : ''}`}
              >
                {emojis[choice]}
                <span className="mt-1 text-[11px] font-bold capitalize text-[#101426]">
                  {choice}
                </span>
                {myPick === choice && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/80">
                    <span className="text-xs font-bold text-[#7857FF]">LOCKED</span>
                  </div>
                )}
              </motion.button>
            );
          })}
        </div>

        <div className="text-center">
          {myPick && !opponentPick && (
            <p className="text-xs font-semibold text-[#7857FF]">
              Choice locked! Waiting for {opponentName ?? 'opponent'}…
            </p>
          )}
          {!myPick && opponentPick && !isGameFinished && (
            <p className="text-xs font-semibold text-[#996000]">
              {opponentName ?? 'Opponent'} locked in — make your pick!
            </p>
          )}
        </div>

        {board.lastRound && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-[#101426]/10 bg-[#F7F8FC] p-4"
          >
            <div className="flex items-center justify-center gap-4 text-2xl">
              <span>{emojis[board.lastRound.x as keyof typeof emojis]}</span>
              <span className="text-sm font-bold text-[#101426]/55">VS</span>
              <span>{emojis[board.lastRound.o as keyof typeof emojis]}</span>
            </div>
            <div className="mt-2 text-center text-xs font-bold text-[#101426]">
              {board.lastRound.winner === 'draw'
                ? 'Round draw!'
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
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101426]/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#101426]/10 bg-white shadow-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#101426]/8 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#101426] text-[#38D9E6]">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#101426]">
                {currentRoom.game_type === 'tic_tac_toe'
                  ? 'Tic-Tac-Toe (Multiplayer)'
                  : 'Rock Paper Scissors (Multiplayer)'}
              </h2>
              <p className="font-mono text-xs text-[#101426]/55">
                Room: {currentRoom.room_code}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={copyRoomCode}
              className="inline-flex items-center gap-1 rounded-xl border border-[#101426]/10 px-2.5 py-1.5 text-xs font-semibold text-[#101426]/70 hover:bg-[#F7F8FC]"
              title="Copy room code"
            >
              {copyAlert ? (
                <Check className="h-3.5 w-3.5 text-[#22C58B]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copyAlert ? 'Copied' : 'Code'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close game room"
              className="rounded-xl p-1.5 text-[#101426]/50 hover:bg-[#F7F8FC] hover:text-[#101426]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-b border-[#101426]/8 bg-[#F7F8FC] px-6 py-3.5">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-[#E9E5FF] px-2.5 py-1 text-[11px] font-bold text-[#7857FF]">
              You ({playerRole})
            </span>
            <span className="text-xs font-semibold text-[#101426]">{customerName}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#101426]/65">
              {opponentName ?? 'Waiting…'}
            </span>
            <span className="rounded-lg bg-[#38D9E6]/20 px-2.5 py-1 text-[11px] font-bold text-[#0C7A85]">
              Player {playerRole === 'X' ? 'O' : 'X'}
            </span>
          </div>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 rounded-xl border border-[#FF647C]/35 bg-[#FF647C]/10 px-4 py-3 text-xs font-medium text-[#B52B42]">
              {error}
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={getStatusText()}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              className="mb-6 text-center"
            >
              <div
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold ${
                  isGameFinished
                    ? currentRoom.winner === playerRole
                      ? 'border-[#22C58B]/35 bg-[#22C58B]/15 text-[#138A5E]'
                      : currentRoom.winner === 'draw'
                        ? 'border-[#FFB84D]/40 bg-[#FFB84D]/20 text-[#996000]'
                        : 'border-[#FF647C]/35 bg-[#FF647C]/15 text-[#B52B42]'
                    : isMyTurn && !isWaitingForOpponent
                      ? 'border-[#7857FF]/30 bg-[#E9E5FF] text-[#7857FF]'
                      : 'border-[#101426]/10 bg-[#F7F8FC] text-[#101426]/65'
                }`}
              >
                {!isGameFinished && !isWaitingForOpponent && (
                  <span className="h-2 w-2 rounded-full bg-[#38D9E6] animate-pulse" />
                )}
                {getStatusText()}
              </div>
            </motion.div>
          </AnimatePresence>

          {currentRoom.game_type === 'tic_tac_toe'
            ? renderTicTacToe()
            : renderRockPaperScissors()}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#101426]/8 pt-4">
            <button
              type="button"
              onClick={onReturnToMenu ?? onClose}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#101426]/12 bg-white px-4 py-2 text-xs font-semibold text-[#101426] hover:border-[#7857FF]/40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Game Menu
            </button>

            {isGameFinished && (
              <button
                type="button"
                onClick={handleRematch}
                disabled={playing || !opponentName}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#7857FF] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#6542F5] disabled:opacity-50"
              >
                {playing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                Play Again
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
