import { describe, expect, it } from 'vitest';
import { active, damage, effOf, legalChoices, newBattle, rawStats, speed, step, typesOf, type Battle, type Choice } from './battle';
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
    b.sides[1].reflect = 5; // 471 / 2, con la mitad hacia abajo
    expect(damage(b, 0, eq, { roll: 100 })).toBe(235);
    expect(damage(b, 0, eq, { roll: 100, crit: true })).toBe(942);
    b.sides[1].reflect = 0; active(b, 0).status = 'burn';
    expect(damage(b, 0, eq, { roll: 100 })).toBe(235);
    const f = newBattle([mon('Charizard', 'flamethrower')], [mon('Venusaur', 'tackle')], 1), fl = moveByKey('flamethrower');
    f.weather = 'rain'; const wet = damage(f, 0, fl, { roll: 100 });
    f.weather = 'sun'; expect(damage(f, 0, fl, { roll: 100 }) / wet).toBeCloseTo(3, 0);
  });
  it('tabla de tipos de 5.ª generación', () => {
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

describe('reglas de 5.ª generación', () => {
  const duel = (mine: string[], foe = ['splash'], seed = 1) => {
    const b = newBattle([mon('Machamp', ...mine), mon('Snorlax', 'splash')], [mon('Snorlax', ...foe), mon('Machamp', 'splash')], seed);
    for (const s of b.sides) { s.team[0].types = ['water']; s.team[0].stats = [400, 100, 100, 100, 100, 100]; s.team[0].hp = 400; }
    b.sides[1].team[0].stats[5] = 50;
    return b;
  };
  const both = { 0: use(), 1: use() };
  /** Potencia real con la que golpea: la que iguala el daño del ataque. */
  const hitsWith = (b: Battle, key: string, power: number) => expect([key, damage(b, 0, moveByKey(key), { roll: 100 })]).toEqual([key, damage(b, 0, moveByKey(key), { roll: 100, power })]);
  const seeds = Array.from({ length: 300 }, (_, i) => i);

  it('duraciones: sueño 1-3, ataduras 4-5, Viento Afín 4', () => {
    const naps = new Set<number>(), traps = new Set<number>();
    for (const seed of seeds) {
      const s = active(step(duel(['spore'], ['splash'], seed), both).state, 1);
      if (s.status) naps.add(s.nap! - 1);
      const t = active(step(duel(['wrap'], ['splash'], seed), both).state, 1);
      if (t.v.trap) traps.add(t.v.trap.turns + 1); // ya hirió una vez
    }
    expect([[...naps].sort(), [...traps].sort()]).toEqual([[1, 2, 3], [4, 5]]);
    let b = duel(['tailwind', 'splash']), turns = 0;
    for (b = step(b, both).state, turns++; b.sides[0].tailwind; turns++) b = step(b, { 0: use(1), 1: use() }).state;
    expect(turns).toBe(4);
  });
  it('cambiar reinicia la cuenta del sueño', () => {
    const b = duel(['splash']), m = b.sides[0].team[0];
    Object.assign(m, { status: 'sleep', nap: 4, sleep: 2 });
    const out = step(b, { 0: { kind: 'switch', to: 1 }, 1: use() }).state;
    expect(step(out, { 0: { kind: 'switch', to: 0 }, 1: use() }).state.sides[0].team[0].sleep).toBe(4);
  });
  it('Explosión ya no parte la Defensa y Desarrollo se duplica con sol', () => {
    // 30*250*100/100/50+2 = 152
    expect(damage(duel(['explosion']), 0, moveByKey('explosion'), { roll: 100 })).toBe(152);
    const b = duel(['growth']);
    expect(active(step(b, both).state, 0).v.boosts).toMatchObject({ atk: 1, spa: 1 });
    b.weather = 'sun'; b.weatherTurns = 5;
    expect(active(step(b, both).state, 0).v.boosts).toMatchObject({ atk: 2, spa: 2 });
  });
  it('Patada Salto Alta cuesta media vida si la bloquean o no afecta', () => {
    expect(active(step(duel(['high-jump-kick'], ['protect']), both).state, 0).hp).toBe(200);
    const ghost = duel(['high-jump-kick']); active(ghost, 1).types = ['ghost'];
    expect(active(step(ghost, both).state, 0).hp).toBe(200);
  });
  it('potencias variables', () => {
    const b = duel(['tackle']), [u, t] = [active(b, 0), active(b, 1)]; // Machamp pesa 130 kg y Snorlax 460; velocidad 100 contra 50
    hitsWith(b, 'heavy-slam', 40); hitsWith(b, 'electro-ball', 80); hitsWith(b, 'stored-power', 20);
    t.id = id('Pikachu'); hitsWith(b, 'heat-crash', 120); // 6 kg
    t.stats[5] = 25; hitsWith(b, 'electro-ball', 150); t.stats[5] = 101; hitsWith(b, 'electro-ball', 40);
    u.v.boosts.atk = 2; u.v.boosts.spe = 1; u.v.boosts.def = -1; hitsWith(b, 'stored-power', 80);
    hitsWith(b, 'hex', 50); hitsWith(b, 'venoshock', 65);
    t.status = 'burn'; hitsWith(b, 'hex', 100); hitsWith(b, 'venoshock', 65);
    t.status = 'toxic'; hitsWith(b, 'venoshock', 130);
    hitsWith(b, 'acrobatics', 110);
    t.v.boosts.eva = 1; hitsWith(b, 'steamroller', 130);
  });
  it('Represalia se dobla solo el turno después de una caída, también si el relevo cae por trampas', () => {
    for (const rocks of [false, true]) {
      let b = newBattle([mon('Machamp', 'splash'), mon('Pikachu', 'splash'), mon('Snorlax', 'splash')], [mon('Blissey', 'seismic-toss')], 3);
      hitsWith(b, 'retaliate', 70);
      b.sides[0].rocks = rocks; b.sides[0].team[0].hp = b.sides[0].team[1].hp = 1;
      b = step(b, both).state;
      if (rocks) b = step(b, { 0: { kind: 'switch', to: 1 } }).state;
      b = step(b, { 0: { kind: 'switch', to: 2 } }).state;
      hitsWith(b, 'retaliate', 140);
      hitsWith(step(b, both).state, 'retaliate', 70);
    }
  });
  it('Llama Fusión y Rayo Fusión se doblan si la otra acaba de golpear, y solo ese turno', () => {
    for (const [first, second] of [['fusion-bolt', 'fusion-flare'], ['fusion-flare', 'fusion-bolt']]) for (const seed of seeds.slice(0, 40)) {
      const dealt = (foe: string) => {
        const b = duel([second], [foe], seed); active(b, 1).stats[5] = 999;
        for (const s of b.sides) { s.team[0].types = ['normal']; s.team[0].stats[0] = s.team[0].hp = 5000; }
        const r = step(b, both);
        expect(r.state.last).toBeUndefined();
        return texts(r).some(t => t.includes('crítico')) ? null : 5000 - active(r.state, 1).hp;
      };
      // 30*100*100/100/50+2 = 62 y 30*200*100/100/50+2 = 122, por la variación de 85 a 100
      const [plain, boosted] = [dealt('splash'), dealt(first)];
      if (plain !== null) expect(plain).toBeLessThanOrEqual(62);
      if (boosted !== null) expect(boosted).toBeGreaterThanOrEqual(103);
    }
  });
  it('de 2 a 5 golpes: 35, 35, 15 y 15 %', () => {
    const n = [0, 0, 0, 0], total = 2000, b = duel(['bullet-seed']);
    active(b, 1).hp = active(b, 1).stats[0] = 5000;
    for (b.seed = 0; b.seed < total; b.seed++) n[Number(texts(step(b, both)).join().match(/golpes: (\d)/)![1]) - 2]++;
    [0.35, 0.35, 0.15, 0.15].forEach((p, i) => expect(Math.abs(n[i] / total - p)).toBeLessThan(0.03));
    expect(Math.abs((n[2] + n[3]) / total - 0.3)).toBeLessThan(0.025); // en 4.ª era 0,25
  });
  it('Protección seguida baja a la mitad cada vez, también más allá de 1/8', () => {
    const b = duel(['protect']), total = 1000;
    for (const [used, p] of [[1, 1 / 2], [4, 1 / 16]]) {
      let ok = 0;
      active(b, 0).v.protectCount = used;
      for (b.seed = 0; b.seed < total; b.seed++) if (active(step(b, both).state, 0).v.protectCount) ok++;
      expect(Math.abs(ok / total - p)).toBeLessThan(p === 1 / 2 ? 0.05 : 0.03);
    }
  });
  it('Eco Voz crece turno a turno y se reinicia', () => {
    let b = duel(['echoed-voice', 'splash']); active(b, 1).stats[0] = active(b, 1).hp = 9999;
    for (const n of [1, 2, 3, 4, 5, 5]) { hitsWith(b, 'echoed-voice', 40 * n); b = step(b, both).state; }
    b = step(b, { 0: use(1), 1: use() }).state;
    hitsWith(b, 'echoed-voice', 40);
  });
  it('stats con las que golpean', () => {
    const b = duel(['tackle']), [u, t] = [active(b, 0), active(b, 1)];
    u.stats = [400, 100, 100, 200, 100, 100]; t.stats = [400, 300, 50, 100, 400, 50]; u.types = t.types = ['normal'];
    // 30*80*200/50/50+2 = 194; contra Def. Esp. 400 sería 26
    expect(damage(b, 0, moveByKey('psyshock'), { roll: 100 })).toBe(194);
    expect(damage(b, 0, { ...moveByKey('psyshock'), key: 'psychic' }, { roll: 100 })).toBe(26);
    // Juego Sucio: 30*95*300/50/50+2 = 344, con el Ataque del rival
    expect(damage(b, 0, moveByKey('foul-play'), { roll: 100 })).toBe(344);
    const plain = damage(b, 0, moveByKey('chip-away'), { roll: 100 });
    t.v.boosts.def = 6; expect(damage(b, 0, moveByKey('chip-away'), { roll: 100 })).toBe(plain);
    t.v.boosts.def = 0; b.wonderRoom = 5; // Defensa y Def. Esp. intercambiadas
    expect(damage(b, 0, moveByKey('psyshock'), { roll: 100 })).toBe(26);
  });
  it('Vaho Gélido y Llave Corsé siempre dan golpe crítico', () => {
    for (const key of ['frost-breath', 'storm-throw']) for (const seed of seeds.slice(0, 40)) {
      const t = texts(step(duel([key], ['splash'], seed), both)).join();
      expect(t.includes('crítico') || t.includes('falló')).toBe(true);
    }
  });
  it('Voltiocambio cambia al usuario; Cola Dragón y Llave Giro, al rival', () => {
    expect(step(duel(['volt-switch']), both).state.need).toEqual([0]);
    for (const key of ['dragon-tail', 'circle-throw']) {
      const seed = seeds.find(n => !texts(step(duel([key], ['splash'], n), both)).some(t => t.includes('falló')))!;
      expect(step(duel([key], ['splash'], seed), both).state.sides[1].active).toBe(1);
      const sub = duel([key], ['splash'], seed); active(sub, 1).v.sub = 300;
      expect(step(sub, both).state.sides[1].active).toBe(0);
    }
  });
  it('Sacrificio quita los PS que quedan y debilita a quien lo usa, salvo si no conecta', () => {
    const b = duel(['final-gambit']); active(b, 0).hp = 150;
    const s = step(b, both).state;
    expect([s.sides[0].team[0].hp, s.sides[1].team[0].hp, s.need]).toEqual([0, 250, [0]]);
    const g = duel(['final-gambit'], ['protect']);
    expect(active(step(g, both).state, 0).hp).toBe(400);
  });
  it('Caída Libre: el rival no actúa ni puede cambiar, y a los de tipo Volador no los daña', () => {
    const a = step(duel(['sky-drop'], ['tackle']), both);
    expect(texts(a).join()).toContain('está en el aire');
    expect(legalChoices(a.state, 1).every(c => c.kind === 'move')).toBe(true);
    const z = step(a.state, { 0: use(-1), 1: use() }).state;
    expect([active(z, 0).v.charging, active(z, 1).v.lifted, active(z, 1).hp < 400, active(z, 0).hp < 400]).toEqual([undefined, undefined, true, true]);
    const f = duel(['sky-drop']); active(f, 1).types = ['flying'];
    const y = step(step(f, both).state, { 0: use(-1), 1: use() }).state;
    expect([active(y, 1).hp, active(y, 1).v.lifted]).toEqual([400, undefined]);
    // Si quien carga cae a mitad, suelta a su presa.
    const p = duel(['sky-drop']); active(p, 0).hp = 1; active(p, 0).status = 'burn';
    expect(active(step(p, both).state, 1).v.lifted).toBeUndefined();
  });
  it('Antiaéreo derriba a quien vuela y lo deja a merced de Terremoto; Telequinesis hace lo contrario', () => {
    const b = duel(['smack-down'], ['fly']); active(b, 1).types = ['flying']; active(b, 1).v.charging = { move: moveByKey('fly').id, hidden: true };
    const s = step(b, { 0: use(), 1: use(-1) }).state;
    expect([active(s, 1).v.charging, active(s, 1).v.grounded, active(s, 0).hp]).toEqual([undefined, true, 400]);
    expect(effOf(s, moveByKey('earthquake'), active(s, 1))).toBe(1);
    const t = step(duel(['telekinesis']), both).state;
    expect(effOf(t, moveByKey('earthquake'), active(t, 1))).toBe(0);
    for (const seed of seeds.slice(0, 40)) { const i = duel(['inferno'], ['splash'], seed); active(i, 1).v.telekinesis = 3; expect(active(step(i, both).state, 1).hp).toBeLessThan(400); }
    // Un ataque que carga sin ocultarse no se interrumpe.
    const c = duel(['smack-down']); active(c, 1).types = ['flying']; active(c, 1).v.charging = { move: moveByKey('sky-attack').id, hidden: false };
    expect(active(step(c, { 0: use(), 1: use(-1) }).state, 0).hp).toBeLessThan(400);
  });
  it('cambios de tipo y de stats', () => {
    const k = duel(['soak']); active(k, 1).types = ['fire', 'flying'];
    expect(typesOf(active(step(k, both).state, 1))).toEqual(['water']);
    const r = duel(['reflect-type']); active(r, 1).types = ['fire', 'flying'];
    expect(typesOf(active(step(r, both).state, 0))).toEqual(['fire', 'flying']);
    const g = duel(['guard-split']); active(g, 1).stats = [400, 10, 201, 10, 300, 50];
    const s = step(g, both).state;
    expect([rawStats(active(s, 0)), rawStats(active(s, 1))]).toEqual([[400, 100, 150, 100, 200, 100], [400, 10, 150, 10, 200, 50]]);
    const c = duel(['clear-smog']); active(c, 1).v.boosts.atk = 4; active(c, 1).v.boosts.spe = -2;
    expect(Object.values(active(step(c, both).state, 1).v.boosts).every(n => n === 0)).toBe(true);
    const a = duel(['autotomize', 'autotomize']), light = step(a, both).state;
    expect(active(light, 0).v).toMatchObject({ light: 1, boosts: { spe: 2 } });
  });
  it('Vendetta no se duplica contra quien acaba de entrar, y Estrujón baja con los PS del rival', () => {
    const b = duel(['payback']), pay = moveByKey('payback'), once = damage(b, 0, pay, { roll: 100 });
    expect(damage(b, 0, pay, { roll: 100, second: true })).toBe(damage(b, 0, pay, { roll: 100, power: 100 }));
    active(b, 1).v.enteredMid = true;
    expect(damage(b, 0, pay, { roll: 100, second: true })).toBe(once);
    hitsWith(b, 'wring-out', 120); active(b, 1).hp = 200; hitsWith(b, 'crush-grip', 60); active(b, 1).hp = 1; hitsWith(b, 'wring-out', 1);
  });
  it('contra un Sustituto se roba vida y hay retroceso, según el daño que aguantó', () => {
    const g = duel(['giga-drain']); active(g, 0).hp = 100; active(g, 1).v.sub = 20;
    expect([active(step(g, both).state, 0).hp, active(step(g, both).state, 1).hp]).toEqual([110, 400]);
    const w = duel(['wild-charge']); active(w, 1).v.sub = 40;
    expect(active(step(w, both).state, 0).hp).toBe(390);
    const s = duel(['power-split']); active(s, 1).v.sub = 40;
    expect(texts(step(s, both))).toContain('¡Pero falló!');
  });
  it('Sincrorruido exige un tipo en común', () => {
    const b = duel(['synchronoise']);
    expect(effOf(b, moveByKey('synchronoise'), active(b, 1))).toBe(1);
    active(b, 1).types = ['fire'];
    expect(effOf(b, moveByKey('synchronoise'), active(b, 1))).toBe(0);
  });
  it('Vasta Guardia para los ataques a varios y Anticipo los de prioridad, y nada más', () => {
    const left = (guard: string, foe: string) => active(step(duel([guard], [foe]), both).state, 0).hp === 400;
    expect([left('wide-guard', 'earthquake'), left('wide-guard', 'body-slam'), left('quick-guard', 'quick-attack'), left('quick-guard', 'body-slam')]).toEqual([true, false, true, false]);
  });
  it('Vendaval depende del clima y Rayo Gélido y Llama Gélida cargan un turno', () => {
    for (const seed of seeds.slice(0, 40)) { const b = duel(['hurricane'], ['splash'], seed); b.weather = 'rain'; b.weatherTurns = 5; expect(active(step(b, both).state, 1).hp).toBeLessThan(400); }
    for (const key of ['freeze-shock', 'ice-burn']) { const s = step(duel([key]), both).state; expect([active(s, 1).hp, !!active(s, 0).v.charging]).toEqual([400, true]); }
  });
  it('Escaldar y Llama Fusión descongelan a quien los usa', () => {
    for (const key of ['scald', 'fusion-flare']) { const b = duel([key]); active(b, 0).status = 'freeze'; expect(active(step(b, both).state, 0).status).toBeNull(); }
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
    if (key === 'soak' || key === 'reflect-type') t.types = ['fire'];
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
