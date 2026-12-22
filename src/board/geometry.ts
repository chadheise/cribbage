/**
 * Board geometry. Every layout is described as a centre line (a dense polyline) plus the
 * arc-length position of each of the 120 track holes along it. Player lanes run parallel
 * to the centre line. All values are in "board units" where 1 unit = spacing between
 * neighbouring holes; the renderer scales the board to fit the screen.
 */

export type Pt = { x: number; y: number };
export type BoardStyle = 'spiral' | 'serpentine' | 'twentynine' | 'classic';

export const BOARD_STYLES: { value: BoardStyle; label: string; twoPlayerOnly?: boolean }[] = [
  { value: 'spiral', label: 'Spiral' },
  { value: 'serpentine', label: 'Street' },
  { value: 'twentynine', label: '29' },
  { value: 'classic', label: 'Classic', twoPlayerOnly: true },
];

/** The boards on offer for a number of players. The classic board has room for two. */
export const boardStylesFor = (players: number) => BOARD_STYLES.filter((b) => players === 2 || !b.twoPlayerOnly);

/** The board to use: one that holds only two players gives way to the spiral. */
export const boardStyleFor = (style: BoardStyle, players: number): BoardStyle =>
  boardStylesFor(players).some((b) => b.value === style) ? style : 'spiral';

const TRACK_HOLES = 120;
const GROUP = 5;
const GROUP_GAP = 1.7; // spacing between the last hole of a group and the first of the next
/** Extra space between groups of five, beyond the normal hole spacing. */
const GAP_EXTRA = GROUP_GAP - 1;
/** Closest that holes sit on the inside lane of a curve, so neighbouring pegs don't touch. */
const MIN_SPACING = 0.95;
const LANE_SPACING = 1.25;
const STEP = 0.2; // sampling step for curves
export const HOLE_RADIUS = 0.3;
export const PEG_RADIUS = 0.46;
/** Outline drawn around the track band, as extra stroke width. */
export const TRACK_EDGE = 0.35;
/** Radius of the game hole's own pad, which stands apart from the track. */
export const FINISH_RADIUS = 0.95;
/** How far skunk lines stick out past the track on either side. */
const SKUNK_OVERHANG = 0.35;
const FINISH_GAP = 0.7; // clear space between the track's rounded tip and the game hole pad

export interface BoardGeometry {
  style: BoardStyle;
  playerCount: number;
  width: number;
  height: number;
  /** Width of the painted track band (stroke width of each of `trackPaths`). */
  bandWidth: number;
  /** Centre line of each stretch of track, for painting the band. */
  trackPaths: Pt[][];
  /** A board drawn as a rectangle with rounded corners instead, as the classic board is. */
  trackRect?: TrackRect;
  /**
   * Times round the track to 121. The classic board's 60-hole tracks are pegged twice, so the
   * second lap uses the first lap's holes again.
   */
  laps: 1 | 2;
  /** holes[player][pos] for pos 1..120 (index 0 is the front start hole). */
  holes: Pt[][];
  /** startHoles[player] = [front start hole, back start hole]. */
  startHoles: [Pt, Pt][];
  finish: Pt;
  /** Lane polyline from the front start hole round one lap, then to the finish, for the progress fill. */
  lanePaths: Pt[][];
  /** Fraction (0..1) along lanePaths[player] of each position 0..121. On two laps it starts again at 61. */
  laneProgress: number[][];
  /**
   * Skunk lines across the track: the double line at 60|61, then the single at 90|91. On the
   * classic board they cross the whole board at its two ends.
   */
  skunkLines: [Pt, Pt][];
}

export interface TrackRect {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Corner radius. */
  r: number;
}

interface Layout {
  center: Pt[];
  /** Hole positions along the centre line, as arc lengths. */
  holeS: number[];
  startS: [number, number];
}

