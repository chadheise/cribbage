import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { HandBadge } from './HandBadge';
import { haptics } from './haptics';
import { CLUSTER } from './layout';
import type { Theme } from './theme';

// Text here is sized to the layout, so it ignores the system text size: enlarged scores
// would run into the buttons.

interface InfoProps {
  name: string;
  color: string;
  score: number;
  /** Points being added or removed right now, or null. */
  hand: number | null;
  hasCrib: boolean;
  size: number;
  theme: Theme;
  onPassCrib: () => void;
}

/** A player's name, crib marker and score. Wide enough for "121" beside "+121". */
export function PlayerInfo({ name, color, score, hand, hasCrib, size: s, theme, onPassCrib }: InfoProps) {
  const scoreSize = Math.round(52 * s);
  return (
    <View style={[styles.info, { width: CLUSTER.info.w * s }]}>
      <View style={styles.nameRow}>
        <Text style={[styles.name, { color: theme.text, fontSize: 18 * s }]} numberOfLines={1} allowFontScaling={false}>
          {name}
        </Text>
        {hasCrib && (
          <Pressable
            onPress={onPassCrib}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`${name} has the crib. Tap to pass the crib.`}
            style={[styles.crib, { borderColor: color }]}
          >
            <Text style={[styles.cribText, { color, fontSize: 13 * s }]} allowFontScaling={false}>
              CRIB
            </Text>
          </Pressable>
        )}
      </View>
      <View style={styles.scoreRow}>
        <Text
          style={[styles.score, { color, fontSize: scoreSize, lineHeight: scoreSize * 1.08 }]}
          allowFontScaling={false}
          accessibilityLabel={`${name} score ${score}`}
        >
          {score}
        </Text>
        <HandBadge hand={hand} color={color} size={s} />
      </View>
    </View>
  );
}

const BUTTONS = [
  { delta: -1, label: '−1' },
  { delta: 1, label: '+1' },
  { delta: 5, label: '+5' },
];

interface ScoreButtonsProps {
  name: string;
  color: string;
  disabled: boolean;
  size: number;
  onAdd: (delta: number) => void;
}

export function ScoreButtons({ name, color, disabled, size: s, onAdd }: ScoreButtonsProps) {
  const btn = CLUSTER.button * s;
  return (
    <View style={[styles.line, { gap: CLUSTER.buttonGap * s }]}>
      {BUTTONS.map(({ delta, label }) => {
        const minus = delta < 0;
        return (
          <Pressable
            key={delta}
            disabled={disabled}
            onPressIn={() => {
              haptics.tap();
              onAdd(delta);
            }}
            accessibilityRole="button"
            accessibilityLabel={`${label} point for ${name}`}
            style={({ pressed }) => [
              styles.button,
              {
                width: btn,
                height: btn,
                borderRadius: btn / 2,
                backgroundColor: minus ? 'transparent' : color,
                borderColor: color,
                opacity: disabled ? 0.35 : pressed ? 0.65 : 1,
                transform: [{ scale: pressed ? 0.92 : 1 }],
              },
            ]}
          >
            <Text style={[styles.buttonText, { color: minus ? color : '#fff', fontSize: 24 * s }]} allowFontScaling={false}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

interface HistoryButtonsProps {
  name: string;
  canUndo: boolean;
  canRedo: boolean;
  size: number;
  theme: Theme;
  /** Undo above redo, rather than side by side. */
  vertical?: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

/** Undo and redo for one player's own scores. */
export function HistoryButtons({ name, canUndo, canRedo, size: s, theme, vertical, onUndo, onRedo }: HistoryButtonsProps) {
  const w = CLUSTER.historyButton * s;
  const button = (icon: 'arrow-undo' | 'arrow-redo', label: string, enabled: boolean, onPress: () => void) => (
    <Pressable
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      disabled={!enabled}
      hitSlop={vertical ? { left: 6, right: 6 } : { top: 8, bottom: 8 }}
      accessibilityRole="button"
      accessibilityLabel={`${label} for ${name}`}
      accessibilityState={{ disabled: !enabled }}
      style={({ pressed }) => [
        styles.historyButton,
        { width: w, height: (vertical ? 40 : CLUSTER.button) * s, opacity: !enabled ? 0.3 : pressed ? 0.5 : 1 },
      ]}
    >
      <Ionicons name={icon} size={Math.round(30 * s)} color={theme.muted} allowFontScaling={false} />
    </Pressable>
  );
  return (
    <View style={vertical ? undefined : styles.line}>
      {button('arrow-undo', 'Undo', canUndo, onUndo)}
      {button('arrow-redo', 'Redo', canRedo, onRedo)}
    </View>
  );
}

const styles = StyleSheet.create({
  info: { justifyContent: 'center' },
  name: { fontWeight: '700', flexShrink: 1 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  score: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  crib: { borderWidth: 1.5, borderRadius: 5, paddingHorizontal: 4, paddingVertical: 1 },
  cribText: { fontWeight: '800', letterSpacing: 0.5 },
  line: { flexDirection: 'row', alignItems: 'center' },
  button: { alignItems: 'center', justifyContent: 'center', borderWidth: 2.5 },
  buttonText: { fontWeight: '800' },
  historyButton: { alignItems: 'center', justifyContent: 'center' },
});
