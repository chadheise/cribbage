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
 *   name and score, the buttons, then the score card. The 29 with 2 players.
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

/** Control cluster footprints at size 1, in points. */
export const CLUSTER = {
  row: { w: 368, h: 80 },
  /** The all-players score card shown at every seat. */
  scoreboard: { w: 100 },
  tools: { long: 112, short: 54 },
  /** A player's controls stacked in three rows (name and score, buttons, score card). */
  stacked: { w: 212, h: 240 },
  gap: 10,
};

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
  const { row, scoreboard, tools, gap } = CLUSTER;
  const card = scoreboard.w * s + gap; // every seat also shows the score card
  const rowW = (count: number, withTools: boolean) =>
    count * row.w * s + card + (withTools ? tools.long * s : 0) + (count + (withTools ? 1 : 0) - 1) * gap;
  const strip = row.h * s + gap;
  const seat = row.w * s + card; // a player's controls and score card side by side
  const none: number[] = [];

  if (n === 2 && style === 'twentynine') {
    const column = CLUSTER.stacked.w * s + gap;
    return [
      {
        arrangement: 'stack',
        regions: { top: none, bottom: none, left: [1], right: [0] },
        w: W - 2 * column,
        h: H,
        // Undo and settings sit under player 2's column.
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
    const side = strip;
    return [
      {
        arrangement: 'wrap',
        regions: { top: [1], bottom: [0], left: none, right: [2] },
        w: W - side,
        h: H - 2 * strip,
        fits: seat <= H && rowW(1, true) <= W - side,
        controlWeight: 1,
      },
    ];
  }

  const short: Candidate = {
    // Player 1 is centred on the bottom edge, between the score card and the tools.
    arrangement: 'short',
    regions: { top: none, bottom: [0], left: [1], right: [2] },
    w: W - 2 * strip,
    h: H - strip,
    fits: row.w * s + 2 * Math.max(card, tools.long * s + gap) <= W && seat <= H - strip,
    controlWeight: 0.5,
  };
  return [long, short];
}

/** Picks the control size, and where the controls go, to balance board size and readability. */
export function computeLayout(W: number, H: number, players: number, style: BoardStyle): ScreenLayout {
  const s0 = Math.max(0.85, Math.min(1.5, Math.min(W, H) / 330));
  // Try a few control sizes, largest first. Smaller controls win only if they buy a
  // clearly bigger board.
  let best: { c: Candidate; geo: BoardGeometry; score: number; s: number } | null = null;
  for (const f of [1, 0.93, 0.86, 0.8, 0.74, 0.68, 0.62, 0.56]) {
    const s = s0 * f;
    if (s < 0.6) continue; // keep buttons comfortably tappable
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
  const s = 0.6;
  const c = candidates(W, H, players, style, s)[0];
  const geo = boardFor(style, players, Math.max(1, c.w) / Math.max(1, c.h), !!c.upright);
  return { arrangement: c.arrangement, size: s, geo, regions: c.regions };
}