// ---------- small vector helpers ----------
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
const len = (a: Pt) => Math.hypot(a.x, a.y);
const norm = (a: Pt): Pt => {
  const l = len(a) || 1;
  return { x: a.x / l, y: a.y / l };
};
const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Hole spacing pattern: groups of five with a wider gap between groups. */
function holeOffsets(count: number): number[] {
  const out: number[] = [0];
  for (let i = 1; i < count; i++) out.push(out[i - 1] + (i % GROUP === 0 ? GROUP_GAP : 1));
  return out;
}

class PathBuilder {
  pts: Pt[] = [];
  private push(p: Pt) {
    const last = this.pts[this.pts.length - 1];
    if (!last || len(sub(p, last)) > 1e-6) this.pts.push(p);
  }
  moveTo(p: Pt) {
    this.push(p);
    return this;
  }
  lineTo(p: Pt) {
    const from = this.pts[this.pts.length - 1];
    const n = Math.max(1, Math.ceil(len(sub(p, from)) / STEP));
    for (let i = 1; i <= n; i++) this.push(lerp(from, p, i / n));
    return this;
  }
  /** Arc around `c` from angle a0 to a1 (radians, y axis pointing down). */
  arc(c: Pt, r: number, a0: number, a1: number) {
    const n = Math.max(2, Math.ceil((Math.abs(a1 - a0) * r) / STEP));
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      this.push({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) });
    }
    return this;
  }
  /** Straight segments through `points` with rounded corners of radius `r`. */
  filleted(points: Pt[], r: number) {
    this.lineTo(points[0]);
    for (let i = 1; i < points.length - 1; i++) {
      const a = points[i - 1];
      const b = points[i];
      const c = points[i + 1];
      const d1 = norm(sub(b, a));
      const d2 = norm(sub(c, b));
      const cos = Math.max(-1, Math.min(1, d1.x * d2.x + d1.y * d2.y));
      const turn = Math.acos(cos);
      if (turn < 1e-3) {
        this.lineTo(b);
        continue;
      }
      const t = r * Math.tan(turn / 2);
      const p1 = sub(b, mul(d1, t));
      const cross = d1.x * d2.y - d1.y * d2.x;
      const inward = cross > 0 ? { x: -d1.y, y: d1.x } : { x: d1.y, y: -d1.x };
      const center = add(p1, mul(inward, r));
      const a0 = Math.atan2(p1.y - center.y, p1.x - center.x);
      this.lineTo(p1);
      this.arc(center, r, a0, a0 + (cross > 0 ? turn : -turn));
    }
    this.lineTo(points[points.length - 1]);
    return this;
  }
}

class Polyline {
  readonly s: number[];
  constructor(readonly pts: Pt[]) {
    this.s = [0];
    for (let i = 1; i < pts.length; i++) this.s.push(this.s[i - 1] + len(sub(pts[i], pts[i - 1])));
  }
  get length() {
    return this.s[this.s.length - 1];
  }
  private segment(s: number) {
    let lo = 0;
    let hi = this.s.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.s[mid] <= s) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  /** Point and unit normal at arc length s; extrapolates along the end tangents. */
  at(s: number): { p: Pt; n: Pt } {
    const last = this.pts.length - 1;
    let i = s <= 0 ? 0 : s >= this.length ? last - 1 : this.segment(s);
    i = Math.min(i, last - 1);
    const a = this.pts[i];
    const b = this.pts[i + 1];
    const d = norm(sub(b, a));
    // Smooth normals by averaging neighbouring segment directions.
    const prev = i > 0 ? norm(sub(a, this.pts[i - 1])) : d;
    const next = i + 2 <= last ? norm(sub(this.pts[i + 2], b)) : d;
    const t = (s - this.s[i]) / (this.s[i + 1] - this.s[i] || 1);
    const dir = norm(lerp(add(prev, d), add(d, next), Math.max(0, Math.min(1, t))));
    const p = add(a, mul(d, s - this.s[i]));
    return { p, n: { x: -dir.y, y: dir.x } };
  }
}

// ---------- layouts ----------

