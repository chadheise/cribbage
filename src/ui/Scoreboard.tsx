import { StyleSheet, Text, View } from 'react-native';
import { CLUSTER } from './layout';
import type { Theme } from './theme';

interface Props {
  players: { name: string; color: string; score: number }[];
  size: number;
  theme: Theme;
}

/**
 * A card listing every player's score, shown at each player's edge of the screen so
 * nobody has to read the other side's numbers upside down. Large enough to read at a
 * glance, but in the text colour on a tinted card so a player's own score still leads.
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
          paddingHorizontal: 10 * s,
          backgroundColor: theme.dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
        },
      ]}
    >
      {players.map((p, i) => (
        <View key={i} style={[styles.line, { gap: 8 * s }]}>
          <View style={{ width: 14 * s, height: 14 * s, borderRadius: 7 * s, backgroundColor: p.color }} />
          <Text
            style={[
              styles.score,
              { color: theme.text, fontSize: (players.length > 2 ? 22 : 30) * s, lineHeight: (players.length > 2 ? 24 : 34) * s },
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
  score: { fontWeight: '800', fontVariant: ['tabular-nums'] },
});
