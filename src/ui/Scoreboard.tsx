import { StyleSheet, Text, View } from 'react-native';
import { CLUSTER } from './layout';
import type { Theme } from './theme';

interface Props {
  players: { name: string; color: string; score: number; wins: number; skunks: number }[];
  /** Whether to list games won and skunks suffered, after each score. */
  showTally: boolean;
  size: number;
  theme: Theme;
}

/**
 * A card listing every player's score, games won and skunks, shown at each player's edge of the screen so
 * nobody has to read the other side's numbers upside down. Large enough to read at a
 * glance, but in the text colour on a tinted card so a player's own score still leads.
 */
export function Scoreboard({ players, showTally, size: s, theme }: Props) {
  const tallySize = (players.length > 2 ? 15 : 17) * s;
  const tallyStyle = [styles.tally, { color: theme.muted, fontSize: tallySize }];
  // Skunks get a column of their own once anyone has one, so the wins stay lined up.
  const mostSkunks = Math.max(...players.map((p) => p.skunks));
  const skunkWidth = (String(mostSkunks).length * 0.65 + 0.7) * tallySize;
  return (
    <View
      accessibilityLabel={`Scores: ${players.map((p) => `${p.name} ${p.score}${showTally ? `, ${p.wins} ${p.wins === 1 ? 'win' : 'wins'}${p.skunks ? `, ${p.skunks} ${p.skunks === 1 ? 'skunk' : 'skunks'}` : ''}` : ''}`).join('; ')}`}
      style={[
        styles.card,
        {
          width: CLUSTER.scoreboard.w(players.length, showTally) * s,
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
          {showTally && (
            <View style={[styles.tallies, { gap: 5 * s }]}>
              <Text allowFontScaling={false} style={tallyStyle}>
                {p.wins}W
              </Text>
              {mostSkunks > 0 && (
                <Text allowFontScaling={false} style={[tallyStyle, { minWidth: skunkWidth }]}>
                  {p.skunks > 0 ? `${p.skunks}S` : ''}
                </Text>
              )}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 10, justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center' },
  tallies: { marginLeft: 'auto', flexDirection: 'row' },
  tally: { textAlign: 'right', fontWeight: '600', fontVariant: ['tabular-nums'] },
  score: { fontWeight: '800', fontVariant: ['tabular-nums'] },
});