/** Half the width of the painted track band. */
const halfBand = (players: number) => ((players - 1) / 2) * LANE_SPACING + 0.75;
/** Distance from the end of the track's centre line to the game hole, past the rounded tip. */
const finishOffset = (players: number) => halfBand(players) + TRACK_EDGE / 2 + FINISH_GAP + FINISH_RADIUS;

/** Distance from the centre line to the outermost lanes. */
const maxLaneOffset = (players: number) => ((players - 1) / 2) * LANE_SPACING;

/**
 * Spaces whole groups of five evenly round an arc. The step is as close to the straights'
 * as the inside lane allows, and the gaps between groups match. `overlap` is how far the
 * gap at each end carries on into the neighbouring straight.
 */
function arcGroups(radius: number, groups: number, players: number) {
  const length = Math.PI * radius;
  const steps = groups * (GROUP - 1);
  const gaps = groups + 1; // including the ones shared with the straights
  const tightest = (MIN_SPACING * radius) / (radius - maxLaneOffset(players));
  // Roomy arcs open the spacing up a little, so the holes still fill them.
  const step = Math.max(tightest, (length - gaps * GAP_EXTRA) / (steps + gaps));
  const gap = step + GAP_EXTRA;
  const overlap = (steps * step + gaps * gap - length) / 2;
  const at: number[] = [];
  let s = gap - overlap;
  for (let i = 0; i < groups * GROUP; i++) {
    if (i > 0) s += i % GROUP === 0 ? gap : step;
    at.push(s);
  }
  return { length, overlap, at };
}

/**
 * The classic elongated spiral: up one side, over the top, down the other side, a U-turn
 * at the bottom, then up the middle to the game hole. As on a wooden board, each stretch
 * holds whole groups of five: 35 holes on each straight, 10 over the top and 5 round the
 * U-turn. Built upright; rotated to lie lengthwise when the screen is wider than it is tall.
 */
function spiralLayout(players: number): Layout {
  const band = (players - 1) * LANE_SPACING + 1.5;
  const pitch = players * LANE_SPACING + 1.4; // spacing between neighbouring columns
  const rb = Math.max(pitch / 2, band / 2 + 0.5); // radius of the bottom U-turn
  const x2 = pitch; // middle column
  const x4 = x2 + 2 * rb; // right column
  const R = x4 / 2; // radius of the top arc
  const top = arcGroups(R, 2, players);
  const turn = arcGroups(rb, 1, players);
  const arcAtX2 = -Math.sqrt(Math.max(0, R * R - (x2 - R) ** 2));

  const straight = holeOffsets(35);
  const straightLen = straight[straight.length - 1];
  // The middle column stops short of the top arc, leaving room for the game hole between
  // them. The outer columns stretch very slightly to make up the difference.
  const midTop = arcAtX2 + 2 * finishOffset(players) + 0.6;
  const outerLen = Math.max(straightLen, midTop + 0.6 + straightLen - top.overlap);
  const outer = straight.map((o) => (o * outerLen) / straightLen);

  const L = top.overlap + outerLen + turn.overlap; // the right column, between the arcs
  const lead = 3.6; // room for the start holes
  const left = lead + outerLen + top.overlap;
  const holeS = [
    ...outer.map((o) => lead + o),
    ...top.at.map((s) => left + s),
    ...outer.map((o) => left + top.length + top.overlap + o),
    ...turn.at.map((s) => left + top.length + L + s),
    ...straight.map((o) => left + top.length + L + turn.length + turn.overlap + o),
  ];
  const last = L - turn.overlap - straightLen;
  const center = new PathBuilder()
    .moveTo({ x: 0, y: left })
    .lineTo({ x: 0, y: 0 })
    .arc({ x: R, y: 0 }, R, Math.PI, 2 * Math.PI)
    .lineTo({ x: x4, y: L })
    .arc({ x: (x2 + x4) / 2, y: L }, rb, 0, Math.PI)
    .lineTo({ x: x2, y: last - 0.7 }).pts;
  return { center, holeS, startS: [lead - 1.5, lead - 2.9] };
}

