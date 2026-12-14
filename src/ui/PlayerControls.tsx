import { Pressable, StyleSheet, Text, View } from 'react-native';
import { HandBadge } from './HandBadge';
import { haptics } from './haptics';
import { CLUSTER } from './layout';
import type { Theme } from './theme';

interface Props {
  name: string;
  color: string;
  score: number;
  wins: number;
  hand: number | null;
  hasCrib: boolean;
  showCrib: boolean;
  disabled: boolean;
  size: number;
  theme: Theme;
  onAdd: (delta: number) => void;
  onPassCrib: () => void;
  /** Name and score above the buttons, rather than beside them. */
  stacked?: boolean;
}

const BUTTONS = [
  { delta: -1, label: '−1' },
  { delta: 1, label: '+1' },
  { delta: 5, label: '+5' },
];

/** One player's score and buttons, drawn straight onto the board surface. */
export function PlayerControls(p: Props) {
  const { theme, size: s } = p;
  const btn = Math.round(64 * s);
  const scoreSize = Math.round(52 * s);
  const gap = 10 * s;
  // Stacked, the name and score span the button row.
  const infoWidth = p.stacked ? 3 * btn + 2 * gap : 146 * s;

  const crib = p.showCrib && p.hasCrib && (
    <Pressable
      onPress={p.onPassCrib}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={`${p.name} has the crib. Tap to pass the crib.`}
      style={[styles.crib, { borderColor: p.color }]}
    >
      <Text style={[styles.cribText, { color: p.color, fontSize: 13 * s }]}>CRIB</Text>
    </Pressable>
  );

  const info = (
    <View style={[styles.info, { width: infoWidth }]}>
      <View style={styles.nameRow}>
        <Text style={[styles.name, { color: theme.text, fontSize: 18 * s }]} numberOfLines={1}>
          {p.name}
          <Text style={{ color: theme.muted, fontWeight: '500' }}>{`  ${p.wins}W`}</Text>
        </Text>
        {crib}
      </View>
      <View style={styles.scoreRow}>
        <Text
          style={[styles.score, { color: p.color, fontSize: scoreSize, lineHeight: scoreSize * 1.08 }]}
          accessibilityLabel={`${p.name} score ${p.score}`}
        >
          {p.score}
        </Text>
        <HandBadge hand={p.hand} color={p.color} size={s} />
      </View>
    </View>
  );

  const buttons = (
    <View style={[styles.buttons, { gap }]}>
      {BUTTONS.map(({ delta, label }) => {
        const minus = delta < 0;
        return (
          <Pressable
            key={delta}
            disabled={p.disabled}
            onPressIn={() => {
              haptics.tap();
              p.onAdd(delta);
            }}
            accessibilityRole="button"
            accessibilityLabel={`${label} point for ${p.name}`}
            style={({ pressed }) => [
              styles.button,
              {
                width: btn,
                height: btn,
                borderRadius: btn / 2,
                backgroundColor: minus ? 'transparent' : p.color,
                borderColor: minus ? theme.muted : p.color,
                opacity: p.disabled ? 0.35 : pressed ? 0.65 : 1,
                transform: [{ scale: pressed ? 0.92 : 1 }],
              },
            ]}
          >
            <Text style={[styles.buttonText, { color: minus ? theme.text : '#fff', fontSize: 24 * s }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  if (p.stacked) {
    return (
      <View style={{ gap }}>
        {info}
        {buttons}
      </View>
    );
  }

  return (
    <View style={[styles.row, { height: CLUSTER.row.h * s, gap }]}>
      {info}
      {buttons}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  info: { justifyContent: 'center' },
  name: { fontWeight: '700', flexShrink: 1 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  score: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  crib: { borderWidth: 1.5, borderRadius: 5, paddingHorizontal: 4, paddingVertical: 1 },
  cribText: { fontWeight: '800', letterSpacing: 0.5 },
  buttons: { flexDirection: 'row' },
  button: { alignItems: 'center', justifyContent: 'center', borderWidth: 2.5 },
  buttonText: { fontWeight: '800' },
});
