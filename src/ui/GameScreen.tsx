import { Ionicons } from '@expo/vector-icons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BURST_MS } from '../game/logic';
import { displayName, type ScreenMode } from '../state/settings';
import { useStore } from '../state/store';
import { Board } from './Board';
import { haptics } from './haptics';
import { CLUSTER, computeLayout } from './layout';
import { PlayerControls } from './PlayerControls';
import { SettingsSheet } from './SettingsSheet';
import { useTheme, type Theme } from './theme';
import { WinBanner } from './WinBanner';

const KEEP_AWAKE_TAG = 'cribbage-game';

const ORIENTATION_LOCKS: Record<ScreenMode, ScreenOrientation.OrientationLock | null> = {
  auto: null,
  portrait: ScreenOrientation.OrientationLock.PORTRAIT_UP,
  landscape: ScreenOrientation.OrientationLock.LANDSCAPE,
  tabletop: ScreenOrientation.OrientationLock.PORTRAIT_UP,
};

export function GameScreen() {
  const theme = useTheme();
  const settings = useStore((s) => s.settings);
  const game = useStore((s) => s.game);
  const actions = useStore.getState();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  useOrientationLock(settings.screenMode);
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
  const tabletop = settings.screenMode === 'tabletop';

  const PAD = 8;
  const W = width - insets.left - insets.right - 2 * PAD;
  const H = height - insets.top - insets.bottom - 2 * PAD;
  const layout = useMemo(
    () => computeLayout(W, H, n, settings.boardStyle, tabletop),
    [W, H, n, settings.boardStyle, tabletop],
  );
  const { size, regions, arrangement } = layout;

  const controls = (i: number, orientation: 'row' | 'column') => (
    <PlayerControls
      key={i}
      name={names[i]}
      color={settings.colors[i]}
      score={game.pegs[i].front}
      wins={game.wins[i]}
      hand={burst && burst.player === i ? burst.total : null}
      hasCrib={game.crib === i}
      showCrib={settings.cribMarker}
      disabled={gameOver}
      orientation={orientation}
      size={size}
      theme={theme}
      onAdd={(d) => actions.addPoints(i, d)}
      onPassCrib={actions.passCrib}
    />
  );

  const tools = (direction: 'row' | 'column') => (
    <View style={[styles.tools, { flexDirection: direction }]}>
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
        progressFill={settings.progressFill}
        theme={theme}
        locked={gameOver}
        onMovePeg={actions.movePeg}
      />
    </View>
  );

  const strip = (ids: number[], withTools: boolean, flipped = false) =>
    ids.length > 0 || withTools ? (
      <View style={[styles.strip, flipped && styles.flipped]}>
        {ids.map((i) => controls(i, 'row'))}
        {withTools && tools('row')}
      </View>
    ) : null;

  const column = (ids: number[], withTools: boolean) =>
    ids.length > 0 || withTools ? (
      <View style={styles.columnStrip}>
        {ids.map((i) => controls(i, 'column'))}
        {withTools && tools('column')}
      </View>
    ) : null;

  // A row of controls turned a quarter turn, for players at the left and right table edges.
  const sideSeat = (i: number | undefined, angle: 90 | -90) => {
    if (i === undefined) return null;
    const w = CLUSTER.row.w * size;
    const h = CLUSTER.row.h * size;
    return (
      <View style={{ width: h, alignSelf: 'stretch', justifyContent: 'center' }}>
        <View style={{ width: h, height: w }}>
          <View
            style={{
              position: 'absolute',
              width: w,
              height: h,
              left: (h - w) / 2,
              top: (w - h) / 2,
              justifyContent: 'center',
              transform: [{ rotate: `${angle}deg` }],
            }}
          >
            {controls(i, 'row')}
          </View>
        </View>
      </View>
    );
  };

  let content;
  if (arrangement === 'tabletop') {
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
  } else if (arrangement === 'right' || arrangement === 'sides') {
    content = (
      <View style={styles.row}>
        {column(regions.left, false)}
        {board}
        {column(regions.right, true)}
      </View>
    );
  } else {
    content = (
      <View style={styles.column}>
        {strip(regions.top, false)}
        {board}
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
      <Ionicons name={props.icon} size={Math.round(26 * props.size)} color={props.theme.muted} />
    </Pressable>
  );
}

function useOrientationLock(mode: ScreenMode) {
  useEffect(() => {
    const lock = ORIENTATION_LOCKS[mode];
    (lock === null ? ScreenOrientation.unlockAsync() : ScreenOrientation.lockAsync(lock)).catch(() => {
      // Not supported on every platform (e.g. desktop browsers); the layout still adapts.
    });
  }, [mode]);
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
  columnStrip: { justifyContent: 'space-evenly', alignItems: 'center', gap: 10 },
  flipped: { transform: [{ rotate: '180deg' }] },
  tools: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  iconButton: { padding: 8 },
});
