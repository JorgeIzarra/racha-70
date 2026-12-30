import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { TYPE_NAMES } from '../engine/data';
import { Fx, TYPE_COLOR } from './fx';
import { FEET, makeScene, type SceneKind } from './scenes';

const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
const ANIMATED = SPRITES + 'versions/generation-v/black-white/animated/';
export const icon = (id: number) => `${SPRITES}${id}.png`;
export const animated = (id: number, back = false) => `${ANIMATED}${back ? 'back/' : ''}${id}.gif`;
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function cry(id: number, muted: boolean) {
  if (muted) return;
  const a = new Audio(`https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${id}.ogg`);
  a.volume = 0.2;
  a.play().catch(() => {}); // sin sonido el combate sigue igual
}

/** Botón de encendido y apagado; apagado se ve tachado. */
export const Toggle = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) => <button className="toggle" aria-pressed={on} title={`${children}: ${on ? 'sí' : 'no'}`} onClick={onClick}>{children}</button>;

export const Type = ({ type }: { type: string }) => <span className="type" style={{ background: TYPE_COLOR[type] }}>{TYPE_NAMES[type]}</span>;

export const CLASS = { physical: 'Físico', special: 'Especial', status: 'Estado' };
const CLASS_ART = {
  physical: <><rect x="1" y="1" width="34" height="16" rx="4" fill="#c9342b" stroke="#fff" /><path d="M18 2l2 4.5L26 4l-3.5 4.5L28 10l-6 1 2 4.5-5-3-2 3.5-1.5-3.5L11 15l2-4-5-1.5 5.5-1.5L10.5 4 16 6.5z" fill="#ffd84a" /></>,
  special: <><rect x="1" y="1" width="34" height="16" rx="4" fill="#35488f" stroke="#fff" /><g fill="none" stroke="#fff" strokeWidth="1.5"><ellipse cx="18" cy="9" rx="11" ry="6" /><ellipse cx="18" cy="9" rx="6.5" ry="3.5" /></g><circle cx="18" cy="9" r="1.6" fill="#fff" /></>,
  status: <><rect x="1" y="1" width="34" height="16" rx="4" fill="#74777f" stroke="#fff" /><circle cx="18" cy="9" r="6" fill="#fff" /><path d="M18 3a6 6 0 0 1 0 12a3 3 0 0 1 0-6a3 3 0 0 0 0-6" fill="#3f424b" /></>,
};
/** Símbolo de físico, especial o estado, al estilo de la 4.ª generación. */
export const Cls = ({ cls }: { cls: keyof typeof CLASS }) => <svg className="cls" viewBox="0 0 36 18" role="img" aria-label={CLASS[cls]}><title>{CLASS[cls]}</title>{CLASS_ART[cls]}</svg>;

export const Icon = ({ id, name }: { id: number; name?: string }) => <img className="icon" src={icon(id)} alt={name ?? ''} title={name} width={96} height={96} loading="lazy" draggable={false} />;

/** Descarga ya los sprites que saldrán durante el combate. */
export const preload = (urls: string[]) => urls.forEach(u => { new Image().src = u; });

/** Sprite animado con los pies apoyados en su plataforma. Necesita una `key` por Pokémon: así cada uno empieza sin tamaño ni fallos del anterior. */
export function Fighter({ id, side, className = '', hidden = false }: { id: number; side: 0 | 1; className?: string; hidden?: boolean }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null), [fails, setFails] = useState(0);
  const back = side === 0, still = `${SPRITES}${back ? 'back/' : ''}${id}.png`;
  // Si una descarga falla se alterna entre el animado y el fijo hasta que una llegue.
  const src = (fails % 2 === 0) !== reducedMotion() ? animated(id, back) : still;
  const style = { left: `${FEET[side].x * 100}%`, bottom: `${(1 - FEET[side].y) * 100}%`, '--w': size?.w ?? 0, '--h': size?.h ?? 0 } as CSSProperties;
  return (
    <div className={`fighter side${side} ${className}`} style={style} data-hidden={hidden || !size}>
      <img src={fails > 1 ? `${src}?${fails}` : src} alt="" draggable={false} onError={() => setTimeout(setFails, Math.min(fails * 500, 5000), fails + 1)}
        onLoad={e => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
    </div>
  );
}

export function Stage({ scene, fx, className = '', children }: { scene: SceneKind; fx?: RefObject<Fx>; className?: string; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), back = useRef<HTMLCanvasElement>(null), front = useRef<HTMLCanvasElement>(null);
  const [dim, setDim] = useState({ w: 0, sprite: 1 });
  useLayoutEffect(() => {
    const measure = () => {
      const { width, height } = box.current!.getBoundingClientRect();
      if (height) setDim({ w: Math.max(120, Math.min(640, Math.round(width / height * 200))), sprite: Math.min(height / 200, width / 270) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!dim.w) return;
    const draw = makeScene(scene, dim.w, 200), a = back.current!.getContext('2d')!, b = front.current!.getContext('2d')!;
    draw(a, 0);
    const still = reducedMotion();
    let raf = 0, last = 0;
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      if (ms - last < 33) return;
      last = ms;
      if (!still) draw(a, ms / 1000);
      fx?.current.draw(b, still ? 0 : ms / 1000, dim.w, 200);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [scene, dim.w, fx]);
  return (
    <div ref={box} className={`stage ${className}`} style={{ '--s': `${dim.sprite}px` } as CSSProperties}>
      <canvas ref={back} width={dim.w || 1} height={200} aria-hidden />
      {children}
      <canvas ref={front} className="front" width={dim.w || 1} height={200} aria-hidden />
    </div>
  );
}