/** Classic "street" board: straight rows joined by U-turns; holes only on the straights. */
function serpentineLayout(players: number, rows: number): Layout {
  const perRow = TRACK_HOLES / rows;
  const rowOffsets = holeOffsets(perRow);
  const rowLen = rowOffsets[rowOffsets.length - 1];
  const margin = 0.9;
  const pitch = players * LANE_SPACING + 1.6;
  const turnR = pitch / 2;
  const b = new PathBuilder();
  const holeS: number[] = [];
  let s = 0;
  const xL = 0;
  const xR = rowLen + 2 * margin;
  for (let r = 0; r < rows; r++) {
    const y = r * pitch;
    const ltr = r % 2 === 0;
    if (r === 0) b.moveTo({ x: xL, y });
    b.lineTo({ x: ltr ? xR : xL, y });
    for (const o of rowOffsets) holeS.push(s + margin + o);
    s += xR - xL;
    if (r < rows - 1) {
      const c = { x: ltr ? xR : xL, y: y + turnR };
      if (ltr) b.arc(c, turnR, -Math.PI / 2, Math.PI / 2);
      else b.arc(c, turnR, -Math.PI / 2, -Math.PI * 1.5);
      s += Math.PI * turnR;
    }
  }
  const center = b.pts;
  return {
    center,
    holeS,
    startS: [margin - 1.7, margin - 2.8],
  };
}

/** Smooth curve through `points` (centripetal Catmull-Rom). */
function smoothCurve(points: Pt[]): Pt[] {
  const P = [sub(mul(points[0], 2), points[1]), ...points, sub(mul(points[points.length - 1], 2), points[points.length - 2])];
  const out: Pt[] = [];
  const tj = (ti: number, a: Pt, b: Pt) => ti + Math.sqrt(len(sub(b, a))) || ti + 1e-4;
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const t0 = 0;
    const t1 = tj(t0, p0, p1);
    const t2 = tj(t1, p1, p2);
    const t3 = tj(t2, p2, p3);
    const n = Math.max(4, Math.ceil(len(sub(p2, p1)) / 0.15));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const t = t1 + ((t2 - t1) * k) / n;
      const A1 = add(mul(p0, (t1 - t) / (t1 - t0)), mul(p1, (t - t0) / (t1 - t0)));
      const A2 = add(mul(p1, (t2 - t) / (t2 - t1)), mul(p2, (t - t1) / (t2 - t1)));
      const A3 = add(mul(p2, (t3 - t) / (t3 - t2)), mul(p3, (t - t2) / (t3 - t2)));
      const B1 = add(mul(A1, (t2 - t) / (t2 - t0)), mul(A2, (t - t0) / (t2 - t0)));
      const B2 = add(mul(A2, (t3 - t) / (t3 - t1)), mul(A3, (t - t1) / (t3 - t1)));
      out.push(add(mul(B1, (t2 - t) / (t2 - t1)), mul(B2, (t - t1) / (t2 - t1))));
    }
  }
  return out;
}

// Centre line of the "29" track, traced from a classic 29 board (design units).
const TWENTY_NINE: [number, number][] = [
  [8, 31], [7, 19], [13, 9], [24, 4], [35, 6], [42, 14], [42, 25], [37, 34],
  [29, 42], [21, 49], [14, 55], [8, 62], [5, 70], [9, 77], [18, 79], [28, 76],
  [38, 73], [50, 74], [62, 74], [74, 71], [84, 65], [91, 55], [94, 44], [95, 32],
  [94, 20], [89, 10], [82, 5],
  [72, 4], [63, 7], [57, 14], [55, 24], [56, 34], [61, 42], [69, 46], [77, 44],
];

/**
 * A track shaped like the numerals "29" (the best cribbage hand): a looping 2 that curls
 * at its foot like a cursive 2, its tail sweeping up into the 9's stem, round the bowl
 * and into the game hole.
 */
