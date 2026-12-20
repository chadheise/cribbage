import { BOARD_STYLES, createBoard, FINISH_RADIUS, HOLE_RADIUS, nearestPosition, pegPoint, TRACK_EDGE } from '../geometry';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe.each(BOARD_STYLES.map((s) => s.value))('%s board', (style) => {
  it.each([2, 3])('places holes for %i players without overlaps', (players) => {
    for (const aspect of [0.6, 1, 1.8]) {
      const g = createBoard(style, players, aspect);
      expect(g.holes).toHaveLength(players);
      const all = g.holes.flatMap((h, p) => h.slice(1).map((pt) => ({ pt, p })));
      all.push(...g.startHoles.flatMap((h, p) => h.map((pt) => ({ pt, p }))));
      expect(all).toHaveLength(players * 122);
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
      // Progress fractions increase monotonically.
      for (const prog of g.laneProgress) {
        expect(prog).toHaveLength(122);
        for (let i = 1; i < prog.length; i++) expect(prog[i]).toBeGreaterThan(prog[i - 1]);
      }
    }
  });

  it.each([2, 3])('spaces holes evenly within each group of five for %i players', (players) => {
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

  it.each([2, 3])('keeps separate stretches of track apart for %i players', (players) => {
    for (const aspect of [0.6, 1.8]) {
      const g = createBoard(style, players, aspect);
      const pts = g.trackPath;
      const s = [0];
      for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + dist(pts[i], pts[i - 1]));
      let min = Infinity;
      for (let i = 0; i < pts.length; i += 2)
        for (let j = i + 2; j < pts.length; j += 2)
          if (s[j] - s[i] > g.bandWidth * 3) min = Math.min(min, dist(pts[i], pts[j]));
      expect(min).toBeGreaterThan(g.bandWidth + 0.3);
    }
  });

  it.each([2, 3])('detaches the game hole from the track for %i players', (players) => {
    for (const aspect of [0.6, 1.8]) {
      const g = createBoard(style, players, aspect);
      const trackRadius = (g.bandWidth + TRACK_EDGE) / 2;
      const gap = Math.min(...g.trackPath.map((p) => dist(p, g.finish))) - trackRadius - FINISH_RADIUS;
      expect(gap).toBeGreaterThan(0.5);
    }
  });

  it('finds the nearest hole for a point on the lane', () => {
    const g = createBoard(style, 3);
    for (const pos of [0, 1, 37, 60, 61, 120, 121]) {
      expect(nearestPosition(g, 1, pegPoint(g, 1, pos, 'front'), 'front').pos).toBe(pos);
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
