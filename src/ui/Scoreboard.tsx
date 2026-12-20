import { StyleSheet, Text, View } from 'react-native';
import { CLUSTER } from './layout';
import type { Theme } from './theme';

interface Props {
  players: { name: string; color: string; score: number; wins: number }[];
  /** Whether to list games won, after each score. */
  showWins: boolean;
  size: number;
  theme: Theme;
}

/**
 * A card listing every player's score and games won, shown at each player's edge of the screen so
 * nobody has to read the other side's numbers upside down. Large enough to read at a
 * glance, but in the text colour on a tinted card so a player's own score still leads.
 */
export function Scoreboard({ players, showWins, size: s, theme }: Props) {
  return (
    <View
      accessibilityLabel={`Scores: ${players.map((p) => `${p.name} ${p.score}${showWins ? `, ${p.wins} ${p.wins === 1 ? 'win' : 'wins'}` : ''}`).join('; ')}`}
      style={[
        styles.card,
        {
          width: CLUSTER.scoreboard.w(players.length, showWins) * s,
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
            allowFontScaling={false}
            style={[
              styles.score,
              { color: theme.text, fontSize: (players.length > 2 ? 22 : 30) * s, lineHeight: (players.length > 2 ? 24 : 34) * s },
            ]}
          >
            {p.score}
          </Text>
          {showWins && (
            <Text allowFontScaling={false} style={[styles.wins, { color: theme.muted, fontSize: 17 * s }]}>
              {p.wins}W
            </Text>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 10, justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center' },
  wins: { marginLeft: 'auto', fontWeight: '600', fontVariant: ['tabular-nums'] },
  score: { fontWeight: '800', fontVariant: ['tabular-nums'] },
});