function twentyNineLayout(players: number): Layout {
  const design = smoothCurve(TWENTY_NINE.map(([x, y]) => ({ x, y })));
  const scaled = (k: number) => new Polyline(design.map((p) => mul(p, k)));
  const room = 0.7; // past the last hole
  // Find the smallest track with room for every hole: the bigger it is, the gentler its bends.
  const base = new Polyline(design).length;
  let lo = 130 / base;
  let hi = 260 / base;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    const line = scaled(mid);
    if (spacedAlong(line, players).at(-1)! + room <= line.length) hi = mid;
    else lo = mid;
  }
  const line = scaled(hi);
  return { center: line.pts, holeS: spacedAlong(line, players), startS: [-0.9, -2.3] };
}

/**
 * Places the holes along a curvy line. Spacing is even within each group of five, opened up
 * just enough on bends to keep the inside lane clear, and changes gradually between groups.
 */
function spacedAlong(line: Polyline, players: number): number[] {
  const off = maxLaneOffset(players);
  const GROUPS = TRACK_HOLES / GROUP;
  const FIRST = 0.6;
  const clear = (s: number, step: number) => {
    let a = line.at(s);
    for (let i = 1; i < GROUP; i++) {
      const b = line.at(s + i * step);
      for (const o of [off, -off]) {
        if (len(sub(add(a.p, mul(a.n, o)), add(b.p, mul(b.n, o)))) < MIN_SPACING) return false;
      }
      a = b;
    }
    return true;
  };
  const MAX_STEP = 2.4;
  const MAX_CHANGE = 0.15; // in step, from one group to the next
  let steps: number[] = Array(GROUPS).fill(1);
  const starts = () => {
    const out = [FIRST];
    for (let g = 1; g < GROUPS; g++) {
      out.push(out[g - 1] + (GROUP - 1) * steps[g - 1] + (steps[g - 1] + steps[g]) / 2 + GAP_EXTRA);
    }
    return out;
  };
  // Widening one group shifts the ones after it, so repeat until they're all clear. Steps
  // only ever grow, which makes sure this settles.
  for (let pass = 0; pass < 20; pass++) {
    const at = starts();
    if (steps.every((step, g) => clear(at[g], step))) break;
    steps = steps.map((step, g) => {
      if (clear(at[g], step)) return step;
      let lo = step;
      let hi = MAX_STEP;
      for (let i = 0; i < 6; i++) {
        const mid = (lo + hi) / 2;
        if (clear(at[g], mid)) hi = mid;
        else lo = mid;
      }
      return hi;
    });
    for (let g = 1; g < GROUPS; g++) steps[g] = Math.max(steps[g], steps[g - 1] - MAX_CHANGE);
    for (let g = GROUPS - 2; g >= 0; g--) steps[g] = Math.max(steps[g], steps[g + 1] - MAX_CHANGE);
  }
  return starts().flatMap((s, g) => Array.from({ length: GROUP }, (_, i) => s + i * steps[g]));
}

// ---------- assembly ----------

