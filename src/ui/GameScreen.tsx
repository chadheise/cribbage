import { Ionicons } from '@expo/vector-icons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BURST_MS } from '../game/logic';
import { displayName, type ScreenMode } from '../state/settings';
import { useStore } from '../state/store';
import { Board } from './Board';
import { haptics } from './haptics';
import { PlayerPanel } from './PlayerPanel';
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
  const tabletop = settings.screenMode === 'tabletop';
  const landscape = !tabletop && width > height;
  const size = Math.max(0.85, Math.min(1.5, Math.min(width, height) / 400));
  const gameOver = game.winner !== null;

  const panel = (i: number, compact = false, panelSize = size) => (
    <PlayerPanel
      key={i}
      name={names[i]}
      color={settings.colors[i]}
      score={game.pegs[i].front}
      wins={game.wins[i]}
      hand={burst && burst.player === i ? burst.total : null}
      hasCrib={game.crib === i}
      showCrib={settings.cribMarker}
      disabled={gameOver}
      compact={compact}
      size={panelSize}
      theme={theme}
      onAdd={(d) => actions.addPoints(i, d)}
      onPassCrib={actions.passCrib}
    />
  );

  const toolbar = (
    <View style={styles.toolbar}>
      <IconButton
        icon="arrow-undo"
        label="Undo"
        theme={theme}
        disabled={game.history.length === 0}
        onPress={actions.undo}
      />
      <IconButton icon="settings-sharp" label="Settings" theme={theme} onPress={() => setSettingsOpen(true)} />
    </View>
  );

  const board = (
    <View style={styles.board}>
      <Board
        style={settings.boardStyle}
        playerCount={n}
        pegs={game.pegs}
        colors={settings.colors}
        progressFill={settings.progressFill}
        theme={theme}
        locked={gameOver}
        onMovePeg={actions.movePeg}
      />
    </View>
  );

  let content;
  if (tabletop) {
    // Player 1 sits at the bottom; everyone else faces them from the far side.
    const across = players.slice(1);
    content = (
      <View style={styles.column}>
        <View style={styles.flipped}>
          {across.map((i) => (
            <View key={i} style={styles.flex}>
              {panel(i, n === 3, n === 3 ? Math.min(size, 1.1) : size)}
            </View>
          ))}
        </View>
        {board}
        {toolbar}
        {panel(0)}
      </View>
    );
  } else if (landscape) {
    // The board is roughly as wide as it is tall; the panels get the rest of the width.
    const availW = width - insets.left - insets.right - 30;
    const availH = height - insets.top - insets.bottom - 14;
    const sideWidth = Math.min(520, Math.max(320, availW - availH, availW * 0.36));
    content = (
      <View style={styles.row}>
        {board}
        <View style={[styles.side, { width: sideWidth }]}>
          {toolbar}
          {players.map((i) => panel(i, false, Math.min(size, sideWidth / 360)))}
        </View>
      </View>
    );
  } else {
    // Portrait: the board is about as tall as the screen is wide, so give the panels the
    // remaining height. With room to spare they stack name/score over wide buttons.
    const innerW = Math.min(760, width - insets.left - insets.right - 20);
    const innerH = height - insets.top - insets.bottom - 14;
    const boardH = Math.min(innerW, innerH * 0.62);
    const perPanel = (innerH - boardH - 44) / n - 8;
    const roomy = perPanel >= 165;
    const panelSize = roomy ? Math.min(size * 1.15, perPanel / 150) : size;
    content = (
      <View style={styles.column}>
        {toolbar}
        {board}
        {players.map((i) => panel(i, roomy, panelSize))}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: theme.bg,
          paddingTop: insets.top + 6,
          paddingBottom: insets.bottom + 8,
          paddingLeft: insets.left + 10,
          paddingRight: insets.right + 10,
        },
      ]}
    >
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <View style={[styles.inner, { maxWidth: landscape ? undefined : 760 }]}>{content}</View>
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
      <Ionicons name={props.icon} size={24} color={props.theme.muted} />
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
  inner: { flex: 1, width: '100%', alignSelf: 'center' },
  column: { flex: 1, gap: 8 },
  row: { flex: 1, flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  flipped: { flexDirection: 'row', gap: 10, flexShrink: 0, transform: [{ rotate: '180deg' }] },
  side: { gap: 8, justifyContent: 'center' },
  board: { flex: 1, minHeight: 120 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  iconButton: { padding: 6 },
});
