import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getAppIcon, setAppIcon, type AppIcon } from '../../modules/app-icon';
import { boardStylesFor } from '../board/geometry';
import { colorName, PEG_COLORS, type ThemePref } from '../state/settings';
import { useStore } from '../state/store';
import type { Theme } from './theme';

const THEMES: { value: ThemePref; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const ICONS: { value: AppIcon; label: string }[] = [
  { value: 'system', label: 'Automatic' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

// Small copies of each icon, drawn by scripts/generate-brand.mjs.
const ICON_PREVIEWS = {
  light: require('../../assets/icon-preview-light.png'),
  dark: require('../../assets/icon-preview-dark.png'),
};

const SITE = 'www.nibblybits.dev';
const PRIVACY_URL = 'https://nibblybits.dev/cribbageboard/privacy/';

const openLink = (url: string) => {
  Linking.openURL(url).catch(() => {});
};

interface Props {
  onClose: () => void;
  theme: Theme;
}

/**
 * The settings dialog, over the game. Tapping outside it closes it. It's drawn in the game
 * screen rather than in a native modal, which would handle screen orientation its own way.
 */
export function SettingsSheet({ onClose, theme }: Props) {
  const settings = useStore((s) => s.settings);
  const gameStarted = useStore((s) => s.game.pegs.some((p) => p.front > 0));
  const { updateSettings, setPlayerCount, setColor, newGame, resetWins } = useStore.getState();
  const insets = useSafeAreaInsets();
  const [appIcon, setAppIconState] = useState<AppIcon | null>(null);

  // The home screen icon is the system's to remember, so it's read back each time.
  useEffect(() => {
    getAppIcon()
      .then(setAppIconState)
      .catch(() => {});
  }, []);
  const chooseIcon = (icon: AppIcon) => {
    const before = appIcon;
    setAppIconState(icon);
    setAppIcon(icon).catch(() => setAppIconState(before));
  };

  // Android's back button or gesture closes the dialog, not the app.
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [onClose]);

  return (
    <View
      accessibilityViewIsModal
      style={[
        styles.overlay,
        {
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 12,
          paddingLeft: insets.left + 12,
          paddingRight: insets.right + 12,
        },
      ]}
    >
      {/* Screen readers use the Done button instead. */}
      <Pressable testID="settings-backdrop" accessible={false} onPress={onClose} style={styles.backdrop} />
      <View style={[styles.sheet, { backgroundColor: theme.bg, borderColor: theme.border }]}>
        <View style={[styles.header, { borderColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.text }]}>Settings</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close settings">
            <Text style={[styles.done, { color: theme.text }]}>Done</Text>
          </Pressable>
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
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
              <Text style={[styles.hint, { color: theme.muted }]}>Changing players keeps the scores, wins and skunks.</Text>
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
                  {PEG_COLORS.map(({ name, value: color }) => {
                    const selected = settings.colors[i] === color;
                    return (
                      <Pressable
                        key={color}
                        onPress={() => setColor(i, color)}
                        hitSlop={4}
                        accessibilityRole="button"
                        accessibilityLabel={`${name} pegs for player ${i + 1}`}
                        accessibilityState={{ selected }}
                        style={[
                          styles.swatch,
                          { backgroundColor: color, borderColor: selected ? theme.text : 'transparent' },
                        ]}
                      />
                    );
                  })}
                </View>
              </View>
            ))}
            {settings.names.some((name) => name !== '') && (
              <ConfirmButton
                theme={theme}
                icon="person-remove-outline"
                label="Reset player names"
                confirmLabel="Tap again to reset names"
                needsConfirm
                onConfirm={() => updateSettings({ names: settings.names.map(() => '') })}
              />
            )}
          </Section>

          <Section title="Board" theme={theme}>
            <Segmented
              theme={theme}
              value={settings.boardStyle}
              options={boardStylesFor(settings.playerCount)}
              onChange={(boardStyle) => updateSettings({ boardStyle })}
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
              label="Reset wins and skunks"
              confirmLabel="Tap again to reset both"
              needsConfirm
              onConfirm={resetWins}
            />
          </Section>

          <Section title="Appearance" theme={theme}>
            <Segmented
              theme={theme}
              value={settings.theme}
              options={THEMES}
              onChange={(t) => updateSettings({ theme: t })}
            />
          </Section>

          {appIcon && (
            <Section title="App icon" theme={theme}>
              <Segmented theme={theme} value={appIcon} options={ICONS} onChange={chooseIcon} />
              {/* What each choice looks like, under its option. */}
              <View style={styles.iconPreviews}>
                {ICONS.map(({ value, label }) => (
                  <Pressable
                    key={value}
                    onPress={() => chooseIcon(value)}
                    accessibilityRole="image"
                    accessibilityLabel={`${label} app icon`}
                    style={styles.iconPreviewCell}
                  >
                    <View style={[styles.iconRing, { borderColor: value === appIcon ? theme.text : 'transparent' }]}>
                      {value === 'system' ? (
                        // The Home Screen's own setting picks light or dark, and the app can't read it.
                        <View style={[styles.iconPreview, styles.systemPreview, { backgroundColor: theme.surfaceAlt }]}>
                          <Ionicons name="phone-portrait-outline" size={30} color={theme.muted} />
                        </View>
                      ) : (
                        <Image source={ICON_PREVIEWS[value]} style={styles.iconPreview} />
                      )}
                    </View>
                  </Pressable>
                ))}
              </View>
              <Text style={[styles.hint, { color: theme.muted }]}>
                Automatic uses the icon style set on your Home Screen.
              </Text>
            </Section>
          )}

          <Section title="About" theme={theme}>
            <Pressable
              accessibilityRole="link"
              onPress={() => openLink(PRIVACY_URL)}
              hitSlop={8}
              style={({ pressed }) => [styles.action, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Ionicons name="lock-closed-outline" size={20} color={theme.text} />
              <Text style={[styles.actionText, styles.linkText, { color: theme.text }]}>Privacy policy</Text>
              <Ionicons name="open-outline" size={18} color={theme.muted} />
            </Pressable>
          </Section>

          <Pressable
            accessibilityLabel={`Nibbly Bits, ${SITE}`}
            accessibilityRole="link"
            onPress={() => openLink(`https://${SITE}/`)}
            style={({ pressed }) => [styles.maker, { opacity: pressed ? 0.5 : 1 }]}
          >
            <Image
              accessible={false}
              source={theme.dark ? require('../../assets/nibbly-bits-dark.png') : require('../../assets/nibbly-bits.png')}
              style={styles.makerLogo}
            />
            <Text style={[styles.makerLink, { color: theme.muted }]}>{SITE}</Text>
          </Pressable>
        </ScrollView>
      </View>
    </View>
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
            aria-checked={selected}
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
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.4)' },
  // Wide enough for a row of colours on a small phone, with room to tap either side.
  sheet: {
    width: '88%',
    maxWidth: 560,
    maxHeight: '100%',
    flexShrink: 1,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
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
  content: { padding: 16, gap: 20 },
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
  iconPreviews: { flexDirection: 'row', paddingHorizontal: 3 },
  iconPreviewCell: { flex: 1, alignItems: 'center' },
  // The corner of an iOS app icon, near enough.
  iconRing: { borderWidth: 2, borderRadius: 18, padding: 2 },
  iconPreview: { width: 60, height: 60, borderRadius: 14 },
  systemPreview: { alignItems: 'center', justifyContent: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  actionText: { fontSize: 16, fontWeight: '600' },
  linkText: { flex: 1 },
  maker: { alignSelf: 'center', alignItems: 'center', gap: 8, padding: 8 },
  makerLogo: { width: 160, height: 96 },
  makerLink: { fontSize: 15, textDecorationLine: 'underline' },
});
