import {
  addPoints,
  BURST_MS,
  createGame,
  endBurst,
  movePeg,
  newGame,
  passCrib,
  resetWins,
  skunkLevel,
  undo,
  type GameState,
} from '../logic';

const tap = (s: GameState, player: number, delta: number, at: number) => addPoints(s, player, delta, at);

describe('score buttons', () => {
  it('leap-frogs the back peg on the first tap of a hand', () => {
    let s = createGame(2);
    s = tap(s, 0, 5, 0);
    expect(s.pegs[0]).toEqual({ front: 5, back: 0 });
    s = endBurst(s);
    s = tap(s, 0, 1, 10_000);
    expect(s.pegs[0]).toEqual({ front: 6, back: 5 });
  });

  it('moves a single peg for taps in quick succession', () => {
    let s = createGame(2);
    s = endBurst(tap(s, 0, 4, 0));
    s = tap(s, 0, 5, 5000);
    s = tap(s, 0, 1, 5000 + BURST_MS - 1);
    s = tap(s, 0, 1, 5000 + 2 * BURST_MS - 2);
    expect(s.pegs[0]).toEqual({ front: 11, back: 4 });
    expect(s.burst?.total).toBe(7);
  });

  it('starts a new hand once the burst window passes', () => {
    let s = createGame(2);
    s = tap(s, 0, 5, 0);
    s = tap(s, 0, 1, BURST_MS + 1);
    expect(s.pegs[0]).toEqual({ front: 6, back: 5 });
  });

  it('tapping another player ends the current burst', () => {
    let s = createGame(2);
    s = tap(s, 0, 5, 0);
    s = tap(s, 1, 2, 10);
    s = tap(s, 0, 1, 20);
    expect(s.pegs[0]).toEqual({ front: 6, back: 5 });
    expect(s.pegs[1]).toEqual({ front: 2, back: 0 });
  });

  it('-1 within a hand reduces that hand', () => {
    let s = createGame(2);
    s = endBurst(tap(s, 0, 10, 0));
    s = tap(s, 0, 5, 5000);
    s = tap(s, 0, -1, 5100);
    expect(s.pegs[0]).toEqual({ front: 14, back: 10 });
  });

  it('a hand reduced to zero restores the back peg', () => {
    let s = createGame(2);
    s = endBurst(tap(s, 0, 10, 0));
    s = tap(s, 0, 1, 5000);
    s = tap(s, 0, -1, 5100);
    expect(s.pegs[0]).toEqual({ front: 10, back: 0 });
    s = endBurst(s);
    expect(s.pegs[0]).toEqual({ front: 10, back: 0 });
    expect(s.history).toHaveLength(1);
  });

  it('-1 after a hand pulls the front peg back without passing the back peg', () => {
    let s = createGame(2);
    s = endBurst(tap(s, 0, 10, 0));
    s = endBurst(tap(s, 0, 2, 5000));
    s = tap(s, 0, -1, 10_000);
    s = tap(s, 0, -1, 10_100);
    s = tap(s, 0, -1, 10_200);
    expect(s.pegs[0]).toEqual({ front: 10, back: 10 });
  });

  it('ignores -1 at the start', () => {
    const s = tap(createGame(2), 0, -1, 0);
    expect(s.pegs[0]).toEqual({ front: 0, back: 0 });
    expect(s.history).toHaveLength(0);
  });

  it('caps at 121 and records the winner when the burst ends', () => {
    let s = createGame(2);
    s = endBurst(tap(s, 0, 119, 0));
    s = tap(s, 0, 5, 5000);
    expect(s.pegs[0].front).toBe(121);
    expect(s.winner).toBeNull();
    s = endBurst(s);
    expect(s.winner).toBe(0);
    expect(s.wins[0]).toBe(1);
    // No more scoring once the game is won.
    expect(tap(s, 1, 5, 20_000).pegs[1].front).toBe(0);
  });

  it('a correction before the burst ends avoids a false win', () => {
    let s = createGame(2);
    s = endBurst(tap(s, 0, 116, 0));
    s = tap(s, 0, 5, 5000);
    s = tap(s, 0, -1, 5100);
    s = endBurst(s);
    expect(s.winner).toBeNull();
    expect(s.pegs[0].front).toBe(120);
  });

  it('ignores players beyond the player count', () => {
    const s = tap(createGame(2), 2, 5, 0);
    expect(s.pegs[2].front).toBe(0);
  });
});

