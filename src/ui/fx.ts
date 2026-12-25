import type { Weather } from '../engine/battle';
import type { Move } from '../engine/data';
import { FEET } from './scenes';

/** Colores de cada tipo: fondo para la interfaz y rampa para las partículas. */
export const TYPE_COLOR: Record<string, string> = {
  normal: '#6f6f5e', fighting: '#b02a25', flying: '#6350b8', poison: '#8a3590', ground: '#94702a', rock: '#80702a', bug: '#66740f', ghost: '#594377', steel: '#5f6078',
  fire: '#c4501a', water: '#2c62c9', grass: '#357d2e', electric: '#8a6a00', psychic: '#c42d62', ice: '#24777a', dragon: '#5325d0', dark: '#54423a',
};
const RAMP: Record<string, string[]> = {
  normal: ['#ffffff', '#e8e0c8', '#b8ad8c'], fighting: ['#fff3d6', '#ff9a55', '#c9302a'], flying: ['#ffffff', '#cfe3ff', '#8fb4f0'], poison: ['#f3b7ff', '#b852c9', '#6a2380'],
  ground: ['#ffe9ad', '#cf9f50', '#7d5628'], rock: ['#e8d9a8', '#a8905a', '#5f4d32'], bug: ['#f4ffa0', '#a9c930', '#5f7a14'], ghost: ['#d9b8ff', '#7c55c4', '#35205f'],
  steel: ['#ffffff', '#c3cbe0', '#7d86a5'], fire: ['#fff2a0', '#ff9a2e', '#e03c16'], water: ['#e0f7ff', '#63b5ff', '#2560d0'], grass: ['#e3ffa0', '#6fd04a', '#2a8a3a'],
  electric: ['#ffffff', '#fff06a', '#ffc400'], psychic: ['#ffe0f0', '#ff78b8', '#b03ad0'], ice: ['#ffffff', '#b5f3f5', '#5fc3dc'], dragon: ['#c9f7ff', '#7a74ff', '#4420c8'], dark: ['#a08ab0', '#4d3a5c', '#150d1e'],
};
type P = { x: number; y: number; vx: number; vy: number; g: number; born: number; life: number; size: number; kind: string };
type Shot = { type: string; cls: Move['cls']; at: 0 | 1; from: 0 | 1; start: number };

/** Capa de partículas por delante de los Pokémon: ataques y clima. */
export class Fx {
  private ps: P[] = []; private shots: (Shot & { fired: number })[] = [];
  weather: Weather | null = null;
  play(type: string, cls: Move['cls'], from: 0 | 1, self: boolean) { this.shots = this.shots.slice(-1); this.shots.push({ type, cls, from, at: self ? from : (1 - from) as 0 | 1, start: -1, fired: 0 }); }

