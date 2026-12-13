/**
 * Pure game logic for a two-peg cribbage board.
 *
 * Positions: 0 = start holes, 1..120 = track holes, 121 = game hole (win).
 * Each player has a front peg (their score) and a back peg (their previous score).
 * Scoring a new hand leap-frogs the back peg in front of the front peg.
 *
 * Score buttons work in "bursts": taps for the same player within BURST_MS of each
 * other are treated as one hand, so they all move a single peg.
 */

export const WINNING_SCORE = 121;
export const MAX_PLAYERS = 3;
export const BURST_MS = 1500;
const HISTORY_LIMIT = 100;

export type PegName = 'front' | 'back';

export interface Pegs {
  front: number;
  back: number;
}

export interface Burst {
  player: number;
  /** 'score' bursts leap-frog the back peg; 'adjust' bursts (started with -1) only correct the front peg. */
  kind: 'score' | 'adjust';
  startFront: number;
  startBack: number;
  total: number;
  lastAt: number;
}

/** What undo restores. */
export interface Snapshot {
  pegs: Pegs[];
  winner: number | null;
  wins: number[];
  crib: number;
}

export interface GameState {
  playerCount: number;
  pegs: Pegs[];
  burst: Burst | null;
  winner: number | null;
  wins: number[];
  crib: number;
  history: Snapshot[];
}

export type SkunkLevel = 'none' | 'skunk' | 'double';

const freshPegs = (): Pegs[] =>
  Array.from({ length: MAX_PLAYERS }, () => ({ front: 0, back: 0 }));

