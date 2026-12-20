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
  /** Outline around the track, so it stands off the background. */
  trackEdge: string;
  laneTint: number;
  /** Opacity of the progress fill drawn over a lane. */
  fillOpacity: number;
  hole: string;
  skunk: string;
  /** Skunk lines on the track, and the casing that sets them off from any lane colour. */
  skunkLine: string;
  skunkCasing: string;
}

const light: Theme = {
  dark: false,
  bg: '#E6CB9F',
  surface: '#EFDAB6',
  surfaceAlt: '#DDBE8E',
  text: '#3B2A19',
  muted: '#7D6248',
  border: '#CDAA78',
  track: '#FCF5E8',
  trackEdge: '#A27A4C',
  laneTint: 0.22,
  fillOpacity: 0.95,
  hole: '#4A3522',
  skunk: '#A33A3A',
  skunkLine: '#B0121F',
  skunkCasing: '#FFFFFF',
};

const dark: Theme = {
  dark: true,
  bg: '#1C1510',
  surface: '#30261E',
  surfaceAlt: '#3F3227',
  text: '#F0E5D6',
  muted: '#AE9A84',
  border: '#46382B',
  track: '#A08A72',
  trackEdge: '#CDB497',
  laneTint: 0.3,
  fillOpacity: 1,
  hole: '#0B0806',
  skunk: '#D06A6A',
  skunkLine: '#B0121F',
  skunkCasing: '#FFFFFF',
};

export function useTheme(): Theme {
  const pref = useStore((s) => s.settings.theme);
  const system = useColorScheme();
  const isDark = pref === 'system' ? system === 'dark' : pref === 'dark';
  return isDark ? dark : light;
}
