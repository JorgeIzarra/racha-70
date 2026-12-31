import { useEffect, useRef, useState } from 'react';
import { active, isForced, legalChoices, movesOf, rawStats, typesOf, type Battle as State, type Choice, type Ev, type SideId, type Status } from '../engine/battle';
import { effectiveness, LEVEL, MOVES, TYPE_NAMES } from '../engine/data';
import type { Run } from '../storage';
import { animated, CLASS, Cls, cry, Fighter, Icon, preload, reducedMotion, Stage, Toggle, Type } from './common';
import { Fx, TYPE_COLOR } from './fx';
import { drain, GREET, hold, LEAVE, read, THINK } from './pace';
import type { Trainer } from './trainers';

type Look = { index: number; id: number; hp: number; status: Status | null; hidden: boolean; anim: string };
const STATUS: Record<Status, [string, string]> = {
  burn: ['Quemado', '#b8431a'], freeze: ['Congelado', '#24777a'], paralysis: ['Paralizado', '#8a6a00'], poison: ['Envenenado', '#8a3590'], toxic: ['Muy envenenado', '#6a2380'], sleep: ['Dormido', '#5f6078'],
};
const BOOSTS = { atk: 'Ataque', def: 'Defensa', spa: 'At. Esp.', spd: 'Def. Esp.', spe: 'Velocidad', acc: 'Precisión', eva: 'Evasión' };
const STATS = ['PS', 'Ataque', 'Defensa', 'At. Esp.', 'Def. Esp.', 'Velocidad'];
const WEATHER = { rain: 'Lluvia', sun: 'Sol', sand: 'Tormenta de arena', hail: 'Granizo' };

const lookOf = (b: State, s: SideId): Look => {
  const m = active(b, s);
  return { index: b.sides[s].active, id: m.v.copy?.id ?? m.id, hp: m.hp, status: m.status, hidden: !!(m.v.charging?.hidden || m.v.lifted), anim: m.hp ? '' : 'fainted' };
};
const hpColor = (q: number) => q > 0.5 ? '#2f9e5b' : q > 0.2 ? '#e0a020' : '#d2413a';

