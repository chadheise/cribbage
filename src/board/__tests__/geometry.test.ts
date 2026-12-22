import {
  BOARD_STYLES,
  boardStyleFor,
  boardStylesFor,
  createBoard,
  FINISH_RADIUS,
  HOLE_RADIUS,
  nearestPosition,
  pegPoint,
  TRACK_EDGE,
  type BoardStyle,
} from '../geometry';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** Player counts each board is offered for. */
const counts = (style: BoardStyle) => [2, 3].filter((n) => boardStylesFor(n).some((b) => b.value === style));

describe.each(BOARD_STYLES.map((s) => s.value))('%s board', (style) => {
  it.each(counts(style))('places holes for %i players without overlaps', (players) => {
    for (const aspect of [0.6, 1, 1.8]) {
      const g = createBoard(style, players, aspect);
      expect(g.holes).toHaveLength(players);
      // A second lap goes round the first lap's holes again.
      const perLap = 120 / g.laps;
      expect(g.holes.every((h) => h.length === 121)).toBe(true);
      const all = g.holes.flatMap((h, p) => h.slice(1, perLap + 1).map((pt) => ({ pt, p })));
      all.push(...g.startHoles.flatMap((h, p) => h.map((pt) => ({ pt, p }))));
      expect(all).toHaveLength(players * (perLap + 2));
      let min = Infinity;
      for (let i = 0; i < all.length; i++)
        for (let j = i + 1; j < all.length; j++) min = Math.min(min, dist(all[i].pt, all[j].pt));
      expect(min).toBeGreaterThan(HOLE_RADIUS * 2 + 0.3);
      for (const pt of all.map((a) => a.pt)) {
        expect(pt.x).toBeGreaterThan(0);
        expect(pt.y).toBeGreaterThan(0);
        expect(pt.x).toBeLessThan(g.width);
        expect(pt.y).toBeLessThan(g.height);
      }
      // Finish is clear of every track hole.
      for (const a of all) expect(dist(a.pt, g.finish)).toBeGreaterThan(1);
      // Progress fractions increase monotonically round each lap.
      for (const prog of g.laneProgress) {
        expect(prog).toHaveLength(122);
        for (let i = 1; i < prog.length; i++) {
          if (g.laps === 2 && i === 61) expect(prog[i]).toBe(prog[1]);
          else expect(prog[i]).toBeGreaterThan(prog[i - 1]);
        }
      }
    }
  });

  it.each(counts(style))('spaces holes evenly within each group of five for %i players', (players) => {
    const g = createBoard(style, players, 1.8);
    for (const lane of g.holes) {
      for (let first = 1; first <= 120; first += 5) {
        const gaps = [0, 1, 2, 3].map((i) => dist(lane[first + i], lane[first + i + 1]));
        expect(Math.min(...gaps)).toBeGreaterThan(0.9);
        // The 29's bends tighten and loosen, so its groups can't be perfectly even.
        expect(Math.max(...gaps) / Math.min(...gaps)).toBeLessThan(style === 'twentynine' ? 2 : 1.02);
      }
    }
  });

  it.each(counts(style))('keeps separate stretches of track apart for %i players', (players) => {
    for (const aspect of [0.6, 1.8]) {
      const g = createBoard(style, players, aspect);
      for (const pts of g.trackPaths) {
        const s = [0];
        for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + dist(pts[i], pts[i - 1]));
        let min = Infinity;
        for (let i = 0; i < pts.length; i += 2)
          for (let j = i + 2; j < pts.length; j += 2)
            if (s[j] - s[i] > g.bandWidth * 3) min = Math.min(min, dist(pts[i], pts[j]));
        expect(min).toBeGreaterThan(g.bandWidth + 0.3);
      }
    }
  });

  it.each(counts(style))('detaches the game hole from the track for %i players', (players) => {
    for (const aspect of [0.6, 1.8]) {
      const g = createBoard(style, players, aspect);
      const trackRadius = (g.bandWidth + TRACK_EDGE) / 2;
      const r = g.trackRect;
      // Distance from the game hole to the outside of the board's edge.
      const toRect = r
        ? Math.hypot(Math.max(r.x - g.finish.x, 0, g.finish.x - r.x - r.width), Math.max(r.y - g.finish.y, 0, g.finish.y - r.y - r.height)) -
          TRACK_EDGE / 2
        : Infinity;
      const toPaths = Math.min(...g.trackPaths.flat().map((p) => dist(p, g.finish))) - trackRadius;
      const gap = Math.min(toRect, toPaths) - FINISH_RADIUS;
      expect(gap).toBeGreaterThan(0.5);
    }
  });

  it('finds the nearest hole for a point on the lane', () => {
    const g = createBoard(style, Math.max(...counts(style)));
    for (const pos of [0, 1, 37, 60, 61, 120, 121]) {
      // On a second lap the same hole is two positions: the peg's own position picks one.
      expect(nearestPosition(g, 1, pegPoint(g, 1, pos, 'front'), 'front', pos).pos).toBe(pos);
    }
  });
});

it('street layout picks more rows for tall spaces', () => {
  const wide = createBoard('serpentine', 2, 2);
  const tall = createBoard('serpentine', 2, 0.5);
  expect(tall.height / tall.width).toBeGreaterThan(wide.height / wide.width);
});

