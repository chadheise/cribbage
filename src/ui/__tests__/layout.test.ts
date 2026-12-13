import { fitScale, type BoardStyle } from '../../board/geometry';
import { computeLayout } from '../layout';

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
    expect(computeLayout(760, 360, 3, 'spiral').regions).toMatchObject({ top: [1, 2], bottom: [0] });
  });

  it('seats players at the short edges when that makes the board bigger', () => {
    const l = computeLayout(760, 360, 2, 'twentynine');
    expect(l.arrangement).toBe('short');
    expect(l.regions).toMatchObject({ left: [0], right: [1] });
  });

  it.each(Object.entries(screens))('gives every player a seat and a usable board on a %s', (_, [W, H]) => {
    for (const style of ['spiral', 'serpentine', 'twentynine'] as BoardStyle[]) {
      for (const n of [2, 3]) {
        const l = computeLayout(W, H, n, style);
        const { top, bottom, left, right } = l.regions;
        expect([...top, ...bottom, ...left, ...right].sort()).toEqual(Array.from({ length: n }, (_, i) => i));
        expect(l.size).toBeGreaterThanOrEqual(0.6);
        // Holes stay at least 5pt apart.
        expect(fitScale(l.geo, W, H)).toBeGreaterThan(5);
      }
    }
  });
});
