import { createBoard, fitScale, type BoardGeometry, type BoardStyle } from '../board/geometry';

/**
 * The phone lies flat, in landscape, between the players. Their controls sit at the screen
 * edges facing them:
 * - long: along the long edges. Player 1 at the bottom, the others across the top
 *   (turned to face the far side).
 * - short: at the short edges, turned a quarter turn. With three players, player 1 keeps the
 *   bottom edge. Used when it gives a bigger board (the 29 board is nearly square).
 */
export type Arrangement = 'long' | 'short';

export interface ScreenLayout {
  arrangement: Arrangement;
  /** Size multiplier for the controls. */
  size: number;
  geo: BoardGeometry;
  /** Player indexes per screen edge. */
  regions: { top: number[]; bottom: number[]; left: number[]; right: number[] };
}

/** Control cluster footprints at size 1, in points. */
export const CLUSTER = {
  row: { w: 308, h: 66 },
  /** The all-players score card shown at every seat. */
  scoreboard: { w: 64 },
  tools: { long: 92, short: 44 },
  gap: 10,
};

const cache = new Map<string, BoardGeometry>();
function boardFor(style: BoardStyle, players: number, aspect: number) {
  const key = `${style}:${players}:${Math.round(aspect * 8) / 8}`;
  let g = cache.get(key);
  if (!g) {
    g = createBoard(style, players, aspect, true);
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
}

function candidates(W: number, H: number, n: number, s: number): Candidate[] {
  const { row, scoreboard, tools, gap } = CLUSTER;
  const card = scoreboard.w * s + gap; // every seat also shows the score card
  const rowW = (count: number, withTools: boolean) =>
    count * row.w * s + card + (withTools ? tools.long * s : 0) + (count + (withTools ? 1 : 0) - 1) * gap;
  const strip = row.h * s + gap;
  const seatLength = row.w * s + card;
  const none: number[] = [];
  const across = n === 3 ? [1, 2] : [1];

  const long: Candidate = {
    arrangement: 'long',
    regions: { top: across, bottom: [0], left: none, right: none },
    w: W,
    h: H - 2 * strip,
    fits: rowW(across.length, false) <= W && rowW(1, true) <= W,
  };
  const short: Candidate =
    n === 2
      ? {
          // Undo and settings sit beside player 1's seat.
          arrangement: 'short',
          regions: { top: none, bottom: none, left: [0], right: [1] },
          w: W - 2 * strip,
          h: H,
          // Seat, then undo and settings stacked under it, with breathing room.
          fits: seatLength + 2 * tools.short * s + 3 * gap <= H,
        }
      : {
          // Player 1 is centred on the bottom edge, between the score card and the tools.
          arrangement: 'short',
          regions: { top: none, bottom: [0], left: [1], right: [2] },
          w: W - 2 * strip,
          h: H - strip,
          fits: row.w * s + 2 * Math.max(card, tools.long * s + gap) <= W && seatLength <= H - strip,
        };
  return [long, short];
}

/** Picks where the controls go so the board is as large as possible. */
export function computeLayout(W: number, H: number, players: number, style: BoardStyle): ScreenLayout {
  const s0 = Math.max(0.8, Math.min(1.35, Math.min(W, H) / 380));
  // Try a few control sizes: slightly smaller buttons are worth it if the board gets much bigger.
  let best: { c: Candidate; geo: BoardGeometry; score: number; s: number } | null = null;
  for (const f of [1, 0.9, 0.8, 0.7, 0.6]) {
    const s = s0 * f;
    if (s < 0.62) continue; // keep buttons comfortably tappable
    for (const c of candidates(W, H, players, s)) {
      if (!c.fits || c.w <= 0 || c.h <= 0) continue;
      const geo = boardFor(style, players, c.w / c.h);
      const score = fitScale(geo, c.w, c.h) * Math.sqrt(f);
      // Earlier candidates win near-ties: long edges keep the board the right way up.
      if (!best || score > best.score * 1.03) best = { c, geo, score, s };
    }
  }
  if (best) return { arrangement: best.c.arrangement, size: best.s, geo: best.geo, regions: best.c.regions };
  // Very small screens: long edges with the smallest controls.
  const s = Math.max(0.6, s0 * 0.6);
  const c = candidates(W, H, players, s)[0];
  return { arrangement: c.arrangement, size: s, geo: boardFor(style, players, c.w / Math.max(1, c.h)), regions: c.regions };
}
