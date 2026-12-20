import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { skunkLevel } from '../game/logic';
import type { Theme } from './theme';

interface Props {
  winner: number;
  /** Who came second, if the game was played on. */
  second: number | null;
  names: string[];
  colors: string[];
  scores: number[];
  wins: number[];
  /** Times each player has been skunked so far, doubles counting twice. */
  skunkTally: number[];
  theme: Theme;
  /** Degrees clockwise to turn the message on the screen, so it faces the winner. */
  angle: number;
  onNewGame: () => void;
  onUndo: () => void;
  /** Offers to play on for second place; null when that isn't possible. */
  onPlayForSecond: (() => void) | null;
}

export function WinBanner({ winner, second, names, colors, scores, wins, skunkTally, theme, angle, onNewGame, onUndo, onPlayForSecond }: Props) {
  const screen = useWindowDimensions();
  // The space for the card as the winner sees it, which is the screen on its side after a quarter turn.
  const sideways = angle % 180 !== 0;
  const width = sideways ? screen.height : screen.width;
  const height = sideways ? screen.width : screen.height;
  const players = wins.map((_, i) => i);
  // Skunks count from the moment of the win, so they don't apply once play has gone on.
  const skunks = players
    .map((i) => ({ name: names[i], level: i === winner || second !== null ? 'none' : skunkLevel(scores[i]) }))
    .filter((s) => s.level !== 'none')
    .map((s) => `${s.name} ${s.level === 'double' ? 'double skunked' : 'skunked'}`);

  return (
    <View style={styles.backdrop} pointerEvents="box-none">
      <View
        pointerEvents="box-none"
        style={[
          styles.area,
          {
            width,
            height,
            left: (screen.width - width) / 2,
            top: (screen.height - height) / 2,
            transform: [{ rotate: `${angle}deg` }],
          },
        ]}
      >
        <View testID="win-card" style={[styles.card, { backgroundColor: theme.surface, borderColor: colors[winner] }]}>
          <Text style={[styles.title, { color: colors[winner] }]}>{names[winner]} wins!</Text>
          {second !== null && (
            <Text style={[styles.second, { color: colors[second] }]}>{names[second]} takes second place</Text>
          )}
          {skunks.length > 0 && <Text style={[styles.skunk, { color: theme.skunk }]}>{skunks.join(' · ')}</Text>}
          <View style={styles.tally}>
            {players.map((i) => (
              <Text key={i} style={[styles.tallyText, { color: theme.text }]}>
                <Text style={{ color: colors[i], fontWeight: '700' }}>{names[i]}</Text> {wins[i]}W{skunkTally[i] > 0 ? ` ${skunkTally[i]}S` : ''}
              </Text>
            ))}
          </View>
          <Pressable
            onPress={onNewGame}
            accessibilityRole="button"
            style={({ pressed }) => [styles.primary, { backgroundColor: colors[winner], opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={styles.primaryText}>New game</Text>
          </Pressable>
          {onPlayForSecond && (
            <Pressable
              onPress={onPlayForSecond}
              accessibilityRole="button"
              style={({ pressed }) => [styles.secondary, { borderColor: theme.text, opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.secondaryText, { color: theme.text }]}>Play for second place</Text>
            </Pressable>
          )}
          <Pressable onPress={onUndo} accessibilityRole="button" hitSlop={8}>
            <Text style={[styles.link, { color: theme.muted }]}>Undo last score</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  area: { position: 'absolute', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    minWidth: 260,
    maxWidth: 380,
    borderRadius: 20,
    borderWidth: 2,
    padding: 22,
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  title: { fontSize: 30, fontWeight: '800', textAlign: 'center' },
  second: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  skunk: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
  tally: { flexDirection: 'row', gap: 16, flexWrap: 'wrap', justifyContent: 'center' },
  tallyText: { fontSize: 16, fontVariant: ['tabular-nums'] },
  primary: { marginTop: 6, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 32 },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  secondary: { borderRadius: 14, borderWidth: 1.5, paddingVertical: 10, paddingHorizontal: 24 },
  secondaryText: { fontSize: 16, fontWeight: '700' },
  link: { fontSize: 14, marginTop: 2 },
});
