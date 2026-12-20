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

export interface GameState {
  playerCount: number;
  /** Always MAX_PLAYERS long, so a player who sits out keeps their score. */
  pegs: Pegs[];
  burst: Burst | null;
  winner: number | null;
  /** Who finished second, when the game was played on past the win. */
  second: number | null;
  /** The remaining players chose to play on for second place. */
  playOn: boolean;
  wins: number[];
  /** Per player: times they've been skunked, with a double skunk counting as two. */
  skunks: number[];
  /** What the current win added to `skunks`, so undoing the win can take it back. */
  winSkunks: number[];
  crib: number;
  /** Per player: their pegs before each of their moves, oldest first. */
  undo: Pegs[][];
  /** Per player: their pegs after each undone move, most recently undone last. */
  redo: Pegs[][];
}

export type SkunkLevel = 'none' | 'skunk' | 'double';

const SKUNK_COUNT: Record<SkunkLevel, number> = { none: 0, skunk: 1, double: 2 };

const perPlayer = <T>(make: () => T): T[] => Array.from({ length: MAX_PLAYERS }, make);

const freshPegs = (): Pegs[] =>
  perPlayer(() => ({ front: 0, back: 0 }));

export function createGame(playerCount = 2): GameState {
  return {
    playerCount,
    pegs: freshPegs(),
    burst: null,
    winner: null,
    second: null,
    playOn: false,
    wins: perPlayer(() => 0),
    skunks: perPlayer(() => 0),
    winSkunks: perPlayer(() => 0),
    crib: 0,
    undo: perPlayer(() => []),
    redo: perPlayer(() => []),
  };
}

