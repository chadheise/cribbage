import { Pressable, StyleSheet, Text, View } from 'react-native';
import { skunkLevel } from '../game/logic';
import type { Theme } from './theme';

interface Props {
  winner: number;
  names: string[];
  colors: string[];
  scores: number[];
  wins: number[];
  theme: Theme;
  onNewGame: () => void;
  onUndo: () => void;
}

export function WinBanner({ winner, names, colors, scores, wins, theme, onNewGame, onUndo }: Props) {
  const skunks = names
    .map((name, i) => ({ name, level: i === winner ? 'none' : skunkLevel(scores[i]) }))
    .filter((s) => s.level !== 'none')
    .map((s) => `${s.name} ${s.level === 'double' ? 'double skunked' : 'skunked'}`);

  return (
    <View style={styles.backdrop} pointerEvents="box-none">
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: colors[winner] }]}>
        <Text style={[styles.title, { color: colors[winner] }]}>{names[winner]} wins!</Text>
        {skunks.length > 0 && <Text style={[styles.skunk, { color: theme.skunk }]}>{skunks.join(' · ')}</Text>}
        <View style={styles.tally}>
          {names.map((name, i) => (
            <Text key={i} style={[styles.tallyText, { color: theme.text }]}>
              <Text style={{ color: colors[i], fontWeight: '700' }}>{name}</Text> {wins[i]}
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
        <Pressable onPress={onUndo} accessibilityRole="button" hitSlop={8}>
          <Text style={[styles.link, { color: theme.muted }]}>Undo last score</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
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
  skunk: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
  tally: { flexDirection: 'row', gap: 16, flexWrap: 'wrap', justifyContent: 'center' },
  tallyText: { fontSize: 16, fontVariant: ['tabular-nums'] },
  primary: { marginTop: 6, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 32 },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  link: { fontSize: 14, marginTop: 2 },
});
