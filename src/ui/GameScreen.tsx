import { Ionicons } from '@expo/vector-icons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BURST_MS, canPlayForSecond, canRedo, canScore, canUndo, isGameOver } from '../game/logic';
import { displayName } from '../state/settings';
import { useStore } from '../state/store';
import { Board } from './Board';
import { haptics } from './haptics';
import { BOARD_GAP, CLUSTER, computeLayout, EDGE, facingAngle, stackSeat } from './layout';
import { HistoryButtons, PlayerInfo, ScoreButtons } from './PlayerControls';
import { Scoreboard } from './Scoreboard';
import { SettingsSheet } from './SettingsSheet';
import { useTheme, type Theme } from './theme';
import { WinBanner } from './WinBanner';

const KEEP_AWAKE_TAG = 'cribbage-game';

export function GameScreen() {
  const theme = useTheme();
  const settings = useStore((s) => s.settings);
  const game = useStore((s) => s.game);
  const actions = useStore.getState();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const screen = useWindowDimensions();
  const safe = useSafeAreaInsets();
  // The screen is in portrait, but the game is laid out with the long edges at the top and
  // bottom, then turned a quarter turn clockwise to fit. Settings isn't turned. A window that
  // is already wider than tall (a browser, or a tablet that ignores the lock) needs no turn.
  const turned = screen.height > screen.width;
  const width = turned ? screen.height : screen.width;
  const height = turned ? screen.width : screen.height;
  const insets = turned
    ? { top: safe.right, right: safe.bottom, bottom: safe.left, left: safe.top }
    : safe;

  // The points a peg drag would add or remove, shown like a hand being scored.
  const [drag, setDrag] = useState<{ player: number; delta: number } | null>(null);

  const gameOver = isGameOver(game);
  useKeepAwakeWhilePlaying(!gameOver);

  // Close out a hand once the burst window passes.
  const burst = game.burst;
  useEffect(() => {
    if (!burst) return;
    const t = setTimeout(() => actions.endBurst(), Math.max(0, BURST_MS - (Date.now() - burst.lastAt)));
    return () => clearTimeout(t);
  }, [burst, actions]);

  // Celebrate a new win or second place (not one restored when the app reopens).
  const finished = Number(game.winner !== null) + Number(game.second !== null);
  const lastFinished = useRef(finished);
  useEffect(() => {
    if (finished > lastFinished.current) haptics.win();
    lastFinished.current = finished;
  }, [finished]);

  const n = game.playerCount;
  const players = Array.from({ length: n }, (_, i) => i);
  const names = players.map((i) => displayName(settings, i));
  const showTally = players.some((i) => game.wins[i] > 0 || game.skunks[i] > 0);

  const PAD = 6;
  const W = width - insets.left - insets.right - 2 * PAD;
  const H = height - insets.top - insets.bottom - 2 * PAD;
  const layout = useMemo(
    () => computeLayout(W, H, n, settings.boardStyle),
    [W, H, n, settings.boardStyle],
  );
  const { size, seatRows, stackRows, regions, arrangement } = layout;
  // Players at the bottom and both short edges: the bottom player is centred on their edge.
  const centred = arrangement === 'short';

  const info = (i: number) => (
    <PlayerInfo
      name={names[i]}
      color={settings.colors[i]}
      score={game.pegs[i].front}
      hand={drag?.player === i ? drag.delta : burst?.player === i ? burst.total : null}
      hasCrib={game.crib === i}
      size={size}
      theme={theme}
      onPassCrib={actions.passCrib}
    />
  );
  const scoreButtons = (i: number) => (
    <ScoreButtons
      name={names[i]}
      color={settings.colors[i]}
      disabled={!canScore(game, i)}
      size={size}
      onAdd={(d) => actions.addPoints(i, d)}
    />
  );
  const historyButtons = (i: number, vertical = false) => (
    <HistoryButtons
      name={names[i]}
      canUndo={canUndo(game, i)}
      canRedo={canRedo(game, i)}
      vertical={vertical}
      size={size}
      theme={theme}
      onUndo={() => actions.undo(i)}
      onRedo={() => actions.redo(i)}
    />
  );

  // One player's controls in a single row, for the long edges.
  const controls = (i: number) => (
    <View key={i} style={[styles.controls, { height: CLUSTER.row.h * size, gap: CLUSTER.rowGap * size }]}>
      {info(i)}
      {scoreButtons(i)}
      {historyButtons(i)}
    </View>
  );

  const tools = (
    <View style={styles.tools}>
      <IconButton icon="settings-sharp" label="Settings" theme={theme} size={size} onPress={() => setSettingsOpen(true)} />
    </View>
  );

  const board = (
    <View style={styles.board}>
      <Board
        geo={layout.geo}
        turned={turned}
        pegs={game.pegs}
        colors={settings.colors}
        theme={theme}
        movable={players.map((i) => canScore(game, i))}
        onMovePeg={actions.movePeg}
        onDrag={setDrag}
      />
    </View>
  );

  const scoreboard = (
    <Scoreboard
      players={players.map((i) => ({ name: names[i], color: settings.colors[i], score: game.pegs[i].front, wins: game.wins[i], skunks: game.skunks[i] }))}
      showTally={showTally}
      size={size}
      theme={theme}
    />
  );

  // A strip of controls along a long edge. The score card is always to the right of undo
  // and redo, as the player sees it.
  const strip = (ids: number[], withTools: boolean, flipped = false, atRight = false) => {
    if (ids.length === 0) return null;
    // When every edge has a player, centre the bottom one, as far as the space allows.
    if (centred && withTools) {
      const right = CLUSTER.scoreboard.w(n, true) * size + CLUSTER.tools.w(size) + CLUSTER.gap;
      return (
        <View style={styles.strip}>
          <View style={styles.side} />
          {controls(ids[0])}
          <View style={[styles.side, styles.spread, { minWidth: right }]}>
            {scoreboard}
            {tools}
          </View>
        </View>
      );
    }
    return (
      <View style={[styles.strip, flipped && styles.flipped, atRight && styles.atRight]}>
        {ids.map((i) => controls(i))}
        {scoreboard}
        {withTools && tools}
        {/* A lone player across the table gets the card mid-edge too, like player 1. */}
        {!withTools && !atRight && ids.length === 1 && <View style={{ width: CLUSTER.tools.w(size) }} />}
      </View>
    );
  };

  // One player's controls and score card in two rows.
  const twoRows = (i: number) => (
    <>
      <View style={[styles.spread, { height: CLUSTER.row.h * size }]}>
        {info(i)}
        {scoreboard}
      </View>
      <View style={styles.spread}>
        {scoreButtons(i)}
        {historyButtons(i)}
      </View>
    </>
  );

  // Controls and score card in one row or two, turned a quarter turn, for players at the short edges.
  const sideSeat = (i: number | undefined, angle: 90 | -90) => {
    if (i === undefined) return null;
    const w = CLUSTER.seat.w(seatRows) * size;
    const h = CLUSTER.seat.h(seatRows) * size;
    return (
      <View style={[styles.seat, { width: h }]}>
        <View style={{ width: h, height: w }}>
          <View
            style={[
              seatRows === 1 ? styles.spread : styles.seatRows,
              {
                position: 'absolute',
                width: w,
                height: h,
                left: (h - w) / 2,
                top: (w - h) / 2,
                transform: [{ rotate: `${angle}deg` }],
              },
            ]}
          >
            {seatRows === 1 ? (
              <>
                {info(i)}
                {scoreButtons(i)}
                {historyButtons(i)}
                {scoreboard}
              </>
            ) : (
              twoRows(i)
            )}
          </View>
        </View>
      </View>
    );
  };

  // One player's controls beside the 29. Three rows are name and score, buttons, then undo and
  // redo beside the score card.
  const stackedSeat = (i: number, flipped: boolean) => (
    <View style={[styles.seatRows, stackSeat(stackRows, size), flipped && styles.flipped]}>
      {stackRows === 2 ? (
        twoRows(i)
      ) : (
        <>
          {info(i)}
          {scoreButtons(i)}
          <View style={styles.spread}>
            {historyButtons(i, true)}
            {scoreboard}
          </View>
        </>
      )}
    </View>
  );

  let content;
  if (arrangement === 'stack') {
    // Both players' controls stand left of the 29, each at their own long edge.
    content = (
      <View style={styles.row}>
        <View style={styles.stackColumn}>
          {stackedSeat(regions.left[0], true)}
          {tools}
          {stackedSeat(regions.left[1], false)}
        </View>
        {board}
      </View>
    );
  } else {
    const bottom = strip(regions.bottom, true);
    const main = (
      <View style={styles.row}>
        {sideSeat(regions.left[0], 90)}
        <View style={styles.column}>
          {/* Beside a side seat, the top player's controls sit at their right end, away from it. */}
          {strip(regions.top, false, true, arrangement === 'wrap')}
          {board}
          {seatRows === 1 && bottom}
        </View>
        {sideSeat(regions.right[0], -90)}
      </View>
    );
    // One-row seats run the full height, with the bottom strip between them. Two-row seats
    // are deeper, so the strip goes below them, where it has the full width.
    content =
      seatRows === 1 ? (
        main
      ) : (
        <View style={styles.column}>
          {main}
          {bottom}
        </View>
      );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      {/* The clock and battery would sit sideways to the players. */}
      <StatusBar hidden />
      <View
        style={[
          styles.game,
          {
            width,
            height,
            left: (screen.width - width) / 2,
            top: (screen.height - height) / 2,
            paddingTop: insets.top + PAD,
            paddingBottom: insets.bottom + PAD,
            paddingLeft: insets.left + PAD,
            paddingRight: insets.right + PAD,
          },
          turned && styles.turned,
        ]}
      >
        {content}
      </View>
      {gameOver && (
        <WinBanner
          winner={game.winner!}
          second={game.second}
          names={settings.names.map((_, i) => displayName(settings, i))}
          colors={settings.colors}
          scores={game.pegs.map((p) => p.front)}
          wins={game.wins.slice(0, n)}
          skunkTally={game.skunks.slice(0, n)}
          theme={theme}
          angle={(turned ? 90 : 0) + facingAngle(layout, game.winner!)}
          onNewGame={actions.newGame}
          onUndo={() => actions.undo(game.second ?? game.winner!)}
          onPlayForSecond={canPlayForSecond(game) ? actions.playForSecond : null}
        />
      )}
      {settingsOpen && <SettingsSheet onClose={closeSettings} theme={theme} />}
    </View>
  );
}

function IconButton(props: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  theme: Theme;
  size: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={props.onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={props.label}
      style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.5 : 1 }]}
    >
      <Ionicons name={props.icon} size={Math.round(CLUSTER.tools.icon * props.size)} color={props.theme.muted} />
    </Pressable>
  );
}

function useKeepAwakeWhilePlaying(playing: boolean) {
  useEffect(() => {
    if (!playing) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [playing]);
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  game: { position: 'absolute' },
  turned: { transform: [{ rotate: '90deg' }] },
  column: { flex: 1, gap: BOARD_GAP },
  row: { flex: 1, flexDirection: 'row', gap: BOARD_GAP },
  board: { flex: 1 },
  strip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: CLUSTER.gap, paddingHorizontal: EDGE },
  controls: { flexDirection: 'row', alignItems: 'center' },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seatRows: { justifyContent: 'space-between' },
  side: { flex: 1 },
  seat: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', gap: 8 },
  flipped: { transform: [{ rotate: '180deg' }] },
  atRight: { justifyContent: 'flex-end', paddingLeft: CLUSTER.gap },
  tools: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  stackColumn: { alignItems: 'center', justifyContent: 'space-between', paddingLeft: EDGE },
  iconButton: { padding: CLUSTER.tools.pad },
});
