/**
 * Draws the logo and renders every icon the app needs. Run `npm run brand` after editing.
 * Needs Google Chrome to rasterise; set CHROME to its path if it isn't found.
 *
 * The mark is a "C" made of cribbage track, with red and blue racing round it to the game
 * hole in the middle. Wordmark outlines (wordmark.json) are from Fredoka SemiBold, SIL OFL.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const assets = fileURLToPath(new URL('../assets/', import.meta.url));
const words = JSON.parse(readFileSync(new URL('./wordmark.json', import.meta.url), 'utf8'));
const chrome = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p));
if (!chrome) throw new Error('Google Chrome not found. Set CHROME to its path.');

// The app's own colours: the light and dark themes in src/ui/theme.ts, and the first two pegs
// in src/state/settings.ts. Android's icon background is also set in app.json.
const PEGS = { red: '#D64545', blue: '#3A7BD5' };
const LIGHT = { ...PEGS, bg: '#E6CB9F', track: '#FCF5E8', edge: '#A27A4C', hole: '#4A3522' };
const DARK = { ...PEGS, bg: '#1C1510', track: '#A08A72', edge: '#CDB497', hole: '#0B0806' };

// ---------- the mark, in a 1024 box ----------
const C = 512;
const OUTER = 342;
const INNER = 228;
const MID = (OUTER + INNER) / 2;
const START = -46; // degrees; the track runs anticlockwise from upper right to lower right
const SWEEP = 268;

const point = (r, t) => {
  const a = ((START - SWEEP * t) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)].map((v) => +v.toFixed(2));
};
const arc = (r, t, width, color) => {
  const [x0, y0] = point(r, 0);
  const [x1, y1] = point(r, t);
  const large = SWEEP * t > 180 ? 1 : 0;
  return `<path d="M${x0} ${y0}A${r} ${r} 0 ${large} 0 ${x1} ${y1}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
};
const dot = ([x, y], r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;

// Holes line up across the two lanes, as on the app's board.
const HOLES = 9;
const RED_AT = 6;
const BLUE_AT = 4;

const lanes = (red, blue) => arc(OUTER, RED_AT / (HOLES - 1), 92, red) + arc(INNER, BLUE_AT / (HOLES - 1), 92, blue);
const holes = (color) => {
  let out = '';
  for (let i = 0; i < HOLES; i++) {
    if (i !== RED_AT) out += dot(point(OUTER, i / (HOLES - 1)), 23, color);
    if (i !== BLUE_AT) out += dot(point(INNER, i / (HOLES - 1)), 23, color);
  }
  return out + dot([C, C], 34, color);
};
const peg = (p, color, rim) => dot(p, 54, rim) + dot(p, 40, color);
const pegs = (red, blue, rim) =>
  peg(point(OUTER, RED_AT / (HOLES - 1)), red, rim) + peg(point(INNER, BLUE_AT / (HOLES - 1)), blue, rim);

/** The line round the track, as on the app's board. Goes under the mark. */
const outline = (color) => arc(MID, 1, 262, color) + dot([C, C], 90, color);
const mark = ({ red, blue, track, hole, edge }, { detail = true, edged = true } = {}) =>
  (edged ? outline(edge) : '') +
  arc(MID, 1, 238, track) +
  dot([C, C], 78, track) +
  lanes(red, blue) +
  (detail ? holes(hole) + pegs(red, blue, track) : dot([C, C], 36, hole));

/** One colour, shape only: Android recolours it from its alpha channel. */
const silhouette = (color) =>
  `<mask id="m"><rect width="1024" height="1024" fill="#000"/>${arc(MID, 1, 238, '#fff')}${dot([C, C], 78, '#fff')}` +
  `${holes('#000')}${pegs('#fff', '#fff', '#000')}</mask><rect width="1024" height="1024" fill="${color}" mask="url(#m)"/>`;

