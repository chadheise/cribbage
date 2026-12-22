import { expect, test, type Locator, type Page } from '@playwright/test';
import { boardStylesFor, fitScale, type BoardStyle } from '../src/board/geometry';
import { createGame } from '../src/game/logic';
import { DEFAULT_SETTINGS } from '../src/state/settings';
import { computeLayout } from '../src/ui/layout';
import { DEVICES, isTurned, usable, type Device } from './devices';

/** Opens the app part-way through a game, with three-digit scores, wins and skunks so everything is at its widest. */
async function openGame(page: Page, device: Device, boardStyle: BoardStyle, playerCount: 2 | 3, winner: number | null = null, theme: 'light' | 'dark' = 'light') {
  const settings = { ...DEFAULT_SETTINGS, boardStyle, playerCount, theme };
  const game = {
    ...createGame(playerCount),
    pegs: [{ front: 104, back: 92 }, { front: 87, back: 81 }, { front: 112, back: 100 }],
    wins: [2, 1, 3],
    skunks: [0, 3, 12],
  };
  if (winner !== null) {
    game.winner = winner;
    game.pegs[winner] = { front: 121, back: 110 };
  }
  await page.addInitScript(
    (saved) => localStorage.setItem('cribbage-board', saved),
    JSON.stringify({ state: { settings, game }, version: 1 }),
  );
  await page.setViewportSize({ width: device.width, height: device.height });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: device.insets });
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByLabel(`Red score ${game.pegs[0].front}`)).toBeVisible();
}

/** Degrees clockwise an element is turned on screen, adding up every turn around it. */
const turnOf = (locator: Locator) =>
  locator.evaluate((e) => {
    let matrix = new DOMMatrix();
    for (let el: Element | null = e; el; el = el.parentElement) matrix = new DOMMatrix(getComputedStyle(el).transform).multiply(matrix);
    return (Math.round((Math.atan2(matrix.b, matrix.a) * 180) / Math.PI) + 360) % 360;
  });

/** Where every control landed on screen, after any rotation. */
function measure(page: Page) {
  return page.evaluate(() => {
    const rect = (e: Element) => {
      const { left, top, right, bottom } = e.getBoundingClientRect();
      return { left, top, right, bottom, w: right - left, h: bottom - top };
    };
    const all = [...document.querySelectorAll<HTMLElement>('[aria-label]')]
      .filter((e) => /point for| score \d|^Scores|^Undo|^Redo|^Settings|has the crib/.test(e.ariaLabel!))
      .map((e) => ({ label: e.ariaLabel!, font: getComputedStyle(e).fontSize, ...rect(e) }));
    return { controls: all, board: rect(document.querySelector('canvas')!) };
  });
}

type Box = { left: number; top: number; right: number; bottom: number };
const overlap = (a: Box, b: Box) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;

test('resets the player names from settings', async ({ page }) => {
  await openGame(page, DEVICES[0], 'spiral', 2);
  await page.getByLabel('Settings').click();
  const reset = page.getByText('Reset player names');
  await expect(reset).toBeHidden(); // Nobody has a name yet.
  await page.getByPlaceholder('Red (optional name)').fill('Ann');
  await page.getByPlaceholder('Blue (optional name)').fill('Bo');
  await expect(page.getByLabel('Ann score 104')).toBeAttached();
  await reset.click();
  await expect(page.getByPlaceholder('Red (optional name)')).toHaveValue('Ann'); // It asks first.
  await expect(page).toHaveScreenshot('reset-names.png');
  await page.getByText('Tap again to reset names').click();
  await expect(page.getByPlaceholder('Red (optional name)')).toHaveValue('');
  await expect(page.getByPlaceholder('Blue (optional name)')).toHaveValue('');
  await expect(page.getByLabel('Red score 104')).toBeAttached();
  await expect(reset).toBeHidden();
});

test('offers the classic board only for two players', async ({ page }) => {
  await openGame(page, DEVICES[0], 'classic', 2);
  await page.getByLabel('Settings').click();
  await expect(page.getByRole('radio', { name: 'Classic' })).toBeChecked();
  await page.getByRole('radio', { name: '3 players' }).click();
  await expect(page.getByRole('radio', { name: 'Classic' })).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Spiral' })).toBeChecked();
  await page.getByRole('radio', { name: '2 players' }).click();
  await expect(page.getByRole('radio', { name: 'Classic' })).not.toBeChecked();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`links to the privacy policy and Nibbly Bits from settings, ${colorScheme}`, async ({ page }) => {
    await page.addInitScript(() => {
      const opened: string[] = [];
      Object.assign(window, { opened, open: (url: string) => void opened.push(String(url)) });
    });
    await openGame(page, DEVICES[0], 'spiral', 2, null, colorScheme);
    await page.getByLabel('Settings').click();
    await page.getByText('Privacy policy').click();
    const maker = page.getByLabel(/^Nibbly Bits/);
    await maker.click();
    expect(await page.evaluate(() => (window as unknown as { opened: string[] }).opened)).toEqual([
      'https://nibblybits.dev/cribbageboard/privacy/',
      'https://www.nibblybits.dev/',
    ]);
    // The logo has its own version for each theme.
    await expect(maker).toBeInViewport({ ratio: 1 });
    await expect(page).toHaveScreenshot(`about-${colorScheme}.png`);
  });
}