it('spiral lies lengthwise along the longer side', () => {
  const tall = createBoard('spiral', 2, 0.5);
  const wide = createBoard('spiral', 2, 2);
  expect(tall.height).toBeGreaterThan(tall.width * 2);
  expect(wide.width).toBeGreaterThan(wide.height * 2);
});

it('29 stays upright unless the board can be any way up', () => {
  expect(createBoard('twentynine', 2, 0.5).width).toBeGreaterThan(createBoard('twentynine', 2, 0.5).height);
  const flat = createBoard('twentynine', 2, 0.5, true);
  expect(flat.height).toBeGreaterThan(flat.width);
});

describe('classic board', () => {
  const g = createBoard('classic', 2, 1.8);

  it('gives each player two rows of 30 on their own side, pegged out and back, twice round', () => {
    expect(g.laps).toBe(2);
    // One board, a rectangle with rounded corners, holds both tracks and the start holes.
    const r = g.trackRect!;
    expect(g.trackPaths).toHaveLength(0);
    expect(r.r).toBeLessThan(r.height / 4);
    for (const pt of [...g.holes.flat(), ...g.startHoles.flat()]) {
      expect(pt.x - HOLE_RADIUS).toBeGreaterThan(r.x + 0.3);
      expect(pt.x + HOLE_RADIUS).toBeLessThan(r.x + r.width - 0.3);
      expect(pt.y - HOLE_RADIUS).toBeGreaterThan(r.y + 0.3);
      expect(pt.y + HOLE_RADIUS).toBeLessThan(r.y + r.height - 0.3);
    }
    // The skunk lines stay on the board's straight sides, clear of its corners.
    for (const [a] of g.skunkLines) {
      expect(a.x).toBeGreaterThan(r.x + r.r);
      expect(a.x).toBeLessThan(r.x + r.width - r.r);
    }
    expect(g.finish.x).toBeLessThan(r.x);
    // Nothing is cut off at the edges.
    expect(g.finish.x - FINISH_RADIUS).toBeGreaterThan(0);
    expect(r.x + r.width).toBeLessThan(g.width);
    expect(r.y + r.height).toBeLessThan(g.height);
    // Player 1 is at the bottom, so their track is the lower one.
    const rows = (p: number) => [...new Set(g.holes[p].slice(1).map((h) => h.y.toFixed(3)))].map(Number);
    expect(rows(0)).toHaveLength(2);
    expect(Math.min(...rows(0))).toBeGreaterThan(Math.max(...rows(1)));
    for (const p of [0, 1]) {
      const h = g.holes[p];
      const outside = h[1].y;
      // The outside row is the one nearer the player's edge of the board.
      expect(p === 0 ? outside > h[31].y : outside < h[31].y).toBe(true);
      for (let i = 1; i <= 30; i++) expect(h[i].y).toBe(outside);
      for (let i = 31; i <= 60; i++) expect(h[i].y).toBe(h[31].y);
      // Out along the row, then back along the other.
      for (let i = 2; i <= 30; i++) expect(h[i].x).toBeGreaterThan(h[i - 1].x);
      for (let i = 32; i <= 60; i++) expect(h[i].x).toBeLessThan(h[i - 1].x);
      expect(h[31].x).toBeCloseTo(h[30].x);
      expect(h[60].x).toBeCloseTo(h[1].x);
      // The second lap goes round the same holes.
      for (let i = 61; i <= 120; i++) expect(h[i]).toEqual(h[i - 60]);
      // Both start at the end with the game hole.
      expect(g.finish.x).toBeLessThan(g.startHoles[p][0].x);
      expect(g.startHoles[p][0].x).toBeLessThan(h[1].x);
    }
    // The game hole sits between the two tracks.
    expect(g.finish.y).toBeLessThan(g.holes[0][1].y);
    expect(g.finish.y).toBeGreaterThan(g.holes[1][1].y);
  });

  it('marks the skunk lines across the whole board at both ends', () => {
    expect(g.skunkLines).toHaveLength(2);
    const ys = g.holes.flatMap((h) => h.slice(1).map((pt) => pt.y));
    for (const [a, b] of g.skunkLines) {
      expect(a.x).toBeCloseTo(b.x);
      expect(Math.min(a.y, b.y)).toBeLessThan(Math.min(...ys));
      expect(Math.max(a.y, b.y)).toBeGreaterThan(Math.max(...ys));
    }
  });

  it('follows a dragged peg into the lap it is on', () => {
    const hole = pegPoint(g, 0, 5, 'front');
    expect(nearestPosition(g, 0, hole, 'front', 3).pos).toBe(5);
    expect(nearestPosition(g, 0, hole, 'front', 63).pos).toBe(65);
  });

  it('gives way to the spiral with three players', () => {
    expect(boardStylesFor(3).map((b) => b.value)).not.toContain('classic');
    expect(boardStyleFor('classic', 3)).toBe('spiral');
    expect(createBoard('classic', 3).style).toBe('spiral');
    expect(boardStyleFor('classic', 2)).toBe('classic');
  });
});