// ---------- compositions ----------
const svg = (body, w = 1024, h = 1024, box = `0 0 ${w} ${h}`) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${box}">${body}</svg>\n`;
// The C's opening makes it look left-heavy, so it sits a little right of centre.
const place = (scale, body, dx = 14) =>
  `<g transform="translate(${C + dx} ${C}) scale(${scale}) translate(${-C} ${-C})">${body}</g>`;
const ground = (color, rx = 0) => `<rect width="1024" height="1024" rx="${rx}" fill="${color}"/>`;

// iOS colours this one itself, from its shades of gray.
const GRAY = { bg: '#1A1A1A', red: '#8C8C8C', blue: '#5A5A5A', track: '#FFFFFF', edge: '#FFFFFF', hole: '#1A1A1A' };

const word = (name, size, x, y, color) =>
  `<path transform="translate(${x} ${y}) scale(${size / 1000})" d="${words[name].d}" fill="${color}"/>`;
const horizontal = (color, edged) =>
  svg(
    `<g transform="translate(-92 -92)">${mark(LIGHT, { edged })}</g>` +
      word('Cribbage', 400, 930, 400, color) +
      word('Board', 400, 930, 762, color),
    2590,
    840,
  );

const vectors = {
  'mark.svg': svg(mark(LIGHT, { edged: false })),
  'mark-on-light.svg': svg(mark(LIGHT)),
  'mark-mono.svg': svg(silhouette('#3B2A19')),
  'logo-on-light.svg': horizontal('#3B2A19', true),
  'logo-on-dark.svg': horizontal('#F0E5D6', false),
};

// Android shows at least the middle 66/108 of each layer: a circle 626 across here.
const ANDROID = 0.68;
const rasters = {
  'icon.png': [svg(ground(LIGHT.bg) + place(0.98, mark(LIGHT))), 1024],
  'icon-dark.png': [svg(ground(DARK.bg) + place(0.98, mark(DARK))), 1024],
  'icon-tinted.png': [svg(ground(GRAY.bg) + place(0.98, mark(GRAY, { edged: false }))), 1024],
  'android-icon-foreground.png': [svg(place(ANDROID, mark(LIGHT), 8)), 1024, true],
  'android-icon-monochrome.png': [svg(place(ANDROID, silhouette('#FFFFFF'), 8)), 1024, true],
  'splash-icon.png': [svg(mark(LIGHT)), 1024, true],
  'splash-icon-dark.png': [svg(mark(DARK)), 1024, true],
  'favicon.png': [svg(ground(LIGHT.bg, 220) + place(1.06, mark(LIGHT, { detail: false }))), 64, true],
  'play-store-icon.png': [svg(ground(LIGHT.bg) + place(0.98, mark(LIGHT))), 512],
};

// ---------- output ----------
mkdirSync(join(assets, 'brand'), { recursive: true });
for (const [name, text] of Object.entries(vectors)) writeFileSync(join(assets, 'brand', name), text);

const tmp = mkdtempSync(join(tmpdir(), 'brand-'));
try {
  for (const [name, [text, size, transparent]] of Object.entries(rasters)) {
    const page = join(tmp, 'page.html');
    const out = join(assets, name === 'play-store-icon.png' ? `brand/${name}` : name);
    const sized = text.replace(/width="1024" height="1024"/, `width="${size}" height="${size}"`);
    writeFileSync(page, `<!doctype html><style>*{margin:0}body{overflow:hidden}svg{display:block}</style>${sized}`);
    execFileSync(
      chrome,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        `--user-data-dir=${join(tmp, 'profile')}`,
        `--window-size=${size},${size}`,
        ...(transparent ? ['--default-background-color=00000000'] : []),
        `--screenshot=${out}`,
        pathToFileURL(page).href,
      ],
      { stdio: 'ignore' },
    );
    console.log(`assets/${name === 'play-store-icon.png' ? 'brand/' : ''}${name}`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
