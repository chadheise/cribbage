/**
 * Takes the App Store screenshots in docs/app-store-screenshots/ from a Release build running
 * in the simulator. Each scene is a saved game, written to the app's storage before it opens.
 *
 *   node scripts/store-screenshots.mjs <path to CribbageBoard.app> [iphone] [duo-outer] [duo-inner] [ipad]
 *
 * The simulators must be started first. Any saved game in the app on those simulators is replaced.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { PNG } from 'pngjs';
import { createGame } from '../src/game/logic.ts';
import { DEFAULT_SETTINGS } from '../src/state/settings.ts';

const APP_ID = 'dev.nibblybits.cribbageboard';
const OUT = resolve(import.meta.dirname, '../docs/app-store-screenshots');

/** `size` is what Apple accepts. */
const SETS = {
  iphone: { device: 'iPhone 18 Pro', size: [2622, 1206] },
  'duo-outer': { device: 'iPhone Duo', display: '1', size: [2034, 1398] },
  'duo-inner': { device: 'iPhone Duo', display: '3', size: [2853, 2007] },
  ipad: { device: 'iPad Pro 13-inch (M5)', size: [2752, 2064] },
};

const pegs = (...pairs) => [...pairs, [0, 0], [0, 0]].slice(0, 3).map(([front, back]) => ({ front, back }));
const SCENES = [
  { name: '1-spiral-light', board: 'spiral', players: 2, theme: 'light', pegs: pegs([74, 62], [68, 60]) },
  { name: '2-29-dark', board: 'twentynine', players: 2, theme: 'dark', pegs: pegs([87, 75], [94, 86]) },
  { name: '3-street-light', board: 'serpentine', players: 3, theme: 'light', pegs: pegs([74, 63], [68, 53], [81, 72]) },
  { name: '4-win-dark', board: 'spiral', players: 2, theme: 'dark', pegs: pegs([121, 109], [88, 80]), winner: 0 },
];

const simctl = (...args) => execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function save(udid, scene) {
  const settings = { ...DEFAULT_SETTINGS, boardStyle: scene.board, playerCount: scene.players, theme: scene.theme, names: ['Sam', 'Alex', 'Jo'] };
  const game = { ...createGame(scene.players), pegs: scene.pegs, wins: [2, 1, 1], skunks: [0, 1, 0], winner: scene.winner ?? null };
  if (scene.winner !== undefined) game.winSkunks = [0, 1, 0];
  const data = simctl('get_app_container', udid, APP_ID, 'data').trim();
  const dir = join(data, 'Library/Application Support', APP_ID, 'RCTAsyncLocalStorage_V1');
  mkdirSync(dir, { recursive: true });
  const state = JSON.stringify({ state: { settings, game }, version: 1 });
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ 'cribbage-board': state }));
}

async function takeSet(name, app) {
  const { device, display, size } = SETS[name];
  const booted = Object.values(JSON.parse(simctl('list', 'devices', 'booted', '-j')).devices).flat();
  const udid = booted.findLast((d) => d.name === device)?.udid;
  if (!udid) throw new Error(`Start the ${device} simulator first.`);
  simctl('install', udid, app);
  mkdirSync(join(OUT, name), { recursive: true });
  for (const scene of SCENES) {
    try { simctl('terminate', udid, APP_ID); } catch { /* It wasn't running. */ }
    save(udid, scene);
    simctl('launch', udid, APP_ID);
    await sleep(5000);
    const file = join(OUT, name, `${scene.name}.png`);
    simctl('io', udid, 'screenshot', ...(display ? [`--display=${display}`] : []), '--mask=ignored', file);
    // On a portrait screen the game is drawn sideways. Turn the picture so player 1 is at the bottom.
    const raw = PNG.sync.read(readFileSync(file));
    if (raw.height > raw.width) execFileSync('sips', ['-r', '270', file], { stdio: 'ignore' });
    // Apple rejects images with an alpha channel, even a fully opaque one.
    writeFileSync(file, PNG.sync.write(PNG.sync.read(readFileSync(file)), { colorType: 2 }));
    const info = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', '-g', 'hasAlpha', file], { encoding: 'utf8' });
    const [width, height] = [...info.matchAll(/pixel\w+: (\d+)/g)].map((m) => Number(m[1]));
    const problem = width !== size[0] || height !== size[1] ? `expected ${size.join(' × ')}` : info.includes('hasAlpha: yes') ? 'has transparency' : 'ok';
    console.log(`${name}/${scene.name}: ${width} × ${height}, ${problem}`);
    if (problem !== 'ok') process.exitCode = 1;
  }
}

const [app, ...names] = process.argv.slice(2);
if (!app) throw new Error('Give the path to CribbageBoard.app.');
// The two iPhone Duo sets share a simulator, so they run one after the other.
for (const name of names.length ? names : ['iphone', 'duo-outer', 'ipad']) await takeSet(name, resolve(app));
