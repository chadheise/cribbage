/**
 * Board geometry. Every layout is described as a centre line (a dense polyline) plus the
 * arc-length position of each of the 120 track holes along it. Player lanes run parallel
 * to the centre line. All values are in "board units" where 1 unit = spacing between
 * neighbouring holes; the renderer scales the board to fit the screen.
 */

export type Pt = { x: number; y: number };
export type BoardStyle = 'spiral' | 'serpentine' | 'twentynine';

export const BOARD_STYLES: { value: BoardStyle; label: string }[] = [
  { value: 'spiral', label: 'Spiral' },
  { value: 'serpentine', label: 'Street' },
  { value: 'twentynine', label: '29' },
];

const TRACK_HOLES = 120;
const GROUP = 5;
const GROUP_GAP = 1.7; // spacing between the last hole of a group and the first of the next
const LANE_SPACING = 1.25;
const STEP = 0.2; // sampling step for curves
export const HOLE_RADIUS = 0.3;
export const PEG_RADIUS = 0.46;

export interface BoardGeometry {
  style: BoardStyle;
  playerCount: number;
  width: number;
  height: number;
  /** Width of the painted track band (stroke width of `trackPath`). */
  bandWidth: number;
  /** Centre line of the track, for painting the band. */
  trackPath: Pt[];
  /** holes[player][pos] for pos 1..120 (index 0 is the front start hole). */
  holes: Pt[][];
  /** startHoles[player] = [front start hole, back start hole]. */
  startHoles: [Pt, Pt][];
  finish: Pt;
  /** Lane polyline from the front start hole to the finish, for the progress fill. */
  lanePaths: Pt[][];
  /** Fraction (0..1) along lanePaths[player] of each position 0..121. */
  laneProgress: number[][];
  /** Lines across the track at 60|61 and 90|91. */
  skunkLines: [Pt, Pt][];
}

interface Layout {
  center: Pt[];
  /** Hole positions along the centre line: arc lengths, or curve-compensated lengths (see laneMetric). */
  holeS: number[];
  compensated?: boolean;
  startS: [number, number];
  finish: Pt;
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
  /**
   * Cumulative length measured along the innermost lane on curves. Spacing holes evenly in
   * this metric keeps inner-lane holes from bunching up on tight bends.
   */
  laneMetric(maxOffset: number): number[] {
    const m = [0];
    const pts = this.pts;
    for (let i = 1; i < pts.length; i++) {
      const ds = this.s[i] - this.s[i - 1];
      let k = 0;
      if (i >= 2 && i < pts.length - 1) {
        const a = norm(sub(pts[i - 1], pts[i - 2]));
        const b = norm(sub(pts[i + 1], pts[i]));
        const turn = Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y)));
        k = turn / (this.s[i + 1] - this.s[i - 2] || 1) * 1.5;
      }
      m.push(m[i - 1] + ds * Math.max(0.3, 1 - k * maxOffset));
    }
    return m;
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

const maxLaneOffset = (players: number) => ((players - 1) / 2) * LANE_SPACING + HOLE_RADIUS;

function spiralLayout(players: number): Layout {
  const offsets = holeOffsets(TRACK_HOLES);
  const needed = offsets[offsets.length - 1] + 1.2;
  const pitch = players * LANE_SPACING + 1.4;
  const rIn = Math.max(pitch * 1.15, 5);
  const theta0 = -Math.PI / 2 - 0.9; // start upper-left, wind clockwise inward
  const make = (rOut: number) => {
    const pts: Pt[] = [];
    for (let theta = 0; ; ) {
      const r = rOut - (pitch * theta) / (2 * Math.PI);
      if (r < rIn) break;
      pts.push({ x: r * Math.cos(theta0 + theta), y: r * Math.sin(theta0 + theta) });
      theta += STEP / r;
    }
    return pts;
  };
  // Grow the spiral until the curve-compensated length fits all the holes.
  let target = needed;
  let pts: Pt[] = [];
  for (let iter = 0; iter < 6; iter++) {
    const rOut = Math.sqrt((target * pitch) / Math.PI + rIn * rIn);
    pts = make(rOut);
    const line = new Polyline(pts);
    const m = line.laneMetric(maxLaneOffset(players));
    const metricLen = m[m.length - 1];
    if (metricLen >= needed && metricLen < needed + 0.5) break;
    target *= needed / metricLen;
    target += 0.1;
  }
  return {
    center: pts,
    holeS: offsets.map((o) => o + 0.6),
    compensated: true,
    startS: [-1.5, -2.9],
    finish: { x: 0, y: 0 },
  };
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
  const endLtr = (rows - 1) % 2 === 0;
  const lastY = (rows - 1) * pitch;
  return {
    center,
    holeS,
    startS: [margin - 1.7, margin - 2.8],
    finish: { x: endLtr ? xR + 1.0 : xL - 1.0, y: lastY },
  };
}

