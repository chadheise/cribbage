import { DEVICES, usable } from '../../../screenshots/devices';
import { BOARD_STYLES, fitScale } from '../../board/geometry';
import { BOARD_GAP, CLUSTER, computeLayout, controlSize, EDGE, SEAT_EDGE, stackHeight, stackSeat } from '../layout';

const device = (id: string) => usable(DEVICES.find((d) => d.id === id)!);
const phone = device('iphone-17');
const tablet = device('ipad');

describe('computeLayout', () => {
  it('lays the spiral lengthwise with players along the long edges', () => {
    const two = computeLayout(phone.W, phone.H, 2, 'spiral');
    expect(two.arrangement).toBe('long');
    expect(two.regions).toMatchObject({ top: [1], bottom: [0] });
    expect(two.geo.width).toBeGreaterThan(two.geo.height * 2);
  });

  it('seats a third spiral player at the right short edge, clockwise from player 1', () => {
    const three = computeLayout(phone.W, phone.H, 3, 'spiral');
    expect(three.arrangement).toBe('wrap');
    expect(three.regions).toMatchObject({ top: [1], bottom: [0], left: [], right: [2] });
  });

  it('stands the 29 upright for two players, with both players to its left', () => {
    const l = computeLayout(phone.W, phone.H, 2, 'twentynine');
    expect(l.arrangement).toBe('stack');
    // Player 2 at the top, player 1 at the bottom.
    expect(l.regions).toMatchObject({ left: [1, 0], right: [] });
    // Upright: the numerals read across the screen, wider than tall.
    expect(l.geo.width).toBeGreaterThan(l.geo.height);
  });

  it('seats three street players wherever the board comes out bigger', () => {
    expect(computeLayout(phone.W, phone.H, 3, 'serpentine')).toMatchObject({
      arrangement: 'short',
      regions: { bottom: [0], left: [1], right: [2] },
    });
    expect(computeLayout(tablet.W, tablet.H, 3, 'serpentine').arrangement).toBe('wrap');
  });

  it('gives the short edges two rows of controls on phones and small tablets, and one on larger tablets', () => {
    for (const d of DEVICES) {
      const { W, H } = usable(d);
      expect([d.id, controlSize(W, H).seatRows]).toEqual([d.id, /^ipad|tablet-10/.test(d.id) ? 1 : 2]);
    }
  });

  describe.each(DEVICES)('on the $name', (d) => {
    const { W, H } = usable(d);
    const { size } = controlSize(W, H);
    const all = BOARD_STYLES.flatMap(({ value }) => [2, 3].map((n) => ({ n, l: computeLayout(W, H, n, value) })));

    it('keeps the controls one size, big enough to tap, whatever the board or player count', () => {
      for (const { l } of all) expect(l.size).toBe(size);
      expect(CLUSTER.button * size).toBeGreaterThanOrEqual(44);
    });

    it('gives every player a seat that fits, and a usable board', () => {
      const { row, seat, scoreboard, tools, gap } = CLUSTER;
      for (const { n, l } of all) {
        const { top, bottom, left, right } = l.regions;
        expect([...top, ...bottom, ...left, ...right].sort()).toEqual(Array.from({ length: n }, (_, i) => i));
        expect(fitScale(l.geo, W, H)).toBeGreaterThan(5); // Holes stay at least 5pt apart.
        if (l.arrangement === 'stack') {
          expect(stackHeight(l.stackRows, size)).toBeLessThanOrEqual(H + 1e-6);
          // The board gets most of the screen.
          const boardW = W - stackSeat(l.stackRows, size).width - EDGE - BOARD_GAP;
          expect(fitScale(l.geo, boardW, H)).toBeGreaterThan(0.75 * fitScale(l.geo, W, H));
          continue;
        }
        const depth = seat.h(l.seatRows) * size + BOARD_GAP;
        const beside = left.length + right.length;
        const strip = (row.w + scoreboard.w(n, true)) * size + gap;
        const bottomW = l.seatRows === 1 ? W - beside * depth : W;
        expect(strip + gap + tools.w(size) + 2 * EDGE).toBeLessThanOrEqual(bottomW + 1e-6);
        if (top.length) expect(strip + gap + EDGE).toBeLessThanOrEqual(W - beside * depth + 1e-6);
        if (beside) {
          const below = l.seatRows === 1 ? SEAT_EDGE : row.h * size + BOARD_GAP;
          expect(seat.w(l.seatRows) * size + SEAT_EDGE + below).toBeLessThanOrEqual(H + 1e-6);
        }
      }
    });
  });
});
