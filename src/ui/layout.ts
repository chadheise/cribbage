import { createBoard, fitScale, type BoardGeometry, type BoardStyle } from '../board/geometry';

/**
 * The phone lies flat, in landscape, between the players. Their controls sit at the screen
 * edges facing them, and seats run clockwise in turn order, so the crib passes clockwise.
 * - long: along the long edges. Player 1 at the bottom, the others across the top
 *   (turned to face the far side). Spiral and street with 2 players.
 * - wrap: player 1 at the bottom, player 2 across the top, player 3 at the right short
 *   edge (turned a quarter turn). The spiral with 3 players.
 * - short: player 1 centred at the bottom, the others at the short edges. Street and 29
 *   with 3 players, when it gives a bigger board than the long edges.
 * - stack: the 29 stands upright between two players at the long edges, with a column
 *   of controls either side, each on its player's right: player 1's on the right facing
 *   the bottom, player 2's on the left turned to face the top. Each column stacks the
 *   name and score, the buttons, then the score card with undo and redo. The 29 with 2 players.
 */
export type Arrangement = 'long' | 'wrap' | 'short' | 'stack';

export interface ScreenLayout {
  arrangement: Arrangement;
  /** Size multiplier for the controls. */
  size: number;
  geo: BoardGeometry;
  /** Player indexes per screen edge (for stack, the side of the board each column is on). */
  regions: { top: number[]; bottom: number[]; left: number[]; right: number[] };
}

// Parts of one player's controls at size 1, in points.
const BUTTON = 64;
const BUTTON_GAP = 10;
const HISTORY_BUTTON = 44;
const INFO_W = 190; // fits a three-digit score beside a three-digit change
const ROW_GAP = 12;
const BUTTONS_W = 3 * BUTTON + 2 * BUTTON_GAP;
const HISTORY_W = 2 * HISTORY_BUTTON;

/** Width of the score card, sized for three-digit scores, with or without games won. */
const cardWidth = (players: number, wins: boolean) => (players > 2 ? (wins ? 134 : 88) : wins ? 150 : 100);

/** Control cluster footprints at size 1, in points. */
export const CLUSTER = {
  button: BUTTON,
  buttonGap: BUTTON_GAP,
  historyButton: HISTORY_BUTTON,
  info: { w: INFO_W },
  /** Space between the parts of a player's controls (scales with size). */
  rowGap: ROW_GAP,
  /** A player's controls in one row: name and score, score buttons, undo and redo. */
  row: { w: INFO_W + BUTTONS_W + HISTORY_W + 2 * ROW_GAP, h: 80 },
  /**
   * Two rows, for the short edges: name, score and score card, then the score buttons with
   * undo and redo.
   */
  block: {
    w: (players: number) => Math.max(INFO_W + ROW_GAP + cardWidth(players, true), BUTTONS_W + ROW_GAP + HISTORY_W),
    h: 80 + 8 + BUTTON,
  },
  /**
   * The all-players score card shown at every seat: each score, then games won. Layouts
   * leave room for the wins from the start, so the controls don't resize at the first win.
   */
  scoreboard: { w: cardWidth },
  /** The settings button. */
  tools: { long: 54, short: 54 },
  /** Three rows: name and score, score buttons, then undo and redo beside the score card. */
  stacked: { w: BUTTONS_W, h: 240 },
  gap: 10,
};

/** Clear space between the controls and the left and right edges of the screen, in points. */
export const EDGE = 22;
/** The same for seats along the short edges, where space is tighter. */
export const SEAT_EDGE = 12;

const cache = new Map<string, BoardGeometry>();
function boardFor(style: BoardStyle, players: number, aspect: number, upright: boolean) {
  const key = `${style}:${players}:${upright}:${Math.round(aspect * 8) / 8}`;
  let g = cache.get(key);
  if (!g) {
    g = createBoard(style, players, aspect, !upright);
    cache.set(key, g);
  }
  return g;
}

interface Candidate {
  arrangement: Arrangement;
  regions: ScreenLayout['regions'];
  /** Board box size. */
  w: number;
  h: number;
  fits: boolean;
  /** Keep the board the right way up (the 29 reads as a numeral). */
  upright?: boolean;
  /**
   * How much big controls matter against a big board, from 0 (board only) to 1. The
   * slim spiral is easy to read even when small, so its controls stay large.
   */
  controlWeight: number;
}

