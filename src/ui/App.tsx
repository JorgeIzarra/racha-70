import { useEffect, useState } from 'react';
import type { Choice } from '../engine/battle';
import { advanceStreak, play, quit, startFree, startStreak, type Mode } from '../game';
import { load, persist, type Save } from '../storage';
import { Battle } from './Battle';
import { Builder } from './Builder';
import { Fighter, Stage, Toggle } from './common';
import { History } from './History';
import { setMusic, type Track } from './music';
import { SCENES } from './scenes';
import { Swap } from './Swap';
import { trainerFor } from './trainers';

type Screen = 'home' | 'build' | 'free' | 'streak' | 'swap' | 'history';
const plural = (n: number) => `${n} ${n === 1 ? 'victoria' : 'victorias'}`;
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export function App() {
  const [save, setSave] = useState(load), [screen, setScreen] = useState<Screen>('home'), [stored, setStored] = useState(true), [confirm, setConfirm] = useState<Mode | null>(null);
  const [cover] = useState(() => ({ scene: pick(SCENES), duel: pick([[6, 9], [445, 376], [257, 254], [448, 94], [149, 248], [483, 484], [157, 160], [395, 392]] as const) }));
  const commit = (s: Save) => { setStored(persist(s)); setSave(s); };
  const go = (s: Screen) => { setConfirm(null); setScreen(s); };
  const { free, streak } = save;
  const freeOn = free && free.battle.phase !== 'over', streakOn = streak && streak.battle.winner !== 1;
  const beaten = streak ? streak.wins - (streak.next ? 1 : 0) : 0; // rivales vencidos antes del combate en pantalla

  const keyOf = (mode: Mode) => mode + save[mode]!.battle.sides[1].team.map(m => m.id) + (mode === 'streak' ? beaten : save.games.length - (freeOn ? 0 : 1));
  // La música sigue lo que se ve: el combate avisa cuando cae el último, aunque el resultado ya esté guardado.
  const [shown, setShown] = useState('');
  const track = (): Track => {
    if (screen === 'swap') return 'victoria';
    if ((screen !== 'free' && screen !== 'streak') || !save[screen]) return 'inicio';
    if (shown === keyOf(screen)) return save[screen].battle.winner === 0 ? 'victoria' : 'derrota';
    const n = screen === 'streak' ? beaten : save.games.length - (freeOn ? 0 : 1);
    return screen === 'streak' && n && n % 5 === 0 ? 'famoso' : n % 2 ? 'combate2' : 'combate';
  };
  const playing = save.music ? track() : null;
  useEffect(() => setMusic(playing), [playing]);
  const music = <Toggle on={save.music} onClick={() => commit({ ...save, music: !save.music })}>Música</Toggle>;

  const battle = (mode: Mode, result: React.ReactNode, status: string) => (
    <Battle key={keyOf(mode)} run={save[mode]!} status={status} muted={save.muted} trainer={mode === 'streak' ? trainerFor(streak!.foe, beaten) : undefined}
      onChoice={(c: Choice) => { const r = play(save, mode, c); commit(r.save); return r.events; }} music={music} onEnd={() => setShown(keyOf(mode))}
      onMute={() => commit({ ...save, muted: !save.muted })} onExit={() => go('home')} result={result} />
  );

  let view;
  if (screen === 'build') view = <Builder save={save} onBack={() => go('home')} onDraft={(draft, size) => commit({ ...save, draft, size })} onStart={team => { commit(startFree(save, team)); go('free'); }} />;
  else if (screen === 'history') view = <History save={save} onBack={() => go('home')} />;
  else if (screen === 'swap' && streak?.next) view = <Swap key={streak.wins} run={streak} best={save.best} music={music} onExit={() => go('home')} onNext={s => { commit(advanceStreak(save, s)); go('streak'); }} />;
  else if (screen === 'free' && free) {
    const won = free.battle.winner === 0;
    view = battle('free', <div className="result"><h2>{won ? '¡Has ganado el combate!' : 'Has perdido el combate'}</h2>
      <p>El resultado ya está en tu historial.</p>
      <div><button className="primary big" onClick={() => commit(startFree(save, free.mine))}>Otro rival con el mismo equipo</button><button onClick={() => { commit({ ...save, free: null }); go('build'); }}>Cambiar de equipo</button><button onClick={() => { commit({ ...save, free: null }); go('home'); }}>Volver al inicio</button></div></div>,
    `Combate ${free.mine.length} contra ${free.mine.length}`);
  } else if (screen === 'streak' && streak) {
    const won = streak.battle.winner === 0; // ya está contada, pero el marcador no debe adelantar el final
    view = battle('streak', won
      ? <div className="result"><h2>¡Victoria número {streak.wins}!</h2><p>{streak.wins >= save.best ? 'Es tu mejor racha hasta ahora.' : `Tu récord es de ${plural(save.best)}.`}</p><div><button className="primary big" onClick={() => go('swap')}>Ver el equipo rival</button></div></div>
      : <div className="result"><h2>La racha termina con {plural(streak.wins)}</h2><p>{streak.wins && streak.wins >= save.best ? 'Es tu nuevo récord.' : `Tu récord es de ${plural(save.best)}.`}</p>
        <div><button className="primary big" onClick={() => commit(startStreak(save))}>Empezar otra racha</button><button onClick={() => { commit(quit(save, 'streak')); go('home'); }}>Volver al inicio</button></div></div>,
    won ? `Racha: ${plural(streak.wins - 1)}` : `Racha: ${plural(streak.wins)}, récord ${save.best}`);
  } else view = (
    <main className="home">
      <Stage scene={cover.scene}><Fighter id={cover.duel[1]} side={1} /><Fighter id={cover.duel[0]} side={0} /></Stage>
      <div className="home-panel">
        <h1>Racha 70</h1>
        <p>Combates por turnos con los 493 Pokémon de las cuatro primeras generaciones, todos al mismo nivel.</p>
        <section>
          <h2>Racha</h2>
          <p>Recibes tres Pokémon al azar. Cada vez que ganas, puedes quedarte con uno del rival. {save.best ? `Tu récord: ${plural(save.best)}.` : ''}</p>
          <div>
            <button className="primary big" onClick={() => { if (streakOn) go(streak.next ? 'swap' : 'streak'); else { commit(startStreak(save)); go('streak'); } }}>{streakOn ? `Continuar racha (${plural(streak.wins)})` : 'Empezar racha'}</button>
            {streakOn && (confirm === 'streak'
              ? <button className="danger" onClick={() => { commit(startStreak(save)); go('streak'); }}>Terminar esta racha y empezar otra</button>
              : <button onClick={() => setConfirm('streak')}>Racha nueva</button>)}
          </div>
        </section>
        <section>
          <h2>Combate libre</h2>
          <p>Eliges tus Pokémon y sus cuatro ataques. El rival llega con un equipo al azar.</p>
          <div>
            {freeOn && <button className="primary big" onClick={() => go('free')}>Continuar combate</button>}
            {freeOn && confirm === 'free'
              ? <button className="danger" onClick={() => { commit(quit(save, 'free')); go('build'); }}>Abandonar: contará como derrota</button>
              : <button className={freeOn ? '' : 'primary big'} onClick={() => freeOn ? setConfirm('free') : go('build')}>{freeOn ? 'Combate nuevo' : 'Elegir equipo'}</button>}
          </div>
        </section>
        <div className="home-foot"><button className="link" onClick={() => go('history')}>Ver historial y récord</button>{music}</div>
      </div>
    </main>
  );
  return <>{!stored && <p className="warning" role="alert">Tu navegador no permite guardar. Si cierras la página, perderás el progreso.</p>}{view}</>;
}