function build(style: BoardStyle, playerCount: number, layout: Layout): BoardGeometry {
  const line = new Polyline(layout.center);
  const laneOffset = (p: number) => ((playerCount - 1) / 2 - p) * LANE_SPACING;
  const at = (s: number, p: number) => {
    const { p: pt, n } = line.at(s);
    return add(pt, mul(n, laneOffset(p)));
  };

  const holes: Pt[][] = [];
  const startHoles: [Pt, Pt][] = [];
  const lanePaths: Pt[][] = [];
  const laneProgress: number[][] = [];
  const lastS = layout.holeS[layout.holeS.length - 1];
  const trackPath = [line.at(layout.startS[1] - 0.6).p, ...layout.center.filter((_, i) => line.s[i] <= lastS + 0.6)];

  // The game hole stands on its own, straight ahead of the track's rounded tip.
  const tip = trackPath[trackPath.length - 1];
  const finish = add(tip, mul(norm(sub(tip, trackPath[trackPath.length - 4])), finishOffset(playerCount)));

  for (let p = 0; p < playerCount; p++) {
    const start: [Pt, Pt] = [at(layout.startS[0], p), at(layout.startS[1], p)];
    startHoles.push(start);
    holes.push([start[0], ...layout.holeS.map((s) => at(s, p))]);

    // Lane polyline from the front start hole to the last hole, then to the finish.
    const sVals = [layout.startS[0]];
    for (let i = 0; i < line.s.length; i++) if (line.s[i] > layout.startS[0] && line.s[i] < lastS) sVals.push(line.s[i]);
    sVals.push(lastS);
    const pts = sVals.map((s) => at(s, p));
    pts.push(finish);
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + len(sub(pts[i], pts[i - 1])));
    const total = cum[cum.length - 1];
    const lenAtS = (s: number) => {
      let i = 0;
      while (i < sVals.length - 2 && sVals[i + 1] < s) i++;
      const t = (s - sVals[i]) / (sVals[i + 1] - sVals[i] || 1);
      return cum[i] + (cum[i + 1] - cum[i]) * Math.max(0, Math.min(1, t));
    };
    lanePaths.push(pts);
    laneProgress.push([0, ...layout.holeS.map((s) => lenAtS(s) / total), 1]);
  }

  const half = halfBand(playerCount);
  const skunkLines = [60, 90].map((h): [Pt, Pt] => {
    const s = (layout.holeS[h - 1] + layout.holeS[h]) / 2;
    const { p, n } = line.at(s);
    const reach = half + SKUNK_OVERHANG;
    return [add(p, mul(n, reach)), sub(p, mul(n, reach))];
  });

  // Normalise so the board's bounding box starts at (0, 0) with a margin.
  const all = [...trackPath, finish, ...holes.flat(), ...startHoles.flat()];
  const pad = half + 0.6;
  const minX = Math.min(...all.map((q) => q.x)) - pad;
  const minY = Math.min(...all.map((q) => q.y)) - pad;
  const maxX = Math.max(...all.map((q) => q.x)) + pad;
  const maxY = Math.max(...all.map((q) => q.y)) + pad;
  const shift = (q: Pt): Pt => ({ x: q.x - minX, y: q.y - minY });

  return {
    style,
    playerCount,
    width: maxX - minX,
    height: maxY - minY,
    bandWidth: 2 * half,
    trackPaths: [trackPath.map(shift)],
    laps: 1,
    holes: holes.map((h) => h.map(shift)),
    startHoles: startHoles.map(([a, b]) => [shift(a), shift(b)]),
    finish: shift(finish),
    lanePaths: lanePaths.map((l) => l.map(shift)),
    laneProgress,
    skunkLines: skunkLines.map(([a, b]) => [shift(a), shift(b)]),
  };
}

/**
 * The classic two-player board: four straight rows of 30, two for each player. Each player
 * pegs along the outside row of their own track, which is on their side of the board, and
 * back along the inside row: 60 holes, twice round to 121. Both start at the same end, where
 * the game hole sits between the tracks. Built lying lengthwise, with player 1's track at
 * the bottom, nearest their controls.
 */
