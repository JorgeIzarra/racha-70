// Descarga PokeAPI una vez y genera src/data/*.json con las reglas de 5.ª generación (Negro 2/Blanco 2).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const API = 'https://pokeapi.co/api/v2/';
const CACHE = new URL('../.cache/', import.meta.url);
const OUT = new URL('../src/data/', import.meta.url);
await mkdir(CACHE, { recursive: true });
await mkdir(OUT, { recursive: true });

async function get(path) {
  const file = new URL(path.replace(/\W+/g, '_') + '.json', CACHE);
  try { return JSON.parse(await readFile(file, 'utf8')); } catch { /* no está en caché */ }
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(API + path + (path.includes('?') ? '' : '/'));
      if (!r.ok) throw new Error(`${r.status} ${path}`);
      const text = await r.text();
      const data = JSON.parse(text);
      if (!data.id && !data.results) throw new Error(`respuesta inválida en ${path}: ${text.slice(0, 80)}`); // a veces llega un error con código 200
      await writeFile(file, text);
      return data;
    } catch (e) {
      if (i === 4) throw e;
      await new Promise(ok => setTimeout(ok, 500 * 2 ** i));
    }
  }
}
async function pool(paths, n = 20) {
  const out = [];
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (next < paths.length) { const i = next++; out[i] = await get(paths[i]); }
  }));
  return out;
}
const range = n => Array.from({ length: n }, (_, i) => i + 1);
const es = list => list.find(n => n.language.name === 'es')?.name;
const idOf = ref => +ref.url.split('/').at(-2);
const GENS = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix'].map(g => 'generation-' + g);
// past_types, past_stats y past_damage_relations valen HASTA esa generación: sirve la menor que sea >= 5.
const past = list => (list ?? []).filter(p => GENS.indexOf(p.generation.name) >= 4)
  .sort((a, b) => GENS.indexOf(a.generation.name) - GENS.indexOf(b.generation.name))[0];