/** Baja (o sube) los PS poco a poco, número y barra a la vez. */
function useDrain(to: number, max: number) {
  const [shown, setShown] = useState(to), now = useRef(to);
  useEffect(() => {
    const from = now.current, put = (n: number) => { now.current = n; setShown(n); };
    if (from === to) return;
    if (reducedMotion()) return put(to);
    const ms = drain(Math.abs(to - from) / max), start = performance.now();
    let raf = requestAnimationFrame(function tick() {
      const q = Math.min(1, (performance.now() - start) / ms);
      put(Math.round(from + (to - from) * q));
      if (q < 1) raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [to, max]);
  return shown;
}

function Plate({ b, side, look, calm }: { b: State; side: SideId; look: Look; calm: boolean }) {
  const m = b.sides[side].team[look.index], hp = useDrain(look.hp, m.stats[0]), q = hp / m.stats[0];
  const boosts = calm ? Object.entries(m.v.boosts).filter(([, n]) => n) as [keyof typeof BOOSTS, number][] : [];
  return (
    <div className={`plate side${side}`}>
      <div className="plate-head"><strong>{m.name}</strong><span>Nv. {LEVEL}</span></div>
      <div className="hp" role="meter" aria-label={`PS de ${m.name}`} aria-valuemin={0} aria-valuemax={m.stats[0]} aria-valuenow={look.hp}>
        <i style={{ width: `${q * 100}%`, background: hpColor(q) }} />
      </div>
      <div className="plate-foot">
        <span className="balls" aria-label={`${b.sides[side].team.filter(x => x.hp > 0).length} Pokémon en pie`}>
          {b.sides[side].team.map((x, i) => <i key={i} data-out={(i === look.index ? look.hp : x.hp) <= 0} />)}
        </span>
        {look.status && <span className="tag" style={{ background: STATUS[look.status][1] }}>{STATUS[look.status][0]}</span>}
        <span className="num">{side === 0 ? `${hp} / ${m.stats[0]}` : `${hp ? Math.max(1, Math.round(q * 100)) : 0} %`}</span>
      </div>
      {boosts.length > 0 && <div className="boosts">{boosts.map(([k, n]) => <span key={k} data-up={n > 0}>{BOOSTS[k]} {n > 0 ? '+' : '−'}{Math.abs(n)}</span>)}</div>}
    </div>
  );
}

const times = (n: number) => `×${{ 0.25: '¼', 0.5: '½' }[n] ?? n}`;

/** Lista del equipo con la ficha del que se señala; para cambiar hay que confirmarlo en la ficha. */
function Party({ b, can, onSwitch, onBack }: { b: State; can: (c: Choice) => boolean; onSwitch: (to: number) => void; onBack: () => void }) {
  const { team, active: out } = b.sides[0], replacing = b.phase === 'replace';
  const [sel, setSel] = useState(() => Math.max(0, team.findIndex((m, i) => i !== out && m.hp > 0)));
  const m = team[sel], foe = active(b, 1), ok = can({ kind: 'switch', to: sel });
  const reason = m.hp <= 0 ? 'Debilitado: no puede combatir' : sel === out ? 'Ya está en combate' : `${team[out].name} no puede retirarse ahora`;
  return (
    <section className="sheet" aria-label="Tu equipo">
      <p className="sheet-title">{replacing ? 'Elige qué Pokémon sale ahora.' : 'Señala un Pokémon para ver su ficha.'}</p>
      <div className="party" data-many={team.length > 3}>
        {team.map((x, i) => (
          <button key={i} autoFocus={i === sel} aria-pressed={i === sel} data-out={x.hp <= 0} onPointerEnter={e => e.pointerType === 'mouse' && setSel(i)} onFocus={() => setSel(i)} onClick={() => setSel(i)}>
            <Icon id={x.id} /><strong>{x.name}</strong><span className="num">{i === out && x.hp > 0 ? 'En combate' : `${x.hp} / ${x.stats[0]}`}</span>
            <i className="hp"><i style={{ width: `${x.hp / x.stats[0] * 100}%`, background: hpColor(x.hp / x.stats[0]) }} /></i>
          </button>
        ))}
      </div>
      <div className="card">
        <div className="card-head">
          <h2>{m.name}</h2>{typesOf(m).map(t => <Type key={t} type={t} />)}
          {m.status && <span className="tag" style={{ background: STATUS[m.status][1] }}>{STATUS[m.status][0]}</span>}
          {foe.hp > 0 && <span className="takes">Recibe de {foe.name}: {typesOf(foe).map(t => `${TYPE_NAMES[t]} ${times(effectiveness(t, typesOf(m)))}`).join(', ')}</span>}
        </div>
        <dl>{STATS.map((n, i) => <div key={n}><dt>{n}</dt><dd className="num">{i ? rawStats(m)[i] : `${m.hp} / ${m.stats[0]}`}</dd></div>)}</dl>
        <ul>{movesOf(m).map(x => {
          const mv = MOVES[x.id];
          return <li key={x.id} style={{ borderColor: TYPE_COLOR[mv.type] }} title={mv.text}><Cls cls={mv.cls} /><strong>{mv.name}</strong><Type type={mv.type} /><span className="num">{mv.power > 0 ? `Pot. ${mv.power}` : ''}</span><span className="num">PP {x.pp}/{mv.pp}</span></li>;
        })}</ul>
      </div>
      <div className="sheet-foot">
        {!replacing && <button className="ds blue" onClick={onBack}>Atrás</button>}
        <button className="ds red" disabled={!ok} onClick={() => onSwitch(sel)}>{ok ? `Sacar a ${m.name}` : reason}</button>
      </div>
    </section>
  );
}

export function Battle({ run, status, muted, trainer, music, onChoice, onEnd, onMute, onExit, result }: {
  run: Run; status: string; muted: boolean; trainer?: Trainer; music: React.ReactNode; onChoice: (c: Choice) => Ev[]; onEnd: () => void; onMute: () => void; onExit: () => void; result: React.ReactNode;
}) {
  const b = run.battle, fx = useRef(new Fx());
  const [fresh] = useState(b.turn === 1 && b.phase === 'choose');
  const [looks, setLooks] = useState<[Look, Look]>(() => [lookOf(b, 0), lookOf(b, 1)]);
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(fresh), [weather, setWeather] = useState(b.weather);
  const [quake, setQuake] = useState(false), [log, setLog] = useState<string[]>([]);
  const [sent, setSent] = useState(fresh ? 0 : 2); // presentación: 0 nadie, 1 el rival, 2 los dos
  const [guest, setGuest] = useState<'in' | 'out' | null>(fresh && trainer ? 'in' : null);
  const [view, setView] = useState<'menu' | 'fight' | 'party'>('menu'), [hint, setHint] = useState('');
  const skip = useRef<() => void>(() => {}), alive = useRef(true), mute = useRef(muted);
  mute.current = muted;
  fx.current.weather = weather;

  const wait = (ms: number) => new Promise<void>(ok => { const t = setTimeout(ok, ms); skip.current = () => { clearTimeout(t); ok(); }; });
  const patch = (s: SideId, p: Partial<Look>) => setLooks(l => l.map((x, i) => i === s ? { ...x, ...p } : x) as [Look, Look]);
  const tell = (text: string, ms = read(text)) => { setMsg(text); setLog(l => [...l, text]); return wait(ms); };

  async function intro() {
    if (trainer) {
      await tell(`¡${trainer.title} te desafía!`, GREET);
      setGuest('out'); await wait(LEAVE);
      setGuest(null);
    }
    for (const s of [1, 0] as SideId[]) {
      if (!alive.current) return;
      const m = active(b, s);
      setSent(s ? 1 : 2); patch(s, { anim: 'enter' }); cry(m.id, mute.current);
      await tell(s ? `${trainer?.name ?? 'El rival'} saca a ${m.name}.` : `¡Adelante, ${m.name}!`);
    }
    if (alive.current) { setMsg(''); setBusy(false); }
  }
  useEffect(() => { if (!reducedMotion()) preload(b.sides.flatMap((s, i) => s.team.map(m => animated(m.id, !i)))); }, []);
  useEffect(() => { alive.current = true; if (fresh) intro(); return () => { alive.current = false; skip.current(); }; }, []);

  // El resultado ya está guardado cuando esto empieza: aquí solo se cuenta lo ocurrido.
  async function choose(c: Choice) {
    if (busy) return;
    setBusy(true); setView('menu'); setHint('');
    const events = onChoice(c), team = b.sides, out = [looks[0].index, looks[1].index], hp = team.map(s => s.team.map(m => m.hp));
    const last = events.map(e => e.t !== 'beat').lastIndexOf(true);
    setLog(l => [...l, `Turno ${b.turn}`]);
    if (b.phase === 'choose') { setMsg('El rival piensa su jugada…'); await wait(THINK); }
    for (const [i, e] of events.entries()) {
      if (!alive.current) return;
      let part = 0;
      switch (e.t) {
        case 'beat': if (!i || i > last) continue; break;
        case 'text': setMsg(e.msg); setLog(l => [...l, e.msg]); break;
        case 'move':
          if (!reducedMotion()) {
            fx.current.play(e.type, e.cls, e.side, e.self);
            if (e.cls === 'physical') patch(e.side, { anim: 'lunge' });
            if (/ground|rock/.test(e.type) && e.cls !== 'status') setQuake(true);
          }
          break;
        case 'hp': part = Math.abs(hp[e.side][out[e.side]] - e.hp) / team[e.side].team[out[e.side]].stats[0]; hp[e.side][out[e.side]] = e.hp; patch(e.side, { hp: e.hp, anim: e.hit ? 'hit' : '' }); break;
        case 'status': patch(e.side, { status: e.status }); break;
        case 'switch': {
          const m = team[e.side].team[e.index];
          out[e.side] = e.index;
          patch(e.side, { anim: 'leave' }); await wait(LEAVE);
          patch(e.side, { index: e.index, id: m.id, hp: e.hp, status: m.status, hidden: false, anim: 'enter' });
          cry(m.id, mute.current); break;
        }
        case 'faint': hp[e.side][out[e.side]] = 0; if (hp[e.side].every(n => n <= 0)) onEnd(); patch(e.side, { anim: 'fainted', hp: 0 }); cry(team[e.side].team[out[e.side]].id, mute.current); break;
        case 'transform': patch(e.side, { id: e.id }); break;
        case 'weather': setWeather(e.weather); break;
        case 'boost': patch(e.side, { anim: e.up ? 'up' : 'down' }); break;
        case 'hide': patch(e.side, { hidden: e.on }); break;
      }
      const ms = hold(e, part);
      if (ms) await wait(ms);
      if (e.t === 'hp') { patch(e.side, { anim: '' }); setQuake(false); }
    }
    if (!alive.current) return;
    setQuake(false); setMsg(''); setBusy(false);
  }
  // Al terminar la animación, lo mostrado se iguala al estado guardado.
  useEffect(() => { if (!busy) { setLooks([lookOf(b, 0), lookOf(b, 1)]); setWeather(b.weather); } }, [busy, b]);

  const me = active(b, 0), foe = active(b, 1), legal = busy ? [] : legalChoices(b, 0), over = !busy && b.phase === 'over';
  useEffect(() => { if (over) onEnd(); }, [over]);
  const can = (c: Choice) => legal.some(l => l.kind === c.kind && (l.kind === 'move' ? l.slot === (c as typeof l).slot : l.to === (c as typeof l).to));
  const forced = can({ kind: 'move', slot: -1 });
  const at = busy ? 'busy' : over ? 'over' : b.phase === 'replace' ? 'party' : view;

  // Teclado: 1 a 4 atacan, Esc vuelve e Intro o espacio adelantan los mensajes.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  onKey.current = e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.repeat) { if (e.key === 'Enter') e.preventDefault(); return; } // mantener Intro no debe elegir por ti
    const slot = '1234'.indexOf(e.key), pick: Choice = { kind: 'move', slot };
    if (at === 'busy') { if ((e.key === 'Enter' || e.key === ' ') && !(e.target as Element).closest?.('button, summary')) { e.preventDefault(); skip.current(); } }
    else if (e.key === 'Escape') setView('menu');
    else if ((at === 'menu' || at === 'fight') && slot >= 0 && can(pick)) choose(pick);
  };
  useEffect(() => { const f = (e: KeyboardEvent) => onKey.current(e); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);

  return (
    <main className="battle">
      <Stage scene={run.scene} fx={fx} className={quake ? 'quake' : ''}>
        {guest && trainer && <div className={`fighter side1 trainer ${guest}`} style={{ '--gap': trainer.gap } as React.CSSProperties}><img src={trainer.src} alt="" draggable={false} onError={() => setGuest(null)} /></div>}
        <Fighter key={`foe${looks[1].index}-${looks[1].id}`} id={looks[1].id} side={1} className={looks[1].anim} hidden={looks[1].hidden || sent < 1} />
        <Fighter key={`me${looks[0].index}-${looks[0].id}`} id={looks[0].id} side={0} className={looks[0].anim} hidden={looks[0].hidden || sent < 2} />
        <div className="hud">
          <button onClick={onExit}>Salir</button>
          <span className="hud-status">{status}</span>
          {weather && <span className="hud-status">{WEATHER[weather]}</span>}
          {music}<Toggle on={!muted} onClick={onMute}>Gritos</Toggle>
        </div>
        {sent > 0 && <Plate key={`foe${looks[1].index}`} b={b} side={1} look={looks[1]} calm={!busy} />}
        {sent > 1 && <Plate key={`me${looks[0].index}`} b={b} side={0} look={looks[0]} calm={!busy} />}
      </Stage>
      <section className="deck" data-at={at}>
        {over ? result : <>
          <button className="message" onClick={() => skip.current()} disabled={!busy}>
            <span aria-live="polite">{busy ? msg : at === 'fight' && hint || `¿Qué hará ${me.name}?`}</span>
            {busy ? <small>Toca para avanzar</small> : at === 'menu' && <span className="matchup">{foe.name} rival {typesOf(foe).map(t => <Type key={t} type={t} />)}</span>}
          </button>
          {at === 'menu' && <div className="menu">
            <button className="ds red" autoFocus onClick={() => forced ? choose({ kind: 'move', slot: -1 }) : setView('fight')}>{!forced ? 'Luchar' : isForced(b, 0) ? 'Continuar' : 'Usar Forcejeo'}{!forced && <small>o pulsa 1, 2, 3 o 4</small>}</button>
            <button className="ds green" onClick={() => setView('party')}>Pokémon</button>
            <button className="ds blue" onClick={onExit}>Salir</button>
          </div>}
          {at === 'fight' && <div className="fight">
            <div className="moves">{movesOf(me).map((s, slot) => {
              const m = MOVES[s.id], c: Choice = { kind: 'move', slot };
              const show = () => setHint(`${CLASS[m.cls]}${m.acc ? `, precisión ${m.acc}` : ''}. ${m.text}`);
              return (
                <button key={s.id} className="ds move" autoFocus={!slot} style={{ '--c': TYPE_COLOR[m.type] } as React.CSSProperties} disabled={!can(c)} onPointerEnter={e => e.currentTarget.focus()} onFocus={show} onClick={() => choose(c)}>
                  <strong>{m.name}</strong><Cls cls={m.cls} />
                  <span><i>{TYPE_NAMES[m.type]}</i>{m.power > 0 && `Pot. ${m.power}`}</span>
                  <span className="num">PP {s.pp}/{m.pp}</span>
                </button>
              );
            })}</div>
            <button className="ds blue" onClick={() => setView('menu')}>Atrás</button>
          </div>}
        </>}
        {log.length > 0 && <details className="log"><summary>Registro del combate</summary>
          <ol tabIndex={0}>{log.map((l, i) => <li key={i} data-turn={/^Turno \d+$/.test(l)}>{l}</li>).reverse()}</ol>
        </details>}
      </section>
      {at === 'party' && <Party key={`${b.turn}${b.phase}`} b={b} can={can} onSwitch={to => choose({ kind: 'switch', to })} onBack={() => setView('menu')} />}
    </main>
  );
}