function classicBoard(): BoardGeometry {
  const players = 2;
  const ROW = TRACK_HOLES / 4;
  const rowX = holeOffsets(ROW);
  const end = rowX[ROW - 1];
  const lane = LANE_SPACING / 2; // each row's distance from its track's centre line
  // The two tracks share one board, a little further apart than their own rows.
  const between = 2 * LANE_SPACING + 0.35; // from one track's centre line to the other's
  const half = between / 2 + lane + 0.75;
  const middle = between / 2;
  const centreY = (player: number) => (player === 0 ? between : 0);
  // The outside row is the one nearer the player's own edge of the board.
  const rowY = (player: number, outside: boolean) => centreY(player) + (outside === (player === 0) ? lane : -lane);
  const LINE = 1.2; // skunk lines stand this far beyond the end holes
  const startX = -2 * LINE;
  // A rectangle with rounded corners, with the skunk lines clear of its corners.
  const CORNER = 1.1;
  const left = startX - 1.2;
  const right = end + LINE + 1.4;

  // Out along the outside row, back along the inside one.
  const lapHole = (player: number, i: number): Pt =>
    i <= ROW ? { x: rowX[i - 1], y: rowY(player, true) } : { x: rowX[2 * ROW - i], y: rowY(player, false) };

  // Straight out from the board's start end, between the two tracks.
  const finish = { x: left - (TRACK_EDGE / 2 + FINISH_GAP + FINISH_RADIUS), y: middle };

  const holes: Pt[][] = [];
  const startHoles: [Pt, Pt][] = [];
  const lanePaths: Pt[][] = [];
  const laneProgress: number[][] = [];
  const rect: TrackRect = { x: left, y: middle - half, width: right - left, height: 2 * half, r: CORNER };
  // Across the whole board: the double line at the start end, the single at the far end.
  const reach = half + SKUNK_OVERHANG;
  const skunkLines: [Pt, Pt][] = [-LINE, end + LINE].map((x) => [
    { x, y: middle - reach },
    { x, y: middle + reach },
  ]);
  for (let p = 0; p < players; p++) {
    const lap = Array.from({ length: 2 * ROW }, (_, i) => lapHole(p, i + 1));
    holes.push([{ x: startX, y: rowY(p, true) }, ...lap, ...lap]);
    startHoles.push([
      { x: startX, y: rowY(p, true) },
      { x: startX, y: rowY(p, false) },
    ]);

    // The lane turns round at the far end, inside the track's rounded tip.
    const out = rowY(p, true);
    const back = rowY(p, false);
    const turn = { x: end, y: (out + back) / 2 };
    const from = Math.atan2(out - turn.y, 0);
    const lanePts = new PathBuilder()
      .moveTo({ x: startX, y: out })
      .lineTo({ x: end, y: out })
      // Round the far side, through angle 0.
      .arc(turn, lane, from, from + (back > out ? Math.PI : -Math.PI))
      .lineTo({ x: rowX[0], y: back }).pts;
    // Only the last point leads to the game hole, so the lane's tint can leave it off.
    lanePaths.push([...lanePts, finish]);
    const turnLength = Math.PI * lane;
    const along = (i: number) => (i <= ROW ? rowX[i - 1] - startX : end - startX + turnLength + (end - rowX[2 * ROW - i]));
    const lapLength = along(2 * ROW);
    const total = lapLength + len(sub(finish, { x: rowX[0], y: back }));
    const lapProgress = Array.from({ length: 2 * ROW }, (_, i) => along(i + 1) / total);
    laneProgress.push([0, ...lapProgress, ...lapProgress, 1]);

  }

  const all = [
    { x: left, y: rect.y },
    { x: right, y: rect.y + rect.height },
    // The game hole's whole pad, which stands out past the board.
    { x: finish.x - FINISH_RADIUS, y: finish.y },
    ...holes.flat(),
  ];
  const pad = 0.6 + TRACK_EDGE / 2;
  const minX = Math.min(...all.map((q) => q.x)) - pad;
  const minY = Math.min(...all.map((q) => q.y)) - pad;
  const maxX = Math.max(...all.map((q) => q.x)) + pad;
  const maxY = Math.max(...all.map((q) => q.y)) + pad;
  const shift = (q: Pt): Pt => ({ x: q.x - minX, y: q.y - minY });
  return {
    style: 'classic',
    playerCount: players,
    width: maxX - minX,
    height: maxY - minY,
    bandWidth: 2 * half,
    trackPaths: [],
    trackRect: { ...rect, ...shift(rect) },
    laps: 2,
    holes: holes.map((h) => h.map(shift)),
    startHoles: startHoles.map(([a, b]) => [shift(a), shift(b)]),
    finish: shift(finish),
    lanePaths: lanePaths.map((l) => l.map(shift)),
    laneProgress,
    skunkLines: skunkLines.map(([a, b]) => [shift(a), shift(b)]),
  };
}

