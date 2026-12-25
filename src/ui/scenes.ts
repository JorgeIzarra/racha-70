/** Escenarios en pixel art generados por código, a la misma resolución que los sprites. */
export type SceneKind = 'pradera' | 'cueva' | 'costa' | 'volcan';
export const SCENES: SceneKind[] = ['pradera', 'cueva', 'costa', 'volcan'];
/** Pies de cada Pokémon, en fracción del escenario: [jugador, rival]. */
export const FEET = [{ x: 0.27, y: 0.9 }, { x: 0.72, y: 0.57 }] as const;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(n => (n + 0.5) / 16);
const pack = (hex: string) => { const n = parseInt(hex.slice(1), 16); return (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0; };
const hash = (x: number, y: number) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const smooth = (t: number) => t * t * (3 - 2 * t);
function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.17;

class Layer {
  canvas = document.createElement('canvas');
  private img: ImageData; private px: Uint32Array;
  constructor(readonly w: number, readonly h: number) {
    this.canvas.width = w; this.canvas.height = h;
    this.img = new ImageData(w, h); this.px = new Uint32Array(this.img.data.buffer);
  }
  set(x: number, y: number, c: number) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c; }
  /** Elige color de una rampa con v en 0..1, difuminando entre tonos con trama. */
  tone(x: number, y: number, v: number, ramp: number[]) {
    const f = Math.max(0, Math.min(0.999, v)) * (ramp.length - 1), i = Math.floor(f);
    this.set(x, y, ramp[f - i > BAYER[(y & 3) * 4 + (x & 3)] ? i + 1 : i]);
  }
  done() { this.canvas.getContext('2d')!.putImageData(this.img, 0, 0); return this.canvas; }

  sky(to: number, ramp: number[]) { for (let y = 0; y < to; y++) for (let x = 0; x < this.w; x++) this.tone(x, y, y / to, ramp); }
  /** Montañas con cara iluminada y cara en sombra; `snow` colorea las cumbres. */
  ridge(base: number, amp: number, scale: number, seed: number, ramp: number[], snow?: number[]) {
    const height = (x: number) => { const n = fbm(x / scale + seed, seed); return amp * Math.pow(n, 1.4) * 1.7; };
    for (let x = 0; x < this.w; x++) {
      const top = base - height(x);
      for (let y = Math.floor(top); y < base; y++) {
        const d = y - top;
        const slope = height(x + 2 + d * 0.35) - height(x - 2 + d * 0.35) + (fbm(x / 9 + seed, y / 7) - 0.5) * 7;
        const lit = 0.5 - slope * 0.09 - d / amp * 0.12;
        const snowy = snow && top < base - amp * 0.55 && d < (base - amp * 0.45 - top) * (0.45 + noise(x / 4, seed) * 0.7);
        this.tone(x, y, lit, snowy ? snow : ramp);
      }
    }
  }
  /** Suelo en perspectiva: la textura se agranda al acercarse. */
  ground(from: number, ramp: number[], grain: number, seed: number, shade: (x: number, y: number) => number = () => 0) {
    for (let y = Math.floor(from); y < this.h; y++) {
      const z = 26 / (y - from + 5);
      for (let x = 0; x < this.w; x++) this.tone(x, y, fbm((x - this.w / 2) * z * grain + 50, z * 14 + seed) * 0.95 + (y - from) / this.h * 0.25 + shade(x, y), ramp);
    }
  }
  blob(cx: number, cy: number, r: number, ramp: number[], squash = 1) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const q = (x * x + y * y) / (r * r);
      if (q <= 1) this.tone(cx + x, cy + y * squash, 0.5 + (-x * 0.35 - y * 0.75) / r * 0.62, ramp);
    }
  }
  pine(x: number, y: number, h: number, ramp: number[]) {
    for (let i = 0; i < h; i++) {
      const w = (i % 5) * 0.3 + i * 0.3;
      for (let j = -w; j <= w; j++) this.tone(x + j, y - h + i, 0.6 - j / (w + 1) * 0.45 - (i % 5) * 0.06, ramp);
    }
  }
  platform(cx: number, cy: number, rx: number, ry: number, top: number[], edge: number[]) {
    const deep = Math.max(3, ry * 0.3);
    for (let y = -ry; y <= ry + deep; y++) for (let x = -rx; x <= rx; x++) {
      const wob = 1 + (noise(x / 5 + 90, cy) - 0.5) * 0.1;
      const inTop = (x * x) / (rx * rx) + (y * y) / (ry * ry) <= wob;
      const inEdge = (x * x) / (rx * rx) + ((y - deep) ** 2) / (ry * ry) <= wob;
      if (inTop) {
        const q = (x * x) / (rx * rx) + (y * y) / (ry * ry);
        this.tone(cx + x, cy + y, q > 0.86 ? 0.95 : 0.35 + fbm(x / 7, y / 2.5 + cy) * 0.55, top);
      } else if (inEdge && y > 0) this.tone(cx + x, cy + y, 0.65 - x / rx * 0.35 - noise(x / 2, 3) * 0.3, edge);
    }
  }
}