  draw(ctx: CanvasRenderingContext2D, t: number, w: number, h: number) {
    ctx.clearRect(0, 0, w, h);
    const u = h / 200;
    const body = (side: 0 | 1) => ({ x: FEET[side].x * w, y: FEET[side].y * h - (side ? 32 : 36) * u });
    this.shots = this.shots.filter(s => {
      if (s.start < 0) s.start = t;
      const age = t - s.start, a = body(s.from), b = body(s.at), special = s.cls === 'special';
      const target = Math.floor(Math.min(1, age / 0.42) * (special ? 60 : 26));
      for (; s.fired < target; s.fired++) {
        const j = () => Math.random() - 0.5;
        if (s.cls === 'status') this.ps.push({ x: b.x + j() * 60 * u, y: b.y + 30 * u, vx: 0, vy: -(50 + Math.random() * 50) * u, g: 0, born: t, life: 0.7, size: 2, kind: s.type });
        else if (special && s.type === 'electric') this.ps.push({ x: b.x + j() * 50 * u, y: 0, vx: 0, vy: b.y, g: 0, born: t, life: 0.14, size: 2, kind: 'bolt' });
        else if (special) { const T = 0.3; this.ps.push({ x: a.x + j() * 10 * u, y: a.y + j() * 10 * u, vx: (b.x - a.x + j() * 26 * u) / T, vy: (b.y - a.y + j() * 26 * u) / T, g: 0, born: t, life: T, size: 3 + Math.random() * 3, kind: s.type }); }
        if (s.cls === 'physical' || special && s.fired > 30) {
          const an = Math.random() * 6.3, sp = (40 + Math.random() * 110) * u;
          this.ps.push({ x: b.x, y: b.y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - 20 * u, g: /ground|rock|grass|water/.test(s.type) ? 260 * u : 0, born: t + (special ? 0.2 : 0.12), life: 0.35 + Math.random() * 0.25, size: 2 + Math.random() * 3, kind: s.type });
        }
      }
      if (s.cls === 'physical' && age > 0.12 && age < 0.3) {
        ctx.fillStyle = '#fff';
        const R = (12 + (age - 0.12) * 110) * u;
        for (let i = 0; i < 8; i++) for (let k = R * 0.45; k < R; k += 1) ctx.fillRect(Math.round(b.x + Math.cos(i * 0.785) * k), Math.round(b.y + Math.sin(i * 0.785) * k), 2, 2);
      }
      return age < 0.45;
    });
    this.ps = this.ps.filter(p => t < p.born + p.life);
    for (const p of this.ps) {
      const age = t - p.born;
      if (age < 0) continue;
      const q = age / p.life;
      if (p.kind === 'bolt') {
        ctx.fillStyle = Math.random() < 0.5 ? '#fff' : '#ffe23f';
        let x = p.x;
        for (let y = 0; y < p.vy; y += 5) { const n = x + (Math.random() - 0.5) * 11; ctx.fillRect(Math.round(Math.min(x, n)), y, Math.abs(Math.round(n - x)) + 2, 2); ctx.fillRect(Math.round(n), y, 2, 5); x = n; }
        continue;
      }
      const ramp = RAMP[p.kind], x = Math.round(p.x + p.vx * age), y = Math.round(p.y + p.vy * age + p.g * age * age / 2), s = Math.max(1, Math.round(p.size * (1 - q * 0.6)));
      ctx.fillStyle = ramp[Math.min(2, Math.floor(q * 3))];
      if (p.kind === 'water') ctx.fillRect(x, y, s, s + 1);
      else if (p.kind === 'grass' || p.kind === 'bug') { ctx.fillRect(x, y, s + 1, 1); ctx.fillRect(x + 1, y + 1, s, 1); }
      else if (/psychic|ghost|flying|dragon|poison/.test(p.kind)) { ctx.fillRect(x - s, y, s * 2 + 1, 1); ctx.fillRect(x, y - s, 1, s * 2 + 1); ctx.fillRect(x - 1, y - 1, 3, 3); }
      else if (p.kind === 'ice') { ctx.fillRect(x, y - s, 1, s * 2 + 1); ctx.fillRect(x - 1, y - s + 1, 3, s); }
      else ctx.fillRect(x, y, s, s);
    }
    const rnd = (i: number, k: number) => { const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return n - Math.floor(n); };
    if (this.weather === 'rain') {
      ctx.fillStyle = 'rgba(20,40,90,.22)'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(190,220,255,.75)';
      for (let i = 0; i < 110; i++) { const q = (t * 1.6 + rnd(i, 1)) % 1; ctx.fillRect(Math.floor((rnd(i, 2) * 1.2 - q * 0.12) * w), Math.floor(q * h), 1, 6); }
    } else if (this.weather === 'sun') {
      ctx.fillStyle = 'rgba(255,190,60,.14)'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(255,245,190,.16)';
      for (let i = 0; i < 5; i++) { const x = w * (0.55 + i * 0.12) + Math.sin(t * 0.5 + i) * 6; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 14, 0); ctx.lineTo(x - 90 + i * 8, h); ctx.lineTo(x - 130 + i * 8, h); ctx.fill(); }
    } else if (this.weather) {
      const sand = this.weather === 'sand';
      ctx.fillStyle = sand ? 'rgba(180,130,60,.28)' : 'rgba(170,210,240,.16)'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = sand ? '#ecd08d' : '#ffffff';
      for (let i = 0; i < (sand ? 130 : 60); i++) { const q = (t * (sand ? 1.1 : 0.9) + rnd(i, 3)) % 1; sand ? ctx.fillRect(Math.floor(q * w), Math.floor(rnd(i, 4) * h + q * 16), 5, 1) : ctx.fillRect(Math.floor((rnd(i, 4) * 1.2 - q * 0.2) * w), Math.floor(q * h), 2, 2); }
    }
  }
}
