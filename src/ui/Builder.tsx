import { useEffect, useMemo, useRef, useState } from 'react';
import type { Build } from '../engine/battle';
import { DEX, MOVES, species, statsAt70, TYPE_NAMES, type Species } from '../engine/data';
import type { Save } from '../storage';
import { animated, CLASS, Cls, Icon, Type } from './common';
import { TYPE_COLOR } from './fx';

const STATS = ['PS', 'Ataque', 'Defensa', 'At. Esp.', 'Def. Esp.', 'Velocidad'];
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function Picker({ s, initial, full, onSave, onClose }: { s: Species; initial: number[]; full: boolean; onSave: (moves: number[]) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [picked, setPicked] = useState(initial), [q, setQ] = useState('');
  useEffect(() => { ref.current!.showModal(); }, []);
  const need = Math.min(4, s.moves.length), stats = statsAt70(s);
  const list = useMemo(() => s.moves.map(id => MOVES[id]).sort((a, b) => Number(a.cls === 'status') - Number(b.cls === 'status') || b.power - a.power || a.name.localeCompare(b.name)), [s]);
  const shown = list.filter(m => plain(`${m.name} ${TYPE_NAMES[m.type]} ${CLASS[m.cls]}`).includes(plain(q)));
  const toggle = (id: number) => setPicked(p => p.includes(id) ? p.filter(x => x !== id) : p.length < need ? [...p, id] : p);
  return (
    <dialog ref={ref} className="picker" onClose={onClose} aria-label={`Ataques de ${s.name}`}>
      <aside style={{ background: `linear-gradient(160deg, ${TYPE_COLOR[s.types[0]]}, ${TYPE_COLOR[s.types.at(-1)!]})` }}>
        <h2>{s.name}</h2>
        <div className="types">{s.types.map(t => <Type key={t} type={t} />)}</div>
        <div className="portrait"><img src={animated(s.id)} alt="" /></div>
        <dl>{STATS.map((n, i) => <div key={n}><dt>{n}</dt><dd className="num">{stats[i]}</dd><i style={{ width: `${Math.min(100, stats[i] / (i ? 3.3 : 4.5))}%` }} /></div>)}</dl>
      </aside>
      <div className="picker-moves">
        <header>
          <p><strong className="num">{picked.length} de {need}</strong> ataques elegidos{need < 4 && `. ${s.name} solo puede aprender ${need}.`}</p>
          <input type="search" placeholder="Buscar por nombre, tipo o clase" aria-label="Buscar ataque" value={q} onChange={e => setQ(e.target.value)} />
        </header>
        <ul>
          {shown.map(m => (
            <li key={m.id}><label data-on={picked.includes(m.id)}>
              <input type="checkbox" checked={picked.includes(m.id)} disabled={!picked.includes(m.id) && picked.length >= need} onChange={() => toggle(m.id)} />
              <strong>{m.name}</strong><Type type={m.type} /><Cls cls={m.cls} />
              <span className="figures num"><span>Potencia {m.power || '–'}</span><span>Precisión {m.acc ?? '–'}</span><span>PP {m.pp}</span></span>
              <small>{m.text}</small>
            </label></li>
          ))}
          {!shown.length && <li className="empty">Ningún ataque coincide con «{q}».</li>}
        </ul>
        <footer>
          <button onClick={() => ref.current!.close()}>Cancelar</button>
          <button className="primary" disabled={picked.length < need || full} onClick={() => onSave(picked)}>{full ? 'Equipo completo' : initial.length ? 'Guardar ataques' : 'Añadir al equipo'}</button>
        </footer>
      </div>
    </dialog>
  );
}

export function Builder({ save, onDraft, onStart, onBack }: { save: Save; onDraft: (team: Build[], size: Save['size']) => void; onStart: (team: Build[]) => void; onBack: () => void }) {
  const { draft: team, size } = save;
  const [q, setQ] = useState(''), [gen, setGen] = useState(0), [type, setType] = useState(''), [open, setOpen] = useState<number | null>(null);
  const shown = useMemo(() => DEX.filter(s => (!gen || s.gen === gen) && (!type || s.types.includes(type)) && (plain(s.name).includes(plain(q)) || String(s.id) === q)), [q, gen, type]);
  const slot = team.findIndex(m => m.id === open);
  return (
    <main className="builder">
      <header className="bar">
        <button onClick={onBack}>Volver</button>
        <h1>Elige tu equipo</h1>
        <fieldset className="segmented"><legend>Tamaño del combate</legend>
          {([1, 3, 6] as const).map(n => <label key={n}><input type="radio" name="size" checked={size === n} onChange={() => onDraft(team.slice(0, n), n)} /><span>{n} contra {n}</span></label>)}
        </fieldset>
      </header>
      <div className="filters">
        <input type="search" placeholder="Nombre o número" aria-label="Buscar Pokémon" value={q} onChange={e => setQ(e.target.value)} />
        <fieldset className="segmented"><legend>Generación</legend>
          {[0, 1, 2, 3, 4, 5].map(g => <label key={g}><input type="radio" name="gen" checked={gen === g} onChange={() => setGen(g)} /><span>{g ? `${g}.ª` : 'Todas'}</span></label>)}
        </fieldset>
        <select aria-label="Tipo" value={type} onChange={e => setType(e.target.value)}>
          <option value="">Todos los tipos</option>
          {Object.entries(TYPE_NAMES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
        <span className="count num">{shown.length} Pokémon</span>
      </div>
      <div className="grid">
        {shown.map(s => (
          <button key={s.id} className="cell" data-on={team.some(m => m.id === s.id)} onClick={() => setOpen(s.id)}>
            <span className="num">{s.id}</span><Icon id={s.id} /><strong>{s.name}</strong>
            <span className="dots">{s.types.map(t => <i key={t} style={{ background: TYPE_COLOR[t] }} title={TYPE_NAMES[t]} />)}</span>
          </button>
        ))}
        {!shown.length && <p className="empty">Ningún Pokémon coincide. Prueba con otro nombre o quita algún filtro.</p>}
      </div>
      <footer className="dock">
        <ol>
          {Array.from({ length: size }, (_, i) => {
            const m = team[i];
            return m
              ? <li key={i}><button onClick={() => setOpen(m.id)} title={m.moves.map(x => MOVES[x].name).join(', ')}><Icon id={m.id} /><strong>{species(m.id).name}</strong></button>
                <button className="remove" aria-label={`Quitar a ${species(m.id).name}`} onClick={() => onDraft(team.filter(x => x !== m), size)}>×</button></li>
              : <li key={i} className="vacant">Hueco libre</li>;
          })}
        </ol>
        <button className="primary big" disabled={team.length !== size} onClick={() => onStart(team)}>
          {team.length === size ? 'Empezar combate' : `Falta${size - team.length > 1 ? 'n' : ''} ${size - team.length}`}
        </button>
      </footer>
      {open !== null && <Picker key={open} s={species(open)} initial={team[slot]?.moves ?? []} full={slot < 0 && team.length >= size} onClose={() => setOpen(null)}
        onSave={moves => { const entry = { id: open, moves }; onDraft(slot < 0 ? [...team, entry] : team.map((m, i) => i === slot ? entry : m), size); setOpen(null); }} />}
    </main>
  );
}
