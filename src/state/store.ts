import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { boardStyleFor } from '../board/geometry';
import * as logic from '../game/logic';
import { DEFAULT_SETTINGS, type Settings } from './settings';

interface Store {
  settings: Settings;
  game: logic.GameState;
  updateSettings: (patch: Partial<Settings>) => void;
  setPlayerCount: (count: 2 | 3) => void;
  setColor: (player: number, color: string) => void;
  addPoints: (player: number, delta: number) => void;
  endBurst: () => void;
  movePeg: (player: number, peg: logic.PegName, target: number) => void;
  undo: (player: number) => void;
  redo: (player: number) => void;
  playForSecond: () => void;
  newGame: () => void;
  resetWins: () => void;
  passCrib: () => void;
}

export const useStore = create<Store>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      game: logic.createGame(DEFAULT_SETTINGS.playerCount),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      setPlayerCount: (count) =>
        set((s) =>
          count === s.game.playerCount
            ? s
            : {
                // The classic board only holds two players.
                settings: { ...s.settings, playerCount: count, boardStyle: boardStyleFor(s.settings.boardStyle, count) },
                game: logic.setPlayerCount(s.game, count),
              },
        ),
      setColor: (player, color) =>
        set((s) => {
          // Picking a colour another player has swaps the two.
          const colors = [...s.settings.colors];
          const other = colors.indexOf(color);
          if (other >= 0) colors[other] = colors[player];
          colors[player] = color;
          return { settings: { ...s.settings, colors } };
        }),
      addPoints: (player, delta) => set((s) => ({ game: logic.addPoints(s.game, player, delta, Date.now()) })),
      endBurst: () => set((s) => ({ game: logic.endBurst(s.game) })),
      movePeg: (player, peg, target) => set((s) => ({ game: logic.movePeg(s.game, player, peg, target) })),
      undo: (player) => set((s) => ({ game: logic.undo(s.game, player) })),
      redo: (player) => set((s) => ({ game: logic.redo(s.game, player) })),
      playForSecond: () => set((s) => ({ game: logic.playForSecond(s.game) })),
      newGame: () => set((s) => ({ game: logic.newGame(s.game) })),
      resetWins: () => set((s) => ({ game: logic.resetWins(s.game) })),
      passCrib: () => set((s) => ({ game: logic.passCrib(s.game) })),
    }),
    {
      name: 'cribbage-board',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ settings: s.settings, game: s.game }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Store>;
        // Settings from older versions may carry keys that no longer exist (e.g. screenMode).
        const saved = (p.settings ?? {}) as Partial<Settings>;
        const settings = { ...DEFAULT_SETTINGS };
        for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
          if (saved[key] !== undefined) (settings as Record<string, unknown>)[key] = saved[key];
        }
        settings.boardStyle = boardStyleFor(settings.boardStyle, settings.playerCount);
        return {
          ...current,
          settings,
          game: p.game ? logic.restoreGame(p.game) : current.game,
        };
      },
    },
  ),
);
