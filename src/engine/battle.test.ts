import { describe, expect, it } from 'vitest';
import { active, damage, effOf, legalChoices, newBattle, speed, step, type Battle, type Choice } from './battle';
import { DEX, effectiveness, moveByKey, MOVES, species, statsAt70 } from './data';
import { bst } from './data';
import { randomMoves, randomTeam, streakTarget } from './teams';

const id = (name: string) => DEX.find(s => s.name === name)!.id;
const mon = (name: string, ...moves: string[]) => ({ id: id(name), moves: moves.map(m => moveByKey(m).id) });
const use = (slot = 0): Choice => ({ kind: 'move', slot });
const texts = (r: ReturnType<typeof step>) => r.events.flatMap(e => e.t === 'text' ? [e.msg] : []);

describe('stats y daño (calculados a mano)', () => {
  it('stats a nivel 70', () => {
    expect(statsAt70(species(id('Garchomp')))).toEqual([252, 208, 159, 138, 145, 169]);
    expect(statsAt70(species(292))[0]).toBe(1);
  });
  it('STAB, efectividad y variación', () => {
    const a = newBattle([mon('Garchomp', 'earthquake')], [mon('Blissey', 'pound')], 1);
    expect(damage(a, 0, moveByKey('earthquake'), { roll: 100 })).toBe(471);
    const b = newBattle([mon('Charizard', 'flamethrower')], [mon('Venusaur', 'tackle')], 1);
    expect(damage(b, 0, moveByKey('flamethrower'), { roll: 85 })).toBe(158);
  });
  it('quemadura, crítico, pantallas y clima', () => {
    const b = newBattle([mon('Garchomp', 'earthquake')], [mon('Blissey', 'pound')], 1), eq = moveByKey('earthquake');
    expect(damage(b, 0, eq, { roll: 100, crit: true })).toBe(942);
    b.sides[1].reflect = 5;
    expect(damage(b, 0, eq, { roll: 100 })).toBe(237);
    expect(damage(b, 0, eq, { roll: 100, crit: true })).toBe(942);
    b.sides[1].reflect = 0; active(b, 0).status = 'burn';
    expect(damage(b, 0, eq, { roll: 100 })).toBe(237);
    const f = newBattle([mon('Charizard', 'flamethrower')], [mon('Venusaur', 'tackle')], 1), fl = moveByKey('flamethrower');
    f.weather = 'rain'; const wet = damage(f, 0, fl, { roll: 100 });
    f.weather = 'sun'; expect(damage(f, 0, fl, { roll: 100 }) / wet).toBeCloseTo(3, 0);
  });
  it('tabla de tipos de 4.ª generación', () => {
    expect(effectiveness('ghost', ['steel'])).toBe(0.5);
    expect(effectiveness('ground', ['flying', 'fire'])).toBe(0);
    expect(effectiveness('rock', ['fire', 'flying'])).toBe(4);
    expect(effectiveness('dragon', ['normal'])).toBe(1);
  });
});