describe('dragging pegs', () => {
  const base = () => {
    let s = createGame(3);
    s = endBurst(tap(s, 1, 10, 0));
    s = endBurst(tap(s, 1, 6, 5000));
    return s; // player 1: front 16, back 10
  };

  it('dragging the back peg past the front peg scores a new hand', () => {
    const s = movePeg(base(), 1, 'back', 22);
    expect(s.pegs[1]).toEqual({ front: 22, back: 16 });
  });

  it('dragging the back peg behind the front peg repositions it', () => {
    const s = movePeg(base(), 1, 'back', 12);
    expect(s.pegs[1]).toEqual({ front: 16, back: 12 });
  });

  it('dragging the front peg adjusts the score but not behind the back peg', () => {
    expect(movePeg(base(), 1, 'front', 18).pegs[1]).toEqual({ front: 18, back: 10 });
    expect(movePeg(base(), 1, 'front', 3).pegs[1]).toEqual({ front: 10, back: 10 });
  });

  it('dropping in place changes nothing', () => {
    const s0 = base();
    expect(movePeg(s0, 1, 'front', 16).history).toHaveLength(s0.history.length);
  });

  it('dragging to the game hole wins', () => {
    const s = movePeg(base(), 1, 'front', 121);
    expect(s.winner).toBe(1);
  });
});

describe('undo', () => {
  it('reverts a whole hand of taps at once', () => {
    let s = createGame(2);
    s = endBurst(tap(s, 0, 4, 0));
    s = tap(s, 0, 5, 5000);
    s = tap(s, 0, 1, 5100);
    s = undo(s);
    expect(s.pegs[0]).toEqual({ front: 4, back: 0 });
    expect(s.burst).toBeNull();
  });

  it('reverts a win and its tally', () => {
    let s = movePeg(createGame(2), 0, 'front', 121);
    expect(s.wins[0]).toBe(1);
    s = undo(s);
    expect(s.winner).toBeNull();
    expect(s.wins[0]).toBe(0);
  });

  it('does nothing with no history', () => {
    const s = createGame(2);
    expect(undo(s).pegs).toEqual(s.pegs);
  });
});

describe('games', () => {
  it('new game keeps the tally and gives the loser the crib', () => {
    let s = createGame(2);
    s = endBurst(tap(s, 1, 70, 0));
    s = movePeg(s, 0, 'front', 121);
    s = newGame(s);
    expect(s.wins).toEqual([1, 0, 0]);
    expect(s.crib).toBe(1);
    expect(s.pegs[0]).toEqual({ front: 0, back: 0 });
    expect(s.history).toHaveLength(0);
  });

  it('changing the player count resets the tally', () => {
    let s = movePeg(createGame(2), 0, 'front', 121);
    s = newGame(s, 3);
    expect(s.playerCount).toBe(3);
    expect(s.wins).toEqual([0, 0, 0]);
  });

  it('resets wins', () => {
    const s = resetWins(movePeg(createGame(2), 0, 'front', 121));
    expect(s.wins).toEqual([0, 0, 0]);
  });

  it('passes the crib around the table', () => {
    let s = createGame(3);
    s = passCrib(passCrib(s));
    expect(s.crib).toBe(2);
    expect(passCrib(s).crib).toBe(0);
  });

  it('classifies skunks', () => {
    expect(skunkLevel(95)).toBe('none');
    expect(skunkLevel(90)).toBe('skunk');
    expect(skunkLevel(60)).toBe('double');
  });
});