/** The arrangements each board offers, best first. */
function candidates(W: number, H: number, n: number, style: BoardStyle, s: number): Candidate[] {
  const { row, block, scoreboard, tools, gap } = CLUSTER;
  const card = scoreboard.w(n, true) * s + gap; // every seat also shows the score card
  const rowW = (count: number, withTools: boolean) =>
    count * row.w * s + card + (withTools ? tools.long * s : 0) + (count + (withTools ? 1 : 0) - 1) * gap + 2 * EDGE;
  const strip = row.h * s + gap;
  // At a short edge, a player's controls and score card take two rows.
  const seat = block.w(n) * s + 2 * SEAT_EDGE;
  const seatDepth = block.h * s + gap;
  const none: number[] = [];

  if (n === 2 && style === 'twentynine') {
    const column = CLUSTER.stacked.w * s + gap + EDGE;
    return [
      {
        arrangement: 'stack',
        regions: { top: none, bottom: none, left: [1], right: [0] },
        w: W - 2 * column,
        h: H,
        // Settings sit under player 2's column.
        fits: 2 * column < W && CLUSTER.stacked.h * s + tools.short * s + gap <= H,
        upright: true,
        controlWeight: 0.5,
      },
    ];
  }

  // The top strip is drawn turned to face the far side, so listing player 3 first puts
  // player 2 on the left, keeping the seats clockwise.
  const across = n === 3 ? [2, 1] : [1];
  const long: Candidate = {
    arrangement: 'long',
    regions: { top: across, bottom: [0], left: none, right: none },
    w: W,
    h: H - 2 * strip,
    fits: rowW(across.length, false) <= W && rowW(1, true) <= W,
    controlWeight: style === 'spiral' ? 1 : 0.35,
  };
  if (n === 2) return [long];

  if (style === 'spiral') {
    // The right seat runs the full height, beside both strips.
    return [
      {
        arrangement: 'wrap',
        regions: { top: [1], bottom: [0], left: none, right: [2] },
        w: W - seatDepth,
        h: H - 2 * strip,
        fits: seat <= H && rowW(1, true) <= W - seatDepth,
        controlWeight: 1,
      },
    ];
  }

  const short: Candidate = {
    // Player 1 is centred on the bottom edge if there's room, with the score card and
    // tools to the right.
    arrangement: 'short',
    regions: { top: none, bottom: [0], left: [1], right: [2] },
    w: W - 2 * seatDepth,
    h: H - strip,
    fits: rowW(1, true) <= W && seat <= H - strip,
    controlWeight: 0.5,
  };
  return [long, short];
}

/** Smallest control size, to keep the buttons comfortably tappable. */
const MIN_SIZE = 0.6;

/** Picks the control size, and where the controls go, to balance board size and readability. */
export function computeLayout(W: number, H: number, players: number, style: BoardStyle): ScreenLayout {
  const s0 = Math.max(0.85, Math.min(1.5, Math.min(W, H) / 330));
  // Try a few control sizes, largest first. Smaller controls win only if they buy a
  // clearly bigger board.
  let best: { c: Candidate; geo: BoardGeometry; score: number; s: number } | null = null;
  const sizes = [1, 0.93, 0.86, 0.8, 0.74, 0.68, 0.62, 0.56].map((f) => s0 * f).filter((s) => s > MIN_SIZE);
  for (const s of [...sizes, MIN_SIZE]) {
    const f = s / s0;
    for (const c of candidates(W, H, players, style, s)) {
      if (!c.fits || c.w <= 0 || c.h <= 0) continue;
      const geo = boardFor(style, players, c.w / c.h, !!c.upright);
      const score = fitScale(geo, c.w, c.h) * Math.pow(f, c.controlWeight);
      // Earlier candidates win near-ties.
      if (!best || score > best.score * 1.03) best = { c, geo, score, s };
    }
  }
  if (best) return { arrangement: best.c.arrangement, size: best.s, geo: best.geo, regions: best.c.regions };
  // Very small screens: the first arrangement with the smallest controls.
  const s = MIN_SIZE;
  const c = candidates(W, H, players, style, s)[0];
  const geo = boardFor(style, players, Math.max(1, c.w) / Math.max(1, c.h), !!c.upright);
  return { arrangement: c.arrangement, size: s, geo, regions: c.regions };
}