describe('reglas', () => {
  it('no modifica el estado previo y es idéntico tras guardar y cargar', () => {
    const b = newBattle([mon('Pikachu', 'thunderbolt')], [mon('Gyarados', 'tackle')], 7), copy = JSON.stringify(b);
    const r = step(b, { 0: use(), 1: use() });
    expect(JSON.stringify(b)).toBe(copy);
    expect(step(JSON.parse(copy), { 0: use(), 1: use() })).toEqual(r);
  });
  it('parálisis reduce la velocidad a un cuarto', () => {
    const b = newBattle([mon('Garchomp', 'tackle')], [mon('Blissey', 'pound')], 1);
    active(b, 0).status = 'paralysis';
    expect(speed(b, 0)).toBe(42);
  });
  it('prioridad gana a velocidad y Espacio Raro invierte el orden', () => {
    const b = newBattle([mon('Snorlax', 'tackle', 'splash')], [mon('Garchomp', 'splash')], 1);
    b.sides[0].team[0].moves[0].id = moveByKey('quick-attack').id;
    expect(texts(step(b, { 0: use(), 1: use() }))[0]).toContain('Snorlax');
    expect(texts(step(b, { 0: use(1), 1: use() }))[0]).toContain('Garchomp');
    b.trickRoom = 3;
    expect(texts(step(b, { 0: use(1), 1: use() }))[0]).toContain('Snorlax');
  });
  it('Protección bloquea y Golpe Bajo falla si el rival no ataca', () => {
    const b = newBattle([mon('Garchomp', 'protect')], [mon('Blissey', 'pound')], 1);
    expect(step(b, { 0: use(), 1: use() }).state.sides[0].team[0].hp).toBe(252);
    const c = newBattle([mon('Garchomp', 'sucker-punch')], [mon('Blissey', 'splash')], 1);
    expect(texts(step(c, { 0: use(), 1: use() }))).toContain('¡Pero falló!');
  });
  it('sin PP solo queda Forcejeo', () => {
    const b = newBattle([mon('Garchomp', 'tackle')], [mon('Blissey', 'splash')], 1);
    b.sides[0].team[0].moves[0].pp = 0;
    expect(legalChoices(b, 0)).toEqual([use(-1)]);
    expect(texts(step(b, { 0: use(-1), 1: use() })).join()).toContain('Forcejeo');
  });
  it('Ida y Vuelta pausa el turno y luego actúa el rival', () => {
    const b = newBattle([mon('Garchomp', 'u-turn'), mon('Snorlax', 'tackle')], [mon('Blissey', 'pound')], 3);
    const r = step(b, { 0: use(), 1: use() });
    expect([r.state.phase, r.state.need, r.state.queue.length]).toEqual(['replace', [0], 1]);
    const s = step(r.state, { 0: { kind: 'switch', to: 1 } }).state;
    expect([s.phase, s.turn, s.sides[0].active]).toEqual(['choose', 2, 1]);
    expect(s.sides[0].team[0].hp).toBe(252);
  });
  it('Relevo conserva las mejoras; un cambio normal, no', () => {
    const b = newBattle([mon('Garchomp', 'baton-pass'), mon('Snorlax', 'tackle')], [mon('Blissey', 'splash')], 3);
    active(b, 0).v.boosts.atk = 2;
    const s = step(step(b, { 0: use(), 1: use() }).state, { 0: { kind: 'switch', to: 1 } }).state;
    expect(active(s, 0).v.boosts.atk).toBe(2);
    expect(active(step(b, { 0: { kind: 'switch', to: 1 }, 1: use() }).state, 0).v.boosts.atk).toBe(0);
  });
  it('Persecución golpea antes del cambio', () => {
    const b = newBattle([mon('Garchomp', 'tackle'), mon('Snorlax', 'tackle')], [mon('Tyranitar', 'pursuit')], 3);
    const s = step(b, { 0: { kind: 'switch', to: 1 }, 1: use() }).state;
    expect(s.sides[0].team[0].hp).toBeLessThan(252);
    expect(s.sides[0].team[1].hp).toBe(s.sides[0].team[1].stats[0]);
  });
  it('si Explosión acaba con ambos equipos, pierde quien explotó', () => {
    const b = newBattle([mon('Golem', 'explosion')], [mon('Pikachu', 'splash')], 3);
    b.sides[1].team[0].hp = 1;
    const r = step(b, { 0: use(), 1: use() });
    expect(r.state.winner).toBe(1);
    expect(r.events.flatMap(e => e.t === 'faint' ? [e.side] : [])).toEqual([1, 0]);
  });
  it('debilitado al final del turno exige reemplazo, y las trampas pueden repetirlo', () => {
    const b = newBattle([mon('Garchomp', 'earthquake')], [mon('Pikachu', 'splash'), mon('Pikachu', 'splash'), mon('Snorlax', 'splash')], 3);
    b.sides[1].team[1].hp = 1; b.sides[1].rocks = true;
    const s = step(b, { 0: use(), 1: use() }).state;
    expect([s.phase, s.need]).toEqual(['replace', [1]]);
    const again = step(s, { 1: { kind: 'switch', to: 1 } }).state;
    expect([again.phase, again.need]).toEqual(['replace', [1]]);
  });
});

