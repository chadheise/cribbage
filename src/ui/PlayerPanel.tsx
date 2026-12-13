import { Pressable, StyleSheet, Text, View } from 'react-native';
import { haptics } from './haptics';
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
  compact: boolean;
  /** Overall size multiplier (bigger on tablets). */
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

export function PlayerPanel(p: Props) {
  const { theme, size, compact } = p;
  const btn = Math.round(56 * size);
  const scoreSize = Math.round((compact ? 52 : 48) * size);

  const info = (
    <View style={[styles.info, compact && styles.infoCompact, { gap: 3 }]}>
      <View style={styles.nameRow}>
        <View style={[styles.dot, { backgroundColor: p.color }]} />
        <Text style={[styles.name, { color: theme.text, fontSize: 16 * size }]} numberOfLines={1}>
          {p.name}
        </Text>
      </View>
      <View style={styles.nameRow}>
        <Text style={[styles.wins, { color: theme.muted, fontSize: 13 * size }]}>
          {p.wins === 1 ? '1 win' : `${p.wins} wins`}
        </Text>
        {p.showCrib && p.hasCrib && (
          <Pressable
            onPress={p.onPassCrib}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`${p.name} has the crib. Tap to pass the crib.`}
            style={[styles.crib, { borderColor: p.color }]}
          >
            <Text style={[styles.cribText, { color: p.color, fontSize: 11 * size }]}>CRIB</Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  const score = (
    <View style={styles.scoreBox} accessibilityLabel={`${p.name} score ${p.score}`}>
      <Text
        style={[styles.score, { color: p.color, fontSize: scoreSize, lineHeight: scoreSize * 1.1 }]}
        numberOfLines={1}
      >
        {p.score}
      </Text>
      <Text style={[styles.hand, { color: theme.muted, fontSize: 15 * size }]}>
        {p.hand === null ? ' ' : p.hand >= 0 ? `+${p.hand}` : `${p.hand}`}
      </Text>
    </View>
  );

  const buttons = (
    <View style={[styles.buttons, { gap: 8 * size }]}>
      {BUTTONS.map(({ delta, label }) => (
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
              height: btn,
              ...(compact ? { flex: 1, borderRadius: 16 } : { width: btn, borderRadius: btn / 2 }),
              backgroundColor: delta < 0 ? theme.surfaceAlt : p.color,
              opacity: p.disabled ? 0.35 : pressed ? 0.7 : 1,
              transform: [{ scale: pressed ? 0.94 : 1 }],
            },
          ]}
        >
          <Text style={[styles.buttonText, { color: delta < 0 ? theme.text : '#fff', fontSize: (compact ? 22 : 19) * size }]}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <View
      style={[
        styles.panel,
        compact && styles.panelCompact,
        { backgroundColor: theme.surface, borderColor: theme.border, padding: 10 * size },
      ]}
    >
      {compact ? (
        <>
          <View style={styles.compactTop}>
            {info}
            {score}
          </View>
          {buttons}
        </>
      ) : (
        <>
          {info}
          {score}
          {buttons}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  panelCompact: { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
  compactTop: { flexDirection: 'row', alignItems: 'center' },
  info: { flex: 1, minWidth: 0 },
  infoCompact: {},
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { fontWeight: '600', flexShrink: 1 },
  wins: { fontVariant: ['tabular-nums'] },
  crib: { borderWidth: 1.5, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  cribText: { fontWeight: '800', letterSpacing: 0.5 },
  scoreBox: { alignItems: 'flex-end', minWidth: 64 },
  score: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  hand: { fontWeight: '700', fontVariant: ['tabular-nums'], marginTop: -4 },
  buttons: { flexDirection: 'row', justifyContent: 'center' },
  button: { alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontWeight: '800' },
});