export type SceneDraw = (ctx: CanvasRenderingContext2D, t: number) => void;
const r = (...hex: string[]) => hex.map(pack);

function platforms(l: Layer, top: number[], edge: number[]) {
  const u = l.h / 200;
  l.platform(Math.round(l.w * FEET[1].x), Math.round(l.h * FEET[1].y - 3 * u), Math.round(58 * u), Math.round(11 * u), top, edge);
  l.platform(Math.round(l.w * FEET[0].x), Math.round(l.h * FEET[0].y - 2 * u), Math.round(80 * u), Math.round(16 * u), top, edge);
}

function pradera(w: number, h: number): SceneDraw {
  const hz = Math.round(h * 0.45), sky = new Layer(w, h), front = new Layer(w, h), cw = Math.round(w * 1.6), clouds = new Layer(cw, h);
  sky.sky(hz + 2, r('#2f7fd0', '#4b9ce0', '#7cbdea', '#b2dcef', '#e6f1e6', '#fbe9c8'));
  for (let i = 0; i < 9; i++) {
    const cx = hash(i, 1) * cw, cy = h * (0.08 + hash(i, 2) * 0.2), size = 6 + hash(i, 3) * 9;
    for (let k = 0; k < 9; k++) {
      const off = (k / 8 - 0.5) * size * 4.6, rr = Math.round(size * (1 - Math.abs(k / 8 - 0.5) * 1.3) * (0.7 + hash(i, k + 9) * 0.5));
      clouds.blob(Math.round(cx + off), Math.round(cy - rr * 0.35), Math.max(2, rr), r('#9fc3e4', '#c9e0f0', '#f3f8fb', '#ffffff'), 0.62);
    }
  }
  front.ridge(hz + 2, h * 0.36, w * 0.22, 3.4, r('#5a7fae', '#7397bf', '#93b2d0', '#b4cbdc'), r('#a9c2dd', '#d6e4f0', '#ffffff'));
  front.ridge(hz + 2, h * 0.14, w * 0.13, 8.2, r('#3f7f78', '#559a80', '#74b485', '#9acc8c'));
  for (let x = -4; x < w + 6; x += 3) front.pine(x + hash(x, 5) * 3, hz + 3, 7 + hash(x, 6) * 11, r('#123f3c', '#1e5c49', '#2f7a50', '#58a15a'));
  front.ground(hz + 2, r('#2f8a49', '#45a24e', '#63b954', '#86cc5c', '#a9dc6c'), 0.16, 2);
  for (let i = 0; i < w * 1.3; i++) {
    const y = hz + 7 + Math.pow(hash(i, 21), 1.5) * (h - hz - 7), x = hash(i, 22) * w, s = (y - hz) / (h - hz);
    const c = hash(i, 23) < 0.16 ? pack(['#ffffff', '#ffd84f', '#f58fb4'][i % 3]) : pack(s > 0.5 ? '#247a41' : '#38934b');
    for (let k = 0; k < 1 + s * 4; k++) { front.set(x + k * 0.4, y - k, c); if (s > 0.3) front.set(x - 2 + k * -0.4, y - k * 0.8, c); }
  }
  platforms(front, r('#6cb552', '#8fce5f', '#b5e277', '#d5f090'), r('#6a4a2c', '#8c6538', '#b0854c'));
  const s = sky.done(), c = clouds.done(), f = front.done();
  return (ctx, t) => {
    ctx.drawImage(s, 0, 0);
    const x = Math.floor(t * 2.5 % cw);
    ctx.drawImage(c, -x, 0); ctx.drawImage(c, cw - x, 0);
    ctx.drawImage(f, 0, 0);
    for (let i = 0; i < 14; i++) {
      const p = (t * (0.03 + hash(i, 1) * 0.04) + hash(i, 2)) % 1;
      ctx.fillStyle = i % 3 ? '#ffd5e4' : '#ffffff';
      ctx.fillRect(Math.floor((1.1 - p * 1.2) * w), Math.floor(h * (0.2 + hash(i, 3) * 0.6) + Math.sin(t + i) * 6 + p * 25), Math.sin(t * 3 + i) > 0 ? 2 : 1, 1);
    }
  };
}

