import { species } from '../engine/data';
import type { Save } from '../storage';
import { Icon } from './common';

const date = (iso: string) => new Date(iso).toLocaleString('es', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const Team = ({ ids, label }: { ids: number[]; label: string }) => <span className="mini"><small>{label}</small>{ids.map((id, i) => <Icon key={i} id={id} name={species(id).name} />)}</span>;

export function History({ save, onBack }: { save: Save; onBack: () => void }) {
  const wins = save.games.filter(g => g.won).length;
  return (
    <main className="history">
      <header className="bar"><button onClick={onBack}>Volver</button><h1>Historial</h1></header>
      <div className="history-cols">
        <section>
          <h2>Racha</h2>
          <p className="score"><b className="num">{save.best}</b> {save.best === 1 ? 'victoria seguida' : 'victorias seguidas'} es tu récord</p>
          {save.streaks.length ? <ol>{save.streaks.map((r, i) => (
            <li key={i}><strong className="num">{r.wins} {r.wins === 1 ? 'victoria' : 'victorias'}</strong><time>{date(r.date)}</time>
              <Team ids={r.mine} label="Equipo final" /><Team ids={r.foe} label={r.quit ? 'Abandonada ante' : 'Te derrotó'} /></li>
          ))}</ol> : <p className="empty">Aún no has terminado ninguna racha.</p>}
        </section>
        <section>
          <h2>Combate libre</h2>
          <p className="score"><b className="num">{wins}</b> {wins === 1 ? 'victoria' : 'victorias'} y <b className="num">{save.games.length - wins}</b> {save.games.length - wins === 1 ? 'derrota' : 'derrotas'}</p>
          {save.games.length ? <ol>{save.games.map((g, i) => (
            <li key={i} data-won={g.won}><strong>{g.won ? 'Victoria' : g.quit ? 'Abandono' : 'Derrota'}</strong><time>{date(g.date)}</time>
              <Team ids={g.mine} label="Tú" /><Team ids={g.foe} label="Rival" /></li>
          ))}</ol> : <p className="empty">Aún no has terminado ningún combate libre.</p>}
        </section>
      </div>
    </main>
  );
}