const TYPES = ['normal', 'fighting', 'flying', 'poison', 'ground', 'rock', 'bug', 'ghost', 'steel', 'fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'dark'];

// Ataques sin implementar: no se ofrecen a nadie.
const EXCLUDED = new Set(`rage bide uproar rollout ice-ball fury-cutter beat-up spit-up me-first assurance present frustration
last-resort snore feint fling natural-gift struggle captivate charge nightmare foresight odor-sleuth miracle-eye attract torment
embargo heal-block ingrain perish-song disable teleport mimic mirror-move conversion conversion-2 sketch mind-reader lock-on
spite sleep-talk encore future-sight doom-desire follow-me nature-power taunt helping-hand trick switcheroo role-play wish
assist magic-coat recycle skill-swap imprison refresh grudge snatch camouflage healing-wish lunar-dance acupressure
psycho-shift power-trick gastro-acid copycat power-swap guard-swap worry-seed heart-swap magnet-rise defog mist safeguard
lucky-chant mud-sport water-sport gravity stockpile swallow
rage-powder magic-room simple-beam entrainment after-you quash ally-switch bestow heal-pulse`.split(/\s+/));

// Lo que past_values no cuenta: cambios de stats posteriores a la 5.ª generación y casos especiales.
const S = (...pairs) => pairs.map(([stat, n]) => [stat, n]);
const FIX = {
  'string-shot': { stats: S(['spe', -1]) },
  'sweet-scent': { stats: S(['eva', -1]) },
  'rapid-spin': { stats: [], statChance: 0 },
  'skull-bash': { stats: [] },
  toxic: { ailment: 'toxic' }, 'poison-fang': { ailment: 'toxic' },
  // Con IV 31 en todo, Poder Oculto es Siniestro de potencia 70. Retribución se asume con amistad máxima.
  'hidden-power': { type: 'dark', power: 70 }, return: { power: 102 },
  'secret-power': { ailment: 'paralysis', ailmentChance: 30 },
  'luster-purge': { power: 70 }, 'wonder-room': { priority: -7 },
  acrobatics: { power: 110 }, // se duplica sin objeto, y aquí nadie lleva
};
const STAT = { hp: 'hp', attack: 'atk', defense: 'def', 'special-attack': 'spa', 'special-defense': 'spd', speed: 'spe', accuracy: 'acc', evasion: 'eva' };
const AILMENT = { burn: 'burn', freeze: 'freeze', paralysis: 'paralysis', poison: 'poison', sleep: 'sleep', confusion: 'confusion', trap: 'trap', 'leech-seed': 'leech-seed', yawn: 'yawn' };

const vgs = (await get('version-group?limit=100')).results;
const vgOrder = Object.fromEntries((await pool(vgs.map(v => 'version-group/' + v.name))).map(v => [v.name, v.order]));
const B2W2 = vgOrder['black-2-white-2'];

const moves = {};
for (const m of await pool(range(559).map(i => 'move/' + i))) {
  // En past_values cada valor rige ANTES de ese grupo de versiones: interesa el primero posterior a B2W2.
  const later = m.past_values.filter(p => vgOrder[p.version_group.name] > B2W2).sort((a, b) => vgOrder[a.version_group.name] - vgOrder[b.version_group.name]);
  const old = key => later.find(p => p[key] !== null)?.[key];
  const oldChance = old('effect_chance');
  const meta = m.meta;
  const chance = c => c ? (oldChance ?? c) : c;
  let type = (old('type') ?? m.type).name;
  if (type === 'unknown') type = 'ghost'; // Maldición era de tipo ???
  const flavor = m.flavor_text_entries.filter(f => f.language.name === 'es')[0]?.flavor_text.replace(/\s+/g, ' ') ?? '';
  const cat = meta?.category.name ?? 'unique';
  moves[m.id] = {
    id: m.id, key: m.name, name: es(m.names), type, cls: m.damage_class.name,
    power: old('power') ?? m.power ?? 0, acc: old('accuracy') ?? m.accuracy, pp: old('pp') ?? m.pp, priority: m.priority, cat,
    self: /^(user|users-field|user-and-allies|user-or-ally|ally)$/.test(m.target.name),
    spread: /^all-(opponents|other-pokemon)$/.test(m.target.name),
    ailment: AILMENT[meta?.ailment.name] ?? null, ailmentChance: chance(meta?.ailment_chance ?? 0),
    flinch: chance(meta?.flinch_chance ?? 0), drain: meta?.drain ?? 0, heal: meta?.healing ?? 0, crit: meta?.crit_rate ?? 0,
    hits: meta?.min_hits ? [meta.min_hits, meta.max_hits] : null,
    stats: m.stat_changes.map(s => [STAT[s.stat.name], s.change]), statChance: chance(meta?.stat_chance ?? 0),
    text: flavor, ...FIX[m.name],
  };
}
const byKey = Object.fromEntries(Object.values(moves).map(m => [m.key, m]));

const typeData = await pool(TYPES.map(t => 'type/' + t));
const chart = {}, typeNames = {};
typeData.forEach((t, i) => {
  const rel = past(t.past_damage_relations)?.damage_relations ?? t.damage_relations;
  chart[TYPES[i]] = {};
  for (const [k, v] of [['no_damage_to', 0], ['half_damage_to', 0.5], ['double_damage_to', 2]])
    for (const d of rel[k]) if (TYPES.includes(d.name)) chart[TYPES[i]][d.name] = v;
  typeNames[TYPES[i]] = es(t.names);
});

const raw = await pool(range(649).map(i => 'pokemon/' + i));
const species = await pool(range(649).map(i => 'pokemon-species/' + i));
// Lo aprendido en 4.ª se conserva al transferir el Pokémon a la 5.ª.
const LEARN = new Set(['diamond-pearl', 'platinum', 'heartgold-soulsilver', 'black-white', 'black-2-white-2']);
const supported = Object.values(moves).filter(m => !EXCLUDED.has(m.key)).map(m => m.id);
const dex = raw.map((p, i) => {
  const stats = Object.fromEntries(p.stats.map(s => [STAT[s.stat.name], s.base_stat]));
  for (const s of past(p.past_stats)?.stats ?? []) if (STAT[s.stat.name]) stats[STAT[s.stat.name]] = s.base_stat;
  // Bocetos permite a Smeargle copiar cualquier ataque.
  const learn = p.name === 'smeargle' ? supported : p.moves
    .filter(m => m.version_group_details.some(v => LEARN.has(v.version_group.name) && v.level_learned_at <= 70))
    .map(m => idOf(m.move)).filter(id => moves[id] && !EXCLUDED.has(moves[id].key));
  return {
    id: p.id, name: es(species[i].names) ?? p.name, gen: GENS.indexOf(species[i].generation.name) + 1,
    types: (past(p.past_types)?.types ?? p.types).map(t => t.type.name),
    stats: ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map(k => stats[k]), weight: p.weight / 10,
    moves: learn.sort((a, b) => a - b),
  };
});

const mv = (k, o) => { for (const f in o) assert.deepEqual(byKey[k][f], o[f], `${k}.${f}`); };
mv('tackle', { power: 50, acc: 100 }); mv('vine-whip', { power: 35, pp: 15 }); mv('giga-drain', { power: 75, pp: 10 });
mv('hypnosis', { acc: 60 }); mv('charm', { type: 'normal' }); mv('flamethrower', { power: 95 }); mv('poison-fang', { ailmentChance: 30 });
mv('outrage', { power: 120, pp: 10 }); mv('close-combat', { power: 120 });
mv('protect', { priority: 4 }); mv('extreme-speed', { priority: 2 }); mv('fake-out', { priority: 3 });
mv('growth', { stats: [['atk', 1], ['spa', 1]] }); mv('tail-glow', { stats: [['spa', 3]] }); mv('minimize', { stats: [['eva', 2]] });
assert.deepEqual(dex[34].types, ['normal']);
assert.deepEqual(dex[24].stats, [35, 55, 30, 50, 40, 90]);
assert.equal(chart.ghost.steel, 0.5); assert.equal(chart.dark.steel, 0.5);
assert(dex.every(p => p.types.every(t => TYPES.includes(t))) && Object.values(moves).every(m => TYPES.includes(m.type)));
assert(dex.every(p => p.moves.length > 0));

const kept = Object.fromEntries(Object.entries(moves).filter(([, m]) => !EXCLUDED.has(m.key) || m.key === 'struggle'));
await writeFile(new URL('dex.json', OUT), JSON.stringify(dex));
await writeFile(new URL('moves.json', OUT), JSON.stringify(kept));
await writeFile(new URL('types.json', OUT), JSON.stringify({ chart, names: typeNames }));

console.log('ataques', Object.keys(kept).length, 'excluidos', EXCLUDED.size);
console.log('con menos de 4:', dex.filter(p => p.moves.length < 4).map(p => `${p.name}:${p.moves.map(m => moves[m].key)}`).join(' | '));
console.log('sin daño:', dex.filter(p => !p.moves.some(m => moves[m].cls !== 'status')).map(p => p.name).join());
if (process.argv.includes('--report')) for (const m of Object.values(kept)) if (m.cat === 'damage' && !m.power || m.cat === 'unique' || /raise|lower/.test(m.cat))
  console.log(m.key, m.cat, m.power, m.priority, m.self ? 'self' : 'foe', JSON.stringify(m.stats), m.statChance);