/** Rebuilds a saved game, which may come from an older version with fewer fields. */
export function restoreGame(saved: Partial<GameState>): GameState {
  const game = createGame();
  for (const key of Object.keys(game) as (keyof GameState)[]) {
    if (saved[key] !== undefined) (game as unknown as Record<string, unknown>)[key] = saved[key];
  }
  // A hand in progress when the app closed is finished on reopen.
  return endBurst(game);
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const replaceAt = <T>(list: T[], index: number, value: T): T[] => list.map((v, i) => (i === index ? value : v));

/** Notes a player's pegs before a move. A new move replaces anything they had undone. */
function remember(state: GameState, player: number): GameState {
  return {
    ...state,
    undo: replaceAt(state.undo, player, [...state.undo[player], state.pegs[player]].slice(-HISTORY_LIMIT)),
    redo: replaceAt(state.redo, player, []),
  };
}

function withPegs(state: GameState, player: number, pegs: Pegs): Pegs[] {
  return replaceAt(state.pegs, player, pegs);
}

/**
 * Brings the finishing places and the tally of wins and skunks in line with the pegs: players in the game
 * hole keep their order, newcomers are placed after them, and anyone taken back out of it
 * (by undo) loses their place. Skunks are judged at the moment of the win, so playing on for
 * second place doesn't change them.
 */
function updatePlaces(state: GameState): GameState {
  const home = (i: number) => state.pegs[i].front >= WINNING_SCORE;
  const order = [state.winner, state.second].filter((i): i is number => i !== null && home(i));
  state.pegs.forEach((_, i) => {
    if (home(i) && !order.includes(i)) order.push(i);
  });
  const winner = order[0] ?? null;
  const second = order[1] ?? null;
  if (winner === state.winner && second === state.second) return state;
  let { wins, skunks, winSkunks } = state;
  if (winner !== state.winner) {
    const old = state.winner;
    wins = wins.map((w, i) => Math.max(0, w + Number(i === winner) - Number(i === old)));
    const before = winSkunks;
    winSkunks = state.pegs.map(({ front }, i) =>
      winner === null || i === winner || i >= state.playerCount ? 0 : SKUNK_COUNT[skunkLevel(front)],
    );
    skunks = skunks.map((n, i) => Math.max(0, n + winSkunks[i] - before[i]));
  }
  return { ...state, winner, second, wins, skunks, winSkunks, playOn: state.playOn && winner !== null };
}

/** Players still on the track. */
const stillPlaying = (state: GameState) =>
  Array.from({ length: state.playerCount }, (_, i) => i).filter((i) => i !== state.winner && i !== state.second);

/** Whether scoring has stopped: someone has won, and nobody is playing on for second. */
export function isGameOver(state: GameState): boolean {
  if (state.winner === null) return false;
  return !(state.playOn && state.second === null && stillPlaying(state).length > 1);
}

/** Whether the player's score can change: the game is on and they haven't finished. */
export function canScore(state: GameState, player: number): boolean {
  return !isGameOver(state) && player >= 0 && player < state.playerCount && player !== state.winner;
}

/** With three players, the two behind the winner can play on for second place. */
export function canPlayForSecond(state: GameState): boolean {
  return state.winner !== null && state.second === null && !state.playOn && stillPlaying(state).length > 1;
}

export function playForSecond(state: GameState): GameState {
  if (!canPlayForSecond(state)) return state;
  const next = { ...state, playOn: true };
  return next.crib === next.winner ? passCrib(next) : next;
}

export function isBurstActive(state: GameState, now: number): boolean {
  return state.burst !== null && now - state.burst.lastAt <= BURST_MS;
}

/** Finishes the current burst (if any) and checks for a winner. */
export function endBurst(state: GameState): GameState {
  if (!state.burst) return state;
  let next: GameState = { ...state, burst: null };
  // A burst that netted zero leaves no trace to undo.
  const b = state.burst;
  if (b.total === 0) {
    next = {
      ...next,
      pegs: withPegs(next, b.player, { front: b.startFront, back: b.startBack }),
      undo: replaceAt(next.undo, b.player, next.undo[b.player].slice(0, -1)),
    };
  }
  return updatePlaces(next);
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
  if (!canScore(state, player)) return state;

  const cur = state.burst;
  if (cur && cur.player === player && now - cur.lastAt <= BURST_MS) {
    return applyBurst(state, { ...cur, total: cur.total + delta, lastAt: now });
  }

  let next = endBurst(state);
  if (!canScore(next, player)) return next;

  const { front, back } = next.pegs[player];
  // Nothing to correct or nowhere to go: ignore the tap.
  if (delta < 0 && front <= back) return next;
  if (delta > 0 && front >= WINNING_SCORE) return next;

  return applyBurst(remember(next, player), {
    player,
    kind: delta > 0 ? 'score' : 'adjust',
    startFront: front,
    startBack: back,
    total: delta,
    lastAt: now,
  });
}

/**
 * Where a player's pegs end up when one is dragged to `target`.
 * - Dragging the back peg past the front peg leap-frogs (a new hand is scored).
 * - Dragging the back peg behind the front peg just repositions it.
 * - Dragging the front peg adjusts the current score; it can't go behind the back peg.
 */
export function dragPegs({ front, back }: Pegs, peg: PegName, target: number): Pegs {
  const t = clamp(Math.round(target), 0, WINNING_SCORE);
  if (peg === 'front') return { front: Math.max(t, back), back };
  if (t > front) return { front: t, back: front };
  return t < front ? { front, back: t } : { front, back };
}

/** Moves a peg by dragging it to `target` (see dragPegs). */
export function movePeg(state: GameState, player: number, peg: PegName, target: number): GameState {
  const next = endBurst(state);
  if (!canScore(next, player)) return next;
  const now = next.pegs[player];
  const pegs = dragPegs(now, peg, target);
  if (pegs.front === now.front && pegs.back === now.back) return next;
  return updatePlaces({ ...remember(next, player), pegs: withPegs(next, player, pegs) });
}

/** Once the game is over, only the score that ended it can be undone. */
export function canUndo(state: GameState, player: number): boolean {
  if (state.undo[player].length === 0) return false;
  return !isGameOver(state) || player === (state.second ?? state.winner);
}

export function canRedo(state: GameState, player: number): boolean {
  return state.redo[player].length > 0 && canScore(state, player);
}

/** Reverts the player's last hand or drag, leaving everyone else's score alone. */
export function undo(state: GameState, player: number): GameState {
  const s = state.burst?.player === player ? endBurst(state) : state;
  if (!canUndo(s, player)) return s;
  const past = s.undo[player];
  return updatePlaces({
    ...s,
    pegs: withPegs(s, player, past[past.length - 1]),
    undo: replaceAt(s.undo, player, past.slice(0, -1)),
    redo: replaceAt(s.redo, player, [...s.redo[player], s.pegs[player]]),
  });
}

/** Puts back the player's last undone hand or drag. */
export function redo(state: GameState, player: number): GameState {
  const s = state.burst?.player === player ? endBurst(state) : state;
  if (!canRedo(s, player)) return s;
  const undone = s.redo[player];
  return updatePlaces({
    ...s,
    pegs: withPegs(s, player, undone[undone.length - 1]),
    undo: replaceAt(s.undo, player, [...s.undo[player], s.pegs[player]]),
    redo: replaceAt(s.redo, player, undone.slice(0, -1)),
  });
}

/** Starts a new game, keeping the tally of wins and skunks. The previous game's loser gets the first crib. */
export function newGame(state: GameState): GameState {
  return {
    ...createGame(state.playerCount),
    wins: [...state.wins],
    skunks: [...state.skunks],
    crib: state.winner === null ? state.crib : lowestScorer(state),
  };
}

/**
 * Adds or drops the third player without disturbing the game: scores and wins stay, and a
 * player who sits out gets theirs back on returning.
 */
export function setPlayerCount(state: GameState, playerCount: number): GameState {
  const next = endBurst(state);
  return { ...next, playerCount, crib: next.crib < playerCount ? next.crib : 0 };
}

/** Clears the tally of wins and skunks. */
export function resetWins(state: GameState): GameState {
  return { ...state, wins: perPlayer(() => 0), skunks: perPlayer(() => 0), winSkunks: perPlayer(() => 0) };
}

/** Passes the crib clockwise, skipping a winner who is sitting out the play for second. */
export function passCrib(state: GameState): GameState {
  let crib = (state.crib + 1) % state.playerCount;
  if (state.playOn && crib === state.winner) crib = (crib + 1) % state.playerCount;
  return { ...state, crib };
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
