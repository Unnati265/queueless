export type BotDifficulty = 'easy' | 'medium' | 'hard';
export type PlayerMark = 'X' | 'O';
export type RpsChoice = 'rock' | 'paper' | 'scissors';

export interface BotProfile {
  difficulty: BotDifficulty;
  name: string;
  title: string;
  tagline: string;
  badgeColor: string;
  avatarEmoji: string;
}

export const BOT_PROFILES: Record<BotDifficulty, BotProfile> = {
  easy: {
    difficulty: 'easy',
    name: 'Pip',
    title: 'Friendly Lobby Bot',
    tagline: 'Relaxed pace with occasional openings to win',
    badgeColor: 'bg-[#22C58B]/15 text-[#138A5E] border-[#22C58B]/30',
    avatarEmoji: '🤖',
  },
  medium: {
    difficulty: 'medium',
    name: 'Nova',
    title: 'Tactical Desk Bot',
    tagline: 'Blocks immediate threats & adapts to your style',
    badgeColor: 'bg-[#FFB84D]/20 text-[#996000] border-[#FFB84D]/40',
    avatarEmoji: '⚡',
  },
  hard: {
    difficulty: 'hard',
    name: 'Cipher',
    title: 'Grandmaster AI',
    tagline: 'Minimax-powered optimal play & pattern prediction',
    badgeColor: 'bg-[#E9E5FF] text-[#7857FF] border-[#7857FF]/30',
    avatarEmoji: '🧠',
  },
};

export const TTT_WIN_LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function checkTicTacToeState(board: string[]): {
  winner: 'X' | 'O' | 'draw' | null;
  line: number[] | null;
} {
  for (const line of TTT_WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a] as 'X' | 'O', line };
    }
  }
  if (board.every((cell) => cell !== '')) {
    return { winner: 'draw', line: null };
  }
  return { winner: null, line: null };
}

export function getAvailableTttMoves(board: string[]): number[] {
  const moves: number[] = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] === '') moves.push(i);
  }
  return moves;
}

function findImmediateWinningMove(board: string[], mark: PlayerMark): number | null {
  for (const idx of getAvailableTttMoves(board)) {
    const next = [...board];
    next[idx] = mark;
    if (checkTicTacToeState(next).winner === mark) {
      return idx;
    }
  }
  return null;
}

