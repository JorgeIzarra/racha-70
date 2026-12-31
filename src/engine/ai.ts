import { active, effOf, expectedDamage, legalChoices, movesOf, random, rawStats, speed, typesOf, type Battle, type Choice, type SideId } from './battle';
import { effectiveness, MOVES, type Move } from './data';

/** Valor aproximado de un ataque de estado, en fracción de los PS del rival. */
function statusValue(b: Battle, side: SideId, mv: Move): number {
  const foe = (1 - side) as SideId, u = active(b, side), t = active(b, foe), hp = u.hp / u.stats[0];
  const mine = b.sides[side], theirs = b.sides[foe], bench = theirs.team.filter(m => m.hp > 0).length - 1;
  /** Repartir stats solo conviene si el rival tiene más. */
  const split = (i: number, j: number) => Math.min(0.4, Math.max(0, (rawStats(t)[i] + rawStats(t)[j]) / (rawStats(u)[i] + rawStats(u)[j]) - 1) * 0.3);
  if (mv.cat === 'heal' || mv.key === 'rest') return hp < 0.5 ? 0.7 : 0;
  switch (mv.key) {
    case 'splash': case 'memento': case 'baton-pass': case 'endure':
    case 'wide-guard': case 'quick-guard': case 'telekinesis': case 'wonder-room': case 'reflect-type': return 0.02;
    case 'guard-split': return split(2, 4);
    case 'power-split': return split(1, 3);
    case 'soak': return typesOf(t).join() === 'water' ? 0 : 0.1;
    case 'transform': return u.v.copy ? 0 : 1;
    case 'metronome': return 0.3;
    case 'protect': case 'detect': return u.v.protectCount ? 0 : t.status === 'toxic' || t.v.leech ? 0.35 : 0.08;
    case 'stealth-rock': return theirs.rocks ? 0 : bench * 0.2;
    case 'spikes': return theirs.spikes ? 0 : bench * 0.18;
    case 'toxic-spikes': return theirs.toxicSpikes ? 0 : bench * 0.18;
    case 'reflect': return mine.reflect ? 0 : 0.3;
    case 'light-screen': return mine.lightScreen ? 0 : 0.3;
    case 'substitute': return u.v.sub || hp < 0.5 ? 0 : 0.2;
    case 'belly-drum': return hp > 0.9 && !u.v.boosts.atk ? 0.4 : 0;
    case 'destiny-bond': return hp < 0.25 ? 0.5 : 0.02;
    case 'wish': return mine.wish || hp > 0.7 ? 0 : 0.35;
    case 'pain-split': return Math.max(0, (t.hp - u.hp) / 2 / t.stats[0]);
    case 'heal-bell': case 'aromatherapy': return mine.team.some(m => m.hp > 0 && m.status) ? 0.4 : 0;
  }
  if (!mv.self && t.v.sub) return 0;
  if (mv.ailment) {
    if (mv.ailment === 'confusion') return t.v.confusion ? 0 : 0.25;
    if (mv.ailment === 'leech-seed') return t.v.leech || typesOf(t).includes('grass') ? 0 : 0.35;
    const immune = mv.ailment === 'burn' ? ['fire'] : /poison|toxic/.test(mv.ailment) ? ['poison', 'steel'] : [];
    if (t.status || t.v.yawn || typesOf(t).some(x => immune.includes(x)) || mv.key === 'thunder-wave' && !effOf(b, mv, t)) return 0;
    return /sleep|yawn/.test(mv.ailment) ? 0.6 : mv.ailment === 'toxic' ? 0.45 : 0.35;
  }
  if (mv.stats.length) {
    const boosts = (mv.self ? u : t).v.boosts;
    const useful = mv.stats.reduce((n, [k, d]) => n + (Math.abs(boosts[k] + d) <= Math.max(2, Math.abs(d)) ? mv.self ? d : -d : 0), 0);
    return hp > 0.6 ? useful * 0.12 : 0.03;
  }
  return 0.1;
}

export function moveScore(b: Battle, side: SideId, mv: Move): number {
  const foe = (1 - side) as SideId, u = active(b, side), t = active(b, foe);
  const acc = (mv.acc ?? 100) / 100;
  if (mv.cls === 'status') return statusValue(b, side, mv) * acc;
  if (mv.key === 'dream-eater' && t.status !== 'sleep' || mv.key === 'fake-out' && !u.v.fresh) return 0;
  if (/^(counter|mirror-coat|metal-burst)$/.test(mv.key)) return 0.2;
  let frac = Math.min(1, expectedDamage(b, side, mv) / t.hp);
  if (frac === 1) frac += mv.priority > 0 || speed(b, side) > speed(b, foe) ? 0.4 : 0.2;
  if (/^(explosion|self-destruct|final-gambit)$/.test(mv.key)) frac *= u.hp / u.stats[0] < 0.35 ? 0.9 : 0.4;
  if (/hyper-beam|giga-impact|blast-burn|hydro-cannon|frenzy-plant|rock-wrecker|roar-of-time|razor-wind|solar-beam|skull-bash|sky-attack|focus-punch|^fly$|^dig$|^dive$|bounce|shadow-force|freeze-shock|ice-burn|sky-drop/.test(mv.key)) frac *= 0.6;
  return frac * acc;
}

const matchup = (b: Battle, side: SideId, index: number) => {
  const m = b.sides[side].team[index], foe = active(b, (1 - side) as SideId);
  const best = Math.max(0, ...m.moves.map(x => MOVES[x.id]).filter(x => x.cls !== 'status').map(x => effectiveness(x.type, typesOf(foe)) * Math.max(x.power, 40) / 80));
  const taken = Math.max(...typesOf(foe).map(ty => effectiveness(ty, m.types)));
  return best - taken + m.hp / m.stats[0];
};

/** Decide solo con el estado visible: nunca recibe la elección del jugador. */
export function chooseAi(b: Battle, side: SideId, rng: { seed: number }): Choice {
  const legal = legalChoices(b, side);
  const switches = legal.filter(c => c.kind === 'switch').sort((x, y) => matchup(b, side, y.to) - matchup(b, side, x.to));
  if (b.phase === 'replace') return switches[0];
  const moves = legal.filter(c => c.kind === 'move');
  if (moves[0].slot === -1) return moves[0];
  const u = active(b, side);
  const scored = moves.map(c => ({ c, s: moveScore(b, side, MOVES[movesOf(u)[c.slot].id]) * (0.85 + random(rng) * 0.3) })).sort((x, y) => y.s - x.s);
  if (scored[0].s < 0.12 && switches.length && !u.v.sub && matchup(b, side, switches[0].to) > 1 && random(rng) < 0.6) return switches[0];
  return scored[0].c;
}