function cueva(w: number, h: number): SceneDraw {
  const hz = Math.round(h * 0.45), l = new Layer(w, h);
  const cx = w * 0.56;
  for (let y = 0; y < hz + 4; y++) for (let x = 0; x < w; x++) {
    const glow = Math.max(0, 1 - Math.hypot((x - cx) / (w * 0.42), (y - h * 0.3) / (h * 0.42)));
    l.tone(x, y, fbm(x / 22, y / 13) * 0.4 + glow * 0.7, r('#120f2e', '#1d1a48', '#2a2f69', '#33548d', '#4289a8', '#74c4c0'));
  }
  const spikes = (n: number, seed: number, len: number, wide: number, ramp: number[], up: boolean, base: number) => {
    for (let i = 0; i < n; i++) {
      const x0 = (i + hash(i, seed)) / n * w, H = len * (0.35 + hash(i, seed + 1) * 0.65), W = wide * (0.5 + hash(i, seed + 2) * 0.6);
      for (let y = 0; y < H; y++) {
        const half = W * Math.pow(1 - y / H, 1.5) + (y < H - 2 ? 0.6 : 0);
        for (let x = -half; x <= half; x++) l.tone(x0 + x + Math.sin(y / 6 + i) * 0.8, up ? base - y : base + y, 0.6 - x / (half + 1) * 0.42 + (noise(x / 2 + i * 9, y / 4) - 0.5) * 0.45, ramp);
      }
    }
  };
  spikes(16, 11, h * 0.24, 9, r('#17204c', '#223467', '#30507f', '#447795'), true, hz + 3);
  spikes(22, 41, h * 0.2, 7, r('#17193f', '#232a59', '#334777', '#48709a'), false, 0);
  spikes(11, 71, h * 0.36, 15, r('#0d0b22', '#181539', '#28255a', '#3c4480'), false, 0);
  l.ground(hz + 2, r('#19163d', '#26235a', '#363a78', '#4a5c94', '#6387a8'), 0.2, 6, (x, y) => 0.3 * Math.max(0, 1 - Math.abs(x - cx) / (w * 0.4)) - (y - hz) / h * 0.35);
  // Lago subterráneo entre las dos plataformas
  const lake = (x: number, y: number) => (x - w * 0.36) ** 2 / (w * 0.3) ** 2 + (y - h * 0.585) ** 2 / (h * 0.055) ** 2 + (noise(x / 9, y / 3) - 0.5) * 0.3 < 1;
  for (let y = hz; y < h * 0.66; y++) for (let x = 0; x < w; x++) if (lake(x, y)) l.tone(x, y, 0.35 + noise(x / 12, y / 1.4) * 0.6, r('#164a73', '#1f719a', '#35a3b5', '#85e0d6'));
  const crystals: { x: number; y: number; s: number }[] = [];
  for (let i = 0; i < 15; i++) {
    const edge = hash(i, 90) < 0.5, x = edge ? hash(i, 91) * w * 0.12 : w * (0.88 + hash(i, 91) * 0.12);
    crystals.push({ x: i < 6 ? hash(i, 95) * w : x, y: i < 6 ? hz + 5 : h * (0.6 + hash(i, 92) * 0.38), s: i < 6 ? 6 + hash(i, 93) * 5 : 12 + hash(i, 93) * 16 });
  }
  for (const c of crystals.sort((a, b) => a.y - b.y)) for (const [dx, k] of [[-0.32, 0.65], [0.34, 0.55], [0, 1]]) {
    const H = c.s * k, W = Math.max(1.5, H * 0.17);
    for (let y = 0; y < H; y++) {
      const half = y > H * 0.75 ? W * (1 - (y - H * 0.75) / (H * 0.25)) : W;
      for (let x = -half; x <= half; x++) l.tone(c.x + dx * c.s * 0.6 + x + dx * y * 0.7, c.y - y, x < 0 ? 0.85 - y / H * 0.15 : 0.3 + y / H * 0.2, r('#31549f', '#3f8fd0', '#6fd3e8', '#dcfbf6'));
    }
  }
  platforms(l, r('#33407c', '#465f98', '#6187b0', '#93bccb'), r('#17163c', '#24255a', '#363c78'));
  const f = l.done();
  return (ctx, t) => {
    ctx.drawImage(f, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    crystals.forEach((c, i) => {
      const a = 0.1 + 0.09 * Math.sin(t * 1.2 + i * 1.7);
      ctx.fillStyle = `rgba(80,200,230,${a})`;
      for (const k of [1, 0.6]) { ctx.beginPath(); ctx.ellipse(c.x, c.y - c.s * 0.5, c.s * 0.9 * k, c.s * k, 0, 0, 7); ctx.fill(); }
    });
    ctx.fillStyle = `rgba(120,215,215,${0.05 + 0.015 * Math.sin(t * 0.6)})`;
    for (const k of [0, 0.06, -0.09]) { ctx.beginPath(); ctx.moveTo(cx + k * w - 8, 0); ctx.lineTo(cx + k * w + 10, 0); ctx.lineTo(cx + k * w * 3 + 55, h * 0.62); ctx.lineTo(cx + k * w * 3 - 12, h * 0.62); ctx.fill(); }
    ctx.restore();
    for (let i = 0; i < 24; i++) {
      const y = (hash(i, 7) - t * (0.008 + hash(i, 8) * 0.012) + 10) % 1;
      ctx.fillStyle = `rgba(170,240,235,${0.35 + 0.35 * Math.sin(t * 2 + i)})`;
      ctx.fillRect(Math.floor(hash(i, 9) * w + Math.sin(t * 0.7 + i) * 6), Math.floor(y * h), 1, 1);
    }
    ctx.fillStyle = '#c9fbf0';
    for (let i = 0; i < 16; i++) { const x = Math.floor(w * (0.12 + hash(i, 31) * 0.45)), y = Math.floor(h * (0.55 + hash(i, 32) * 0.07)); if (lake(x, y) && Math.sin(t * 1.6 + i * 2.1) > 0.4) ctx.fillRect(x, y, 3 + i % 4, 1); }
  };
}

function costa(w: number, h: number): SceneDraw {
  const hz = Math.round(h * 0.38), shore = Math.round(h * 0.5), l = new Layer(w, h), sx = Math.round(w * 0.46), sr = Math.round(h * 0.085);
  l.sky(hz + 1, r('#3b2f78', '#6b3f93', '#b4508f', '#ea6f78', '#fb9f62', '#ffd27a'));
  for (let y = -sr; y <= sr; y++) for (let x = -sr; x <= sr; x++) if (x * x + y * y <= sr * sr && hz - sr * 0.45 + y < hz) l.tone(sx + x, Math.round(hz - sr * 0.45) + y, 0.8 - y / sr * 0.6, r('#ffc15e', '#ffe38f', '#fffbe0'));
  for (let i = 0; i < 13; i++) {
    const y = Math.round(h * (0.05 + hash(i, 3) * 0.25)), x0 = hash(i, 4) * w, len = w * (0.12 + hash(i, 5) * 0.28);
    for (let x = -len / 2; x < len / 2; x++) {
      const th = (1 - Math.abs(x) / (len / 2)) * (2 + hash(i, 6) * 5) * (0.5 + noise((x0 + x) / 7, i));
      for (let k = -th * 0.5; k < th; k++) l.tone(x0 + x, y + k, 0.25 + k / (th + 1) * 0.8, r('#8d4793', '#d3628a', '#ff9a78', '#ffd59a'));
    }
  }
  for (const [c, amp, wide, seed] of [[0.12, 0.13, 0.17, 2], [0.86, 0.19, 0.2, 7]] as const) for (let x = -Math.round(wide * w); x < wide * w; x++) {
    const top = amp * h * Math.pow(Math.max(0, 1 - Math.abs(x / (wide * w)) ** 1.6), 0.8) * (0.55 + fbm(x / 13 + seed, seed) * 0.8);
    for (let k = 0; k < top; k++) l.tone(Math.round(c * w) + x, hz - k, 0.5 + (c < 0.46 ? x : -x) / (wide * w) * 0.4 + (fbm(x / 5, k / 5 + seed) - 0.5) * 0.7, r('#41296b', '#613777', '#974a82', '#d56e7d'));
  }
  for (let y = hz; y < shore + 8; y++) for (let x = 0; x < w; x++) {
    const d = (y - hz) / (shore - hz), glint = Math.max(0, 1 - Math.abs(x - sx) / (sr * (0.8 + d * 1.6)));
    l.tone(x, y, noise(x / (5 + d * 9), y * 0.9) * 0.45 + glint * 0.6 + (1 - d) * 0.12, r('#3a357f', '#5a4a99', '#9c5e9c', '#ee8a7c', '#ffd98a', '#fff6cf'));
  }
  l.ground(shore, r('#b06a5b', '#cf8a66', '#e6aa77', '#f4c68c', '#fde0a8'), 0.1, 4, (_, y) => y < shore + 7 ? -0.35 : 0);
  for (let i = 0; i < 26; i++) {
    const x = hash(i, 61) * w, y = h * (0.6 + hash(i, 62) * 0.38);
    if (i % 4) { l.set(x, y, pack('#fff1d0')); l.set(x + 1, y, pack('#b06a5b')); }
    else l.blob(Math.round(x), Math.round(y), 2 + i % 3, r('#6b4467', '#9c6273', '#d99482'), 0.7);
  }
  // Palmeras en primer plano, a los lados para no tapar el combate
  const palm = (x0: number, y0: number, H: number, lean: number) => {
    const tip = (k: number) => x0 + lean * (k / H) ** 1.8;
    for (let k = 0; k < H; k++) for (let j = -2; j <= 2 - k / H; j++) l.tone(tip(k) + j, y0 - k, 0.6 - j * 0.2 - (k % 5 === 0 ? 0.35 : 0), r('#38214f', '#6a3b5b', '#a8606a'));
    for (let f = 0; f < 9; f++) {
      const a = -Math.PI * (f / 8) , len = H * 0.46;
      for (let k = 0; k < len; k++) {
        const q = k / len, x = tip(H) + Math.cos(a) * k, y = y0 - H + Math.sin(a) * k * 0.6 + q * q * len * 0.65;
        for (let j = 0; j < 5 * Math.sin(Math.PI * Math.min(1, q + 0.12)); j++) l.tone(x, y + j, 0.75 - j * 0.16 - (k % 3 === 0 ? 0.2 : 0), r('#1f2350', '#2f4568', '#4d7a72', '#a3ad72'));
      }
    }
  };
  palm(w * 0.965, h * 0.8, h * 0.52, -h * 0.1); palm(w * 0.02, h * 0.66, h * 0.4, h * 0.07);
  const base = new Layer(w, h);
  platforms(base, r('#d69a6c', '#ecb981', '#fbd79c', '#fff0c4'), r('#8c5058', '#ae6d60', '#cf8f70'));
  const f = l.done(), stand = base.done();
  return (ctx, t) => {
    ctx.drawImage(f, 0, 0);
    for (let i = 0; i < 40; i++) {
      const d = hash(i, 11), y = Math.floor(hz + 1 + d * (shore - hz - 2)), near = i % 2 === 0;
      if (Math.sin(t * 1.4 + i * 1.9) < 0.25) continue;
      ctx.fillStyle = near ? '#fff3c4' : '#d98a9d';
      ctx.fillRect(Math.floor(near ? sx + (hash(i, 12) - 0.5) * sr * (1.6 + d * 2.4) : hash(i, 13) * w), y, 2 + Math.floor(d * 6), 1);
    }
    for (const [k, c] of [[0, '#fff4dc'], [1, '#f7c3a4']] as const) {
      ctx.fillStyle = c;
      for (let x = 0; x < w; x += 2) ctx.fillRect(x, Math.floor(shore + 2 + k * 2 + Math.sin(t * 0.7) * 2.5 + noise(x / 16, 5 + k) * 6 - 3), 2, k ? 1 : 2);
    }
    ctx.drawImage(stand, 0, 0);
    ctx.fillStyle = '#40286a';
    for (let i = 0; i < 4; i++) {
      const x = Math.floor((hash(i, 51) * w + t * 5) % (w + 20) - 10), y = Math.floor(h * (0.1 + i * 0.035) + Math.sin(t + i) * 3), up = Math.sin(t * 5 + i * 2) > 0 ? -1 : 1;
      ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 2, y + up, 2, 1); ctx.fillRect(x + 1, y + up, 2, 1);
    }
  };
}

