import { Ionicons } from '@expo/vector-icons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BURST_MS } from '../game/logic';
import { displayName } from '../state/settings';
import { useStore } from '../state/store';
import { Board } from './Board';
import { haptics } from './haptics';
import { CLUSTER, computeLayout } from './layout';
import { PlayerControls } from './PlayerControls';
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
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  useKeepAwakeWhilePlaying(game.winner === null);

  // Close out a hand once the burst window passes.
  const burst = game.burst;
  useEffect(() => {
    if (!burst) return;
    const t = setTimeout(() => actions.endBurst(), Math.max(0, BURST_MS - (Date.now() - burst.lastAt)));
    return () => clearTimeout(t);
  }, [burst, actions]);

  // Celebrate a new win (not one restored when the app reopens).
  const lastWinner = useRef(game.winner);
  useEffect(() => {
    if (game.winner !== null && lastWinner.current === null) haptics.win();
    lastWinner.current = game.winner;
  }, [game.winner]);

  const n = game.playerCount;
  const players = Array.from({ length: n }, (_, i) => i);
  const names = players.map((i) => displayName(settings, i));
  const gameOver = game.winner !== null;

  const PAD = 6;
  const W = width - insets.left - insets.right - 2 * PAD;
  const H = height - insets.top - insets.bottom - 2 * PAD;
  const layout = useMemo(
    () => computeLayout(W, H, n, settings.boardStyle),
    [W, H, n, settings.boardStyle],
  );
  const { size, regions, arrangement } = layout;
  // Players at the bottom and both short edges: the bottom player is centred on their edge.
  const centred = arrangement === 'short';

  const controls = (i: number, stacked = false) => (
    <PlayerControls
      key={i}
      stacked={stacked}
      name={names[i]}
      color={settings.colors[i]}
      score={game.pegs[i].front}
      wins={game.wins[i]}
      hand={burst && burst.player === i ? burst.total : null}
      hasCrib={game.crib === i}
      showCrib={settings.cribMarker}
      disabled={gameOver}
      size={size}
      theme={theme}
      onAdd={(d) => actions.addPoints(i, d)}
      onPassCrib={actions.passCrib}
    />
  );

  const tools = (
    <View style={styles.tools}>
      <IconButton
        icon="arrow-undo"
        label="Undo"
        theme={theme}
        size={size}
        disabled={game.history.length === 0}
        onPress={actions.undo}
      />
      <IconButton icon="settings-sharp" label="Settings" theme={theme} size={size} onPress={() => setSettingsOpen(true)} />
    </View>
  );

  const board = (
    <View style={styles.board}>
      <Board
        geo={layout.geo}
        pegs={game.pegs}
        colors={settings.colors}
        theme={theme}
        locked={gameOver}
        onMovePeg={actions.movePeg}
      />
    </View>
  );

  const scoreboard = (
    <Scoreboard
      players={players.map((i) => ({ name: names[i], color: settings.colors[i], score: game.pegs[i].front }))}
      size={size}
      theme={theme}
    />
  );

  // A strip of controls along a long edge, with the score card between the players.
  const strip = (ids: number[], withTools: boolean, flipped = false, reversed = false) => {
    if (ids.length === 0) return null;
    // When every edge has a player, centre the bottom one with the card and tools either side.
    if (centred && withTools) {
      // Both sides share the free space equally, so the controls stay centred.
      const side = { flex: 1, minWidth: Math.max(CLUSTER.scoreboard.w, CLUSTER.tools.long) * size };
      return (
        <View style={styles.strip}>
          <View style={[side, styles.sideStart]}>{scoreboard}</View>
          {controls(ids[0])}
          <View style={[side, styles.sideEnd]}>{tools}</View>
        </View>
      );
    }
    return (
      <View style={[styles.strip, flipped && styles.flipped, reversed && styles.reversed]}>
        {controls(ids[0])}
        {scoreboard}
        {ids.slice(1).map((i) => controls(i))}
        {withTools && tools}
        {/* A lone player across the table gets the card mid-edge too, like player 1. */}
        {!withTools && ids.length === 1 && <View style={{ width: CLUSTER.tools.long * size }} />}
      </View>
    );
  };

  // Controls (and the score card) turned a quarter turn, for players at the short edges.
  const sideSeat = (i: number | undefined, angle: 90 | -90) => {
    if (i === undefined) return null;
    const w = (CLUSTER.row.w + CLUSTER.scoreboard.w) * size + CLUSTER.gap;
    const h = CLUSTER.row.h * size;
    return (
      <View style={[styles.seat, { width: h }]}>
        <View style={{ width: h, height: w }}>
          <View
            style={{
              position: 'absolute',
              width: w,
              height: h,
              left: (h - w) / 2,
              top: (w - h) / 2,
              flexDirection: 'row',
              alignItems: 'center',
              gap: CLUSTER.gap,
              transform: [{ rotate: `${angle}deg` }],
            }}
          >
            {controls(i)}
            {scoreboard}
          </View>
        </View>
      </View>
    );
  };

  // A column of one player's controls in three rows: name and score, buttons, score card.
  const stackedSeat = (i: number, flipped: boolean) => (
    <View style={[styles.stackSeat, flipped && styles.flipped]}>
      {controls(i, true)}
      {scoreboard}
    </View>
  );

  let content;
  if (arrangement === 'stack') {
    // The 29 stands upright between columns of controls, each on its player's right:
    // player 1 (bottom) on the right, player 2 (top) on the left, turned to face the top.
    content = (
      <View style={styles.row}>
        <View style={[styles.stackColumn, { justifyContent: 'space-between' }]}>
          {stackedSeat(regions.left[0], true)}
          {tools}
        </View>
        {board}
        <View style={[styles.stackColumn, { justifyContent: 'flex-end' }]}>{stackedSeat(regions.right[0], false)}</View>
      </View>
    );
  } else if (arrangement === 'wrap') {
    // The short-edge seat runs the full height, beside both long-edge strips.
    content = (
      <View style={styles.row}>
        <View style={styles.column}>
          {/* The top player's controls sit at their right end, away from the side seat. */}
          {strip(regions.top, false, true, true)}
          {board}
          {strip(regions.bottom, true)}
        </View>
        {sideSeat(regions.right[0], -90)}
      </View>
    );
  } else {
    content = (
      <View style={styles.column}>
        {strip(regions.top, false, true)}
        <View style={styles.row}>
          {sideSeat(regions.left[0], 90)}
          {board}
          {sideSeat(regions.right[0], -90)}
        </View>
        {strip(regions.bottom, true)}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: theme.bg,
          paddingTop: insets.top + PAD,
          paddingBottom: insets.bottom + PAD,
          paddingLeft: insets.left + PAD,
          paddingRight: insets.right + PAD,
        },
      ]}
    >
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      {content}
      {gameOver && (
        <WinBanner
          winner={game.winner!}
          names={names}
          colors={settings.colors.slice(0, n)}
          scores={players.map((i) => game.pegs[i].front)}
          wins={game.wins.slice(0, n)}
          theme={theme}
          onNewGame={actions.newGame}
          onUndo={actions.undo}
        />
      )}
      <SettingsSheet visible={settingsOpen} onClose={() => setSettingsOpen(false)} theme={theme} />
    </View>
  );
}

function IconButton(props: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  theme: Theme;
  size: number;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={props.label}
      style={({ pressed }) => [styles.iconButton, { opacity: props.disabled ? 0.3 : pressed ? 0.5 : 1 }]}
    >
      <Ionicons name={props.icon} size={Math.round(34 * props.size)} color={props.theme.muted} />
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
  screen: { flex: 1 },
  column: { flex: 1, gap: 6 },
  row: { flex: 1, flexDirection: 'row', gap: 6 },
  board: { flex: 1 },
  strip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  // The score card sits right beside the centred player's controls.
  sideStart: { alignItems: 'flex-end' },
  sideEnd: { alignItems: 'flex-end' },
  seat: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', gap: 8 },
  flipped: { transform: [{ rotate: '180deg' }] },
  reversed: { flexDirection: 'row-reverse' },
  tools: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  stackColumn: { alignItems: 'center' },
  stackSeat: { alignItems: 'center', gap: CLUSTER.gap },
  iconButton: { padding: 10 },
});
