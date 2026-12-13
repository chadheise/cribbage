import { useColorScheme } from 'react-native';
import { useStore } from '../state/store';

export interface Theme {
  dark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  muted: string;
  border: string;
  board: string;
  boardEdge: string;
  track: string;
  hole: string;
  skunk: string;
  accent: string;
}

const light: Theme = {
  dark: false,
  bg: '#F3EEE5',
  surface: '#FFFFFF',
  surfaceAlt: '#EDE6DA',
  text: '#1F1B17',
  muted: '#6F665C',
  border: '#E0D6C6',
  board: '#DDBE8E',
  boardEdge: '#B9946A',
  track: '#CDAA78',
  hole: '#4E3B27',
  skunk: '#A33A3A',
  accent: '#1F1B17',
};

const dark: Theme = {
  dark: true,
  bg: '#121110',
  surface: '#1D1B19',
  surfaceAlt: '#2A2724',
  text: '#F2EEE8',
  muted: '#A29A8F',
  border: '#2F2B27',
  board: '#3B2F25',
  boardEdge: '#57463A',
  track: '#33281F',
  hole: '#0D0A07',
  skunk: '#D06A6A',
  accent: '#F2EEE8',
};

export function useTheme(): Theme {
  const pref = useStore((s) => s.settings.theme);
  const system = useColorScheme();
  const isDark = pref === 'system' ? system === 'dark' : pref === 'dark';
  return isDark ? dark : light;
}
