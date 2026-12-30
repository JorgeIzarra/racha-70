import type { Battle, Build } from './engine/battle';
import type { SceneKind } from './ui/scenes';

export type Run = { battle: Battle; mine: Build[]; foe: Build[]; scene: SceneKind };
export type StreakRun = Run & { wins: number; rng: number; next: Build[] | null };
export type FreeRecord = { date: string; won: boolean; quit?: boolean; mine: number[]; foe: number[] };
export type StreakRecord = { date: string; wins: number; quit?: boolean; mine: number[]; foe: number[] };
export type Save = {
  free: Run | null; streak: StreakRun | null; best: number; games: FreeRecord[]; streaks: StreakRecord[];
  draft: Build[]; size: 1 | 3 | 6; muted: boolean; music: boolean;
};

const KEY = 'nivel70:v1';
const EMPTY: Save = { free: null, streak: null, best: 0, games: [], streaks: [], draft: [], size: 3, muted: false, music: true };

export function load(): Save {
  const raw = localStorage.getItem(KEY);
  if (!raw) return EMPTY;
  try {
    const s = JSON.parse(raw);
    if (!Array.isArray(s.games) || !Array.isArray(s.streaks)) throw new Error('formato');
    return { ...EMPTY, music: !s.muted, ...s };
  } catch {
    localStorage.setItem(KEY + ':dañado', raw); // no se pierde: queda una copia antes de empezar de cero
    return EMPTY;
  }
}
/** Devuelve false si el navegador no deja guardar. */
export function persist(s: Save) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}