/** A track shaped like the numerals "29" (the best cribbage hand). */
function twentyNineLayout(players: number): Layout {
  const b = new PathBuilder();
  const deg = Math.PI / 180;
  // Design coordinates; scaled below so that the holes fit exactly.
  const twoC = { x: 3, y: 3 };
  const nineC = { x: 11.2, y: 3.2 };
  const R = 3;
  b.arc(twoC, R, 160 * deg, 385 * deg);
  const arcEnd = b.pts[b.pts.length - 1];
  b.filleted([arcEnd, { x: 0.2, y: 10 }, { x: nineC.x + R, y: 10 }, { x: nineC.x + R, y: nineC.y }], 1.1);
  b.arc(nineC, R, 0, -290 * deg);

  const offsets = holeOffsets(TRACK_HOLES);
  const needed = offsets[offsets.length - 1] + 1.2;
  let scale = needed / new Polyline(b.pts).length;
  for (let iter = 0; iter < 8; iter++) {
    const m = new Polyline(b.pts.map((p) => mul(p, scale))).laneMetric(maxLaneOffset(players));
    scale *= needed / m[m.length - 1];
  }
  scale *= 1.003;
  return {
    center: b.pts.map((p) => mul(p, scale)),
    holeS: offsets.map((o) => o + 0.6),
    compensated: true,
    startS: [-1.5, -2.9],
    finish: mul(nineC, scale),
  };
}

// ---------- assembly ----------

function metricToArc(line: Polyline, values: number[], players: number): number[] {
  const m = line.laneMetric(maxLaneOffset(players));
  let i = 0;
  return values.map((v) => {
    while (i < m.length - 2 && m[i + 1] < v) i++;
    const t = (v - m[i]) / (m[i + 1] - m[i] || 1);
    return line.s[i] + (line.s[i + 1] - line.s[i]) * Math.max(0, Math.min(1, t));
  });
}

function build(style: BoardStyle, playerCount: number, input: Layout): BoardGeometry {
  const line = new Polyline(input.center);
  const layout = input.compensated ? { ...input, holeS: metricToArc(line, input.holeS, playerCount) } : input;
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

  for (let p = 0; p < playerCount; p++) {
    const start: [Pt, Pt] = [at(layout.startS[0], p), at(layout.startS[1], p)];
    startHoles.push(start);
    holes.push([start[0], ...layout.holeS.map((s) => at(s, p))]);

    // Lane polyline from the front start hole to the last hole, then to the finish.
    const sVals = [layout.startS[0]];
    for (let i = 0; i < line.s.length; i++) if (line.s[i] > layout.startS[0] && line.s[i] < lastS) sVals.push(line.s[i]);
    sVals.push(lastS);
    const pts = sVals.map((s) => at(s, p));
    pts.push(layout.finish);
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

  const half = ((playerCount - 1) / 2) * LANE_SPACING + 0.75;
  const skunkLines = [60, 90].map((h): [Pt, Pt] => {
    const s = (layout.holeS[h - 1] + layout.holeS[h]) / 2;
    const { p, n } = line.at(s);
    return [add(p, mul(n, half)), sub(p, mul(n, half))];
  });

  const trackPath = [line.at(layout.startS[1] - 0.6).p, ...layout.center.filter((_, i) => line.s[i] <= lastS + 0.6)];

  // Normalise so the board's bounding box starts at (0, 0) with a margin.
  const all = [...trackPath, layout.finish, ...holes.flat(), ...startHoles.flat()];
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
    trackPath: trackPath.map(shift),
    holes: holes.map((h) => h.map(shift)),
    startHoles: startHoles.map(([a, b]) => [shift(a), shift(b)]),
    finish: shift(layout.finish),
    lanePaths: lanePaths.map((l) => l.map(shift)),
    laneProgress,
    skunkLines: skunkLines.map(([a, b]) => [shift(a), shift(b)]),
  };
}

/** How large the board would be drawn in a box of the given size. */
export function fitScale(g: BoardGeometry, boxW: number, boxH: number) {
  return Math.min(boxW / g.width, boxH / g.height);
}

/**
 * Builds the board for a style and player count. `aspect` (width / height of the space
 * available) lets the street layout pick the row count that draws the largest board.
 */
export function createBoard(style: BoardStyle, playerCount: number, aspect = 1): BoardGeometry {
  if (style === 'spiral') return build(style, playerCount, spiralLayout(playerCount));
  if (style === 'twentynine') return build(style, playerCount, twentyNineLayout(playerCount));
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

/** Nearest position (0..121) on a player's lane to a point, and its distance. */
export function nearestPosition(g: BoardGeometry, player: number, q: Pt, peg: 'front' | 'back') {
  let best = 0;
  let bestD = Infinity;
  for (let pos = 0; pos <= 121; pos++) {
    const p = pegPoint(g, player, pos, peg);
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    if (d < bestD) {
      bestD = d;
      best = pos;
    }
  }
  return { pos: best, distance: bestD };
}