function volcan(w: number, h: number): SceneDraw {
  const hz = Math.round(h * 0.45), l = new Layer(w, h), vx = Math.round(w * 0.42), top = Math.round(h * 0.14);
  for (let y = 0; y < hz + 3; y++) for (let x = 0; x < w; x++) {
    const glow = Math.max(0, 1 - Math.hypot((x - vx) / (w * 0.4), (y - top) / (h * 0.34)));
    l.tone(x, y, y / hz * 0.45 + glow * 0.5 + (fbm(x / 34, y / 9) - 0.5) * 0.5, r('#1c0f24', '#371530', '#631f35', '#9a3233', '#d6562d', '#f79a3e'));
  }
  l.ridge(hz + 3, h * 0.2, w * 0.1, 5.5, r('#2a1330', '#431c3a', '#652a40', '#8d3f42'));
  const half = (y: number) => 9 * h / 200 + Math.pow((y - top) / (hz - top), 1.35) * w * 0.25;
  for (let y = top; y < hz + 3; y++) {
    const W = half(y) + (noise(y / 3, 2) - 0.5) * 3;
    for (let x = -W; x <= W; x++) l.tone(vx + x, y, 0.52 - x / W * 0.38 + (fbm(x / 6 + 40, y / 9) - 0.5) * 0.9, r('#1a0e1e', '#2e1828', '#4d2632', '#7a3b3a', '#ab5a42'));
  }
  const streams = [0, 1, 2].map(i => Array.from({ length: hz + 2 - top }, (_, k) => Math.round(vx + (i - 1) * (4 + k * 0.55) + (noise(k / 7, i * 9) - 0.5) * 13)));
  // Suelo de basalto agrietado: la lava asoma donde el ruido cruza su valor medio.
  const glowing: [number, number, number][] = [];
  l.ground(hz + 2, r('#1d1220', '#2d1b2a', '#432836', '#5d3a42', '#7d5250'), 0.2, 8, (_, y) => -(y - hz) / h * 0.2);
  for (let y = hz + 26; y < h; y++) for (let x = 0; x < w; x++) {
    const z = 26 / (y - hz + 3), n = Math.abs(fbm((x - w / 2) * z * 0.045 + 20, z * 3.2 + 4) - 0.47), wide = 0.006 + 0.007 * (y - hz) / (h - hz);
    if (n < wide) { l.tone(x, y, 1 - n / wide, r('#8e2323', '#e5491f', '#ff9a2e', '#ffe48a')); if (hash(x, y) < 0.35) glowing.push([x, y, hash(y, x)]); }
  }
  const base = new Layer(w, h);
  platforms(base, r('#3e2833', '#5a3b43', '#7a5552', '#a37a68'), r('#1a0f1c', '#3c1b26', '#8a2f26'));
  const f = l.done(), stand = base.done();
  const smoke = new Layer(w, h);
  for (let i = 0; i < 26; i++) { const k = i / 26; smoke.blob(Math.round(vx + k * w * 0.5 + (hash(i, 1) - 0.5) * 20 * k), Math.round(top - 2 - k * top * 0.9 + hash(i, 2) * 8 * k), Math.round(4 + k * 17), r('#2a1526', '#45202f', '#74333a', '#b5533d'), 0.7); }
  const sm = smoke.done();
  return (ctx, t) => {
    ctx.drawImage(f, 0, 0);
    ctx.drawImage(sm, Math.round(Math.sin(t * 0.25) * 3), Math.round(Math.sin(t * 0.4) * 1.5));
    streams.forEach((s, i) => s.forEach((x, k) => {
      const v = noise(k / 4 - t * 2.2, i * 7);
      ctx.fillStyle = v > 0.62 ? '#ffe07a' : v > 0.35 ? '#ff8b2b' : '#d93d1c';
      if (k < s.length * [0.7, 1, 0.85][i]) ctx.fillRect(x, top + k, k > 30 ? 3 : 2, 1);
    }));
    ctx.fillStyle = '#ffe9a0'; ctx.fillRect(vx - 7, top, 15, 2);
    for (const [x, y, p] of glowing) if (Math.sin(t * 1.5 + p * 12) > 0.55) { ctx.fillStyle = '#fff0a8'; ctx.fillRect(x, y, 1, 1); }
    ctx.drawImage(stand, 0, 0);
    for (let i = 0; i < 34; i++) {
      const p = (t * (0.05 + hash(i, 1) * 0.09) + hash(i, 2)) % 1;
      ctx.fillStyle = p < 0.35 ? '#ffe07a' : p < 0.7 ? '#ff8b2b' : '#a8332a';
      ctx.fillRect(Math.floor(hash(i, 3) * w + Math.sin(t + i * 2) * 8 + p * 24), Math.floor(h * (1.02 - p)), p < 0.4 && i % 3 === 0 ? 2 : 1, 1);
    }
  };
}

const MAKERS = { pradera, cueva, costa, volcan };
export const makeScene = (kind: SceneKind, w: number, h: number) => MAKERS[kind](w, h);