for (const device of DEVICES) {
  test(`${device.id}-settings`, async ({ page }) => {
    await openGame(page, device, 'twentynine', 2);
    await page.getByLabel('Settings').click();
    await expect(page.getByText('Done')).toBeVisible();
    await expect(page).toHaveScreenshot(`${device.id}-settings.png`);
  });

  test(`${device.id}-drag`, async ({ page }) => {
    await openGame(page, device, 'twentynine', 2);
    // Red's front peg, at 104, dragged along the screen to wherever hole 110 is drawn.
    const { W, H } = usable(device);
    const { geo } = computeLayout(W, H, 2, 'twentynine');
    const box = (await page.locator('canvas').boundingBox())!;
    const turned = isTurned(device);
    const scale = turned ? fitScale(geo, box.height, box.width) : fitScale(geo, box.width, box.height);
    const onScreen = (hole: number) => {
      const p = geo.holes[0][hole];
      const [dx, dy] = [(p.x - geo.width / 2) * scale, (p.y - geo.height / 2) * scale];
      return {
        x: box.x + box.width / 2 + (turned ? -dy : dx),
        y: box.y + box.height / 2 + (turned ? dx : dy),
      };
    };
    const [from, to] = [onScreen(104), onScreen(110)];
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByLabel('Red score 110')).toBeVisible();
  });

  for (const [style, players, winner] of [
    ['twentynine', 2, 0], ['twentynine', 2, 1],
    ['spiral', 3, 0], ['spiral', 3, 1], ['spiral', 3, 2],
    ['twentynine', 3, 1],
  ] as const) {
    const name = `${device.id}-${style}-${players}p-win-${winner + 1}`;
    test(name, async ({ page }) => {
      await openGame(page, device, style, players, winner);
      const card = page.getByTestId('win-card');
      const title = card.getByText(/wins!$/);
      await expect(title).toBeVisible();
      // The message faces the same way as the winner's own score.
      expect(await turnOf(title)).toBe(await turnOf(page.getByLabel(/ score 121$/)));
      const box = (await card.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(device.insets.left);
      expect(box.y).toBeGreaterThanOrEqual(device.insets.top);
      expect(box.x + box.width).toBeLessThanOrEqual(device.width - device.insets.right);
      expect(box.y + box.height).toBeLessThanOrEqual(device.height - device.insets.bottom);
      if (device.id === 'small-android') await expect(page).toHaveScreenshot(`${name}.png`);
    });
  }

  for (const players of [2, 3] as const) {
    for (const { value: style } of boardStylesFor(players)) {
      const name = `${device.id}-${style}-${players}p`;
      test(name, async ({ page }) => {
        await openGame(page, device, style, players);
        await expect(page).toHaveScreenshot(`${name}.png`);

        const { controls, board } = await measure(page);
        expect(controls.filter((c) => /point for/.test(c.label))).toHaveLength(3 * players);

        // Every player's controls are the same size, whichever edge they're on.
        const sizes = (kind: RegExp) =>
          new Set(controls.filter((c) => kind.test(c.label)).map((c) => [c.w, c.h].map(Math.round).sort((a, b) => a - b).join('×')));
        expect([...sizes(/point for/)]).toHaveLength(1);
        expect([...sizes(/^Scores/)]).toHaveLength(1);
        expect([...sizes(/^Undo|^Redo/)]).toHaveLength(1);
        expect(new Set(controls.filter((c) => / score \d/.test(c.label)).map((c) => c.font)).size).toBe(1);

        // Nothing is cut off, and no control covers another or the board.
        const { insets } = device;
        for (const c of controls) {
          expect(c.left, c.label).toBeGreaterThanOrEqual(insets.left);
          expect(c.top, c.label).toBeGreaterThanOrEqual(insets.top);
          expect(c.right, c.label).toBeLessThanOrEqual(device.width - insets.right);
          expect(c.bottom, c.label).toBeLessThanOrEqual(device.height - insets.bottom);
          expect(overlap(c, board), `${c.label} covers the board`).toBe(false);
        }
        controls.forEach((a, i) =>
          controls.slice(i + 1).forEach((b) => expect(overlap(a, b), `${a.label} covers ${b.label}`).toBe(false)),
        );
      });
    }
  }
}
