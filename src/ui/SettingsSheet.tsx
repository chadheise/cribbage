import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BOARD_STYLES } from '../board/geometry';
import { colorName, PEG_COLORS, type ScreenMode, type ThemePref } from '../state/settings';
import { useStore } from '../state/store';
import type { Theme } from './theme';

const SCREEN_MODES: { value: ScreenMode; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'portrait', label: 'Portrait' },
  { value: 'landscape', label: 'Landscape' },
  { value: 'tabletop', label: 'Tabletop' },
];

const THEMES: { value: ThemePref; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

interface Props {
  visible: boolean;
  onClose: () => void;
  theme: Theme;
}

export function SettingsSheet({ visible, onClose, theme }: Props) {
  const settings = useStore((s) => s.settings);
  const gameStarted = useStore((s) => s.game.pegs.some((p) => p.front > 0));
  const { updateSettings, setPlayerCount, setColor, newGame, resetWins } = useStore.getState();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.sheet, { backgroundColor: theme.bg, paddingBottom: insets.bottom }]}>
        <View style={[styles.header, { borderColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.text }]}>Settings</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close settings">
            <Text style={[styles.done, { color: theme.text }]}>Done</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <Section title="Players" theme={theme}>
            <Segmented
              theme={theme}
              value={settings.playerCount}
              options={[
                { value: 2, label: '2 players' },
                { value: 3, label: '3 players' },
              ]}
              onChange={(n) => setPlayerCount(n as 2 | 3)}
            />
            {gameStarted && (
              <Text style={[styles.hint, { color: theme.muted }]}>Changing players starts a new game.</Text>
            )}
            {Array.from({ length: settings.playerCount }, (_, i) => (
              <View key={i} style={styles.playerRow}>
                <TextInput
                  value={settings.names[i]}
                  placeholder={`${colorName(settings.colors[i])} (optional name)`}
                  placeholderTextColor={theme.muted}
                  onChangeText={(text) => {
                    const names = [...settings.names];
                    names[i] = text;
                    updateSettings({ names });
                  }}
                  maxLength={16}
                  autoCorrect={false}
                  returnKeyType="done"
                  style={[styles.input, { color: theme.text, backgroundColor: theme.surface, borderColor: theme.border }]}
                />
                <View style={styles.swatches}>
                  {PEG_COLORS.map((c) => {
                    const selected = settings.colors[i] === c.value;
                    return (
                      <Pressable
                        key={c.value}
                        onPress={() => setColor(i, c.value)}
                        hitSlop={4}
                        accessibilityRole="button"
                        accessibilityLabel={`${c.name} pegs for player ${i + 1}`}
                        accessibilityState={{ selected }}
                        style={[
                          styles.swatch,
                          { backgroundColor: c.value, borderColor: selected ? theme.text : 'transparent' },
                        ]}
                      />
                    );
                  })}
                </View>
              </View>
            ))}
          </Section>

          <Section title="Board" theme={theme}>
            <Segmented
              theme={theme}
              value={settings.boardStyle}
              options={BOARD_STYLES}
              onChange={(boardStyle) => updateSettings({ boardStyle })}
            />
          </Section>

          <Section title="Screen" theme={theme}>
            <Segmented
              theme={theme}
              value={settings.screenMode}
              options={SCREEN_MODES}
              onChange={(screenMode) => updateSettings({ screenMode })}
            />
            <Text style={[styles.hint, { color: theme.muted }]}>
              Tabletop turns each player's controls to face their side of the table.
            </Text>
          </Section>

          <Section title="Appearance" theme={theme}>
            <Segmented
              theme={theme}
              value={settings.theme}
              options={THEMES}
              onChange={(t) => updateSettings({ theme: t })}
            />
            <Toggle
              theme={theme}
              label="Fill track as score grows"
              value={settings.progressFill}
              onChange={(progressFill) => updateSettings({ progressFill })}
            />
            <Toggle
              theme={theme}
              label="Show crib marker"
              value={settings.cribMarker}
              onChange={(cribMarker) => updateSettings({ cribMarker })}
            />
            <Toggle
              theme={theme}
              label="Haptic feedback"
              value={settings.haptics}
              onChange={(haptics) => updateSettings({ haptics })}
            />
          </Section>

          <Section title="Game" theme={theme}>
            <ConfirmButton
              theme={theme}
              icon="refresh"
              label="New game"
              confirmLabel="Tap again to start a new game"
              needsConfirm={gameStarted}
              onConfirm={() => {
                newGame();
                onClose();
              }}
            />
            <ConfirmButton
              theme={theme}
              icon="trophy-outline"
              label="Reset win tally"
              confirmLabel="Tap again to reset wins"
              needsConfirm
              onConfirm={resetWins}
            />
          </Section>
        </ScrollView>
      </View>
    </Modal>
  );
}

function Section({ title, theme, children }: { title: string; theme: Theme; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: theme.muted }]}>{title.toUpperCase()}</Text>
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>{children}</View>
    </View>
  );
}

function Segmented<T extends string | number>(props: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  theme: Theme;
}) {
  const { theme } = props;
  return (
    <View style={[styles.segmented, { backgroundColor: theme.surfaceAlt }]} accessibilityRole="radiogroup">
      {props.options.map((o) => {
        const selected = o.value === props.value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => props.onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            style={[styles.segment, selected && { backgroundColor: theme.surface }, selected && styles.segmentOn]}
          >
            <Text
              style={[styles.segmentText, { color: selected ? theme.text : theme.muted }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Toggle(props: { label: string; value: boolean; onChange: (v: boolean) => void; theme: Theme }) {
  return (
    <View style={styles.toggle}>
      <Text style={[styles.toggleText, { color: props.theme.text }]}>{props.label}</Text>
      <Switch value={props.value} onValueChange={props.onChange} accessibilityLabel={props.label} />
    </View>
  );
}

/** A button that asks for a second tap instead of a platform alert (works the same everywhere). */
function ConfirmButton(props: {
  label: string;
  confirmLabel: string;
  icon: keyof typeof Ionicons.glyphMap;
  needsConfirm: boolean;
  onConfirm: () => void;
  theme: Theme;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  const color = armed ? props.theme.skunk : props.theme.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        if (props.needsConfirm && !armed) return setArmed(true);
        setArmed(false);
        props.onConfirm();
      }}
      style={styles.action}
    >
      <Ionicons name={props.icon} size={20} color={color} />
      <Text style={[styles.actionText, { color }]}>{armed ? props.confirmLabel : props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 20, fontWeight: '700' },
  done: { fontSize: 17, fontWeight: '600' },
  content: { padding: 16, gap: 20, maxWidth: 640, width: '100%', alignSelf: 'center' },
  section: { gap: 6 },
  sectionTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, marginLeft: 4 },
  card: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 12, gap: 12 },
  hint: { fontSize: 13 },
  playerRow: { gap: 8 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  swatches: { flexDirection: 'row', gap: 10 },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 3 },
  segmented: { flexDirection: 'row', borderRadius: 10, padding: 3 },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 8 },
  segmentOn: {
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  segmentText: { fontSize: 13, fontWeight: '600' },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  toggleText: { fontSize: 16, flexShrink: 1 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  actionText: { fontSize: 16, fontWeight: '600' },
});