export function createGame(playerCount = 2): GameState {
  return {
    playerCount,
    pegs: freshPegs(),
    burst: null,
    winner: null,
    wins: Array(MAX_PLAYERS).fill(0),
    crib: 0,
    history: [],
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function snapshot(state: GameState): Snapshot {
  return {
    pegs: state.pegs.map((p) => ({ ...p })),
    winner: state.winner,
    wins: [...state.wins],
    crib: state.crib,
  };
}

function pushHistory(state: GameState): Snapshot[] {
  const history = [...state.history, snapshot(state)];
  return history.length > HISTORY_LIMIT ? history.slice(-HISTORY_LIMIT) : history;
}

function withPegs(state: GameState, player: number, pegs: Pegs): Pegs[] {
  return state.pegs.map((p, i) => (i === player ? pegs : p));
}

/** Records a win once any player reaches the game hole. */
function checkWinner(state: GameState): GameState {
  if (state.winner !== null) return state;
  for (let i = 0; i < state.playerCount; i++) {
    if (state.pegs[i].front >= WINNING_SCORE) {
      const wins = [...state.wins];
      wins[i] += 1;
      return { ...state, winner: i, wins };
    }
  }
  return state;
}

export function isBurstActive(state: GameState, now: number): boolean {
  return state.burst !== null && now - state.burst.lastAt <= BURST_MS;
}

/** Finishes the current burst (if any) and checks for a winner. */
export function endBurst(state: GameState): GameState {
  if (!state.burst) return state;
  let next: GameState = { ...state, burst: null };
  // A scoring burst that netted zero is undone entirely, including the leap-frog.
  const b = state.burst;
  if (b.kind === 'score' && b.total <= 0) {
    next = {
      ...next,
      pegs: withPegs(next, b.player, { front: b.startFront, back: b.startBack }),
      history: next.history.slice(0, -1),
    };
  }
  return checkWinner(next);
}

function applyBurst(state: GameState, burst: Burst): GameState {
  const b: Burst =
    burst.kind === 'score'
      ? { ...burst, total: clamp(burst.total, 0, WINNING_SCORE - burst.startFront) }
      : { ...burst, total: clamp(burst.total, burst.startBack - burst.startFront, WINNING_SCORE - burst.startFront) };
  let pegs: Pegs;
  if (b.kind === 'score') {
    pegs =
      b.total === 0
        ? { front: b.startFront, back: b.startBack }
        : { front: b.startFront + b.total, back: b.startFront };
  } else {
    pegs = { front: b.startFront + b.total, back: b.startBack };
  }
  return { ...state, burst: b, pegs: withPegs(state, b.player, pegs) };
}

/** Adds (or with a negative delta, removes) points from a player via the score buttons. */
export function addPoints(state: GameState, player: number, delta: number, now: number): GameState {
  if (player < 0 || player >= state.playerCount) return state;

  const cur = state.burst;
  if (cur && cur.player === player && now - cur.lastAt <= BURST_MS) {
    if (state.winner !== null) return state;
    return applyBurst(state, { ...cur, total: cur.total + delta, lastAt: now });
  }

  let next = endBurst(state);
  if (next.winner !== null) return next;

  const { front, back } = next.pegs[player];
  // Nothing to correct or nowhere to go: ignore the tap.
  if (delta < 0 && front <= back) return next;
  if (delta > 0 && front >= WINNING_SCORE) return next;

  next = { ...next, history: pushHistory(next) };
  return applyBurst(next, {
    player,
    kind: delta > 0 ? 'score' : 'adjust',
    startFront: front,
    startBack: back,
    total: delta,
    lastAt: now,
  });
}

/**
 * Moves a peg by dragging it to `target`.
 * - Dragging the back peg past the front peg leap-frogs (a new hand is scored).
 * - Dragging the back peg behind the front peg just repositions it.
 * - Dragging the front peg adjusts the current score; it can't go behind the back peg.
 */
export function movePeg(state: GameState, player: number, peg: PegName, target: number): GameState {
  let next = endBurst(state);
  if (next.winner !== null || player < 0 || player >= next.playerCount) return next;

  const t = clamp(Math.round(target), 0, WINNING_SCORE);
  const { front, back } = next.pegs[player];
  let pegs: Pegs;
  if (peg === 'back') {
    if (t > front) pegs = { front: t, back: front };
    else if (t < front) pegs = { front, back: t };
    else return next;
  } else {
    pegs = { front: Math.max(t, back), back };
  }
  if (pegs.front === front && pegs.back === back) return next;

  next = { ...next, history: pushHistory(next), pegs: withPegs(next, player, pegs) };
  return checkWinner(next);
}

export function undo(state: GameState): GameState {
  const prev = state.history[state.history.length - 1];
  if (!prev) return { ...state, burst: null };
  return {
    ...state,
    pegs: prev.pegs.map((p) => ({ ...p })),
    winner: prev.winner,
    wins: [...prev.wins],
    crib: prev.crib,
    burst: null,
    history: state.history.slice(0, -1),
  };
}

/** Starts a new game, keeping the wins tally. The previous game's loser gets the first crib. */
export function newGame(state: GameState, playerCount = state.playerCount): GameState {
  const countChanged = playerCount !== state.playerCount;
  let crib = state.crib % playerCount;
  if (!countChanged && state.winner !== null) {
    crib = lowestScorer(state);
  }
  return {
    ...createGame(playerCount),
    wins: countChanged ? Array(MAX_PLAYERS).fill(0) : [...state.wins],
    crib,
  };
}

export function resetWins(state: GameState): GameState {
  return { ...state, wins: Array(MAX_PLAYERS).fill(0), history: [] };
}

export function passCrib(state: GameState): GameState {
  return { ...state, crib: (state.crib + 1) % state.playerCount };
}

function lowestScorer(state: GameState): number {
  let lowest = 0;
  for (let i = 1; i < state.playerCount; i++) {
    if (state.pegs[i].front < state.pegs[lowest].front) lowest = i;
  }
  return lowest;
}

/** Skunk = loser finished below 91; double skunk = below 61. */
export function skunkLevel(score: number): SkunkLevel {
  if (score < 61) return 'double';
  if (score < 91) return 'skunk';
  return 'none';
}
