import { createBoard, fitScale, type BoardGeometry, type BoardStyle } from '../board/geometry';

/**
 * Where the player controls go around the board:
 * - bottom: one strip under the board
 * - topBottom: strips above and below
 * - sides: columns left and right
 * - right: one column right of the board
 * - tabletop: the phone lies flat between players. Player 1 sits at the bottom; with two
 *   players the other faces them from the top, with three the others sit at the left and
 *   right edges (their controls turned to face them).
 */
export type Arrangement = 'bottom' | 'topBottom' | 'sides' | 'right' | 'tabletop';

export interface ScreenLayout {
  arrangement: Arrangement;
  /** Size multiplier for the controls. */
  size: number;
  geo: BoardGeometry;
  /** Player indexes per region, in reading order. */
  regions: { top: number[]; bottom: number[]; left: number[]; right: number[] };
}

/** Control cluster footprints at size 1, in points. */
export const CLUSTER = {
  row: { w: 296, h: 66 },
  column: { w: 86, h: 250 },
  tools: { long: 92, short: 44 },
  gap: 10,
};

const cache = new Map<string, BoardGeometry>();
function boardFor(style: BoardStyle, players: number, aspect: number, anyWayUp: boolean) {
  const key = `${style}:${players}:${Math.round(aspect * 8) / 8}:${anyWayUp}`;
  let g = cache.get(key);
  if (!g) {
    g = createBoard(style, players, aspect, anyWayUp);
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

function candidates(W: number, H: number, n: number, s: number, tabletop: boolean): Candidate[] {
  const { row, column, tools, gap } = CLUSTER;
  const rowW = (count: number, withTools: boolean) =>
    count * row.w * s + (withTools ? tools.long * s : 0) + (count + (withTools ? 1 : 0) - 1) * gap;
  const colH = (count: number, withTools: boolean) =>
    count * column.h * s + (withTools ? tools.long * s : 0) + (count + (withTools ? 1 : 0) - 1) * gap;
  const stripH = row.h * s + gap;
  const colW = column.w * s + gap;
  const all = Array.from({ length: n }, (_, i) => i);
  const none: number[] = [];

  if (tabletop) {
    if (n === 2) {
      return [
        {
          arrangement: 'tabletop',
          regions: { top: [1], bottom: [0], left: none, right: none },
          w: W,
          h: H - 2 * stripH,
          fits: rowW(1, true) <= W,
        },
      ];
    }
    // Side players' row controls are turned a quarter turn, so they take a strip's height in width.
    return [
      {
        arrangement: 'tabletop',
        regions: { top: none, bottom: [0], left: [1], right: [2] },
        w: W - 2 * stripH,
        h: H - stripH,
        fits: rowW(1, true) <= W && row.w * s <= H - stripH,
      },
    ];
  }
  const bottomOfTwo = n === 3 ? [0, 2] : [0];
  return [
    {
      arrangement: 'bottom',
      regions: { top: none, bottom: all, left: none, right: none },
      w: W,
      h: H - stripH,
      fits: rowW(n, true) <= W,
    },
    {
      arrangement: 'topBottom',
      regions: { top: [1], bottom: bottomOfTwo, left: none, right: none },
      w: W,
      h: H - 2 * stripH,
      fits: rowW(bottomOfTwo.length, true) <= W,
    },
    {
      arrangement: 'right',
      regions: { top: none, bottom: none, left: none, right: all },
      w: W - colW,
      h: H,
      fits: colH(n, true) <= H,
    },
    {
      arrangement: 'sides',
      regions: { top: none, bottom: none, left: bottomOfTwo, right: [1] },
      w: W - 2 * colW,
      h: H,
      fits: colH(bottomOfTwo.length, false) <= H && colH(1, true) <= H,
    },
  ];
}

/** Picks the arrangement of controls that leaves room for the biggest board. */
export function computeLayout(
  W: number,
  H: number,
  players: number,
  style: BoardStyle,
  tabletop: boolean,
): ScreenLayout {
  const s0 = Math.max(0.8, Math.min(1.35, Math.min(W, H) / 380));
  // Try a few control sizes: slightly smaller buttons are worth it if the board gets much bigger.
  let best: { c: Candidate; geo: BoardGeometry; score: number; s: number } | null = null;
  for (const f of [1, 0.9, 0.8, 0.7, 0.6]) {
    const s = s0 * f;
    if (s < 0.62) continue; // keep buttons comfortably tappable
    for (const c of candidates(W, H, players, s, tabletop)) {
      if (!c.fits || c.w <= 0 || c.h <= 0) continue;
      const geo = boardFor(style, players, c.w / c.h, tabletop);
      const score = fitScale(geo, c.w, c.h) * Math.sqrt(f);
      // Earlier candidates win near-ties: they keep controls together and larger.
      if (!best || score > best.score * 1.03) best = { c, geo, score, s };
    }
  }
  if (best) return { arrangement: best.c.arrangement, size: best.s, geo: best.geo, regions: best.c.regions };
  const s = Math.max(0.6, s0 * 0.6);
  // Very small screens: fall back to strips above and below.
  const c = candidates(W, H, players, s, tabletop)[tabletop ? 0 : 1];
  return { arrangement: c.arrangement, size: s, geo: boardFor(style, players, c.w / Math.max(1, c.h), tabletop), regions: c.regions };
}
