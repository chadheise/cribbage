import type { BoardStyle } from '../board/geometry';

export type ScreenMode = 'auto' | 'portrait' | 'landscape' | 'tabletop';
export type ThemePref = 'system' | 'light' | 'dark';

export interface Settings {
  playerCount: 2 | 3;
  names: string[];
  colors: string[];
  boardStyle: BoardStyle;
  screenMode: ScreenMode;
  theme: ThemePref;
  progressFill: boolean;
  haptics: boolean;
  cribMarker: boolean;
}

export const PEG_COLORS = [
  { name: 'Red', value: '#D64545' },
  { name: 'Blue', value: '#3A7BD5' },
  { name: 'Green', value: '#2E9E5B' },
  { name: 'Gold', value: '#D9A21B' },
  { name: 'Purple', value: '#8E5CC9' },
  { name: 'Orange', value: '#E5732B' },
] as const;

export const DEFAULT_SETTINGS: Settings = {
  playerCount: 2,
  names: ['', '', ''],
  colors: [PEG_COLORS[0].value, PEG_COLORS[1].value, PEG_COLORS[2].value],
  boardStyle: 'spiral',
  screenMode: 'auto',
  theme: 'system',
  progressFill: false,
  haptics: true,
  cribMarker: false,
};

export const colorName = (value: string) => PEG_COLORS.find((c) => c.value === value)?.name ?? 'Player';

/** Names are optional: an unnamed player is called by their peg colour. */
export function displayName(settings: Settings, player: number) {
  return settings.names[player]?.trim() || colorName(settings.colors[player]);
}
