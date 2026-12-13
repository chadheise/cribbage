import { BOARD_STYLES, createBoard, HOLE_RADIUS, nearestPosition, pegPoint } from '../geometry';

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
