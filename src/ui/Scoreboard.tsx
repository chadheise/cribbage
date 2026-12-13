import { StyleSheet, Text, View } from 'react-native';
import { CLUSTER } from './layout';
import type { Theme } from './theme';

interface Props {
  players: { name: string; color: string; score: number }[];
  size: number;
  theme: Theme;
}

/**
 * A small card listing every player's score, shown at each player's edge of the screen so
 * nobody has to read the other side's numbers upside down. Deliberately quieter than a
 * player's own score: small, in the text colour, on a tinted card.
 */
export function Scoreboard({ players, size: s, theme }: Props) {
  return (
    <View
      accessibilityLabel={`Scores: ${players.map((p) => `${p.name} ${p.score}`).join(', ')}`}
      style={[
        styles.card,
        {
          width: CLUSTER.scoreboard.w * s,
          paddingVertical: 4 * s,
          paddingHorizontal: 8 * s,
          backgroundColor: theme.dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
        },
      ]}
    >
      {players.map((p, i) => (
        <View key={i} style={[styles.line, { gap: 6 * s }]}>
          <View style={{ width: 9 * s, height: 9 * s, borderRadius: 5 * s, backgroundColor: p.color }} />
          <Text
            style={[
              styles.score,
              { color: theme.text, fontSize: (players.length > 2 ? 14 : 16) * s, lineHeight: (players.length > 2 ? 18 : 21) * s },
            ]}
          >
            {p.score}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 10, justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center' },
  score: { fontWeight: '700', fontVariant: ['tabular-nums'] },
});
