import combate from './music/combate.mp3';
import combate2 from './music/combate2.mp3';
import derrota from './music/derrota.mp3';
import famoso from './music/famoso.mp3';
import inicio from './music/inicio.mp3';
import victoria from './music/victoria.mp3';

/** Música original del proyecto, compuesta en scripts/music.js. Archivo y tempo de cada tema; sin tempo, suena una sola vez. */
const TRACKS = { inicio: [inicio, 104], combate: [combate, 164], combate2: [combate2, 148], famoso: [famoso, 178], victoria: [victoria, 126], derrota: [derrota, 0] } as const;
export type Track = keyof typeof TRACKS;
const VOLUME = 0.35, EDGE = 0.5; // cada archivo repite medio segundo a cada lado: el bucle salta por dentro y no se oye el corte
const lap = (bpm: number) => 16 * 4 * 60 / bpm; // 16 compases de 4 tiempos

let ctx: AudioContext | undefined, awake = false, wanted: Track | null = null, current: Track | null = null, turn = 0;
let stop = () => {};

/** Cambia de tema con un fundido; `null` la apaga. Pedir el que ya suena no lo reinicia. */
export function setMusic(track: Track | null) { wanted = track; sync(); }

async function sync() {
  if (!awake || current === wanted) return;
  const track = current = wanted, mine = ++turn;
  stop(); stop = () => {};
  if (!track) return;
  try {
    ctx ??= new AudioContext();
    const [url, bpm] = TRACKS[track], res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status}`);
    const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
    if (mine !== turn) return; // mientras se descargaba se pidió otro
    const c = ctx, gain = new GainNode(c, { gain: VOLUME }), src = new AudioBufferSourceNode(c, bpm ? { buffer, loop: true, loopStart: EDGE, loopEnd: EDGE + lap(bpm) } : { buffer });
    src.connect(gain).connect(c.destination);
    src.start(0, bpm ? EDGE : 0);
    stop = () => { gain.gain.setValueAtTime(VOLUME, c.currentTime); gain.gain.linearRampToValueAtTime(0, c.currentTime + 0.5); src.stop(c.currentTime + 0.5); };
  } catch { if (mine === turn) current = null; } // sin música el juego sigue igual; se reintenta en el próximo clic
}

/** Los navegadores solo dejan sonar tras un clic o una tecla, y en segundo plano debe callar. */
export function initMusic() {
  const wake = () => { awake = true; sync(); if (!document.hidden) ctx?.resume(); };
  addEventListener('click', wake); addEventListener('keydown', wake);
  document.addEventListener('visibilitychange', () => document.hidden ? ctx?.suspend() : ctx?.resume());
}
