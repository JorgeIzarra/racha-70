import { expect, it } from 'vitest';
import { chooseAi } from './ai';
import { legalChoices, movesOf, newBattle, randInt, step, type Choice, type SideId } from './battle';
import { randomTeam } from './teams';

/** Combates completos con semilla: IA contra IA y, uno de cada dos, contra elecciones legales al azar. */
export const simulate = (size: number, games: number) => it(`${games} combates ${size}v${size} terminan con estados válidos`, () => {
  let aiWins = 0, vsRandom = 0;
  for (let g = 0; g < games; g++) {
    const rng = { seed: g * 7919 + size };
    let b = newBattle(randomTeam(rng, size), randomTeam(rng, size), g);
    let steps = 0;
    while (b.phase !== 'over') {
      if (++steps > 1500) throw new Error(`semilla ${g}: no termina`);
      const picks: Partial<Record<SideId, Choice>> = {};
      for (const s of [0, 1] as SideId[]) {
        const legal = legalChoices(b, s);
        if (b.phase === 'replace' && !b.need.includes(s)) continue;
        picks[s] = s === 1 || g % 2 ? chooseAi(b, s, rng) : legal[randInt(rng, 0, legal.length - 1)];
      }
      const before = b.sides.map(s => s.team.filter(m => m.hp > 0).length), r = step(b, picks);
      b = r.state;
      const fell = before[0] + before[1] - b.sides.flatMap(s => s.team).filter(m => m.hp > 0).length;
      if (r.events.filter(e => e.t === 'faint').length !== fell) throw new Error(`semilla ${g}: debilitados sin anunciar o repetidos`);
      for (const side of b.sides) for (const m of side.team) {
        if (!Number.isInteger(m.hp) || m.hp < 0 || m.hp > m.stats[0] || movesOf(m).some(x => x.pp < 0)) throw new Error(`semilla ${g}: ${m.name} con ${m.hp} PS`);
      }
    }
    if (g % 2 === 0) { vsRandom++; if (b.winner === 1) aiWins++; }
  }
  console.log(`${size}v${size}: la IA gana el ${Math.round(100 * aiWins / vsRandom)}% contra elecciones al azar`);
  expect(aiWins / vsRandom).toBeGreaterThan(0.6);
}, 60_000);
