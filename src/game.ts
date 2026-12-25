import { chooseAi } from './engine/ai';
import { newBattle, step, type Build, type Choice, type Ev } from './engine/battle';
import { newSeed, randomTeam, STREAK_START, streakTarget } from './engine/teams';
import type { FreeRecord, Run, Save, StreakRecord, StreakRun } from './storage';
import { SCENES } from './ui/scenes';

/** Reglas de los dos modos. Todo es estado -> estado, para guardar el resultado antes de animarlo. */
export type Mode = 'free' | 'streak';
export const STREAK_SIZE = 3;
const now = () => new Date().toISOString();
const ids = (team: Build[]) => team.map(m => m.id);
const sceneFor = (seed: number, not?: Run['scene']) => { const list = SCENES.filter(s => s !== not); return list[Math.abs(seed) % list.length]; };
const freeRecord = (r: Run, won: boolean, quit = false): FreeRecord => ({ date: now(), won, ...(quit && { quit }), mine: ids(r.mine), foe: ids(r.foe) });
const streakRecord = (r: StreakRun, quit = false): StreakRecord => ({ date: now(), wins: r.wins, ...(quit && { quit }), mine: ids(r.mine), foe: ids(r.foe) });

/** Abandonar un combate a medias cuenta: no se puede esquivar una derrota empezando otro. */
export function quit(s: Save, mode: Mode): Save {
  if (mode === 'free') return { ...s, free: null, games: s.free && s.free.battle.phase !== 'over' ? [freeRecord(s.free, false, true), ...s.games] : s.games };
  const lost = s.streak?.battle.winner === 1;
  return { ...s, streak: null, streaks: s.streak && !lost ? [streakRecord(s.streak, true), ...s.streaks] : s.streaks };
}

export function startFree(s: Save, mine: Build[], seed = newSeed()): Save {
  const rng = { seed }, foe = randomTeam(rng, mine.length);
  return { ...quit(s, 'free'), draft: mine, free: { mine, foe, scene: sceneFor(seed), battle: newBattle(mine, foe, rng.seed) } };
}

export function startStreak(s: Save, seed = newSeed()): Save {
  const rng = { seed }, mine = randomTeam(rng, STREAK_SIZE, STREAK_START), foe = randomTeam(rng, STREAK_SIZE, streakTarget(0));
  return { ...quit(s, 'streak'), streak: { mine, foe, wins: 0, scene: sceneFor(seed), battle: newBattle(mine, foe, rng.seed), rng: rng.seed, next: null } };
}

export function play(s: Save, mode: Mode, choice: Choice): { save: Save; events: Ev[] } {
  const run = s[mode]!;
  let battle = run.battle;
  const events: Ev[] = [];
  let mine: Choice | undefined = choice;
  do {
    const foeActs = battle.phase === 'choose' || battle.need.includes(1);
    const r = step(battle, { 0: mine, 1: foeActs ? chooseAi(battle, 1, { seed: battle.seed ^ 0x5bd1e995 }) : undefined });
    mine = undefined;
    battle = r.state;
    events.push(...r.events);
  } while (battle.phase === 'replace' && !battle.need.includes(0)); // reemplazos que solo decide el rival
  const over = battle.phase === 'over', won = battle.winner === 0;
  if (mode === 'free') return { save: { ...s, free: { ...run, battle }, games: over ? [freeRecord(run, won), ...s.games] : s.games }, events };
  let streak: StreakRun = { ...(run as StreakRun), battle };
  if (!over) return { save: { ...s, streak }, events };
  if (!won) return { save: { ...s, streak, streaks: [streakRecord(streak), ...s.streaks] }, events };
  // El siguiente rival se sortea y guarda ya: recargar la pantalla de intercambio no lo cambia.
  const rng = { seed: streak.rng ^ battle.seed }, wins = streak.wins + 1;
  streak = { ...streak, wins, next: randomTeam(rng, STREAK_SIZE, streakTarget(wins)), rng: rng.seed };
  return { save: { ...s, streak, best: Math.max(s.best, wins) }, events };
}

/** Tras una victoria: cambia `give` (índice propio) por `take` (índice del rival), o nada, y pasa al siguiente combate. */
export function advanceStreak(s: Save, swap: { give: number; take: number } | null): Save {
  const run = s.streak!;
  const mine = run.mine.map((m, i) => swap?.give === i ? run.foe[swap.take] : m);
  return { ...s, streak: { ...run, mine, foe: run.next!, next: null, scene: sceneFor(run.rng, run.scene), battle: newBattle(mine, run.next!, run.rng) } };
}
