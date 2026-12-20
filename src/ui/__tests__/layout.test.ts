import { fitScale, type BoardStyle } from '../../board/geometry';
import { CLUSTER, computeLayout, EDGE, SEAT_EDGE } from '../layout';

// Usable landscape areas (after safe-area insets and padding).
const screens = {
  phone: [760, 360],
  smallPhone: [620, 340],
  tablet: [1160, 780],
} as const;

describe('computeLayout', () => {
  it('lays the spiral lengthwise with players along the long edges', () => {
    const two = computeLayout(760, 360, 2, 'spiral');
    expect(two.arrangement).toBe('long');
    expect(two.regions).toMatchObject({ top: [1], bottom: [0] });
    expect(two.geo.width).toBeGreaterThan(two.geo.height * 2);
  });

  it('seats a third spiral player at the right short edge, clockwise from player 1', () => {
    const three = computeLayout(760, 360, 3, 'spiral');
    expect(three.arrangement).toBe('wrap');
    expect(three.regions).toMatchObject({ top: [1], bottom: [0], left: [], right: [2] });
  });

  it('stands the 29 upright for two players, with a column of controls either side', () => {
    const l = computeLayout(760, 360, 2, 'twentynine');
    expect(l.arrangement).toBe('stack');
    // Each column is on its player's right: player 1 (bottom) right, player 2 (top) left.
    expect(l.regions).toMatchObject({ left: [1], right: [0] });
    // Upright: the numerals read across the screen, wider than tall.
    expect(l.geo.width).toBeGreaterThan(l.geo.height);
  });

  it('gives the street board priority over big controls', () => {
    const street = computeLayout(760, 360, 2, 'serpentine');
    const spiral = computeLayout(760, 360, 2, 'spiral');
    expect(street.arrangement).toBe('long');
    expect(street.size).toBeLessThan(spiral.size);
  });

  it('seats three players at the bottom and short edges when that makes the board bigger', () => {
    for (const style of ['serpentine', 'twentynine'] as BoardStyle[]) {
      const l = computeLayout(760, 360, 3, style);
      expect(l.arrangement).toBe('short');
      expect(l.regions).toMatchObject({ bottom: [0], left: [1], right: [2] });
    }
  });

  it.each(Object.entries(screens))('gives every player a seat and a usable board on a %s', (_, [W, H]) => {
    for (const style of ['spiral', 'serpentine', 'twentynine'] as BoardStyle[]) {
      for (const n of [2, 3]) {
        const l = computeLayout(W, H, n, style);
        const { top, bottom, left, right } = l.regions;
        expect([...top, ...bottom, ...left, ...right].sort()).toEqual(Array.from({ length: n }, (_, i) => i));
        expect(l.size).toBeGreaterThanOrEqual(0.6);
        // Controls fit along the edges they're on.
        const along = (seats: number, extra: number) =>
          (seats * CLUSTER.row.w + CLUSTER.scoreboard.w(n, true) + extra) * l.size + (seats + (extra ? 1 : 0)) * CLUSTER.gap + 2 * EDGE;
        if (l.arrangement !== 'stack') {
          const wide = l.arrangement === 'wrap' ? W - CLUSTER.block.h * l.size - CLUSTER.gap : W;
          expect(along(bottom.length, CLUSTER.tools.long)).toBeLessThanOrEqual(wide);
          if (top.length) expect(along(top.length, 0)).toBeLessThanOrEqual(wide);
          if (right.length) {
            const seat = CLUSTER.block.w(n) * l.size + 2 * SEAT_EDGE;
            expect(seat).toBeLessThanOrEqual(H - (l.arrangement === 'short' ? CLUSTER.row.h * l.size + CLUSTER.gap : 0));
          }
        }
        // Holes stay at least 5pt apart.
        expect(fitScale(l.geo, W, H)).toBeGreaterThan(5);
      }
    }
  });
});
