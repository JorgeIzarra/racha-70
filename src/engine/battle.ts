import { effectiveness, LEVEL, MOVES, moveByKey, species, statsAt70, STRUGGLE, type BoostKey, type Move, type StatKey } from './data';

export type Status = 'burn' | 'freeze' | 'paralysis' | 'poison' | 'toxic' | 'sleep';
export type Weather = 'rain' | 'sun' | 'sand' | 'hail';
export type SideId = 0 | 1;
export type MoveSlot = { id: number; pp: number };
export type Build = { id: number; moves: number[] };
/** Todo lo que desaparece al cambiar de Pokémon. */
export type Volatile = {
  boosts: Record<BoostKey, number>; hurt: { physical: number; special: number };
  fresh?: boolean; enteredMid?: boolean; moved?: boolean; flinch?: boolean; protect?: boolean; endure?: boolean; protectCount?: number;
  confusion?: number; leech?: boolean; sub?: number; focus?: boolean; destiny?: boolean; yawn?: number; aqua?: boolean; curse?: boolean;
  noEscape?: boolean; trap?: { turns: number; name: string }; charging?: { move: number; hidden: boolean }; recharge?: boolean;
  lock?: { move: number; turns: number }; copy?: { id: number; types: string[]; stats: number[]; moves: MoveSlot[] };
};
export type Mon = { id: number; name: string; types: string[]; stats: number[]; hp: number; moves: MoveSlot[]; status: Status | null; sleep: number; tox: number; v: Volatile };
export type Side = { team: Mon[]; active: number; spikes: number; toxicSpikes: number; rocks: boolean; reflect: number; lightScreen: number; tailwind: number; wish: { turns: number; hp: number } | null };
export type Choice = { kind: 'move'; slot: number } | { kind: 'switch'; to: number };
export type Battle = {
  seed: number; turn: number; phase: 'choose' | 'replace' | 'over'; need: SideId[]; mid: boolean; queue: { side: SideId; choice: Choice }[];
  sides: [Side, Side]; weather: Weather | null; weatherTurns: number; trickRoom: number; baton: Partial<Volatile> | null; winner: SideId | null;
};
export type Ev =
  | { t: 'text'; msg: string } | { t: 'move'; side: SideId; type: string; cls: Move['cls']; self: boolean }
  | { t: 'hp'; side: SideId; hp: number; hit: boolean } | { t: 'status'; side: SideId; status: Status | null }
  | { t: 'switch'; side: SideId; index: number; hp: number } | { t: 'faint'; side: SideId } | { t: 'transform'; side: SideId; id: number }
  | { t: 'weather'; weather: Weather | null } | { t: 'boost'; side: SideId; up: boolean } | { t: 'hide'; side: SideId; on: boolean }
  | { t: 'beat' }; // empieza una acción o el final del turno: solo marca el ritmo

const STAT_INDEX: Record<StatKey, number> = { atk: 1, def: 2, spa: 3, spd: 4, spe: 5 };
const STAT_NAMES: Record<BoostKey, string> = { atk: 'El Ataque', def: 'La Defensa', spa: 'El At. Esp.', spd: 'La Def. Esp.', spe: 'La Velocidad', acc: 'La Precisión', eva: 'La Evasión' };
const keys = (s: string) => new Set(s.split(' '));
const HIDING: Record<string, string> = { fly: 'voló muy alto', bounce: 'saltó muy alto', dig: 'se ocultó bajo tierra', dive: 'se sumergió', 'shadow-force': 'desapareció' };
const CHARGING: Record<string, string> = { ...HIDING, 'razor-wind': 'prepara un torbellino', 'solar-beam': 'absorbe luz', 'skull-bash': 'agachó la cabeza', 'sky-attack': 'brilla intensamente' };
const HITS_HIDDEN: Record<string, Set<string>> = {
  fly: keys('gust twister thunder sky-uppercut'), bounce: keys('gust twister thunder sky-uppercut'),
  dig: keys('earthquake magnitude fissure'), dive: keys('surf whirlpool'), 'shadow-force': new Set(),
};
const DOUBLE_HIDDEN = keys('gust twister earthquake magnitude surf whirlpool');
const RECHARGE = keys('hyper-beam giga-impact blast-burn hydro-cannon frenzy-plant rock-wrecker roar-of-time');
const RAMPAGE = keys('thrash petal-dance outrage');
const THAWS_USER = keys('flame-wheel sacred-fire flare-blitz');
const FIXED = keys('sonic-boom dragon-rage seismic-toss night-shade psywave super-fang endeavor counter mirror-coat metal-burst');
const RETALIATE = keys('counter mirror-coat metal-burst');
/** Actúan sobre el rival o el campo sin tirada de precisión ni bloqueo de Protección. */
const FIELD = keys('spikes toxic-spikes stealth-rock haze sandstorm rain-dance sunny-day hail trick-room psych-up transform');
const NO_METRONOME = keys('metronome struggle counter mirror-coat metal-burst protect detect endure destiny-bond focus-punch sucker-punch');

const freshVolatile = (): Volatile => ({ boosts: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, acc: 0, eva: 0 }, hurt: { physical: 0, special: 0 }, fresh: true });
export const makeMon = ({ id, moves }: Build): Mon => {
  const s = species(id), stats = statsAt70(s);
  return { id, name: s.name, types: s.types, stats, hp: stats[0], moves: moves.map(m => ({ id: m, pp: MOVES[m].pp })), status: null, sleep: 0, tox: 0, v: freshVolatile() };
};
const makeSide = (team: Build[]): Side => ({ team: team.map(makeMon), active: 0, spikes: 0, toxicSpikes: 0, rocks: false, reflect: 0, lightScreen: 0, tailwind: 0, wish: null });
export const newBattle = (mine: Build[], foe: Build[], seed: number): Battle => ({
  seed, turn: 1, phase: 'choose', need: [], mid: false, queue: [], sides: [makeSide(mine), makeSide(foe)],
  weather: null, weatherTurns: 0, trickRoom: 0, baton: null, winner: null,
});

