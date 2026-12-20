import {
  addPoints,
  BURST_MS,
  canPlayForSecond,
  canRedo,
  canScore,
  canUndo,
  createGame,
  dragPegs,
  endBurst,
  isGameOver,
  movePeg,
  newGame,
  passCrib,
  playForSecond,
  redo,
  resetWins,
  restoreGame,
  setPlayerCount,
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
    expect(s.undo[0]).toHaveLength(1);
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
    expect(s.undo[0]).toHaveLength(0);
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
    expect(movePeg(s0, 1, 'front', 16)).toBe(s0);
  });

  it('previews where a drag would leave the pegs', () => {
    const pegs = { front: 16, back: 10 };
    expect(dragPegs(pegs, 'back', 22)).toEqual({ front: 22, back: 16 });
    expect(dragPegs(pegs, 'back', 12)).toEqual({ front: 16, back: 12 });
    expect(dragPegs(pegs, 'front', 3)).toEqual({ front: 10, back: 10 });
  });

  it('dragging to the game hole wins', () => {
    const s = movePeg(base(), 1, 'front', 121);
    expect(s.winner).toBe(1);
  });
});

describe('undo and redo', () => {
  it('reverts and restores a whole hand of taps at once', () => {
    let s = createGame(2);
    s = endBurst(tap(s, 0, 4, 0));
    s = tap(s, 0, 5, 5000);
    s = tap(s, 0, 1, 5100);
    s = undo(s, 0);
    expect(s.pegs[0]).toEqual({ front: 4, back: 0 });
    expect(s.burst).toBeNull();
    s = redo(s, 0);
    expect(s.pegs[0]).toEqual({ front: 10, back: 4 });
    expect(canRedo(s, 0)).toBe(false);
  });

  it("leaves other players' scores and hands alone", () => {
    let s = createGame(3);
    s = endBurst(tap(s, 0, 4, 0));
    s = endBurst(tap(s, 1, 7, 5000));
    s = tap(s, 2, 2, 10_000);
    s = undo(s, 0);
    expect(s.pegs.map((p) => p.front)).toEqual([0, 7, 2]);
    expect(s.burst?.player).toBe(2);
    expect(canRedo(s, 1)).toBe(false);
  });

  it('keeps redo when another player scores, but not when the same player does', () => {
    let s = endBurst(tap(createGame(2), 0, 4, 0));
    s = undo(s, 0);
    s = endBurst(tap(s, 1, 5, 5000));
    expect(canRedo(s, 0)).toBe(true);
    s = endBurst(tap(s, 0, 1, 10_000));
    expect(canRedo(s, 0)).toBe(false);
  });

  it('takes back a win and its tally, and redoes it', () => {
    let s = movePeg(createGame(2), 0, 'front', 121);
    expect(s.wins[0]).toBe(1);
    s = undo(s, 0);
    expect(s.winner).toBeNull();
    expect(s.wins[0]).toBe(0);
    s = redo(s, 0);
    expect(s.winner).toBe(0);
    expect(s.wins[0]).toBe(1);
  });

  it('only undoes the winning score once the game is over', () => {
    let s = movePeg(createGame(2), 1, 'front', 50);
    s = movePeg(s, 0, 'front', 121);
    expect(canUndo(s, 0)).toBe(true);
    expect(canUndo(s, 1)).toBe(false);
    expect(undo(s, 1).pegs[1].front).toBe(50);
  });

  it('does nothing with no history', () => {
    const s = createGame(2);
    expect(undo(s, 0)).toBe(s);
    expect(redo(s, 0)).toBe(s);
  });
});

