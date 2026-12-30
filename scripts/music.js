// Música original de 8 bits: cada nota es "nota:duración" en semicorcheas y cada bloque es un compás.
const SONGS = {
  inicio: { title: 'Campamento', bpm: 104, drums: 'soft',
    chords: 'D A Bm G D A G A Bm F#m G D Em D G A',
    lead: `F#5:6 E5:2 D5:4 A4:4 | E5:6 D5:2 C#5:4 A4:4 | D5:4 F#5:4 B5:6 A5:2 | G5:4 F#5:2 E5:2 D5:8
      F#5:6 G5:2 A5:4 F#5:4 | E5:4 A5:4 C#6:6 B5:2 | B5:4 A5:2 G5:2 F#5:4 G5:4 | E5:12 -:4
      D5:3 E5:3 F#5:2 B5:6 A5:2 | C#6:6 B5:2 A5:8 | B5:3 A5:3 G5:2 D5:8 | A5:6 G5:2 F#5:8
      G5:3 F#5:3 E5:2 G5:4 B5:4 | A5:6 F#5:2 D5:8 | B5:4 D6:4 B5:4 G5:4 | A5:6 G5:2 E5:8` },
  combate: { title: 'Turno decisivo', bpm: 164, drums: 'drive',
    chords: 'Em Em C D Em G Am B C D Em Em C D B B',
    lead: `E5:3 G5:3 B5:2 A5:3 G5:3 F#5:2 | E5:6 B4:2 E5:2 F#5:2 G5:4 | G5:3 E5:3 C6:2 B5:3 A5:3 G5:2 | A5:6 F#5:2 D5:2 E5:2 F#5:4
      G5:3 B5:3 E6:2 D6:3 B5:3 G5:2 | D6:6 B5:2 G5:2 A5:2 B5:4 | C6:3 B5:3 A5:2 E5:4 A5:2 C6:2 | B5:6 A5:2 F#5:4 D#5:4
      E5:4 G5:4 C6:4 E6:4 | D6:8 A5:4 F#5:4 | G5:6 F#5:2 G5:4 B5:4 | E5:8 -:2 E5:2 F#5:2 G5:2
      E6:4 D6:2 C6:2 G5:4 C6:4 | D6:4 C6:2 A5:2 F#5:4 A5:4 | B5:3 A5:3 F#5:2 D#5:4 F#5:4 | B5:2 B5:2 A5:2 A5:2 F#5:2 F#5:2 D#5:2 B4:2` },
  combate2: { title: 'Sin tregua', bpm: 148, drums: 'groove',
    chords: 'Am F G Am Am F Dm E F G C Am F G E E',
    lead: `A5:3 E5:3 A5:2 C6:3 B5:3 G5:2 | A5:6 G5:2 F5:4 C5:4 | B5:3 G5:3 B5:2 D6:3 C6:3 A5:2 | C6:4 B5:2 A5:2 E5:8
      -:2 A5:2 C6:2 E6:2 E6:3 D6:3 C6:2 | C6:3 A5:3 F5:2 A5:4 C6:4 | D6:3 C6:3 A5:2 F5:4 A5:4 | G#5:4 B5:4 E6:6 -:2
      C6:8 A5:3 C6:3 F5:2 | D6:8 B5:3 D6:3 G5:2 | E6:6 D6:2 C6:4 G5:4 | A5:3 B5:3 C6:2 E5:8
      A5:2 -:1 A5:3 C6:2 F6:4 E6:4 | D6:3 B5:3 G5:2 D6:4 B5:4 | E6:3 D6:3 B5:2 G#5:4 B5:4 | E5:2 G#5:2 B5:2 D6:2 E6:4 G#5:4` },
  victoria: { title: 'Uno más', bpm: 126, drums: 'bounce',
    chords: 'G C Em D G C D G C D Bm Em C Cm G D',
    lead: `D5:2 G5:2 B5:4 D6:4 B5:4 | C6:3 B5:3 A5:2 G5:8 | E5:2 G5:2 B5:4 E6:4 D6:2 B5:2 | A5:6 B5:2 A5:4 F#5:4
      D5:2 G5:2 B5:4 D6:6 B5:2 | E6:3 D6:3 C6:2 G5:4 E5:4 | F#5:2 A5:2 D6:4 A5:2 C6:2 B5:2 A5:2 | G5:4 B5:4 G5:4 -:4
      E5:4 G5:4 C6:6 B5:2 | A5:4 F#5:4 D5:4 F#5:4 | B5:6 A5:2 F#5:4 D5:4 | G5:4 E5:4 B5:8
      C6:4 E6:4 C6:4 G5:4 | Eb6:6 D6:2 C6:8 | B5:3 D6:3 B5:2 G5:4 B5:4 | A5:2 B5:2 C6:2 B5:2 A5:4 F#5:4` },
  // Suena una sola vez: empieza en menor y acaba en mayor, para que apetezca volver a intentarlo.
  derrota: { title: 'Otra vez será', bpm: 84, drums: 'none', once: true,
    chords: 'Dm Bb A D',
    lead: `A5:3 G5:3 F5:2 D5:8 | F5:3 E5:3 D5:2 Bb4:8 | C#5:4 E5:4 A5:4 G5:4 | F#5:4 A5:12` },
  famoso: { title: 'Alguien que ya conoces', bpm: 178, drums: 'heavy',
    chords: 'Cm Cm Ab Bb Cm Eb Fm G Ab Bb Gm Cm Ab Bb G G',
    lead: `C5:2 C5:2 G5:4 -:2 F5:2 Eb5:2 D5:2 | Eb5:6 D5:2 C5:4 G4:4 | C5:2 C5:2 Ab5:4 -:2 G5:2 F5:2 Eb5:2 | F5:6 Eb5:2 D5:4 Bb4:4
      G5:2 G5:2 C6:4 -:2 Bb5:2 Ab5:2 G5:2 | Bb5:6 Ab5:2 G5:4 Eb5:4 | Ab5:3 G5:3 F5:2 C6:4 Ab5:4 | B5:6 D6:2 G5:8
      C6:8 Eb6:6 D6:2 | D6:8 Bb5:4 F5:4 | Bb5:8 D6:6 C6:2 | C6:4 G5:4 Eb5:8
      Ab5:4 C6:4 Eb6:4 F6:4 | D6:4 F6:4 D6:4 Bb5:4 | G5:2 B5:2 D6:2 F6:2 D6:2 B5:2 G5:2 F5:2 | D6:6 -:2 B5:2 B5:2 G5:2 G5:2` },
};
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const semi = n => SEMI[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0);
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const midiOf = n => semi(n) + 12 * (+n.at(-1) + 1);
const triad = c => { const r = semi(c); return [r, r + (c.endsWith('m') ? 3 : 4), r + 7]; };
const bars = s => s.lead.trim().split(/\||\n/).map(b => b.trim().split(/\s+/).map(t => { const [n, d] = t.split(':'); return [n, +d]; }));

