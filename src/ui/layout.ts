import { boardStyleFor, createBoard, fitScale, type BoardGeometry, type BoardStyle } from '../board/geometry';

/**
 * The device lies flat between the players, with its long edges facing players 1 and 2. All
 * layouts here are in that view: wider than tall, with player 1 at the bottom. Tablets are in
 * landscape and show it as it is. Phones are in portrait, so there GameScreen turns the result a
 * quarter turn to fit. Controls face their
 * players, and seats run clockwise in turn order, so the crib passes clockwise.
 * - long: along the long edges. Player 1 at the bottom, player 2 across the top (turned to
 *   face the far side). Spiral, street and classic with 2 players: on the classic board each
 *   player's own track is the one on their side.
 * - stack: both players' controls in one column left of the upright 29, with settings between
 *   them: player 1's at the bottom, player 2's at the top, turned to face the top. Each takes
 *   three rows (narrower) or two (shorter), whichever fits and gives the bigger board. The 29
 *   with 2 players.
 * - wrap: player 1 at the bottom, player 2 across the top, player 3 at the right short
 *   edge (turned a quarter turn). The spiral with 3 players.
 * - short: player 1 at the bottom, the others at the short edges.
 *   Street and 29 with 3 players use whichever of wrap and short gives the bigger board.
 *
 * Every player's controls are the same size, which depends only on the screen: it doesn't
 * change with the board or the number of players. What changes instead is the shape of the
 * seats at the short edges. Phones are too narrow for a row of controls there, so they take
 * two rows; tablets have room for one.
 */
export type Arrangement = 'long' | 'wrap' | 'short' | 'stack';

export interface ScreenLayout {
  arrangement: Arrangement;
  /** Size multiplier for all the controls, the same for every player. */
  size: number;
  /**
   * Rows of controls at the short edges. One row runs the full height of the screen, with the
   * bottom player's controls beside it. Two rows sit above the bottom player's controls, which
   * then have the full width.
   */
  seatRows: SeatRows;
  /** Rows in each player's controls beside the 29 (stack only). */
  stackRows: StackRows;
  geo: BoardGeometry;
  /** Player indexes per screen edge (for stack, the column left of the board, top to bottom). */
  regions: { top: number[]; bottom: number[]; left: number[]; right: number[] };
}

export type SeatRows = 1 | 2;
export type StackRows = 2 | 3;

// Parts of one player's controls at size 1, in points.
const BUTTON = 64;
const BUTTON_GAP = 10;
const HISTORY_BUTTON = 44;
const INFO_W = 190; // fits a three-digit score beside a three-digit change
const INFO_H = 80;
const ROW_GAP = 12;
const SEAT_GAP = 8;
const BUTTONS_W = 3 * BUTTON + 2 * BUTTON_GAP;
const HISTORY_W = 2 * HISTORY_BUTTON;
const ICON = 34;
const ICON_PAD = 10;

/** Width of the score card, sized for three-digit scores, with or without the tally of wins and skunks. */
const cardWidth = (players: number, tally: boolean) => (players > 2 ? (tally ? 156 : 88) : tally ? 180 : 100);

/** Control cluster footprints at size 1, in points. */
export const CLUSTER = {
  button: BUTTON,
  buttonGap: BUTTON_GAP,
  historyButton: HISTORY_BUTTON,
  info: { w: INFO_W },
  /** Space between the parts of a player's controls (scales with size). */
  rowGap: ROW_GAP,
  /** A player's controls in one row: name and score, score buttons, undo and redo. */
  row: { w: INFO_W + BUTTONS_W + HISTORY_W + 2 * ROW_GAP, h: INFO_H },
  /**
   * Everything for a player at a short edge. In one row: name and score, score buttons, undo
   * and redo, score card. In two: name and score beside the score card, then score buttons
   * beside undo and redo.
   */
  seat: {
    w: (rows: SeatRows) =>
      rows === 1
        ? INFO_W + BUTTONS_W + HISTORY_W + cardWidth(3, true) + 3 * SEAT_GAP
        : Math.max(INFO_W + cardWidth(3, true), BUTTONS_W + HISTORY_W) + SEAT_GAP,
    h: (rows: SeatRows) => (rows === 1 ? INFO_H : INFO_H + SEAT_GAP + BUTTON),
    gap: SEAT_GAP,
  },
  /**
   * The all-players score card shown at every seat: each score, then games won and skunks. Layouts
   * leave room for the tally from the start, so the controls don't resize at the first win.
   */
  scoreboard: { w: cardWidth },
  /** The settings button: an icon that scales, with padding that doesn't. */
  tools: { icon: ICON, pad: ICON_PAD, w: (size: number) => ICON * size + 2 * ICON_PAD },
  /** Space between neighbouring clusters, in points (doesn't scale). */
  gap: 10,
};

/** Clear space between the controls and the left and right edges of the screen, in points. */
export const EDGE = 22;
/** The same for seats along the short edges, where space is tighter. */
export const SEAT_EDGE = 12;
/** Space between the controls and the board, in points. */
export const BOARD_GAP = 6;

/** Largest the controls get, however big the screen. */
const MAX_SIZE = 1.5;
/** Short-edge seats take one row once the controls can be at least this big that way. */
const ONE_ROW_MIN_SIZE = 0.9;

/**
 * The largest control size at which every board and player count fits the screen, given the
 * shape of the short-edge seats. Each limit is the space left once the fixed gaps are taken
 * out, divided by everything there that scales.
 */
