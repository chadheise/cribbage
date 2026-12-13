import { useColorScheme } from 'react-native';
import { useStore } from '../state/store';

export interface Theme {
  dark: boolean;
  /** Screen background: the board surface itself. */
  bg: string;
  /** Raised surfaces: settings cards, the win banner. */
  surface: string;
  surfaceAlt: string;
  text: string;
  muted: string;
  border: string;
  track: string;
  laneTint: number;
  hole: string;
  skunk: string;
}

const light: Theme = {
  dark: false,
  bg: '#E6CB9F',
  surface: '#EFDAB6',
  surfaceAlt: '#DDBE8E',
  text: '#3B2A19',
  muted: '#7D6248',
  border: '#CDAA78',
  track: '#D8B683',
  laneTint: 0.22,
  hole: '#4A3522',
  skunk: '#A33A3A',
};

const dark: Theme = {
  dark: true,
  bg: '#241C16',
  surface: '#30261E',
  surfaceAlt: '#3F3227',
  text: '#F0E5D6',
  muted: '#AE9A84',
  border: '#46382B',
  track: '#30261D',
  laneTint: 0.28,
  hole: '#0B0806',
  skunk: '#D06A6A',
};

export function useTheme(): Theme {
  const pref = useStore((s) => s.settings.theme);
  const system = useColorScheme();
  const isDark = pref === 'system' ? system === 'dark' : pref === 'dark';
  return isDark ? dark : light;
}
