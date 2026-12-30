import { expect, it } from 'vitest';
import { chooseAi } from './engine/ai';
import { advanceStreak, play, quit, startFree, startStreak, type Mode } from './game';
import type { Save } from './storage';
import { trainerFor } from './ui/trainers';

const empty: Save = { free: null, streak: null, best: 0, games: [], streaks: [], draft: [], size: 3, muted: false, music: true };
const finish = (s: Save, mode: Mode) => {
  for (let i = 0; s[mode]!.battle.phase !== 'over'; i++) {
    if (i > 1000) throw new Error('no termina');
    s = play(JSON.parse(JSON.stringify(s)), mode, chooseAi(s[mode]!.battle, 0, { seed: i })).save;
  }
  return s;
};

it('racha: gana, intercambia, conserva ataques, cura y termina registrada una sola vez', () => {
  let swaps = 0, losses = 0;
  for (let seed = 1; seed <= 40; seed++) {
    let s = finish(startStreak(empty, seed), 'streak');
    while (s.streak!.battle.winner === 0 && s.streak!.wins < 30) {
      const { foe, next, wins, mine } = s.streak!;
      expect(s.best).toBe(wins);
      expect(s.streaks).toHaveLength(0);
      s = advanceStreak(s, wins % 2 ? { give: 1, take: 2 } : null);
      if (wins % 2) { swaps++; expect(s.streak!.mine).toEqual([mine[0], foe[2], mine[2]]); expect(s.streak!.battle.sides[0].team[1].moves.map(m => m.id)).toEqual(foe[2].moves); }
      else expect(s.streak!.mine).toEqual(mine);
      expect(s.streak!.foe).toEqual(next);
      expect(s.streak!.battle.sides[0].team.every(m => m.hp === m.stats[0] && !m.status)).toBe(true);
      s = finish(s, 'streak');
    }
    if (s.streak!.battle.winner !== 1) continue;
    losses++;
    expect(s.streaks).toHaveLength(1);
    expect(s.streaks[0].wins).toBe(s.streak!.wins);
    expect(quit(s, 'streak').streaks).toHaveLength(1); // cerrar la pantalla final no duplica
  }
  expect(swaps).toBeGreaterThan(5);
  expect(losses).toBeGreaterThan(30);
});

it('abandonar cuenta: empezar de nuevo registra el intento o la derrota', () => {
  expect(startStreak(startStreak(empty, 1), 2).streaks).toMatchObject([{ wins: 0, quit: true }]);
  const team = startStreak(empty, 1).streak!.mine;
  expect(startFree(startFree(empty, team, 1), team, 2).games).toMatchObject([{ won: false, quit: true }]);
  const done = finish(startFree(empty, team, 3), 'free');
  expect(done.games).toHaveLength(1);
  expect(startFree(done, team, 4).games).toHaveLength(1);
});

it('el entrenador rival no cambia durante el combate y varía de un rival a otro', () => {
  const start = startStreak(empty, 5), names = new Set<string>();
  expect(trainerFor(finish(start, 'streak').streak!.foe, 0)).toEqual(trainerFor(start.streak!.foe, 0));
  for (let seed = 1; seed <= 200; seed++) names.add(trainerFor(startStreak(empty, seed).streak!.foe, 0).name);
  expect(names.size).toBeGreaterThan(30);
});

it('cada 5 victorias el rival es famoso, y su rango sube con la racha', () => {
  const at = (beaten: number) => new Set(Array.from({ length: 200 }, (_, i) => trainerFor(startStreak(empty, i + 1).streak!.foe, beaten).title));
  const usual = at(0);
  for (const n of [1, 4, 6, 14, 26]) expect(at(n)).toEqual(usual);
  for (const n of [5, 10]) expect([...at(n)].every(t => /^(El|La) Líder /.test(t))).toBe(true);
  for (const n of [15, 20]) expect([...at(n)].every(t => t.endsWith(', del Alto Mando,'))).toBe(true);
  for (const n of [25, 50]) expect([...at(n)].sort()).toEqual(['El Campeón Lance', 'El legendario Rojo', 'La Campeona Cintia']);
});