/** How large the board would be drawn in a box of the given size. */
export function fitScale(g: BoardGeometry, boxW: number, boxH: number) {
  return Math.min(boxW / g.width, boxH / g.height);
}

/** Turns the board a quarter turn clockwise. */
export function rotateBoard(g: BoardGeometry): BoardGeometry {
  const r = (p: Pt): Pt => ({ x: g.height - p.y, y: p.x });
  return {
    ...g,
    width: g.height,
    height: g.width,
    trackPaths: g.trackPaths.map((t) => t.map(r)),
    trackRect: g.trackRect && {
      ...g.trackRect,
      x: g.height - g.trackRect.y - g.trackRect.height,
      y: g.trackRect.x,
      width: g.trackRect.height,
      height: g.trackRect.width,
    },
    holes: g.holes.map((h) => h.map(r)),
    startHoles: g.startHoles.map(([a, b]) => [r(a), r(b)]),
    finish: r(g.finish),
    lanePaths: g.lanePaths.map((l) => l.map(r)),
    skunkLines: g.skunkLines.map(([a, b]) => [r(a), r(b)]),
  };
}

/**
 * Builds the board for a style and player count, shaped for a space with the given
 * aspect ratio (width / height): the spiral lies lengthwise along the longer side and the
 * street layout picks the row count that draws the largest board. The 29 stays upright
 * unless `anyWayUp` (a phone lying flat on a table has no "up"). The classic board always lies
 * lengthwise, between its two players, and with three players the spiral stands in for it.
 */
export function createBoard(style: BoardStyle, playerCount: number, aspect = 1, anyWayUp = false): BoardGeometry {
  style = boardStyleFor(style, playerCount);
  if (style === 'classic') return classicBoard();
  if (style === 'twentynine') {
    const g = build(style, playerCount, twentyNineLayout(playerCount));
    return anyWayUp && aspect < 1 ? rotateBoard(g) : g;
  }
  if (style === 'spiral') {
    const g = build(style, playerCount, spiralLayout(playerCount));
    return aspect > 1 ? rotateBoard(g) : g;
  }
  let best: BoardGeometry | null = null;
  for (const rows of [4, 6, 8]) {
    const g = build(style, playerCount, serpentineLayout(playerCount, rows));
    if (!best || fitScale(g, aspect, 1) > fitScale(best, aspect, 1)) best = g;
  }
  return best!;
}

/** Location of a peg at a (possibly fractional, while animating) position. */
export function pegPoint(g: BoardGeometry, player: number, pos: number, peg: 'front' | 'back'): Pt {
  const holes = g.holes[player];
  const pointAt = (i: number): Pt => {
    if (i <= 0) return peg === 'back' ? g.startHoles[player][1] : g.startHoles[player][0];
    if (i >= 121) return g.finish;
    return holes[i];
  };
  const i = Math.floor(pos);
  const t = pos - i;
  if (t === 0) return pointAt(i);
  return lerp(pointAt(i), pointAt(i + 1), t);
}

/**
 * Nearest position (0..121) on a player's lane to a point, and its distance. Where one hole
 * stands for two positions, as on the classic board's second lap, it's the one nearer `near`.
 */
export function nearestPosition(g: BoardGeometry, player: number, q: Pt, peg: 'front' | 'back', near = 0) {
  let best = 0;
  let bestD = Infinity;
  for (let pos = 0; pos <= 121; pos++) {
    const p = pegPoint(g, player, pos, peg);
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    const same = Math.abs(d - bestD) < 1e-6;
    if (d < bestD - 1e-6 || (same && Math.abs(pos - near) < Math.abs(best - near))) {
      bestD = Math.min(d, bestD);
      best = pos;
    }
  }
  return { pos: best, distance: bestD };
}
