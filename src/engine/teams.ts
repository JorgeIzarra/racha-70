import { randInt, random, type Build } from './battle';
import { bst, DEX, MOVES, type Species } from './data';

type Rng = { seed: number };
const CONDITIONAL = /dream-eater|focus-punch|sucker-punch|fake-out|explosion|self-destruct|counter|mirror-coat|metal-burst|endeavor|synchronoise|final-gambit/;

function shuffle<T>(rng: Rng, list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = randInt(rng, 0, i); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** Cuatro ataques al azar; el primero hace daño de forma fiable siempre que el Pokémon pueda aprenderlo. */
export function randomMoves(rng: Rng, s: Species): number[] {
  const pool = shuffle(rng, s.moves);
  const hits = pool.filter(id => MOVES[id].cls !== 'status');
  const first = hits.find(id => MOVES[id].power >= 60 && s.types.includes(MOVES[id].type) && !CONDITIONAL.test(MOVES[id].key))
    ?? hits.find(id => MOVES[id].power >= 40 && !CONDITIONAL.test(MOVES[id].key)) ?? hits[0] ?? pool[0];
  return shuffle(rng, [first, ...pool.filter(id => id !== first).slice(0, 3)]);
}
/** Con `target`, busca un equipo cuya suma de stats base se acerque a ese valor. */
export function randomTeam(rng: Rng, size: number, target?: number): Build[] {
  let best: Species[] = [], gap = Infinity;
  for (let i = 0; i < (target ? 400 : 1) && gap > 30; i++) {
    const team: Species[] = [];
    while (team.length < size) { const s = DEX[Math.floor(random(rng) * DEX.length)]; if (!team.includes(s)) team.push(s); }
    const g = target ? Math.abs(team.reduce((n, s) => n + bst(s), 0) - target) : 0;
    if (g < gap) { gap = g; best = team; }
  }
  return best.map(s => ({ id: s.id, moves: randomMoves(rng, s) }));
}
/** Suma de stats base del equipo inicial en Racha. */
export const STREAK_START = 1380;
/** Fuerza del rival en Racha: depende solo de las victorias y sube cada 5. Empezar en 1200 da una mediana de 4 victorias jugando bien. */
export const streakTarget = (wins: number) => Math.min(1740, 1200 + 60 * Math.floor(wins / 5));
export const newSeed = () => crypto.getRandomValues(new Int32Array(1))[0];
