import { useState } from 'react';
import type { Build } from '../engine/battle';
import { bst, MOVES, species, statsAt70 } from '../engine/data';
import type { StreakRun } from '../storage';
import { animated, Cls, Type } from './common';
import { TYPE_COLOR } from './fx';

const STATS = ['PS', 'Ata', 'Def', 'AtE', 'DeE', 'Vel'];
function Card({ m, name, on, onPick }: { m: Build; name: string; on: boolean; onPick: () => void }) {
  const s = species(m.id), stats = statsAt70(s);
  return (
    <label className="swap-card" data-on={on}>
      <input type="radio" name={name} checked={on} onChange={onPick} />
      <span className="portrait"><img src={animated(m.id)} alt="" /></span>
      <span className="who"><strong>{s.name}</strong><span className="types">{s.types.map(t => <Type key={t} type={t} />)}</span></span>
      <span className="line">{stats.map((v, i) => <span key={i}><small>{STATS[i]}</small><b className="num">{v}</b></span>)}<span title="Suma de stats base"><small>Base</small><b className="num">{bst(s)}</b></span></span>
      <span className="chips">{m.moves.map(x => <span key={x} style={{ borderColor: TYPE_COLOR[MOVES[x].type] }}><Cls cls={MOVES[x].cls} /> {MOVES[x].name}</span>)}</span>
    </label>
  );
}

export function Swap({ run, best, music, onNext, onExit }: { run: StreakRun; best: number; music: React.ReactNode; onNext: (swap: { give: number; take: number } | null) => void; onExit: () => void }) {
  const [give, setGive] = useState<number | null>(null), [take, setTake] = useState<number | null>(null);
  const ready = give !== null && take !== null;
  return (
    <main className="swap">
      <header className="bar"><button onClick={onExit}>Salir</button><h1>{run.wins === 1 ? '1 victoria seguida' : `${run.wins} victorias seguidas`}</h1><span className="num">{run.wins >= best ? 'Récord actual' : `Récord: ${best}`}</span>{music}</header>
      <p className="lead">Puedes quedarte con un Pokémon del rival a cambio de uno tuyo. Llega con sus ataques, y todo tu equipo se cura.</p>
      <div className="swap-cols">
        <section><h2>Entregas</h2>{run.mine.map((m, i) => <Card key={i} m={m} name="give" on={give === i} onPick={() => setGive(i)} />)}</section>
        <section><h2>Recibes</h2>{run.foe.map((m, i) => <Card key={i} m={m} name="take" on={take === i} onPick={() => setTake(i)} />)}</section>
      </div>
      <footer className="dock">
        <button onClick={() => onNext(null)}>Seguir con mi equipo</button>
        <button className="primary big" disabled={!ready} onClick={() => ready && onNext({ give, take })}>
          {ready ? `Cambiar ${species(run.mine[give].id).name} por ${species(run.foe[take].id).name}` : 'Elige uno de cada lado'}
        </button>
      </footer>
    </main>
  );
}