/** Prepara la canción entera en un búfer que se repite sin cortes, o que acaba apagándose si suena una sola vez. */
async function render(id, rate = 44100) {
  const s = SONGS[id], step = 60 / s.bpm / 4, chords = s.chords.split(' '), song = bars(s), len = chords.length * 16 * step, laps = s.once ? 1 : 2, tail = s.once ? 1.5 : 0;
  const ctx = new OfflineAudioContext(2, Math.ceil((len * laps + tail) * rate), rate); // dos vueltas: se usa la segunda, que ya trae el eco de la primera
  const out = new GainNode(ctx, { gain: 0.8 }), soft = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 7500 });
  soft.connect(out).connect(ctx.destination);
  const pulse = duty => { const n = 32, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) re[k] = 2 / (k * Math.PI) * Math.sin(Math.PI * k * duty); return ctx.createPeriodicWave(re, im, { disableNormalization: true }); };
  const waves = { quarter: pulse(.25), eighth: pulse(.125), square: pulse(.5) };
  const bus = pan => { const p = new StereoPannerNode(ctx, { pan }); p.connect(soft); return p; };
  const mid = bus(0), left = bus(-.35), right = bus(.35);
  const echo = new DelayNode(ctx, { delayTime: step * 3 }), wet = new GainNode(ctx, { gain: .28 });
  echo.connect(wet).connect(right);
  const noise = new AudioBuffer({ length: rate, sampleRate: rate }), nd = noise.getChannelData(0);
  let seed = 1; for (let i = 0; i < rate; i++) { seed = (seed * 16807) % 2147483647; nd[i] = seed / 1073741823.5 - 1; }

  const note = (midi, t, d, wave, vol, to, vib = false) => {
    const o = new OscillatorNode(ctx, { frequency: hz(midi) }), g = new GainNode(ctx, { gain: 0 });
    wave === 'triangle' ? o.type = wave : o.setPeriodicWave(waves[wave]);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(vol * .55, t + Math.min(.16, d * .6)); g.gain.setValueAtTime(vol * .55, t + d * .88); g.gain.linearRampToValueAtTime(0, t + d * .98);
    if (vib && d > .3) { const l = new OscillatorNode(ctx, { frequency: 5.5 }), a = new GainNode(ctx, { gain: hz(midi) * .007 }); l.connect(a).connect(o.frequency); l.start(t + .18); l.stop(t + d); }
    o.connect(g); to.forEach(x => g.connect(x)); o.start(t); o.stop(t + d);
  };
  const hit = (t, d, vol, type, f) => { const n = new AudioBufferSourceNode(ctx, { buffer: noise }), q = new BiquadFilterNode(ctx, { type, frequency: f }), g = new GainNode(ctx); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d); n.connect(q).connect(g).connect(mid); n.start(t, (t * 7) % .5, d); };
  const kick = (t, vol) => { const o = new OscillatorNode(ctx), g = new GainNode(ctx); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .1); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .15); o.connect(g).connect(mid); o.start(t); o.stop(t + .16); };
  const snare = (t, v) => hit(t, .13, v, 'bandpass', 1900), hat = (t, v) => hit(t, .035, v, 'highpass', 7000);

  for (let lap = 0; lap < laps; lap++) chords.forEach((c, b) => {
    const t0 = (lap * chords.length + b) * 16 * step, at = i => t0 + i * step, [r, th, fi] = triad(c), low = 36 + r, fill = b % 8 === 7;
    let i = 0;
    for (const [n, d] of song[b]) {
      if (n !== '-') {
        note(midiOf(n), at(i), d * step, 'quarter', .2, [mid, echo], true);
        // segunda voz: la nota del acorde inmediatamente por debajo, solo en la segunda mitad
        if (b >= 8 && d >= 4) { let m = midiOf(n) - 3; while (![r, th, fi].some(x => (m - x) % 12 === 0)) m--; note(m, at(i), d * step, 'eighth', .1, [left]); }
      }
      i += d;
    }
    if (s.drums === 'none') { // solo bajo largo y arpegio lento
      note(low, at(0), 16 * step, 'triangle', .36, [mid]);
      [r, fi, r + 12, th + 12, fi, r + 12, th + 12, r + 24].forEach((x, k) => note(48 + x, at(k * 2), 2.6 * step, 'eighth', .08, [k % 2 ? right : left, echo]));
    } else if (s.drums === 'soft') {
      [[0, low, 6], [6, low, 2], [8, low + 7, 4], [12, low + 12, 4]].forEach(([k, m, d]) => note(m, at(k), d * step, 'triangle', .36, [mid]));
      [r, fi, th + 12, fi].forEach((x, k) => [0, 8].forEach(o => note(60 + x, at(o + k * 2), 2 * step, 'eighth', .075, [left])));
      kick(at(0), .4); kick(at(8), .3); [4, 12].forEach(k => snare(at(k), .11)); for (let k = 2; k < 16; k += 4) hat(at(k), .05);
    } else if (s.drums === 'bounce') { // bajo a saltos y acordes cortos a contratiempo
      [[0, 0], [4, 7], [8, 0], [12, 7], [14, 12]].forEach(([k, m]) => note(low + m, at(k), 1.7 * step, 'triangle', .4, [mid]));
      [2, 6, 10, 14].forEach(k => [r, th, fi].forEach((x, j) => note(60 + x, at(k), 1.3 * step, 'eighth', .055, [j % 2 ? right : left])));
      kick(at(0), .42); kick(at(8), .42); [4, 12].forEach(k => snare(at(k), .17)); for (let k = 2; k < 16; k += 4) hat(at(k), .08);
      if (fill) [13, 14, 15].forEach((k, j) => snare(at(k), .1 + j * .04));
    } else if (s.drums === 'groove') { // bajo sincopado que empuja contra la caja
      [[0, 0, 3], [3, 0, 3], [6, 12, 2], [8, 0, 2], [10, 7, 2], [12, 10, 2], [14, 12, 2]].forEach(([k, m, d]) => note(low + (m === 10 && !c.endsWith('m') ? 7 : m), at(k), d * step * .85, 'triangle', .42, [mid]));
      [0, 3, 6, 8, 11, 14].forEach((k, j) => note(60 + [r, fi, th, r + 12, fi, th][j], at(k), 1.6 * step, 'eighth', .075, [j % 2 ? right : left]));
      [0, 3, 10].forEach(k => kick(at(k), .5)); [4, 12].forEach(k => snare(at(k), .25)); for (let k = 0; k < 16; k++) hat(at(k), k % 4 === 2 ? .1 : .035);
      if (fill) [13, 14, 15].forEach((k, j) => snare(at(k), .16 + j * .05));
      if (b % 8 === 0) hit(at(0), .6, .11, 'highpass', 4000);
    } else {
      const heavy = s.drums === 'heavy';
      for (let k = 0; k < 16; k += 2) note(low + ((heavy ? [0, 0, 12, 0, 0, 12, 0, 10] : [0, 12, 0, 12, 0, 12, 7, 12])[k / 2]) - (heavy && k === 14 ? 3 : 0), at(k), 2 * step * .92, 'triangle', .4, [mid]);
      for (let k = 0; k < 16; k++) note(60 + [r, th, fi, r + 12][heavy ? [0, 2, 3, 2][k % 4] : k % 4], at(k), step * .9, 'eighth', .055, [k % 2 ? right : left]);
      (heavy ? [0, 3, 8, 10] : [0, 6, 8]).forEach(k => kick(at(k), .5)); [4, 12].forEach(k => snare(at(k), .26)); for (let k = 0; k < 16; k += 2) hat(at(k), k % 4 ? .09 : .05);
      if (fill) [13, 14, 15].forEach((k, j) => snare(at(k), .16 + j * .05));
      if (b % 8 === 0) hit(at(0), .7, .13, 'highpass', 4000);
    }
  });
  const all = await ctx.startRendering();
  if (s.once) return all;
  const from = Math.round(len * rate), n = Math.round(len * rate), loop = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: rate });
  for (const ch of [0, 1]) loop.copyToChannel(all.getChannelData(ch).subarray(from, from + n), ch);
  return loop;
}
