import { Pressable, StyleSheet, Text, View } from 'react-native';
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
}

const BUTTONS = [
  { delta: -1, label: '−1' },
  { delta: 1, label: '+1' },
  { delta: 5, label: '+5' },
];

/** One player's score and buttons, drawn straight onto the board surface. */
export function PlayerControls(p: Props) {
  const { theme, size: s } = p;
  const btn = Math.round(52 * s);
  const scoreSize = Math.round(40 * s);
  const handText = p.hand === null ? ' ' : p.hand >= 0 ? `+${p.hand}` : `${p.hand}`;

  const crib = p.showCrib && p.hasCrib && (
    <Pressable
      onPress={p.onPassCrib}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={`${p.name} has the crib. Tap to pass the crib.`}
      style={[styles.crib, { borderColor: p.color }]}
    >
      <Text style={[styles.cribText, { color: p.color, fontSize: 10 * s }]}>CRIB</Text>
    </Pressable>
  );

  const info = (
    <View style={[styles.info, { width: 112 * s }]}>
      <View style={styles.nameRow}>
        <Text style={[styles.name, { color: theme.text, fontSize: 14 * s }]} numberOfLines={1}>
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
        <Text style={[styles.hand, { color: theme.text, fontSize: 15 * s }]}>{handText}</Text>
      </View>
    </View>
  );

  const buttons = (
    <View style={[styles.buttons, { gap: 8 * s }]}>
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
            <Text style={[styles.buttonText, { color: minus ? theme.text : '#fff', fontSize: 18 * s }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View
      style={[styles.row, { height: CLUSTER.row.h * s, gap: 8 * s }]}
    >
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
  hand: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  crib: { borderWidth: 1.5, borderRadius: 5, paddingHorizontal: 4, paddingVertical: 1 },
  cribText: { fontWeight: '800', letterSpacing: 0.5 },
  buttons: { flexDirection: 'row' },
  button: { alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  buttonText: { fontWeight: '800' },
});
