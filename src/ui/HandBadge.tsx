import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

/** How long the total stays on screen after the hand is finished. */
export const HAND_HOLD_MS = 1200;

interface Props {
  /** Running total of the hand being scored, or null when no hand is in progress. */
  hand: number | null;
  color: string;
  size: number;
}

const format = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/**
 * The total of the hand just scored (e.g. +1 then +5 shows "+6"). It appears with the
 * first tap, updates with each tap, stays briefly once the hand is done, then fades out.
 */
export function HandBadge({ hand, color, size: s }: Props) {
  // Remember the last total so it can stay visible while fading out.
  const [last, setLast] = useState(hand ?? 0);
  if (hand !== null && hand !== last) setLast(hand);

  const opacity = useSharedValue(hand === null ? 0 : 1);
  useEffect(() => {
    cancelAnimation(opacity);
    opacity.value =
      hand !== null ? withTiming(1, { duration: 80 }) : withDelay(HAND_HOLD_MS, withTiming(0, { duration: 350 }));
  }, [hand, opacity]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: 0.85 + 0.15 * opacity.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      accessibilityLabel={hand === null ? undefined : `Hand ${format(hand)}`}
      style={[
        styles.badge,
        { backgroundColor: color, borderRadius: 11 * s, paddingHorizontal: 8 * s, paddingVertical: 2 * s },
        style,
      ]}
    >
      <Text allowFontScaling={false} style={[styles.text, { fontSize: 22 * s, lineHeight: 27 * s }]}>{format(last)}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'center' },
  text: { color: '#fff', fontWeight: '800', fontVariant: ['tabular-nums'] },
});