/** Cada ataque ofrecido debe producir su efecto en alguna situación válida: ninguno falla en silencio. */
describe('todos los ataques funcionan', () => {
  const setup = (key: string, seed: number): Battle => {
    const mv = moveByKey(key);
    const foeMove = /counter|metal-burst|sucker-punch|protect|detect|endure/.test(key) ? 'tackle' : key === 'mirror-coat' ? 'water-gun' : 'splash';
    const b = newBattle([{ id: id('Machamp'), moves: [mv.id] }, mon('Snorlax', 'splash')], [mon('Machamp', foeMove), mon('Snorlax', 'splash')], seed);
    const [u, t] = [active(b, 0), active(b, 1)];
    for (const m of [u, t]) { m.types = ['water']; m.stats = [600, 100, 150, 100, 150, 100]; m.hp = 400; }
    t.stats[5] = 50;
    if (key === 'dream-eater') { t.status = 'sleep'; t.sleep = 5; }
    if (key === 'belly-drum' || key === 'pain-split') u.hp = 500;
    if (key === 'endeavor') u.hp = 50;
    if (key === 'metal-burst') u.stats[5] = 10;
    if (key === 'psych-up') t.v.boosts.atk = 2;
    if (key === 'haze') t.v.boosts.atk = 2;
    if (/heal-bell|aromatherapy/.test(key)) b.sides[0].team[1].status = 'burn';
    return b;
  };
  const clean = (b: Battle) => JSON.stringify({ ...b, seed: 0, turn: 0, sides: b.sides.map(s => ({ ...s, team: s.team.map(m => ({ ...m, moves: 0, v: { ...m.v, fresh: 0 } })) })) });
  for (const key of new Set(DEX.flatMap(s => s.moves).map(m => MOVES[m].key))) it(key, () => {
    const mv = moveByKey(key);
    if (key === 'splash') return expect(texts(step(setup(key, 1), { 0: use(), 1: use() })).join()).toContain('no pasó nada');
    let ok = false;
    for (let seed = 1; seed < 60 && !ok; seed++) {
      const start = setup(key, seed);
      let r = step(start, { 0: use(), 1: use() });
      if (texts(r).some(t => t.includes('falló'))) continue;
      if (active(r.state, 0).v.charging) r = step(r.state, { 0: use(-1), 1: use() });
      if (mv.cls === 'status') ok = clean(r.state) !== clean(start) || r.events.some(e => e.t === 'boost') || /protege|aguantar|consigo/.test(texts(r).join());
      else ok = r.state.sides[1].team[0].hp < 400 && effOf(start, mv, active(start, 1)) > 0;
      // Los efectos secundarios anunciados también tienen que aparecer.
      if (ok && mv.cls !== 'status' && (mv.stats.length || mv.ailment)) {
        const v = [active(r.state, 0), active(r.state, 1)];
        ok = v.some(m => m.status || m.v.confusion || m.v.trap || Object.values(m.v.boosts).some(Boolean));
      }
    }
    expect(ok).toBe(true);
  });
});

describe('equipos al azar', () => {
  it('ataques aprendibles, sin repetir y con daño si es posible', () => {
    const rng = { seed: 5 };
    for (const s of DEX) {
      const m = randomMoves(rng, s);
      expect(m.length).toBe(Math.min(4, s.moves.length));
      expect(new Set(m).size).toBe(m.length);
      expect(m.every(x => s.moves.includes(x))).toBe(true);
      if (s.name !== 'Ditto') expect(m.some(x => MOVES[x].cls !== 'status')).toBe(true);
    }
  });
  it('la fuerza sigue al objetivo de la racha', () => {
    const rng = { seed: 9 };
    for (const wins of [0, 10, 40]) for (let i = 0; i < 30; i++) {
      const total = randomTeam(rng, 3, streakTarget(wins)).reduce((n, m) => n + bst(species(m.id)), 0);
      expect(Math.abs(total - streakTarget(wins))).toBeLessThan(90);
    }
  });
});

it('cada acción empieza con una marca de ritmo, aunque el Pokémon no llegue a moverse', () => {
  const b = newBattle([mon('Snorlax', 'tackle')], [mon('Starmie', 'recover')], 1);
  b.sides[0].team[0].status = 'sleep'; b.sides[0].team[0].sleep = 3;
  const kinds = step(b, { 0: use(), 1: use() }).events.map(e => e.t);
  expect(kinds.filter(t => t === 'beat')).toHaveLength(3); // dos acciones y el final del turno
  expect(kinds[0]).toBe('beat');
});