export const active = (b: Battle, side: SideId) => b.sides[side].team[b.sides[side].active];
export const movesOf = (m: Mon) => m.v.copy?.moves ?? m.moves;
export const typesOf = (m: Mon) => m.v.copy?.types ?? m.types;
const other = (side: SideId) => (1 - side) as SideId;
const statOf = (m: Mon, k: StatKey) => (m.v.copy?.stats ?? m.stats)[STAT_INDEX[k]];
const stage = (n: number) => n >= 0 ? (2 + n) / 2 : 2 / (2 - n);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** mulberry32: la semilla vive en el estado, así que recargar la página no cambia la suerte. */
export function random(s: { seed: number }) {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randInt = (s: { seed: number }, lo: number, hi: number) => lo + Math.floor(random(s) * (hi - lo + 1));

export function speed(b: Battle, side: SideId) {
  const m = active(b, side);
  return Math.floor(statOf(m, 'spe') * stage(m.v.boosts.spe) * (m.status === 'paralysis' ? 0.25 : 1) * (b.sides[side].tailwind ? 2 : 1));
}

const forcedMove = (m: Mon) => m.v.recharge ? 0 : m.v.charging?.move ?? m.v.lock?.move ?? null;
export const isForced = (b: Battle, side: SideId) => b.phase === 'choose' && forcedMove(active(b, side)) !== null;
/** slot -1 = Forcejeo, o continuar una acción obligada. */
export function legalChoices(b: Battle, side: SideId): Choice[] {
  const s = b.sides[side], m = active(b, side);
  const switches: Choice[] = s.team.flatMap((x, to) => x.hp > 0 && to !== s.active ? [{ kind: 'switch' as const, to }] : []);
  if (b.phase === 'replace') return b.need.includes(side) ? switches : [];
  if (b.phase === 'over') return [];
  if (forcedMove(m) !== null) return [{ kind: 'move', slot: -1 }];
  const moves: Choice[] = movesOf(m).flatMap((x, slot) => x.pp > 0 ? [{ kind: 'move' as const, slot }] : []);
  if (!moves.length) moves.push({ kind: 'move', slot: -1 });
  return m.v.trap || m.v.noEscape ? moves : [...moves, ...switches];
}

type Ctx = { pursuit?: boolean; second?: boolean };
/** Potencia efectiva según la situación (0 = el ataque no tiene potencia). */
function powerOf(b: Battle, side: SideId, mv: Move, ctx: Ctx): number {
  const u = active(b, side), t = active(b, other(side)), kg = species(t.v.copy?.id ?? t.id).weight;
  const hurt = u.v.hurt.physical + u.v.hurt.special > 0;
  switch (mv.key) {
    case 'low-kick': case 'grass-knot': return [10, 25, 50, 100, 200].filter(w => kg >= w).length * 20 + 20;
    case 'flail': case 'reversal': {
      const r = Math.floor(u.hp * 48 / u.stats[0]);
      return r <= 1 ? 200 : r <= 4 ? 150 : r <= 9 ? 100 : r <= 16 ? 80 : r <= 32 ? 40 : 20;
    }
    case 'gyro-ball': return clamp(Math.floor(25 * speed(b, other(side)) / Math.max(1, speed(b, side))) + 1, 1, 150);
    case 'crush-grip': case 'wring-out': return 1 + Math.floor(120 * t.hp / t.stats[0]);
    case 'punishment': return Math.min(200, 60 + 20 * Object.values(t.v.boosts).reduce((n, x) => n + Math.max(0, x), 0));
    case 'trump-card': return [200, 80, 60, 50][movesOf(u).find(x => x.id === mv.id)?.pp ?? 4] ?? 40;
    case 'eruption': case 'water-spout': return Math.max(1, Math.floor(150 * u.hp / u.stats[0]));
    case 'magnitude': return 71; // media; la tirada real se hace al ejecutar
    case 'facade': return mv.power * (u.status && u.status !== 'sleep' && u.status !== 'freeze' ? 2 : 1);
    case 'smelling-salts': return mv.power * (t.status === 'paralysis' ? 2 : 1);
    case 'wake-up-slap': return mv.power * (t.status === 'sleep' ? 2 : 1);
    case 'brine': return mv.power * (t.hp * 2 <= t.stats[0] ? 2 : 1);
    case 'revenge': case 'avalanche': return mv.power * (hurt ? 2 : 1);
    case 'payback': return mv.power * (ctx.second ? 2 : 1);
    case 'pursuit': return mv.power * (ctx.pursuit ? 2 : 1);
    case 'weather-ball': return mv.power * (b.weather ? 2 : 1);
    case 'solar-beam': return b.weather && b.weather !== 'sun' ? mv.power / 2 : mv.power;
    case 'stomp': return mv.power * (t.v.boosts.eva > 0 ? 2 : 1);
    default: return mv.power;
  }
}
const typeOf = (b: Battle, mv: Move) => mv.key === 'weather-ball' && b.weather ? { rain: 'water', sun: 'fire', sand: 'rock', hail: 'ice' }[b.weather] : mv.type;
export const effOf = (b: Battle, mv: Move, t: Mon) => mv === STRUGGLE ? 1 : effectiveness(typeOf(b, mv), typesOf(t));

/** Fórmula de daño de 4.ª generación. `roll` va de 85 a 100. */
export function damage(b: Battle, side: SideId, mv: Move, o: { crit?: boolean; roll: number; power?: number } & Ctx): number {
  const u = active(b, side), t = active(b, other(side)), foe = b.sides[other(side)];
  const phys = mv.cls === 'physical', aKey = phys ? 'atk' : 'spa', dKey = phys ? 'def' : 'spd', type = typeOf(b, mv);
  let aStage = u.v.boosts[aKey], dStage = t.v.boosts[dKey];
  if (o.crit) { aStage = Math.max(0, aStage); dStage = Math.min(0, dStage); }
  const atk = Math.floor(statOf(u, aKey) * stage(aStage));
  let def = Math.floor(statOf(t, dKey) * stage(dStage));
  if (!phys && b.weather === 'sand' && typesOf(t).includes('rock')) def = Math.floor(def * 1.5);
  if (mv.key === 'explosion' || mv.key === 'self-destruct') def = Math.floor(def / 2);
  let d = Math.floor(Math.floor((2 * LEVEL / 5 + 2) * (o.power ?? powerOf(b, side, mv, o)) * atk / Math.max(1, def)) / 50);
  if (phys && u.status === 'burn') d = Math.floor(d / 2);
  if (!o.crit && (phys ? foe.reflect : foe.lightScreen)) d = Math.floor(d / 2);
  if (b.weather === 'rain' || b.weather === 'sun') {
    const [strong, weak] = b.weather === 'rain' ? ['water', 'fire'] : ['fire', 'water'];
    if (type === strong) d = Math.floor(d * 1.5); else if (type === weak) d = Math.floor(d / 2);
  }
  d = Math.floor((d + 2) * (o.crit ? 2 : 1) * o.roll / 100);
  if (mv !== STRUGGLE && typesOf(u).includes(type)) d = Math.floor(d * 1.5);
  const eff = effOf(b, mv, t);
  return eff ? Math.max(1, Math.floor(d * eff)) : 0;
}

/** Daño medio esperado sin gastar azar: lo usa la IA. */
export function expectedDamage(b: Battle, side: SideId, mv: Move): number {
  const u = active(b, side), t = active(b, other(side));
  if (mv.cls === 'status' || !effOf(b, mv, t)) return 0;
  if (mv.cat === 'ohko') return t.hp * 0.3;
  if (RETALIATE.has(mv.key)) return 0;
  if (mv.key === 'endeavor') return Math.max(0, t.hp - u.hp);
  if (FIXED.has(mv.key)) return fixedDamage(b, side, mv, 100);
  const [lo, hi] = mv.hits ?? [1, 1];
  const hits = mv.key === 'triple-kick' ? 6 : lo === 2 && hi === 5 ? 3 : lo;
  return damage(b, side, mv, { roll: 93 }) * hits;
}
function fixedDamage(b: Battle, side: SideId, mv: Move, roll: number) {
  const u = active(b, side), t = active(b, other(side));
  switch (mv.key) {
    case 'sonic-boom': return 20;
    case 'dragon-rage': return 40;
    case 'psywave': return Math.max(1, Math.floor(LEVEL * roll / 100));
    case 'super-fang': return Math.max(1, Math.floor(t.hp / 2));
    case 'endeavor': return t.hp - u.hp;
    case 'counter': return u.v.hurt.physical * 2;
    case 'mirror-coat': return u.v.hurt.special * 2;
    case 'metal-burst': return Math.floor((u.v.hurt.physical + u.v.hurt.special) * 1.5);
    default: return LEVEL;
  }
}

/** Avanza el combate. No modifica `prev`; los eventos cuentan lo ocurrido en orden. */
export function step(prev: Battle, choices: Partial<Record<SideId, Choice>>): { state: Battle; events: Ev[] } {
  const b = structuredClone(prev), ev: Ev[] = [];
  const S: SideId[] = [0, 1];
  const say = (msg: string) => ev.push({ t: 'text', msg });
  const nm = (side: SideId) => active(b, side).name + (side ? ' rival' : '');
  const chance = (pct: number) => random(b) * 100 < pct;
  const fail = () => say('¡Pero falló!');

  function faintCheck(side: SideId) {
    const m = active(b, side);
    if (m.hp > 0) return;
    ev.push({ t: 'faint', side });
    say(`¡${nm(side)} se debilitó!`);
    if (b.sides[side].team.every(x => x.hp <= 0)) b.winner ??= other(side);
  }
  function setHp(side: SideId, hp: number, hit = false) {
    const m = active(b, side);
    m.hp = clamp(Math.floor(hp), 0, m.stats[0]);
    ev.push({ t: 'hp', side, hp: m.hp, hit });
    if (!m.hp) faintCheck(side);
  }
  const lose = (side: SideId, frac: number) => setHp(side, active(b, side).hp - Math.max(1, Math.floor(active(b, side).stats[0] * frac)));
  function heal(side: SideId, amount: number) {
    const m = active(b, side);
    if (m.hp >= m.stats[0]) return false;
    setHp(side, m.hp + Math.max(1, Math.floor(amount)));
    return true;
  }
  function boost(side: SideId, list: [BoostKey, number][]) {
    let changed = false;
    for (const [k, n] of list) {
      const boosts = active(b, side).v.boosts, before = boosts[k];
      boosts[k] = clamp(before + n, -6, 6);
      if (boosts[k] === before) { say(`${STAT_NAMES[k]} de ${nm(side)} no puede ${n > 0 ? 'subir' : 'bajar'} más.`); continue; }
      changed = true;
      ev.push({ t: 'boost', side, up: n > 0 });
      say(`${STAT_NAMES[k]} de ${nm(side)} ${n > 0 ? 'subió' : 'bajó'}${Math.abs(n) > 1 ? ' mucho' : ''}.`);
    }
    return changed;
  }
  function canStatus(m: Mon, st: Status) {
    const ty = typesOf(m);
    if (m.hp <= 0 || m.status) return false;
    if (st === 'burn') return !ty.includes('fire');
    if (st === 'freeze') return !ty.includes('ice') && b.weather !== 'sun';
    if (st === 'poison' || st === 'toxic') return !ty.includes('poison') && !ty.includes('steel');
    return true;
  }
  function setStatus(side: SideId, st: Status) {
    const m = active(b, side);
    if (!canStatus(m, st)) return false;
    m.status = st; m.tox = 0;
    if (st === 'sleep') m.sleep = randInt(b, 2, 5);
    ev.push({ t: 'status', side, status: st });
    say(`${nm(side)} ${{ burn: 'se quemó', freeze: 'se congeló', paralysis: 'está paralizado', poison: 'se envenenó', toxic: 'fue gravemente envenenado', sleep: 'se durmió' }[st]}.`);
    return true;
  }
  function cure(side: SideId) { active(b, side).status = null; ev.push({ t: 'status', side, status: null }); }
  function confuse(side: SideId) {
    const m = active(b, side);
    if (m.hp <= 0 || m.v.confusion) return false;
    m.v.confusion = randInt(b, 2, 5);
    say(`${nm(side)} está confuso.`);
    return true;
  }
  function ailment(side: SideId, kind: string, mv: Move) {
    const m = active(b, side);
    if (m.hp <= 0) return false;
    switch (kind) {
      case 'confusion': return confuse(side);
      case 'trap':
        if (m.v.trap) return false;
        m.v.trap = { turns: randInt(b, 2, 5), name: mv.name };
        say(`${nm(side)} quedó atrapado por ${mv.name}.`);
        return true;
      case 'leech-seed':
        if (m.v.leech || typesOf(m).includes('grass')) return false;
        m.v.leech = true; say(`${nm(side)} fue infectado con drenadoras.`);
        return true;
      case 'yawn':
        if (m.v.yawn || !canStatus(m, 'sleep')) return false;
        m.v.yawn = 2; say(`${nm(side)} tiene sueño.`);
        return true;
      default: return setStatus(side, kind as Status);
    }
  }
  function enter(side: SideId, to: number) {
    const s = b.sides[side], old = active(b, side), foe = active(b, other(side));
    old.v = freshVolatile(); old.tox = 0;
    delete foe.v.trap; delete foe.v.noEscape;
    s.active = to;
    const m = active(b, side);
    m.v = { ...freshVolatile(), ...b.baton, enteredMid: b.mid };
    b.baton = null;
    ev.push({ t: 'switch', side, index: to, hp: m.hp });
    say(side ? `El rival envía a ${m.name}.` : `¡Adelante, ${m.name}!`);
    const ground = !m.types.includes('flying');
    if (s.rocks) { say(`Las rocas puntiagudas dañan a ${nm(side)}.`); lose(side, effectiveness('rock', m.types) / 8); }
    if (m.hp && s.spikes && ground) { say(`Las púas hieren a ${nm(side)}.`); lose(side, [0, 1 / 8, 1 / 6, 1 / 4][s.spikes]); }
    if (m.hp && s.toxicSpikes && ground) {
      if (m.types.includes('poison')) { s.toxicSpikes = 0; say(`${nm(side)} absorbió las púas tóxicas.`); }
      else setStatus(side, s.toxicSpikes > 1 ? 'toxic' : 'poison');
    }
  }
  function requestSwitch(side: SideId) {
    if (!b.sides[side].team.some((m, i) => m.hp > 0 && i !== b.sides[side].active)) return false;
    b.need = [side];
    return true;
  }

  /** Comprueba si el Pokémon puede moverse este turno. */
  function canAct(side: SideId, mv: Move) {
    const m = active(b, side), v = m.v;
    const stop = () => {
      if (v.charging?.hidden) ev.push({ t: 'hide', side, on: false });
      delete v.charging; delete v.lock;
      return false;
    };
    if (v.recharge) { delete v.recharge; say(`${nm(side)} necesita recuperar fuerzas.`); return false; }
    if (m.status === 'sleep') {
      if (--m.sleep > 0) { say(`${nm(side)} está dormido.`); return stop(); }
      cure(side); say(`¡${nm(side)} se despertó!`);
    }
    if (m.status === 'freeze') {
      if (!THAWS_USER.has(mv.key) && !chance(20)) { say(`${nm(side)} está congelado.`); return stop(); }
      cure(side); say(`${nm(side)} se descongeló.`);
    }
    if (v.flinch) { say(`${nm(side)} retrocedió.`); return stop(); }
    if (v.confusion) {
      if (--v.confusion <= 0) { delete v.confusion; say(`${nm(side)} ya no está confuso.`); }
      else {
        say(`${nm(side)} está confuso…`);
        if (chance(50)) {
          say('¡Se hirió a sí mismo!');
          const a = statOf(m, 'atk') * stage(v.boosts.atk), d = statOf(m, 'def') * stage(v.boosts.def);
          setHp(side, m.hp - Math.max(1, Math.floor(Math.floor(30 * 40 * a / d / 50 + 2) * randInt(b, 85, 100) / 100)), true);
          return stop();
        }
      }
    }
    if (m.status === 'paralysis' && chance(25)) { say(`${nm(side)} está paralizado y no se puede mover.`); return stop(); }
    return true;
  }

  function act(side: SideId, choice: { kind: 'move'; slot: number }, ctx: Ctx) {
    const u = active(b, side), v = u.v;
    if (u.hp <= 0) return;
    delete v.destiny;
    const forced = forcedMove(u);
    const slot = movesOf(u)[choice.slot];
    const mv = forced ? MOVES[forced] : slot ? MOVES[slot.id] : STRUGGLE;
    const ok = canAct(side, mv);
    v.moved = true;
    if (!ok) { delete v.protectCount; return; }
    if (!forced && slot) slot.pp--;
    say(`¡${nm(side)} usó ${mv.name}!`);
    if (mv.key !== 'protect' && mv.key !== 'detect' && mv.key !== 'endure') delete v.protectCount;
    execute(side, mv, ctx);
  }

  function hits(side: SideId, mv: Move) {
    const u = active(b, side), t = active(b, other(side));
    if (t.v.charging?.hidden && !HITS_HIDDEN[MOVES[t.v.charging.move].key].has(mv.key)) return false;
    if (mv.acc === null) return true;
    if (mv.key === 'thunder' && b.weather === 'rain' || mv.key === 'blizzard' && b.weather === 'hail') return true;
    const acc = mv.key === 'thunder' && b.weather === 'sun' ? 50 : mv.acc;
    if (mv.cat === 'ohko') return chance(acc);
    const n = clamp(u.v.boosts.acc - t.v.boosts.eva, -6, 6);
    return chance(acc * (n >= 0 ? (3 + n) / 3 : 3 / (3 - n)));
  }

  function execute(side: SideId, mv: Move, ctx: Ctx) {
    const foe = other(side), u = active(b, side), t = active(b, foe), v = u.v;
    if (mv.key === 'metronome') {
      const pool = Object.values(MOVES).filter(m => !NO_METRONOME.has(m.key));
      const picked = pool[randInt(b, 0, pool.length - 1)];
      say(`¡El metrónomo eligió ${picked.name}!`);
      return execute(side, picked, ctx);
    }
    if (CHARGING[mv.key] && !v.charging && !(mv.key === 'solar-beam' && b.weather === 'sun')) {
      const hidden = mv.key in HIDING;
      v.charging = { move: mv.id, hidden };
      say(`${nm(side)} ${CHARGING[mv.key]}.`);
      if (hidden) ev.push({ t: 'hide', side, on: true });
      if (mv.key === 'skull-bash') boost(side, [['def', 1]]);
      return;
    }
    if (v.charging) { if (v.charging.hidden) ev.push({ t: 'hide', side, on: false }); delete v.charging; }

    const ghostCurse = mv.key === 'curse' && typesOf(u).includes('ghost');
    const atFoe = mv.key === 'curse' ? ghostCurse : !mv.self && !FIELD.has(mv.key);
    const boom = mv.key === 'explosion' || mv.key === 'self-destruct';
    if (boom) { u.hp = 0; ev.push({ t: 'hp', side, hp: 0, hit: false }); }
    if (atFoe) {
      if (t.hp <= 0) { fail(); if (boom) faintCheck(side); return; }
      if (t.v.protect) { say(`¡${nm(foe)} se ha protegido!`); delete v.lock; if (boom) faintCheck(side); return; }
      if (!hits(side, mv)) {
        say(`¡El ataque de ${nm(side)} falló!`);
        delete v.lock;
        if (/^(high-)?jump-kick$/.test(mv.key)) {
          const crash = Math.min(Math.floor(damage(b, side, mv, { roll: 100 }) / 2), Math.floor(u.stats[0] / 2));
          if (crash) { say(`${nm(side)} se estrelló contra el suelo.`); setHp(side, u.hp - crash, true); }
        }
        if (boom) faintCheck(side);
        return;
      }
    }
    if (mv.cls === 'status') return statusMove(side, mv, ghostCurse);
    attack(side, mv, ctx);
    if (boom) {
      faintCheck(side);
      // Si la explosión deja a ambos sin Pokémon, pierde quien explotó.
      if (b.sides[side].team.every(m => m.hp <= 0)) b.winner = foe;
    }
  }

  function attack(side: SideId, mv: Move, ctx: Ctx) {
    const foe = other(side), u = active(b, side), t = active(b, foe), v = u.v;
    const hurt = v.hurt.physical + v.hurt.special;
    if (mv.key === 'fake-out' && !v.fresh || mv.key === 'dream-eater' && t.status !== 'sleep'
      || mv.key === 'sucker-punch' && !b.queue.some(q => q.side === foe && q.choice.kind === 'move' && queuedMove(q.side, q.choice).cls !== 'status')) return fail();
    if (mv.key === 'focus-punch' && hurt) return say(`¡${nm(side)} perdió la concentración!`);
    const eff = effOf(b, mv, t);
    ev.push({ t: 'move', side, type: typeOf(b, mv), cls: mv.cls, self: false });
    if (!eff) { delete v.lock; return say(`No afecta a ${nm(foe)}.`); }
    if (mv.key === 'brick-break' && (b.sides[foe].reflect || b.sides[foe].lightScreen)) {
      b.sides[foe].reflect = b.sides[foe].lightScreen = 0; say('¡Rompió la barrera!');
    }
    let power: number | undefined;
    if (mv.key === 'magnitude') {
      const r = random(b) * 100, i = [5, 15, 35, 65, 85, 95, 100].findIndex(x => r < x);
      power = [10, 30, 50, 70, 90, 110, 150][i]; say(`¡Magnitud ${i + 4}!`);
    }
    const hidden = !!t.v.charging?.hidden && DOUBLE_HIDDEN.has(mv.key);
    const range = mv.hits ?? (mv.key === 'triple-kick' ? [3, 3] : [1, 1]);
    const count = range[0] === 2 && range[1] === 5 ? [2, 2, 2, 3, 3, 3, 4, 5][randInt(b, 0, 7)] : randInt(b, range[0], range[1]);
    const critStage = mv.crit + (v.focus ? 2 : 0), critPct = [6.25, 12.5, 25, 100 / 3, 50][Math.min(4, critStage)];
    let dealt = 0, n = 0, hadSub = false;
    while (n < count && t.hp > 0 && (u.hp > 0 || dealt === 0)) {
      if (mv.key === 'triple-kick' && n && !chance(90)) break;
      n++;
      let d: number, crit = false;
      if (mv.cat === 'ohko') d = t.hp;
      else if (FIXED.has(mv.key)) { d = fixedDamage(b, side, mv, randInt(b, 50, 150)); if (d <= 0) return fail(); }
      else {
        crit = chance(critPct);
        const p = (power ?? powerOf(b, side, mv, ctx)) * (hidden ? 2 : 1) * (mv.key === 'triple-kick' ? n : 1);
        d = damage(b, side, mv, { crit, roll: randInt(b, 85, 100), power: p });
      }
      if (t.v.sub) {
        hadSub = true;
        t.v.sub -= d;
        say(`El sustituto de ${nm(foe)} recibió el golpe.`);
        if (t.v.sub <= 0) { delete t.v.sub; say('¡El sustituto se rompió!'); }
        dealt += 1;
        continue;
      }
      if (d >= t.hp && (t.v.endure || mv.key === 'false-swipe')) { d = t.hp - 1; if (t.v.endure) say(`¡${nm(foe)} resistió el golpe!`); }
      d = Math.min(d, t.hp);
      dealt += d;
      t.v.hurt = { physical: 0, special: 0, [mv.cls]: d };
      t.hp -= d;
      ev.push({ t: 'hp', side: foe, hp: t.hp, hit: true });
      if (crit) say('¡Un golpe crítico!');
    }
    if (mv.cat === 'ohko') say('¡Fulminado de un golpe!');
    else if (!FIXED.has(mv.key) && eff !== 1) say(eff > 1 ? '¡Es muy eficaz!' : 'No es muy eficaz…');
    if (count > 1) say(`N.º de golpes: ${n}.`);
    if (!t.hp) {
      faintCheck(foe);
      if (t.v.destiny && u.hp > 0) { say(`¡${nm(foe)} se llevó consigo a ${nm(side)}!`); setHp(side, 0); }
    }

    // Efectos sobre quien ataca
    if (u.hp > 0) {
      if (mv === STRUGGLE) { say(`${nm(side)} también se hizo daño.`); lose(side, 1 / 4); }
      else if (mv.drain < 0) { say(`${nm(side)} se hirió por el retroceso.`); setHp(side, u.hp - Math.max(1, Math.floor(dealt * -mv.drain / 100))); }
      else if (mv.drain > 0 && !hadSub && heal(side, dealt * mv.drain / 100)) say(`${nm(side)} absorbió energía.`);
    }
    if (u.hp > 0 && mv.cat === 'damage-raise' && mv.stats.length && chance(mv.statChance || 100)) boost(side, mv.stats);
    if (RECHARGE.has(mv.key)) v.recharge = true;
    if (RAMPAGE.has(mv.key)) {
      v.lock ??= { move: mv.id, turns: randInt(b, 2, 3) };
      if (--v.lock.turns <= 0) { delete v.lock; if (u.hp > 0) confuse(side); }
    }
    if (mv.key === 'rapid-spin') {
      const s = b.sides[side];
      if (v.leech || v.trap || s.spikes || s.toxicSpikes || s.rocks) say(`${nm(side)} se libró de las trampas.`);
      delete v.leech; delete v.trap; s.spikes = s.toxicSpikes = 0; s.rocks = false;
    }
    // Efectos sobre quien recibe
    if (t.hp > 0 && !hadSub) {
      if (t.status === 'freeze' && mv.type === 'fire') { cure(foe); say(`${nm(foe)} se descongeló.`); }
      if (mv.key === 'smelling-salts' && t.status === 'paralysis' || mv.key === 'wake-up-slap' && t.status === 'sleep') { cure(foe); say(`${nm(foe)} se recuperó.`); }
      if (mv.cat === 'damage-lower' && chance(mv.statChance || 100)) boost(foe, mv.stats);
      if (mv.key === 'tri-attack') { if (chance(20)) setStatus(foe, (['burn', 'freeze', 'paralysis'] as const)[randInt(b, 0, 2)]); }
      else if (mv.ailment && chance(mv.ailmentChance || 100)) ailment(foe, mv.ailment, mv);
      if (mv.flinch && !t.v.moved && chance(mv.flinch)) t.v.flinch = true;
    }
    if (mv.key === 'u-turn' && u.hp > 0 && b.winner === null) requestSwitch(side);
  }

  function statusMove(side: SideId, mv: Move, ghostCurse: boolean) {
    const foe = other(side), u = active(b, side), t = active(b, foe), v = u.v, mine = b.sides[side], theirs = b.sides[foe], max = u.stats[0];
    const done = (ok: unknown, msg?: string) => { if (!ok) fail(); else if (msg) say(msg); };
    const setWeather = (w: Weather, msg: string) => {
      if (b.weather === w) return fail();
      b.weather = w; b.weatherTurns = 5; ev.push({ t: 'weather', weather: w }); say(msg);
    };
    ev.push({ t: 'move', side, type: mv.type, cls: 'status', self: mv.self });
    switch (mv.key) {
      case 'splash': return say('¡Pero no pasó nada!');
      case 'focus-energy': if (v.focus) return fail(); v.focus = true; return say(`${nm(side)} se está concentrando.`);
      case 'transform':
        if (t.hp <= 0 || t.v.copy || v.copy || t.v.charging?.hidden) return fail();
        v.copy = { id: t.id, types: [...typesOf(t)], stats: [...t.stats], moves: t.moves.map(m => ({ id: m.id, pp: Math.min(5, MOVES[m.id].pp) })) };
        v.boosts = { ...t.v.boosts };
        ev.push({ t: 'transform', side, id: t.id });
        return say(`${nm(side)} se transformó en ${t.name}.`);
      case 'rest':
        if (u.hp >= max || u.status === 'sleep') return fail();
        u.status = 'sleep'; u.sleep = 3; ev.push({ t: 'status', side, status: 'sleep' });
        setHp(side, max); return say(`${nm(side)} se durmió y recuperó sus PS.`);
      case 'substitute': {
        const cost = Math.floor(max / 4);
        if (v.sub || u.hp <= cost || !cost) return fail();
        setHp(side, u.hp - cost); v.sub = cost; delete v.trap;
        return say(`${nm(side)} creó un sustituto.`);
      }
      case 'mean-look': case 'spider-web': case 'block':
        if (t.v.noEscape || t.v.sub) return fail(); t.v.noEscape = true; return say(`${nm(foe)} ya no puede escapar.`);
      case 'curse':
        if (!ghostCurse) { boost(side, [['atk', 1], ['def', 1], ['spe', -1]]); return; }
        if (t.v.curse || t.v.sub) return fail();
        t.v.curse = true; say(`${nm(side)} echó una maldición a ${nm(foe)}.`); return lose(side, 1 / 2);
      case 'protect': case 'detect': case 'endure': {
        const n = v.protectCount ?? 0;
        if (!b.queue.some(q => q.choice.kind === 'move') || !chance(100 / 2 ** Math.min(3, n))) { delete v.protectCount; return fail(); }
        v.protectCount = n + 1;
        if (mv.key === 'endure') v.endure = true; else v.protect = true;
        return say(`${nm(side)} ${mv.key === 'endure' ? 'se prepara para aguantar' : 'se protege'}.`);
      }
      case 'belly-drum':
        if (u.hp <= max / 2 || v.boosts.atk >= 6) return fail();
        setHp(side, u.hp - Math.floor(max / 2)); boost(side, [['atk', 12]]); return;
      case 'destiny-bond': v.destiny = true; return say(`${nm(side)} quiere llevarse a su rival consigo.`);
      case 'heal-bell': case 'aromatherapy':
        for (const m of mine.team) m.status = null;
        ev.push({ t: 'status', side, status: null });
        return say('¡El equipo se curó de sus problemas de estado!');
      case 'pain-split': {
        if (t.v.sub) return fail();
        const avg = Math.max(1, Math.floor((u.hp + t.hp) / 2));
        setHp(side, avg); setHp(foe, avg); return say('Los dos Pokémon comparten sus PS.');
      }
      case 'baton-pass': {
        if (!requestSwitch(side)) return fail();
        const { boosts, sub, confusion, leech, focus, aqua, curse, noEscape } = v;
        b.baton = JSON.parse(JSON.stringify({ boosts, sub, confusion, leech, focus, aqua, curse, noEscape }));
        return;
      }
      case 'psych-up': v.boosts = { ...t.v.boosts }; return say(`${nm(side)} copió los cambios de stats de ${nm(foe)}.`);
      case 'memento': u.hp = 0; ev.push({ t: 'hp', side, hp: 0, hit: false }); if (t.v.sub) fail(); else boost(foe, mv.stats); return faintCheck(side);
      case 'aqua-ring': if (v.aqua) return fail(); v.aqua = true; return say(`Un manto de agua rodea a ${nm(side)}.`);
      case 'wish': if (mine.wish) return fail(); mine.wish = { turns: 2, hp: Math.floor(max / 2) }; return say(`${nm(side)} pidió un deseo.`);
      case 'haze': for (const s of S) active(b, s).v.boosts = freshVolatile().boosts; return say('Se anularon todos los cambios de stats.');
      case 'rain-dance': return setWeather('rain', 'Empezó a llover.');
      case 'sunny-day': return setWeather('sun', 'El sol pega fuerte.');
      case 'sandstorm': return setWeather('sand', 'Se desató una tormenta de arena.');
      case 'hail': return setWeather('hail', 'Empezó a granizar.');
      case 'trick-room': b.trickRoom = b.trickRoom ? 0 : 5; return say(b.trickRoom ? 'Las dimensiones se han alterado: el más lento va primero.' : 'Las dimensiones volvieron a la normalidad.');
      case 'reflect': if (mine.reflect) return fail(); mine.reflect = 5; return say('Reflejo protege de los ataques físicos.');
      case 'light-screen': if (mine.lightScreen) return fail(); mine.lightScreen = 5; return say('Pantalla de Luz protege de los ataques especiales.');
      case 'tailwind': if (mine.tailwind) return fail(); mine.tailwind = 3; return say('El viento sopla a favor del equipo.');
      case 'spikes': if (theirs.spikes >= 3) return fail(); theirs.spikes++; return say('Hay púas alrededor del equipo contrario.');
      case 'toxic-spikes': if (theirs.toxicSpikes >= 2) return fail(); theirs.toxicSpikes++; return say('Hay púas tóxicas alrededor del equipo contrario.');
      case 'stealth-rock': if (theirs.rocks) return fail(); theirs.rocks = true; return say('Hay rocas puntiagudas alrededor del equipo contrario.');
      case 'whirlwind': case 'roar': {
        const bench = theirs.team.flatMap((m, i) => m.hp > 0 && i !== theirs.active ? [i] : []);
        if (!bench.length) return fail();
        b.queue = b.queue.filter(q => q.side !== foe);
        say(`¡${nm(foe)} fue expulsado!`);
        return enter(foe, bench[randInt(b, 0, bench.length - 1)]);
      }
    }
    if (mv.cat === 'heal') {
      const pct = /^(morning-sun|synthesis|moonlight)$/.test(mv.key) ? !b.weather ? 1 / 2 : b.weather === 'sun' ? 2 / 3 : 1 / 4 : 1 / 2;
      return done(heal(side, max * pct), `${nm(side)} recuperó PS.`);
    }
    const target = mv.self ? side : foe;
    if (target === foe && t.v.sub) return fail();
    if (mv.key === 'thunder-wave' && !effOf(b, mv, t)) return say(`No afecta a ${nm(foe)}.`);
    if (mv.stats.length) {
      boost(target, mv.stats);
      if (mv.key === 'defog') return;
      if (mv.cat === 'swagger') confuse(target);
      return;
    }
    if (mv.ailment) return done(ailment(target, mv.ailment, mv));
    fail();
  }

  function queuedMove(side: SideId, c: Choice): Move {
    const m = active(b, side), forced = forcedMove(m);
    if (m.v.recharge) return moveByKey('splash');
    return forced ? MOVES[forced] : c.kind === 'move' && movesOf(m)[c.slot] ? MOVES[movesOf(m)[c.slot].id] : STRUGGLE;
  }

  function endTurn() {
    if (b.weather && --b.weatherTurns <= 0) { b.weather = null; ev.push({ t: 'weather', weather: null }); say('El tiempo volvió a la normalidad.'); }
    const order = speed(b, 0) >= speed(b, 1) ? S : [...S].reverse();
    const each = (fn: (side: SideId, m: Mon) => void) => { for (const s of order) if (b.winner === null && active(b, s).hp > 0) fn(s, active(b, s)); };
    for (const s of S) {
      const w = b.sides[s].wish;
      if (w && --w.turns <= 0) { b.sides[s].wish = null; if (active(b, s).hp > 0 && heal(s, w.hp)) say(`El deseo se cumplió para ${nm(s)}.`); }
    }
    each((s, m) => {
      const hurtBy = b.weather === 'sand' ? ['rock', 'ground', 'steel'] : b.weather === 'hail' ? ['ice'] : null;
      if (hurtBy && !m.v.charging?.hidden && !typesOf(m).some(t => hurtBy.includes(t))) { say(`${b.weather === 'sand' ? 'La arena' : 'El granizo'} daña a ${nm(s)}.`); lose(s, 1 / 16); }
    });
    each((s, m) => { if (m.v.aqua && heal(s, m.stats[0] / 16)) say(`El manto de agua curó a ${nm(s)}.`); });
    each((s, m) => {
      const o = active(b, other(s));
      if (!m.v.leech || o.hp <= 0) return;
      const n = Math.min(m.hp, Math.max(1, Math.floor(m.stats[0] / 8)));
      say(`Las drenadoras restan PS a ${nm(s)}.`); setHp(s, m.hp - n); heal(other(s), n);
    });
    each((s, m) => {
      if (m.status === 'burn') { say(`${nm(s)} sufre por la quemadura.`); lose(s, 1 / 8); }
      else if (m.status === 'poison') { say(`${nm(s)} sufre por el veneno.`); lose(s, 1 / 8); }
      else if (m.status === 'toxic') { m.tox = Math.min(15, m.tox + 1); say(`${nm(s)} sufre por el veneno.`); lose(s, m.tox / 16); }
    });
    each((s, m) => { if (m.v.curse) { say(`${nm(s)} es víctima de la maldición.`); lose(s, 1 / 4); } });
    each((s, m) => {
      if (!m.v.trap) return;
      if (--m.v.trap.turns < 0) { say(`${nm(s)} se liberó de ${m.v.trap.name}.`); delete m.v.trap; return; }
      say(`${m.v.trap.name} hiere a ${nm(s)}.`); lose(s, 1 / 16);
    });
    each((s, m) => { if (m.v.yawn && --m.v.yawn <= 0) { delete m.v.yawn; setStatus(s, 'sleep'); } });
    if (b.trickRoom && --b.trickRoom === 0) say('Las dimensiones volvieron a la normalidad.');
    for (const s of S) {
      const side = b.sides[s], v = active(b, s).v;
      if (side.reflect && --side.reflect === 0) say('Reflejo se desvaneció.');
      if (side.lightScreen && --side.lightScreen === 0) say('Pantalla de Luz se desvaneció.');
      if (side.tailwind && --side.tailwind === 0) say('El viento afín amainó.');
      delete v.flinch; delete v.protect; delete v.endure; delete v.moved;
      v.hurt = { physical: 0, special: 0 };
      if (v.enteredMid) delete v.enteredMid; else delete v.fresh;
    }
    b.turn++;
  }

  // --- Flujo ---
  for (const s of S) {
    const wanted = b.phase === 'replace' ? b.need.includes(s) : b.phase === 'choose';
    if (wanted && !legalChoices(b, s).some(c => JSON.stringify(c) === JSON.stringify(choices[s]))) throw new Error('Elección no válida');
  }
  if (b.phase === 'over') return { state: b, events: ev };
  if (b.phase === 'replace') {
    const need = b.need;
    b.need = []; b.phase = 'choose';
    for (const s of need) enter(s, (choices[s] as { to: number }).to);
  } else {
    const rank = S.map(s => {
      const c = choices[s]!;
      return { side: s, choice: c, pri: c.kind === 'switch' ? 10 : queuedMove(s, c).priority, spe: speed(b, s) * (b.trickRoom ? -1 : 1), tie: random(b) };
    });
    b.queue = rank.sort((x, y) => y.pri - x.pri || y.spe - x.spe || y.tie - x.tie).map(({ side, choice }) => ({ side, choice }));
    b.mid = true;
  }
  while (b.queue.length && b.winner === null && !b.need.length) {
    const { side, choice } = b.queue.shift()!;
    if (active(b, side).hp <= 0) continue;
    ev.push({ t: 'beat' });
    if (choice.kind === 'move') { act(side, choice, { second: !b.queue.length }); continue; }
    const chaser = b.queue.findIndex(q => q.side !== side && queuedMove(q.side, q.choice).key === 'pursuit' && q.choice.kind === 'move');
    if (chaser >= 0) act(other(side), b.queue.splice(chaser, 1)[0].choice as { kind: 'move'; slot: number }, { pursuit: true });
    if (active(b, side).hp > 0) enter(side, choice.to);
  }
  if (b.winner === null && !b.need.length && b.mid) { ev.push({ t: 'beat' }); endTurn(); b.mid = false; }
  if (b.winner !== null) { b.phase = 'over'; b.queue = []; b.need = []; b.mid = false; }
  else {
    if (!b.mid) b.need = S.filter(s => active(b, s).hp <= 0);
    if (b.need.length) b.phase = 'replace';
  }
  return { state: b, events: ev };
}
