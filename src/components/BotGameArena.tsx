import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bot,
  Cpu,
  RotateCcw,
  Sparkles,
  Trophy,
  User,
} from 'lucide-react';
import {
  BOT_PROFILES,
  checkTicTacToeState,
  pickRpsBotMove,
  pickTicTacToeBotMove,
  resolveRpsRound,
  type BotDifficulty,
  type PlayerMark,
  type RpsChoice,
} from '../lib/gameBot';
import type { GameType } from '../types/queue';

interface BotGameArenaProps {
  gameType: GameType;
  difficulty: BotDifficulty;
  playerName: string;
  onReturnToMenu: () => void;
  onChangeDifficulty?: (diff: BotDifficulty) => void;
}

const RPS_META: Record<RpsChoice, { emoji: string; label: string }> = {
  rock: { emoji: '✊', label: 'Rock' },
  paper: { emoji: '✋', label: 'Paper' },
  scissors: { emoji: '✌️', label: 'Scissors' },
};

export function BotGameArena({
  gameType,
  difficulty,
  playerName,
  onReturnToMenu,
  onChangeDifficulty,
}: BotGameArenaProps) {
  const bot = BOT_PROFILES[difficulty];
  const timerRef = useRef<number | null>(null);

  // Tic-Tac-Toe state
  const [board, setBoard] = useState<string[]>(Array(9).fill(''));
  const [humanMark, setHumanMark] = useState<PlayerMark>('X');
  const botMark: PlayerMark = humanMark === 'X' ? 'O' : 'X';
  const [turn, setTurn] = useState<PlayerMark>('X');
  const [botThinking, setBotThinking] = useState(false);

  // RPS state (Best of 3)
  const [rpsHumanScore, setRpsHumanScore] = useState(0);
  const [rpsBotScore, setRpsBotScore] = useState(0);
  const [rpsHistory, setRpsHistory] = useState<
    { player: RpsChoice; bot: RpsChoice; winner: 'player' | 'bot' | 'draw' }[]
  >([]);
  const [rpsAnimating, setRpsAnimating] = useState(false);

  // Session scoreboard across rematches
  const [sessionWins, setSessionWins] = useState({ human: 0, bot: 0, draws: 0 });
  const scoredMatchRef = useRef(false);

  const tttState = checkTicTacToeState(board);
  const rpsWinner: 'player' | 'bot' | null =
    rpsHumanScore >= 2 ? 'player' : rpsBotScore >= 2 ? 'bot' : null;

  const isGameFinished =
    gameType === 'tic_tac_toe' ? tttState.winner !== null : rpsWinner !== null;

  // Record session score once per completed game
  useEffect(() => {
    if (!isGameFinished || scoredMatchRef.current) return;
    scoredMatchRef.current = true;
    if (gameType === 'tic_tac_toe') {
      if (tttState.winner === humanMark) {
        setSessionWins((s) => ({ ...s, human: s.human + 1 }));
      } else if (tttState.winner === botMark) {
        setSessionWins((s) => ({ ...s, bot: s.bot + 1 }));
      } else {
        setSessionWins((s) => ({ ...s, draws: s.draws + 1 }));
      }
    } else if (rpsWinner) {
      setSessionWins((s) => ({
        ...s,
        human: s.human + (rpsWinner === 'player' ? 1 : 0),
        bot: s.bot + (rpsWinner === 'bot' ? 1 : 0),
      }));
    }
  }, [isGameFinished, gameType, tttState.winner, humanMark, botMark, rpsWinner]);

  // Bot automatic turn for Tic-Tac-Toe
  useEffect(() => {
    if (gameType !== 'tic_tac_toe') return;
    if (tttState.winner !== null) return;
    if (turn !== botMark) return;

    setBotThinking(true);
    const delay = difficulty === 'hard' ? 560 : difficulty === 'medium' ? 500 : 420;
    timerRef.current = window.setTimeout(() => {
      setBoard((prev) => {
        if (checkTicTacToeState(prev).winner !== null) return prev;
        const moveIdx = pickTicTacToeBotMove(prev, botMark, difficulty);
        if (moveIdx < 0 || prev[moveIdx] !== '') return prev;
        const next = [...prev];
        next[moveIdx] = botMark;
        return next;
      });
      setTurn(humanMark);
      setBotThinking(false);
    }, delay);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [gameType, turn, botMark, humanMark, difficulty, tttState.winner]);

  const handleCellClick = (index: number) => {
    if (gameType !== 'tic_tac_toe') return;
    if (tttState.winner !== null) return;
    if (turn !== humanMark || botThinking) return;
    if (board[index] !== '') return;

    const next = [...board];
    next[index] = humanMark;
    setBoard(next);
    if (checkTicTacToeState(next).winner === null) {
      setTurn(botMark);
    }
  };

  const handleRpsPick = (choice: RpsChoice) => {
    if (gameType !== 'rock_paper_scissors') return;
    if (rpsWinner !== null || rpsAnimating) return;

    setRpsAnimating(true);
    const botPick = pickRpsBotMove(rpsHistory, difficulty);

    timerRef.current = window.setTimeout(() => {
      const roundWin = resolveRpsRound(choice, botPick);
      setRpsHistory((prev) => [...prev, { player: choice, bot: botPick, winner: roundWin }]);
      if (roundWin === 'player') setRpsHumanScore((s) => s + 1);
      if (roundWin === 'bot') setRpsBotScore((s) => s + 1);
      setRpsAnimating(false);
    }, 360);
  };

  const resetGame = (swapStarter = false) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    scoredMatchRef.current = false;
    setBotThinking(false);
    setRpsAnimating(false);

    if (gameType === 'tic_tac_toe') {
      const nextHumanMark: PlayerMark = swapStarter
        ? humanMark === 'X'
          ? 'O'
          : 'X'
        : humanMark;
      setHumanMark(nextHumanMark);
      setBoard(Array(9).fill(''));
      setTurn('X');
    } else {
      setRpsHumanScore(0);
      setRpsBotScore(0);
      setRpsHistory([]);
    }
  };

  const getStatusBanner = () => {
    if (gameType === 'tic_tac_toe') {
      if (tttState.winner === humanMark) {
        return {
          text: `Victory! ${playerName} outplayed ${bot.name}!`,
          tone: 'bg-[#22C58B]/15 text-[#138A5E] border-[#22C58B]/35',
        };
      }
      if (tttState.winner === botMark) {
        return {
          text: `${bot.name} won this round!`,
          tone: 'bg-[#FF647C]/15 text-[#B52B42] border-[#FF647C]/35',
        };
      }
      if (tttState.winner === 'draw') {
        return {
          text: "It's a tie! Well played.",
          tone: 'bg-[#FFB84D]/20 text-[#996000] border-[#FFB84D]/40',
        };
      }
      if (botThinking || turn === botMark) {
        return {
          text: `${bot.name} is calculating move…`,
          tone: 'bg-[#E9E5FF] text-[#7857FF] border-[#7857FF]/30',
        };
      }
      return {
        text: `Your Turn (${humanMark})`,
        tone: 'bg-[#38D9E6]/15 text-[#0C7A85] border-[#38D9E6]/40',
      };
    }

    if (rpsWinner === 'player') {
      return {
        text: `Match Won! ${playerName} defeated ${bot.name} (${rpsHumanScore}–${rpsBotScore})`,
        tone: 'bg-[#22C58B]/15 text-[#138A5E] border-[#22C58B]/35',
      };
    }
    if (rpsWinner === 'bot') {
      return {
        text: `${bot.name} took the match (${rpsBotScore}–${rpsHumanScore})`,
        tone: 'bg-[#FF647C]/15 text-[#B52B42] border-[#FF647C]/35',
      };
    }
    if (rpsAnimating) {
      return {
        text: `${bot.name} is locking in…`,
        tone: 'bg-[#E9E5FF] text-[#7857FF] border-[#7857FF]/30',
      };
    }
    return {
      text: 'Choose Rock, Paper, or Scissors (First to 2 wins)',
      tone: 'bg-[#38D9E6]/15 text-[#0C7A85] border-[#38D9E6]/40',
    };
  };

  const statusBanner = getStatusBanner();
  const lastRpsRound = rpsHistory[rpsHistory.length - 1];

  return (
    <div className="space-y-5">
      {/* Matchup Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#101426]/10 bg-[#F7F8FC] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#101426] text-white">
            <User className="h-4 w-4 text-[#38D9E6]" />
          </div>
          <div>
            <div className="text-xs font-bold text-[#101426]">
              {playerName}
              {gameType === 'tic_tac_toe' && (
                <span className="ml-1.5 rounded-md bg-[#E9E5FF] px-1.5 py-0.5 font-mono text-[10px] text-[#7857FF]">
                  {humanMark}
                </span>
              )}
            </div>
            <div className="text-[11px] text-[#101426]/55">
              Wins: <span className="font-mono font-bold text-[#101426]">{sessionWins.human}</span>
            </div>
          </div>
        </div>

        <div className="text-center">
          <span className="rounded-full border border-[#101426]/10 bg-white px-3 py-1 font-mono text-[11px] font-bold text-[#101426]/65">
            VS • {sessionWins.draws}D
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="flex items-center justify-end gap-1.5 text-xs font-bold text-[#101426]">
              {gameType === 'tic_tac_toe' && (
                <span className="rounded-md bg-[#101426]/8 px-1.5 py-0.5 font-mono text-[10px]">
                  {botMark}
                </span>
              )}
              <span>{bot.name}</span>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${bot.badgeColor}`}>
                {difficulty}
              </span>
            </div>
            <div className="text-[11px] text-[#101426]/55">
              {bot.title} • Wins:{' '}
              <span className="font-mono font-bold text-[#101426]">{sessionWins.bot}</span>
            </div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#7857FF] to-[#191D3A] text-lg shadow-xs">
            {bot.avatarEmoji}
          </div>
        </div>
      </div>

      {/* Difficulty quick switcher */}
      {onChangeDifficulty && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#101426]/65">
            <Cpu className="h-3.5 w-3.5 text-[#7857FF]" />
            AI Level:
          </span>
          <div className="flex gap-1.5">
            {(['easy', 'medium', 'hard'] as BotDifficulty[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  onChangeDifficulty(lvl);
                  resetGame(false);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize transition ${
                  difficulty === lvl
                    ? 'bg-[#101426] text-white'
                    : 'border border-[#101426]/10 bg-white text-[#101426]/70 hover:border-[#7857FF]/40'
                }`}
              >
                {BOT_PROFILES[lvl].name} ({lvl})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Turn / Winner Status Pill */}
      <AnimatePresence mode="wait">
        <motion.div
          key={statusBanner.text}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 4 }}
          className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-center text-xs font-bold sm:text-sm ${statusBanner.tone}`}
        >
          {isGameFinished ? (
            <Trophy className="h-4 w-4 shrink-0" />
          ) : botThinking || rpsAnimating ? (
            <Sparkles className="h-4 w-4 shrink-0 animate-spin" />
          ) : (
            <Bot className="h-4 w-4 shrink-0" />
          )}
          <span>{statusBanner.text}</span>
        </motion.div>
      </AnimatePresence>

      {/* Game Board */}
      {gameType === 'tic_tac_toe' ? (
        <div className="mx-auto grid max-w-[300px] grid-cols-3 gap-2.5">
          {board.map((cell, idx) => {
            const isWinCell = tttState.line?.includes(idx) ?? false;
            const clickable =
              !isGameFinished && turn === humanMark && !botThinking && cell === '';
            return (
              <motion.button
                key={idx}
                type="button"
                disabled={!clickable}
                onClick={() => handleCellClick(idx)}
                whileHover={clickable ? { scale: 1.03 } : undefined}
                whileTap={clickable ? { scale: 0.94 } : undefined}
                aria-label={`Board square ${idx + 1}${cell ? `, occupied by ${cell}` : ', empty'}`}
                className={`flex aspect-square items-center justify-center rounded-2xl border-2 font-display text-4xl font-extrabold transition ${
                  isWinCell
                    ? 'border-[#22C58B] bg-[#22C58B]/15 text-[#138A5E] shadow-sm'
                    : cell === 'X'
                      ? 'border-[#7857FF]/30 bg-[#E9E5FF]/55 text-[#7857FF]'
                      : cell === 'O'
                        ? 'border-[#38D9E6]/40 bg-[#38D9E6]/15 text-[#0C7A85]'
                        : clickable
                          ? 'border-[#101426]/12 bg-white hover:border-[#7857FF]/60 hover:bg-[#F7F8FC]'
                          : 'border-[#101426]/8 bg-white/70 opacity-75'
                }`}
              >
                {cell && (
                  <motion.span
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 22 }}
                  >
                    {cell}
                  </motion.span>
                )}
              </motion.button>
            );
          })}
        </div>
      ) : (
        <div className="mx-auto max-w-md space-y-5">
          {/* RPS Scoreboard */}
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-2xl border border-[#7857FF]/20 bg-[#E9E5FF]/40 p-3.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#7857FF]">
                {playerName}
              </div>
              <div className="mt-1 font-display text-3xl font-extrabold tabular-nums text-[#101426]">
                {rpsHumanScore}
              </div>
            </div>
            <div className="rounded-2xl border border-[#101426]/10 bg-[#F7F8FC] p-3.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#101426]/65">
                {bot.name} ({difficulty})
              </div>
              <div className="mt-1 font-display text-3xl font-extrabold tabular-nums text-[#101426]">
                {rpsBotScore}
              </div>
            </div>
          </div>

          {/* Choice Buttons */}
          <div className="grid grid-cols-3 gap-3">
            {(['rock', 'paper', 'scissors'] as RpsChoice[]).map((choice) => (
              <motion.button
                key={choice}
                type="button"
                disabled={isGameFinished || rpsAnimating}
                onClick={() => handleRpsPick(choice)}
                whileHover={!isGameFinished ? { y: -2 } : undefined}
                whileTap={!isGameFinished ? { scale: 0.94 } : undefined}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-[#101426]/10 bg-white p-4 transition hover:border-[#7857FF] hover:bg-[#E9E5FF]/25 disabled:cursor-not-allowed disabled:opacity-55"
              >
                <span className="text-3xl sm:text-4xl">{RPS_META[choice].emoji}</span>
                <span className="text-xs font-bold text-[#101426]">
                  {RPS_META[choice].label}
                </span>
              </motion.button>
            ))}
          </div>

          {/* Latest Round Reveal */}
          {lastRpsRound && (
            <motion.div
              key={rpsHistory.length}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border border-[#101426]/10 bg-[#F7F8FC] p-4 text-center"
            >
              <div className="flex items-center justify-center gap-5 text-3xl">
                <div className="flex flex-col items-center">
                  <span>{RPS_META[lastRpsRound.player].emoji}</span>
                  <span className="mt-1 text-[10px] font-bold uppercase text-[#7857FF]">
                    You
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-[#101426]/45">VS</span>
                <div className="flex flex-col items-center">
                  <span>{RPS_META[lastRpsRound.bot].emoji}</span>
                  <span className="mt-1 text-[10px] font-bold uppercase text-[#101426]/65">
                    {bot.name}
                  </span>
                </div>
              </div>
              <p className="mt-2 text-xs font-bold text-[#101426]">
                {lastRpsRound.winner === 'draw'
                  ? `Round ${rpsHistory.length}: Draw!`
                  : lastRpsRound.winner === 'player'
                    ? `Round ${rpsHistory.length}: You win the round!`
                    : `Round ${rpsHistory.length}: ${bot.name} wins the round!`}
              </p>
            </motion.div>
          )}
        </div>
      )}

      {/* Footer Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#101426]/8 pt-4">
        <button
          type="button"
          onClick={onReturnToMenu}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#101426]/12 bg-white px-4 py-2 text-xs font-semibold text-[#101426] transition hover:border-[#7857FF]/40"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Return to Game Menu
        </button>

        <div className="flex items-center gap-2">
          {gameType === 'tic_tac_toe' && isGameFinished && (
            <button
              type="button"
              onClick={() => resetGame(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#7857FF]/30 bg-[#E9E5FF]/60 px-3.5 py-2 text-xs font-semibold text-[#7857FF] transition hover:bg-[#E9E5FF]"
            >
              Swap First Turn
            </button>
          )}
          <button
            type="button"
            onClick={() => resetGame(false)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#7857FF] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#6542F5]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {isGameFinished ? 'Play Again' : 'Restart Match'}
          </button>
        </div>
      </div>
    </div>
  );
}