describe('playing for second place', () => {
  const won = () => {
    let s = movePeg(createGame(3), 1, 'front', 100);
    s = movePeg(s, 2, 'front', 80);
    return movePeg(s, 0, 'front', 121);
  };

  it('is only offered with three players, after a win', () => {
    expect(canPlayForSecond(createGame(3))).toBe(false);
    expect(canPlayForSecond(movePeg(createGame(2), 0, 'front', 121))).toBe(false);
    expect(canPlayForSecond(won())).toBe(true);
  });

  it('lets the other two play on, without another win', () => {
    let s = playForSecond(won());
    expect(isGameOver(s)).toBe(false);
    expect([0, 1, 2].map((i) => canScore(s, i))).toEqual([false, true, true]);
    s = movePeg(s, 2, 'front', 121);
    expect(isGameOver(s)).toBe(true);
    expect([s.winner, s.second]).toEqual([0, 2]);
    expect(s.wins).toEqual([1, 0, 0]);
    expect(canPlayForSecond(s)).toBe(false);
    // Taking back the last score resumes play for second.
    s = undo(s, 2);
    expect(s.second).toBeNull();
    expect(isGameOver(s)).toBe(false);
    expect(newGame(s)).toMatchObject({ winner: null, second: null, playOn: false, wins: [1, 0, 0] });
  });

  it('passes the crib between the two still playing', () => {
    let s = playForSecond(won()); // the winner had the crib
    expect(s.crib).toBe(1);
    s = passCrib(s);
    expect(s.crib).toBe(2);
    expect(passCrib(s).crib).toBe(1);
  });

  it('undoes second place, then the win', () => {
    const s = movePeg(playForSecond(won()), 1, 'front', 121);
    const u = undo(undo(s, 1), 0);
    expect(u).toMatchObject({ winner: null, second: null, playOn: false, wins: [0, 0, 0] });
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
    expect(canUndo(s, 0)).toBe(false);
  });

  it('changing the player count keeps scores, wins and undo', () => {
    let s = newGame(movePeg(createGame(2), 0, 'front', 121));
    s = movePeg(s, 1, 'front', 30);
    s = setPlayerCount(s, 3);
    expect(s.playerCount).toBe(3);
    expect(s.pegs.map((p) => p.front)).toEqual([0, 30, 0]);
    expect(s.wins).toEqual([1, 0, 0]);
    expect(canUndo(s, 1)).toBe(true);
    // A third player who sits out gets their score back on returning.
    s = movePeg(s, 2, 'front', 12);
    s = passCrib(s);
    s = setPlayerCount({ ...s, crib: 2 }, 2);
    expect(s.crib).toBe(0);
    expect(setPlayerCount(s, 3).pegs[2].front).toBe(12);
  });

  it('keeps the third player win when they drop out', () => {
    const s = setPlayerCount(movePeg(createGame(3), 2, 'front', 121), 2);
    expect(s.wins).toEqual([0, 0, 1]);
    expect(newGame(s).wins).toEqual([0, 0, 1]);
  });

  it('restores a game saved by an older version', () => {
    const { undo: _u, redo: _r, second: _s, playOn: _p, ...old } = movePeg(createGame(2), 0, 'front', 40);
    const s = restoreGame({ ...old, history: [] } as Partial<GameState>);
    expect(s.pegs[0].front).toBe(40);
    expect(canUndo(s, 0)).toBe(false);
    expect(s).not.toHaveProperty('history');
  });

  describe('skunk tally', () => {
    const at = (...scores: number[]) =>
      scores.reduce((s, score, i) => (score ? movePeg(s, i, 'front', score) : s), createGame(scores.length));
    const win = (s: GameState, player: number) => movePeg(s, player, 'front', 121);

    it('counts a skunk as one and a double skunk as two, against the loser', () => {
      expect(win(at(0, 91), 0).skunks).toEqual([0, 0, 0]);
      expect(win(at(0, 90), 0).skunks).toEqual([0, 1, 0]);
      expect(win(at(0, 60), 0).skunks).toEqual([0, 2, 0]);
      expect(win(at(0, 70, 30), 0).skunks).toEqual([0, 1, 2]);
    });

    it('adds up over games: one win, a skunk and a double skunk is 1W 3S', () => {
      let s = newGame(win(at(0, 100), 0));
      s = newGame(win(movePeg(s, 0, 'front', 80), 1));
      s = win(movePeg(s, 0, 'front', 40), 1);
      expect([s.wins[0], s.skunks[0]]).toEqual([1, 3]);
    });

    it('takes back only that win\'s skunks on undo, and counts them again on redo', () => {
      let s = win(newGame(win(at(0, 80), 0)), 0);
      expect(s.skunks).toEqual([0, 3, 0]);
      s = undo(s, 0);
      expect(s.skunks).toEqual([0, 1, 0]);
      expect(redo(s, 0).skunks).toEqual([0, 3, 0]);
    });

    it('is settled by the first win, whatever happens in the play for second', () => {
      const s = movePeg(playForSecond(win(at(0, 80, 95), 0)), 1, 'front', 121);
      expect(s.second).toBe(1);
      expect(s.skunks).toEqual([0, 1, 0]);
    });

    it('starts from zero for games saved without it, and resets with the wins', () => {
      const { skunks, winSkunks, ...old } = win(at(0, 80), 0);
      expect([skunks, winSkunks]).toEqual([[0, 1, 0], [0, 1, 0]]);
      expect(undo(restoreGame(old), 0).skunks).toEqual([0, 0, 0]);
      expect(resetWins(win(at(0, 80), 0)).skunks).toEqual([0, 0, 0]);
    });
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
