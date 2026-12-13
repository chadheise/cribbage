import { fitScale, type BoardStyle } from '../../board/geometry';
import { computeLayout } from '../layout';

const screens = {
  phonePortrait: [374, 800],
  phoneLandscape: [760, 360],
  smallLandscape: [620, 340],
  tabletPortrait: [800, 1140],
  tabletLandscape: [1160, 780],
} as const;

describe('computeLayout', () => {
  it('puts both players under a lengthwise spiral on a landscape phone', () => {
    const l = computeLayout(760, 360, 2, 'spiral', false);
    expect(l.arrangement).toBe('bottom');
    expect(l.geo.width).toBeGreaterThan(l.geo.height);
  });

  it('seats the far players facing them in tabletop mode', () => {
    expect(computeLayout(374, 800, 2, 'spiral', true).regions.top).toEqual([1]);
    const three = computeLayout(374, 800, 3, 'spiral', true).regions;
    expect([three.left, three.right, three.bottom]).toEqual([[1], [2], [0]]);
  });

  it.each(Object.entries(screens))('gives every player a seat and a usable board on %s', (_, [W, H]) => {
    for (const style of ['spiral', 'serpentine', 'twentynine'] as BoardStyle[]) {
      for (const n of [2, 3]) {
        for (const tabletop of [false, true]) {
          const l = computeLayout(W, H, n, style, tabletop);
          const { top, bottom, left, right } = l.regions;
          expect([...top, ...bottom, ...left, ...right].sort()).toEqual(Array.from({ length: n }, (_, i) => i));
          expect(l.size).toBeGreaterThanOrEqual(0.55);
          // Holes stay at least 5pt apart.
          expect(fitScale(l.geo, W, H)).toBeGreaterThan(5);
        }
      }
    }
  });
});
