import dexJson from '../data/dex.json';
import movesJson from '../data/moves.json';
import typesJson from '../data/types.json';

export type StatKey = 'atk' | 'def' | 'spa' | 'spd' | 'spe';
export type BoostKey = StatKey | 'acc' | 'eva';
export type Species = { id: number; name: string; gen: number; types: string[]; stats: number[]; weight: number; moves: number[] };
export type Move = {
  id: number; key: string; name: string; type: string; cls: 'physical' | 'special' | 'status';
  power: number; acc: number | null; pp: number; priority: number; cat: string; self: boolean; spread: boolean;
  ailment: string | null; ailmentChance: number; flinch: number; drain: number; heal: number; crit: number;
  hits: [number, number] | null; stats: [BoostKey, number][]; statChance: number; text: string;
};

export const DEX = dexJson as Species[];
export const MOVES = movesJson as unknown as Record<string, Move>;
export const TYPE_NAMES = typesJson.names as Record<string, string>;
const CHART = typesJson.chart as Record<string, Record<string, number>>;
export const species = (id: number) => DEX[id - 1];
export const moveByKey = (key: string) => Object.values(MOVES).find(m => m.key === key)!;
export const STRUGGLE = moveByKey('struggle');
export const effectiveness = (type: string, against: string[]) => against.reduce((n, t) => n * (CHART[type][t] ?? 1), 1);
export const bst = (s: Species) => s.stats.reduce((a, b) => a + b, 0);

export const LEVEL = 70;
/** Stats a nivel 70 con IV 31, EV 0 y naturaleza neutra: [ps, atk, def, spa, spd, spe]. */
export const statsAt70 = (s: Species) => s.stats.map((b, i) => {
  const base = Math.floor((2 * b + 31) * LEVEL / 100);
  return i ? base + 5 : b === 1 ? 1 : base + LEVEL + 10; // Shedinja siempre tiene 1 PS
});