function largestSize(W: number, H: number, rows: SeatRows) {
  const { row, seat, gap } = CLUSTER;
  // A long-edge strip: controls, score card and settings.
  const strip = (players: number) => row.w + cardWidth(players, true) + ICON;
  const stripFixed = 2 * EDGE + 2 * gap + 2 * ICON_PAD;
  const depth = seat.h(rows);
  return Math.min(
    MAX_SIZE,
    // Two players at the long edges.
    (W - stripFixed) / strip(2),
    // Two players beside the 29, in two rows each, with settings between them.
    (H - 2 * gap - 2 * ICON_PAD) / (2 * seat.h(2) + ICON),
    // Three players: the bottom strip, between two one-row seats or below two-row ones.
    rows === 1 ? (W - stripFixed - 2 * BOARD_GAP) / (strip(3) + 2 * depth) : (W - stripFixed) / strip(3),
    // The seats themselves, along the short edge.
    rows === 1
      ? (H - 2 * SEAT_EDGE) / seat.w(rows)
      : (H - SEAT_EDGE - BOARD_GAP) / (seat.w(rows) + row.h),
    // Player 2 across the top, beside player 3's seat.
    (W - EDGE - 2 * gap - BOARD_GAP) / (row.w + cardWidth(3, true) + depth),
  );
}

/** The control size for a screen, and the shape of its short-edge seats. */
export function controlSize(W: number, H: number): { size: number; seatRows: SeatRows } {
  const oneRow = largestSize(W, H, 1);
  if (oneRow >= ONE_ROW_MIN_SIZE) return { size: oneRow, seatRows: 1 };
  return { size: Math.max(0.1, largestSize(W, H, 2)), seatRows: 2 };
}

/**
 * One player's controls beside the 29, in points. Two rows are arranged as at a short edge;
 * three are name and score, score buttons, then undo and redo beside the score card.
 */
export function stackSeat(rows: StackRows, size: number) {
  if (rows === 2) {
    const width = Math.max(INFO_W + cardWidth(2, true), BUTTONS_W + HISTORY_W) + SEAT_GAP;
    return { width: width * size, height: CLUSTER.seat.h(2) * size };
  }
  const width = Math.max(BUTTONS_W, HISTORY_BUTTON + cardWidth(2, true));
  return { width: width * size, height: (2 * INFO_H + BUTTON) * size + 2 * CLUSTER.gap };
}

/** Height of the whole column beside the 29: both players, with settings between them. */
export const stackHeight = (rows: StackRows, size: number) =>
  2 * stackSeat(rows, size).height + CLUSTER.tools.w(size) + 2 * CLUSTER.gap;

interface Candidate {
  arrangement: Arrangement;
  stackRows?: StackRows;
  regions: ScreenLayout['regions'];
  /** Board box size. */
  w: number;
  h: number;
}

/** The arrangements each board offers, best first. */
function candidates(W: number, H: number, n: number, style: BoardStyle, size: number, rows: SeatRows): Candidate[] {
  const strip = CLUSTER.row.h * size + BOARD_GAP;
  const seat = CLUSTER.seat.h(rows) * size + BOARD_GAP;
  const none: number[] = [];
  if (n === 2) {
    if (style === 'twentynine') {
      const stack = (stackRows: StackRows): Candidate => ({
        arrangement: 'stack',
        stackRows,
        regions: { top: none, bottom: none, left: [1, 0], right: none },
        w: W - stackSeat(stackRows, size).width - EDGE - BOARD_GAP,
        h: H,
      });
      return stackHeight(3, size) <= H ? [stack(3), stack(2)] : [stack(2)];
    }
    return [{ arrangement: 'long', regions: { top: [1], bottom: [0], left: none, right: none }, w: W, h: H - 2 * strip }];
  }
  const wrap: Candidate = {
    arrangement: 'wrap',
    regions: { top: [1], bottom: [0], left: none, right: [2] },
    w: W - seat,
    h: H - 2 * strip,
  };
  if (style === 'spiral') return [wrap];
  return [
    { arrangement: 'short', regions: { top: none, bottom: [0], left: [1], right: [2] }, w: W - 2 * seat, h: H - strip },
    wrap,
  ];
}

/** How far a player's controls are turned from facing the bottom edge, in degrees clockwise. */
export function facingAngle({ arrangement, regions }: Pick<ScreenLayout, 'arrangement' | 'regions'>, player: number) {
  if (arrangement === 'stack') return player === regions.left[0] ? 180 : 0;
  if (regions.top.includes(player)) return 180;
  if (regions.left.includes(player)) return 90;
  if (regions.right.includes(player)) return -90;
  return 0;
}

const cache = new Map<string, BoardGeometry>();
function boardFor(style: BoardStyle, players: number, aspect: number) {
  const key = `${style}:${players}:${Math.round(aspect * 8) / 8}`;
  let g = cache.get(key);
  if (!g) {
    // With two players the 29 has a right way up, as a numeral.
    g = createBoard(style, players, aspect, players > 2);
    cache.set(key, g);
  }
  return g;
}

/** Picks the control size for the screen, then the arrangement that draws the biggest board. */
export function computeLayout(W: number, H: number, players: number, style: BoardStyle): ScreenLayout {
  style = boardStyleFor(style, players);
  const { size, seatRows } = controlSize(W, H);
  let best: { c: Candidate; geo: BoardGeometry; scale: number } | null = null;
  for (const c of candidates(W, H, players, style, size, seatRows)) {
    const w = Math.max(1, c.w);
    const h = Math.max(1, c.h);
    const geo = boardFor(style, players, w / h);
    const scale = fitScale(geo, w, h);
    // Earlier candidates win near-ties.
    if (!best || scale > best.scale * 1.03) best = { c, geo, scale };
  }
  const { arrangement, regions, stackRows = 2 } = best!.c;
  return { arrangement, size, seatRows, stackRows, geo: best!.geo, regions };
}