function minimax(
  board: string[],
  depth: number,
  isMaximizing: boolean,
  botMark: PlayerMark,
  humanMark: PlayerMark,
  alpha: number,
  beta: number
): number {
  const { winner } = checkTicTacToeState(board);
  if (winner === botMark) return 10 - depth;
  if (winner === humanMark) return depth - 10;
  if (winner === 'draw') return 0;

  const available = getAvailableTttMoves(board);

  if (isMaximizing) {
    let best = -Infinity;
    for (const idx of available) {
      board[idx] = botMark;
      const score = minimax(board, depth + 1, false, botMark, humanMark, alpha, beta);
      board[idx] = '';
      if (score > best) best = score;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const idx of available) {
      board[idx] = humanMark;
      const score = minimax(board, depth + 1, true, botMark, humanMark, alpha, beta);
      board[idx] = '';
      if (score < best) best = score;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

function getBestMinimaxMove(board: string[], botMark: PlayerMark): number {
  const humanMark: PlayerMark = botMark === 'X' ? 'O' : 'X';
  const available = getAvailableTttMoves(board);
  if (available.length === 0) return -1;

  // Fast opening optimization: center or corner if board is empty
  if (available.length === 9) return 4;

  // Order moves preferring center and corners for clean tie-breaking
  const preferredOrder = [4, 0, 2, 6, 8, 1, 3, 5, 7].filter((i) =>
    available.includes(i)
  );

  let bestScore = -Infinity;
  let bestMove = preferredOrder[0];

  const workBoard = [...board];
  for (const idx of preferredOrder) {
    workBoard[idx] = botMark;
    const score = minimax(workBoard, 0, false, botMark, humanMark, -Infinity, Infinity);
    workBoard[idx] = '';
    if (score > bestScore) {
      bestScore = score;
      bestMove = idx;
    }
  }
  return bestMove;
}

/**
 * Selects a legal Tic-Tac-Toe move according to the selected bot difficulty.
 */
export function pickTicTacToeBotMove(
  board: string[],
  botMark: PlayerMark,
  difficulty: BotDifficulty
): number {
  const available = getAvailableTttMoves(board);
  if (available.length === 0) return -1;

  const humanMark: PlayerMark = botMark === 'X' ? 'O' : 'X';

  if (difficulty === 'hard') {
    return getBestMinimaxMove(board, botMark);
  }

  if (difficulty === 'medium') {
    const winNow = findImmediateWinningMove(board, botMark);
    if (winNow !== null) return winNow;

    const blockNow = findImmediateWinningMove(board, humanMark);
    if (blockNow !== null) return blockNow;

    if (Math.random() < 0.55) {
      return getBestMinimaxMove(board, botMark);
    }
    const strategic = [4, 0, 2, 6, 8].filter((i) => available.includes(i));
    if (strategic.length > 0) {
      return strategic[Math.floor(Math.random() * strategic.length)];
    }
    return available[Math.floor(Math.random() * available.length)];
  }

  // Easy: takes an obvious win ~35% of the time, otherwise random valid square
  if (Math.random() < 0.35) {
    const winNow = findImmediateWinningMove(board, botMark);
    if (winNow !== null) return winNow;
  }
  return available[Math.floor(Math.random() * available.length)];
}

const RPS_CHOICES: RpsChoice[] = ['rock', 'paper', 'scissors'];

const COUNTER_TO: Record<RpsChoice, RpsChoice> = {
  rock: 'paper',
  paper: 'scissors',
  scissors: 'rock',
};

export function resolveRpsRound(
  playerChoice: RpsChoice,
  botChoice: RpsChoice
): 'player' | 'bot' | 'draw' {
  if (playerChoice === botChoice) return 'draw';
  if (COUNTER_TO[botChoice] === playerChoice) return 'player';
  return 'bot';
}

/**
 * Strategic Rock-Paper-Scissors bot AI:
 * - Easy: random with mild repetition bias
 * - Medium: frequency counter over recent rounds
 * - Hard: Markov transition + win-stay/lose-shift predictor
 */
export function pickRpsBotMove(
  history: { player: RpsChoice; bot: RpsChoice; winner: 'player' | 'bot' | 'draw' }[],
  difficulty: BotDifficulty
): RpsChoice {
  const randomChoice = () => RPS_CHOICES[Math.floor(Math.random() * 3)];

  if (difficulty === 'easy') {
    if (history.length > 0 && Math.random() < 0.28) {
      return history[history.length - 1].bot;
    }
    return randomChoice();
  }

  if (history.length === 0) {
    return randomChoice();
  }

  if (difficulty === 'medium') {
    if (Math.random() < 0.25) return randomChoice();
    const counts: Record<RpsChoice, number> = { rock: 0, paper: 0, scissors: 0 };
    for (const h of history) counts[h.player] += 1;
    const mostPlayed = (Object.keys(counts) as RpsChoice[]).sort(
      (a, b) => counts[b] - counts[a]
    )[0];
    return COUNTER_TO[mostPlayed];
  }

  // Hard: Markov transition predictor + win-stay heuristic
  const last = history[history.length - 1];
  const transitionCounts: Record<RpsChoice, number> = {
    rock: 0,
    paper: 0,
    scissors: 0,
  };

  for (let i = 0; i < history.length - 1; i++) {
    if (history[i].player === last.player) {
      transitionCounts[history[i + 1].player] += 1;
    }
  }

  const totalTransitions =
    transitionCounts.rock + transitionCounts.paper + transitionCounts.scissors;

  if (totalTransitions > 0) {
    const predicted = (Object.keys(transitionCounts) as RpsChoice[]).sort(
      (a, b) => transitionCounts[b] - transitionCounts[a]
    )[0];
    return COUNTER_TO[predicted];
  }

  // Fallback behavioral model: humans tend to repeat after winning or shift after losing
  if (last.winner === 'player') {
    return COUNTER_TO[last.player];
  }
  if (last.winner === 'bot') {
    // Predict human shifts to what would have beaten bot's last throw
    const shiftTarget = COUNTER_TO[last.bot];
    return COUNTER_TO[shiftTarget];
  }
  return COUNTER_TO[last.player];
}
