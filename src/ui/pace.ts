import type { Ev } from '../engine/battle';

/** Ritmo del combate, en milisegundos. Todo lo que dura algo en pantalla sale de aquí. */
export const GREET = 2000, THINK = 700, LEAVE = 240;
export const read = (msg: string) => Math.max(950, Math.min(1900, 450 + 23 * msg.length));
/** La barra tarda según la parte de los PS que cambia, como en los juegos. */
export const drain = (part: number) => 350 + 850 * Math.min(1, part);

/** Cuánto se queda en pantalla un evento; `part` es la fracción de PS que cambia. */
export function hold(e: Ev, part = 0): number {
  switch (e.t) {
    case 'text': return read(e.msg);
    case 'beat': return 400;
    case 'move': return e.cls === 'physical' ? 300 : 550;
    case 'hp': return drain(part) + 150;
    case 'switch': return 550;
    case 'faint': return 700;
    case 'boost': return 300;
    case 'hide': return 300;
    default: return 0;
  }
}
