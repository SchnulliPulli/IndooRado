// Ton: Fahrgeräusche, Umgebung, Effekte und Musik, komplett mit Web Audio erzeugt (eigene Musikdateien optional)
// Jedes Geräusch hat einen eigenen Regler (profile.snd[key], 0..1.5), relativ zu Gesamt-, Umgebungs- und Effektlautstärke.
import { profile } from './state.js';
import { kv } from './db.js';

let echo = null, ctx = null, master, amb, fx, mus, nodes = null;
const now = () => ctx.currentTime;
const V = k => profile.snd?.[k] ?? 1; // Einzelregler

// Alle einzeln regelbaren Geräusche (für die Einstellungen)
export const SOUNDS = {
  amb: [['wind', 'Fahrtwind'], ['roll', 'Reifen auf Asphalt'], ['chain', 'Kette und Kurbel'], ['hum', 'Antrieb, Brummen'], ['free', 'Freilauf-Klicken'], ['birds', 'Vögel'], ['animals', 'Tiere: Hunde, Katzen, Bauernhof, Dschungel, Nil'], ['insects', 'Dschungel-Zirpen'], ['sea', 'Meer und Wellen'], ['rain', 'Regen']],
  fx: [['shift', 'Schalten'], ['beep', 'Countdown 5-4-3-2-1'], ['gate', 'Zieltor'], ['fanfare', 'Fanfaren: Gipfel, Sprint, Ziel'], ['levelup', 'Level-up'], ['pass', 'Überholen, Ride On'], ['traffic', 'Autos und Lkw'], ['warn', 'Warnungen'], ['whoosh', 'Beamen, Überspringen']],
};

// Raumklang: ang = Richtung in Bogenmaß (0 vorn, + rechts, ±π hinten). Mit Kopfhörern hört man auch vorn/hinten (HRTF).
function place(node, pan = 0, ang = null) {
  if (profile.sound3d !== false && ctx.createPanner) {
    const a = ang ?? pan * 1.5, p = ctx.createPanner(); if (Math.abs(a) < .02 && ang == null) return node; p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0;
    if (p.positionX) { p.positionX.value = Math.sin(a); p.positionY.value = 0; p.positionZ.value = -Math.cos(a); } else p.setPosition(Math.sin(a), 0, -Math.cos(a)); return node.connect(p);
  }
  if (!ctx.createStereoPanner) return node; const p = ctx.createStereoPanner(); p.pan.value = ang != null ? Math.sin(ang) : pan; return node.connect(p);
}
// Hall (Tunnel, Halle, Schlucht): Nachklang aus abklingendem Rauschen, wird nur bei Bedarf zugemischt
function hall(sec = 2.1) { const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp += ((Math.random() * 2 - 1) - lp) * (.75 - k * .55); d[i] = lp * Math.pow(1 - k, 2.6); } } return b; }
function noiseBuffer(type = 'white', sec = 2) {
  // Stereo, damit Rauschen breit klingt und nicht "in der Mitte klebt"
  const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let last = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'brown') { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; }
      else if (type === 'pink') { b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926; }
      else d[i] = w;
    }
    // weiche Übergänge an der Schleifenstelle, damit kein Knacken entsteht
    const f = Math.min(2048, n >> 3); for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[n - f + i] * (1 - k); }
  }
  return b;
}
function loop(buf, filterType, freq, q = .7, out = null) {
  const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = buf.duration - 2048 / ctx.sampleRate;
  const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = 0;
  s.connect(f).connect(g).connect(out || amb); s.start(0, Math.random() * buf.duration * .8);
  return { s, f, g };
}
let NB = null; // kurze Rauschpuffer, einmal erzeugt
function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  // Kompressor vor dem Ausgang: nichts übersteuert, leise Geräusche bleiben hörbar
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = .01; comp.release.value = .25;
  master = ctx.createGain(); master.connect(comp).connect(ctx.destination);
  amb = ctx.createGain(); amb.connect(master);
  fx = ctx.createGain(); fx.connect(master);
  mus = ctx.createGain(); mus.connect(master);
  { const cv = ctx.createConvolver(); cv.buffer = hall(); echo = ctx.createGain(); echo.gain.value = 0; amb.connect(cv); fx.connect(cv); cv.connect(echo).connect(master); }
  const white = noiseBuffer('white', 4), pink = noiseBuffer('pink', 5), brown = noiseBuffer('brown', 6);
  NB = { click: noiseBuffer('white', .02), hat: noiseBuffer('white', .08), snare: noiseBuffer('white', .25), whoosh: noiseBuffer('pink', .9) };
  // Reifen: tiefes Rollen plus feines Abrollgeräusch des Profils
  const rollG = ctx.createGain(); rollG.gain.value = 0; rollG.connect(amb);
  const roll = loop(brown, 'lowpass', 260, .7, rollG), grit = loop(pink, 'bandpass', 1400, .8, rollG); roll.g.gain.value = 1; grit.g.gain.value = .25;
  nodes = {
    wind: loop(pink, 'lowpass', 400, .4), roll: { g: rollG, f: roll.f, grit }, hum: loop(brown, 'bandpass', 110, 3),
    sea: loop(brown, 'lowpass', 520, .4), surf: loop(pink, 'bandpass', 900, .5), breeze: loop(white, 'bandpass', 1800, .4), chain: loop(pink, 'bandpass', 1900, 1.1), insects: loop(white, 'bandpass', 5200, 5),
    tick: 0, bird: 0, wave: 0, gust: 0, gustV: 0, an: {}, anyAn: 0,
  };
  // Antrieb ohne Klicks: Kettensurren als Rauschen, das per LFO weich im Tritt-Takt atmet, dazu das leise Zahnrad-Brummen
  const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.type = 'sine'; lfo.frequency.value = 3; lfoG.gain.value = 0; lfo.connect(lfoG).connect(nodes.chain.g.gain); lfo.start();
  const tooth = ctx.createOscillator(), toothF = ctx.createBiquadFilter(), toothG = ctx.createGain(); tooth.type = 'triangle'; tooth.frequency.value = 70; toothF.type = 'lowpass'; toothF.frequency.value = 380; toothG.gain.value = 0;
  tooth.connect(toothF).connect(toothG).connect(amb); tooth.start();
  Object.assign(nodes, { lfo, lfoG, tooth, toothG });
  apply();
}
// Muss einmal durch eine Nutzeraktion freigeschaltet werden (Browser-Regel)
export function unlock() {
  try { if (!ctx) build(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { }
}
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, unlock, { capture: true, passive: true }));

export function apply() {
  if (!ctx) return;
  const on = profile.soundOn !== false;
  master.gain.setTargetAtTime(on ? profile.volMaster ?? .7 : 0, now(), .05);
  amb.gain.setTargetAtTime(profile.volAmb ?? .6, now(), .05);
  fx.gain.setTargetAtTime(profile.volFx ?? .8, now(), .05);
  mus.gain.setTargetAtTime((profile.volMusic ?? .35) * (M.duck ? .35 : 1), now(), .3);
  if (M.audio) M.audio.volume = 1;
}
export const muted = () => profile.soundOn === false;

/* ---------- Fahrgeräusche, alle 200 ms aufgerufen ---------- */
// st: { v (m/s), cad, power, ftp, theme, tunnel, riding, weather, night }
export function update(st) {
  if (!ctx || !nodes || ctx.state !== 'running') return;
  const t = now(), v = st.riding ? st.v : 0, k = Math.min(1, v / 14);
  const N = nodes, set = (p, val, tc = .25) => p.setTargetAtTime(val, t, tc);
  // Fahrtwind: ab etwa 15 km/h hörbar, wächst mit dem Quadrat des Tempos, dazu langsame Böen
  if (t > N.gust) { N.gustV = .75 + Math.random() * .5; N.gust = t + 1.5 + Math.random() * 3; }
  const wk = Math.max(0, (v - 4) / 10);
  set(N.wind.g.gain, Math.min(.3, wk * wk * .14) * N.gustV * (st.tunnel ? 1.6 : 1) * V('wind'), .6);
  set(N.wind.f.frequency, (st.tunnel ? 240 : 300) + Math.min(1, wk) * 700 * N.gustV, .6);
  if (echo) set(echo.gain, st.tunnel ? .5 : st.theme === 'spin' ? .16 : 0, .5);
  // Reifen auf Asphalt (bei Regen nasser und heller)
  const wet = st.weather === 'rain' || st.weather === 'storm';
  set(N.roll.g.gain, Math.min(1, k * 1.1) * (wet ? .34 : .26) * V('roll'), .2);
  set(N.roll.f.frequency, 160 + k * 380);
  const off = st.surface && st.surface !== 'asphalt' && st.surface !== 'moon';
  set(N.roll.grit.g.gain, k * (wet ? .55 : off ? .9 : .25), .2);
  set(N.roll.grit.f.frequency, (wet ? 2400 : off ? 1700 : 1100) + k * 900);
  // Mond: kein Fahrtwind (keine Luft), dafür nur das eigene Rollen
  if (st.surface === 'moon') set(N.wind.g.gain, 0, .3);
  // Kühe in der Nähe: ab und zu ein Muh
  // Tiere in der Nähe (Hof, Ort, Weide, Dschungel, Nil): Rufe je nach Abstand, jede Art mit eigener Pause
  if (st.fauna && st.riding && !st.tunnel && V('animals') > 0) for (const k in st.fauna) {
    const dist = st.fauna[k]; if (dist > 120 || t < (N.an[k] || 0) || t < N.anyAn) continue;
    const near = Math.pow(1 - dist / 130, 1.2), cd = COOL[k] || [10, 20];
    N.an[k] = t + cd[0] + Math.random() * (cd[1] - cd[0]); N.anyAn = t + 1.2;
    if (Math.random() < .85) animal(k, near, Math.random() * 1.4 - .7, t + Math.random() * .6, st.dirs?.[k] ?? null);
  }
  // Dschungel: dauerndes Zirpen der Insekten, leicht schwankend
  set(N.insects.g.gain, st.theme === 'jungle' && !st.tunnel ? (.035 + Math.sin(t * .7) * .012) * V('insects') : 0, 1.2);
  // Antrieb: leises Brummen mit der Trittfrequenz
  const cad = st.cad || 0, pedaling = st.riding && cad > 20;
  set(N.hum.g.gain, pedaling ? Math.min(.07, .02 + st.power / 6000) * V('hum') : 0);
  set(N.hum.f.frequency, 55 + cad * .9);
  // Kette: gleichmäßiges Surren; Lautstärke und Takt ändern sich nur über weiche Rampen (kein Neu-Planen, also kein Knacken)
  const base = pedaling ? (.01 + Math.min(.014, st.power / 30000)) * V('chain') : 0;
  set(N.chain.g.gain, base, .15); set(N.lfoG.gain, base * .45, .15);
  set(N.lfo.frequency, Math.max(.5, cad / 60 * 2), .3);
  set(N.chain.f.frequency, 1500 + cad * 6 + k * 500, .3);
  set(N.toothG.gain, pedaling ? .012 * V('chain') : 0, .2); set(N.tooth.frequency, Math.max(20, cad / 60 * 50), .2);
  // Freilauf: feines, metallisches Ticken der Sperrklinken, Takt folgt dem Raddrehen
  if (v > 1.5 && cad < 10 && V('free') > 0) {
    const rate = Math.min(32, v / 2.1 * 18), vol = .02 * Math.min(1, v / 6) * V('free');
    if (N.tick < t) N.tick = t + .02;
    while (N.tick < t + .25) { pawl(N.tick, vol * (.8 + Math.random() * .4)); N.tick += 1 / rate * (.95 + Math.random() * .1); }
  } else N.tick = 0;
  // Meer: ruhiges Rauschen plus einzelne Wellen, die anlaufen und auslaufen
  const coast = ['coast', 'tropical', 'fjord', 'viking', 'pirate'].includes(st.theme) && !st.tunnel && V('sea') > 0;
  set(N.sea.g.gain, coast ? .12 * V('sea') : 0, .8);
  if (!coast) set(N.surf.g.gain, 0, .5);
  else if (t > N.wave) {
    const pk = (.12 + Math.random() * .1) * V('sea'), up = 1.4 + Math.random(), down = 2.2 + Math.random() * 1.5, g = N.surf.g.gain;
    g.cancelScheduledValues(t); g.setTargetAtTime(pk, t, up / 3); g.setTargetAtTime(.01, t + up, down / 3);
    N.surf.f.frequency.setTargetAtTime(1300, t, up / 3); N.surf.f.frequency.setTargetAtTime(650, t + up, down / 3);
    N.wave = t + up + down + Math.random() * 2.5;
  }
  // Regen: leises Prasseln und Tropfen
  set(N.breeze.g.gain, st.tunnel ? 0 : wet ? .05 * V('rain') : 0, .8);
  set(N.breeze.f.frequency, wet ? 2600 : 1500, .8);
  if (wet && !st.tunnel && V('rain') > 0 && Math.random() < .5) for (let i = 0; i < 3; i++) click(t + Math.random() * .2, (.008 + Math.random() * .012) * V('rain'), 2500 + Math.random() * 3000);
  // Vögel auf dem Land, nicht im Tunnel, nachts oder bei Regen
  if (!st.tunnel && !wet && !st.night && V('birds') > 0 && ['meadow', 'forest', 'lake', 'alpine', 'plains', 'tropical', 'tuscany', 'fjord', 'farm', 'autumn', 'sakura', 'lavender', 'jungle', 'egypt', 'savanna'].includes(st.theme) && t > N.bird) { bird(t); if (st.theme === 'jungle' && Math.random() < .5) bird(t + .4); N.bird = t + (st.theme === 'jungle' ? 1.2 : 2.5) + Math.random() * (st.theme === 'jungle' ? 3 : 6); }
  // Musik folgt der Intensität
  // Musik folgt der Leistung oder (Einstellung) dem Puls zwischen Ruhe- und Maximalpuls
  const hrI = profile.musicFollow === 'hr' && st.hr ? (st.hr - (profile.hrRest || 55)) / Math.max(40, (profile.hrMax || 190) - (profile.hrRest || 55)) * 1.25 : null;
  M.cad = st.cad || 0;
  M.intensity = st.riding ? Math.min(1.3, hrI ?? (st.ftp ? st.power / st.ftp : .3)) : .3;
  const duck = !st.riding; if (duck !== M.duck) { M.duck = duck; apply(); }
}

/* ---------- Effekte ---------- */
function tone(freq, start, dur, { type = 'sine', vol = .3, slide = 0, attack = .005, out = fx, lp = 0, pan = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, start); if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, start + dur);
  g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(vol, start + attack); g.gain.exponentialRampToValueAtTime(.0001, start + dur);
  let node = o.connect(g);
  if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node = node.connect(f); }
  if (pan) node = place(node, pan);
  node.connect(out); o.start(start); o.stop(start + dur + .05);
}
// Glocke: Grundton mit leisen Obertönen, klingt weicher als ein reiner Piepton
function bell(freq, start, dur, vol, out = fx) { [[1, 1], [2.01, .35], [3.02, .12]].forEach(([m, a]) => tone(freq * m, start, dur / m ** .5, { vol: vol * a, attack: .004, out })); }
// Sperrklinke: kurzer, gedämpfter Metallton statt Rauschklick
function pawl(start, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = 'sine'; o.frequency.setValueAtTime(3400 + Math.random() * 500, start); f.type = 'highpass'; f.frequency.value = 1500;
  g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(vol, start + .0015); g.gain.exponentialRampToValueAtTime(.0001, start + .018);
  o.connect(f).connect(g).connect(amb); o.start(start); o.stop(start + .03);
}
function click(start, vol = .08, freq = 3000) {
  if (vol <= 0) return;
  const s = ctx.createBufferSource(); s.buffer = NB.click;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
  const g = ctx.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(amb); s.start(start);
}
function moo(t) {
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(175, t + .35); o.frequency.linearRampToValueAtTime(118, t + 1.4); o2.frequency.setValueAtTime(152, t); o2.frequency.linearRampToValueAtTime(120, t + 1.4);
  f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(900, t + .4); f.frequency.linearRampToValueAtTime(400, t + 1.4); f.Q.value = 4;
  const v = .14 * V('animals') * (moo.near ?? 1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .15); g.gain.setValueAtTime(v, t + 1.1); g.gain.linearRampToValueAtTime(0, t + 1.5);
  o.connect(f); o2.connect(f); place(f, Math.random() * 1.4 - .7, moo.ang ?? null).connect(g).connect(amb);
  o.start(t); o2.start(t); o.stop(t + 1.6); o2.stop(t + 1.6);
}
function bird(t) {
  // verschiedene Rufmuster: Triller, auf- und absteigende Pfiffe, zweisilbig; zufällig links oder rechts
  const kind = Math.random() * 3 | 0, base = 2300 + Math.random() * 1700, vol = .038 * V('birds'), pan = Math.random() * 1.6 - .8;
  const n = kind === 0 ? 5 + (Math.random() * 6 | 0) : kind === 1 ? 2 + (Math.random() * 3 | 0) : 2;
  for (let i = 0; i < n; i++) {
    const s = t + i * (kind === 0 ? .07 : kind === 1 ? .16 : .28), d = kind === 0 ? .05 : kind === 1 ? .11 : .18;
    const f0 = kind === 2 && i === 1 ? base * .8 : base * (1 + (Math.random() - .5) * .08), f1 = kind === 1 ? f0 * 1.45 : kind === 2 ? f0 * .85 : f0 * 1.2;
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + d * .8);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .012); g.gain.exponentialRampToValueAtTime(.0001, s + d);
    const node = place(o.connect(g), pan);
    node.connect(amb); o.start(s); o.stop(s + d + .02);
  }
}

/* ---------- Tierstimmen (synthetisch) ---------- */
// Abstand zwischen zwei Rufen derselben Art (s)
const COOL = { dog: [7, 16], cat: [10, 24], pig: [6, 14], donkey: [16, 34], horse: [14, 30], sheep: [6, 15], cow: [9, 20], rooster: [22, 45], chicken: [5, 12], monkey: [4, 10], parrot: [3, 8], croc: [12, 26], hippo: [9, 20], camel: [12, 26], elephant: [16, 32], zebra: [12, 26], frog: [3, 7], plane: [25, 50], heli: [9, 10], siren: [7, 8], crowd: [8, 16], march: [5, 6], horn: [25, 50], raven: [5, 12], cannon: [.5, 1], gull: [4, 10], bell: [30, 60] };
// Stimme: Grundton-Verlauf (pts: [Zeit, Hz]), Klangfarbe über Formant-Filter, Vibrato, Rauschanteil, Hüllkurve
function voice(t, { pts, type = 'sawtooth', dur, vol, pan = 0, ang = null, form = [], lp = 0, vib = 0, vibD = 0, noise = 0, nf = 1500, nq = 1 }) {
  const g = ctx.createGain(), o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(pts[0][1], t); for (const [dt, f] of pts.slice(1)) o.frequency.linearRampToValueAtTime(f, t + dt);
  if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = vib; lg.gain.value = vibD; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + .05); }
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.04, dur * .2)); g.gain.setValueAtTime(vol, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur);
  if (form.length) for (const [ff, q, gg] of form) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = ff; f.Q.value = q; const fg = ctx.createGain(); fg.gain.value = gg * 2.2; o.connect(f).connect(fg).connect(g); }
  else o.connect(g);
  if (noise) { const s = ctx.createBufferSource(); s.buffer = NB.snare; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = nf; f.Q.value = nq; const ng = ctx.createGain(); ng.gain.value = noise; s.connect(f).connect(ng).connect(g); s.start(t); s.stop(t + dur + .05); }
  let out = g; if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; out = out.connect(f); }
  out = place(out, pan, ang);
  out.connect(amb); o.start(t); o.stop(t + dur + .05);
}
export function animal(kind, near = 1, pan = 0, t = now(), ang = null) {
  if (!ok()) return; const v = near * V('animals'), R = (a, b) => a + Math.random() * (b - a), P = { pan, ang };
  switch (kind) {
    case 'dog': { const n = 1 + (Math.random() * 3 | 0), b = R(420, 620); for (let i = 0; i < n; i++) voice(t + i * R(.28, .4), { ...P, pts: [[0, b], [.05, b * 1.35], [.15, b * .75]], dur: .17, vol: .2 * v, form: [[800, 3, 1], [1700, 5, .5]], noise: .5, nf: 1100 }); break; }
    case 'cat': voice(t, { ...P, pts: [[0, R(420, 520)], [.25, R(720, 820)], [.6, R(480, 540)]], dur: .7, vol: .12 * v, form: [[950, 4, 1], [2400, 6, .4]], vib: 6, vibD: 10 }); break;
    case 'pig': { const n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) voice(t + i * R(.22, .32), { ...P, pts: [[0, R(105, 125)], [.15, 90]], dur: .2, vol: .26 * v, vib: 32, vibD: 35, lp: 800, noise: .35, nf: 420 }); break; }
    case 'donkey': for (let i = 0; i < 3; i++) { const s = t + i * .95; voice(s, { ...P, pts: [[0, 780], [.35, 980]], dur: .42, vol: .12 * v, form: [[1200, 4, 1]] }); voice(s + .45, { ...P, pts: [[0, 390], [.45, 310]], dur: .48, vol: .17 * v, form: [[620, 3, 1]], noise: .4, nf: 520 }); } break;
    case 'horse': voice(t, { ...P, pts: [[0, 850], [.22, 1300], [1.15, 560]], dur: 1.25, vol: .1 * v, vib: 17, vibD: 130, form: [[1400, 3, 1], [2600, 5, .3]] }); break;
    case 'sheep': voice(t, { ...P, pts: [[0, R(380, 460)], [.6, 360]], dur: .75, vol: .13 * v, vib: 9, vibD: 28, form: [[700, 5, 1], [1900, 6, .5]] }); break;
    case 'cow': moo.near = v; moo.ang = ang; moo(t); moo.near = 1; moo.ang = null; break;
    case 'rooster': [[600, .13], [900, .13], [820, .13]].forEach(([f, d], i) => voice(t + i * .14, { ...P, pts: [[0, f], [d, f * 1.05]], dur: d, vol: .09 * v, form: [[1500, 3, 1]] })); voice(t + .45, { ...P, pts: [[0, 1050], [.6, 720]], dur: .65, vol: .1 * v, form: [[1500, 3, 1]], vib: 12, vibD: 30 }); break;
    case 'chicken': for (let i = 0; i < 4; i++) voice(t + i * .16, { ...P, pts: [[0, 950], [.07, 1250]], dur: .09, vol: .06 * v, form: [[1600, 4, 1]] }); break;
    case 'monkey': { const n = 3 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) voice(t + i * .26, { ...P, type: 'triangle', pts: [[0, 330 + i * 40], [.18, 780 + i * 90]], dur: .22, vol: .16 * v, form: [[900, 3, 1]] }); voice(t + n * .26 + .05, { ...P, pts: [[0, 1250], [.14, 1800], [.42, 1050]], dur: .45, vol: .12 * v, form: [[2000, 4, 1]], vib: 25, vibD: 60 }); break; }
    case 'parrot': for (let i = 0; i < 1 + (Math.random() * 2 | 0); i++) voice(t + i * .35, { ...P, pts: [[0, 1700], [.09, 2600], [.24, 1500]], dur: .26, vol: .09 * v, form: [[2500, 3, 1]], noise: .6, nf: 2600, nq: 2 }); break;
    case 'croc': voice(t, { ...P, type: 'sine', pts: [[0, 62], [.9, 48]], dur: 1.0, vol: .3 * v, noise: 1.2, nf: 3200, nq: .7 }); break;
    case 'hippo': { const n = 3 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) voice(t + i * .3, { ...P, pts: [[0, 95 - i * 4], [.24, 70]], dur: .27, vol: .32 * v, lp: 320, vib: 22, vibD: 18 }); break; }
    case 'camel': voice(t, { ...P, pts: [[0, 150], [.55, 100]], dur: .65, vol: .2 * v, vib: 24, vibD: 45, lp: 650, noise: .3, nf: 400 }); break;
    case 'elephant': voice(t, { ...P, pts: [[0, 430], [.2, 720], [.95, 540]], dur: 1.0, vol: .13 * v, form: [[1100, 3, 1], [2200, 5, .6]], vib: 7, vibD: 35 }); break;
    case 'zebra': for (let i = 0; i < 3; i++) voice(t + i * .22, { ...P, pts: [[0, 640], [.14, 420]], dur: .17, vol: .1 * v, noise: .3, nf: 900, form: [[900, 3, 1]] }); break;
    case 'plane': { const s = ctx.createBufferSource(); s.buffer = NB.whoosh; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; const g = ctx.createGain(), vv = .22 * near * V('traffic'); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vv, t + 3); g.gain.linearRampToValueAtTime(0, t + 8); s.connect(f).connect(g).connect(amb); s.start(t); s.stop(t + 8.1); break; }
    case 'heli': { const s = ctx.createBufferSource(); s.buffer = NB.snare; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; const g = ctx.createGain(), am = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(); l.type = 'square'; l.frequency.value = 17; lg.gain.value = .5; l.connect(lg).connect(am.gain); am.gain.value = .5;
      const vv = .35 * near * V('traffic'); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vv, t + .5); g.gain.setValueAtTime(vv, t + 9); g.gain.linearRampToValueAtTime(0, t + 10); s.connect(f).connect(am).connect(g).connect(amb); s.start(t); l.start(t); s.stop(t + 10.1); l.stop(t + 10.1); break; }
    case 'siren': for (let i = 0; i < 8; i++) voice(t + i * .5, { ...P, type: 'triangle', pts: [[0, i % 2 ? 870 : 650], [.45, i % 2 ? 870 : 650]], dur: .48, vol: .07 * near * V('traffic') }); break;
    case 'crowd': { const s = ctx.createBufferSource(); s.buffer = NB.whoosh; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = .6; const g = ctx.createGain(), vv = .28 * near * V('animals'); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vv * .5, t + .8); g.gain.linearRampToValueAtTime(vv, t + 2); g.gain.linearRampToValueAtTime(0, t + 4.5); place(s.connect(f).connect(g), pan, ang).connect(amb); s.start(t); s.stop(t + 4.6); break; }
    case 'march': for (let i = 0; i < 10; i++) { voice(t + i * .5, { ...P, type: 'sine', pts: [[0, 95], [.12, 55]], dur: .16, vol: .35 * near * V('animals') }); voice(t + i * .5 + .25, { ...P, type: 'sine', pts: [[0, 70], [.08, 50]], dur: .08, vol: .12 * near * V('animals'), noise: .6, nf: 300 }); } break;
    case 'horn': voice(t, { ...P, pts: [[0, 104], [.4, 112], [2.4, 108]], dur: 2.6, vol: .18 * near * V('animals'), lp: 900, vib: 4, vibD: 2, form: [[420, 2, 1], [900, 3, .5]] }); break;
    case 'raven': for (let i = 0; i < 2 + (Math.random() * 2 | 0); i++) voice(t + i * .42, { ...P, pts: [[0, 560], [.25, 420]], dur: .3, vol: .12 * near * V('animals'), form: [[1200, 3, 1]], noise: .45, nf: 1400 }); break;
    case 'cannon': { const s = ctx.createBufferSource(); s.buffer = NB.whoosh; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.5); const g = ctx.createGain(), vv = .9 * near * V('animals'); g.gain.setValueAtTime(vv, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.6); s.connect(f).connect(g).connect(amb); s.start(t); voice(t, { ...P, type: 'sine', pts: [[0, 70], [.6, 32]], dur: .8, vol: .5 * near * V('animals') }); break; }
    case 'gull': for (let i = 0; i < 3; i++) voice(t + i * .3, { ...P, pts: [[0, 1500], [.18, 950]], dur: .24, vol: .07 * near * V('animals'), vib: 14, vibD: 40, form: [[1800, 3, 1]] }); break;
    case 'bell': for (let i = 0; i < 5; i++) [[1, 1], [2.4, .4], [3.1, .2]].forEach(([m, a]) => voice(t + i * 1.4, { ...P, type: 'sine', pts: [[0, 330 * m], [2, 330 * m]], dur: 2.2, vol: .14 * a * near * V('animals') })); break;
    case 'flock': for (let i = 0; i < 7; i++) { const s0 = t + i * R(.05, .11), s = ctx.createBufferSource(); s.buffer = NB.hat; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = R(500, 900); f.Q.value = 1.2; const g = ctx.createGain(); g.gain.setValueAtTime(.0001, s0); g.gain.exponentialRampToValueAtTime(.22 * v, s0 + .02); g.gain.exponentialRampToValueAtTime(.0001, s0 + .08); s.connect(f).connect(g).connect(amb); s.start(s0); s.stop(s0 + .1); if (i % 2) voice(s0 + .03, { ...P, type: 'sine', pts: [[0, R(3200, 3800)], [.05, R(4200, 4800)]], dur: .07, vol: .035 * v }); } break;
    case 'goose': for (let i = 0; i < 2 + (Math.random() * 2 | 0); i++) voice(t + i * .24, { ...P, pts: [[0, 430], [.06, 520], [.2, 360]], dur: .22, vol: .14 * v, form: [[1100, 4, 1], [2300, 6, .4]], noise: .35, nf: 1300 }); break;
    case 'frog': for (let i = 0; i < 2; i++) voice(t + i * .18, { ...P, pts: [[0, 180], [.1, 150]], dur: .12, vol: .12 * v, vib: 60, vibD: 40, lp: 900 }); break;
  }
}

/* ---------- Musik: selbst erzeugt (Akkorde, Bass, Schlagzeug) oder eigene Dateien ---------- */
const M = { on: false, style: null, next: 0, step: 0, timer: null, intensity: .3, duck: false, audio: null, list: [], idx: 0 };
const NOTE = n => 440 * 2 ** ((n - 69) / 12);
// Akkordfolgen (je 4 Takte): Grundton als MIDI-Note, dazu die Akkordtöne in Halbtönen
const MAJ7 = [0, 4, 7, 11], MIN7 = [0, 3, 7, 10], MAJ = [0, 4, 7], MIN = [0, 3, 7], PWR = [0, 7, 12], ADD9 = [0, 4, 7, 14], MIN9 = [0, 3, 7, 10, 14];
const P = (...c) => c;
// Stile: Tempo, Klang, Schlagzeug als 16tel-Muster (x = Schlag), Bass-Muster und mehrere Stücke (Akkordfolgen)
export const STYLES = {
  chill: { n: 'Chill', bpm: 84, pad: 'triangle', padVol: .035, kick: 'x.........x.....', snare: '', hat: '..x...x...x...x.', hatFrom: .5, bass: 'x.......x.......', bassWave: 'sine', bassLen: 7, sparkle: .35,
    tracks: [P([53, MAJ7], [52, MIN7], [50, MIN7], [48, MAJ7]), P([55, MAJ7], [52, MIN7], [57, MIN7], [53, MAJ7]), P([50, MIN9], [55, ADD9], [48, MAJ7], [53, MAJ7])] },
  lofi: { n: 'Lo-Fi', bpm: 78, swing: .2, crackle: true, pad: 'triangle', padVol: .03, kick: 'x......x..x.....', snare: '....x.......x...', snareVol: .1, hat: 'x.x.x.x.x.x.x.x.', hatVol: .03, bass: 'x.....x...x.....', bassWave: 'sine', bassLen: 3, sparkle: .25,
    tracks: [P([50, MIN9], [55, ADD9], [48, MAJ7], [57, MIN7]), P([53, MAJ7], [52, MIN7], [50, MIN9], [55, ADD9]), P([57, MIN9], [50, MIN7], [55, MAJ7], [48, MAJ7])] },
  ambient: { n: 'Ambient', bpm: 64, pad: 'sine', padVol: .04, kick: '', snare: '', hat: '', bass: 'x...............', bassWave: 'sine', bassLen: 14, sparkle: .5,
    tracks: [P([48, ADD9], [53, ADD9], [45, MIN9], [50, MIN9]), P([52, MIN9], [48, MAJ7], [55, ADD9], [50, MIN9])] },
  synth: { n: 'Synthwave', bpm: 100, pad: 'sawtooth', padVol: .022, kick: 'x.......x.......', snare: '....x.......x...', hat: '.x.x.x.x.x.x.x.x', hatFrom: .95, bass: 'x.x.x.x.x.x.x.x.', bassWave: 'square', bassVol: .045, lead: 'arp', leadFrom: .6,
    tracks: [P([57, [0, 3, 7, 12]], [53, [0, 4, 7, 12]], [48, [0, 4, 7, 12]], [55, [0, 4, 7, 12]]), P([52, MIN], [48, MAJ], [55, MAJ], [50, MIN]), P([45, MIN], [53, MAJ], [48, MAJ], [55, MAJ])] },
  house: { n: 'House', bpm: 122, pad: 'triangle', padVol: .018, kick: 'x...x...x...x...', snare: '....x.......x...', snareVol: .1, hat: '..x...x...x...x.', bass: '..x...x...x...x.', bassWave: 'sawtooth', bassVol: .07, stab: '..x..x....x..x..',
    tracks: [P([57, MIN7], [55, MAJ7], [53, MAJ7], [52, MIN7]), P([50, MIN7], [53, MAJ7], [48, MAJ7], [55, MAJ7])] },
  drive: { n: 'Drive', bpm: 124, pad: 'sawtooth', padVol: .022, kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', hatFast: .85, bass: '..x...x...x...x.', bassWave: 'sawtooth', bassVol: .09,
    tracks: [P([57, MIN], [53, MAJ], [48, MAJ], [55, MAJ]), P([52, MIN], [55, MAJ], [50, MAJ], [57, MIN]), P([45, MIN], [48, MAJ], [55, MAJ], [53, MAJ])] },
  techno: { n: 'Techno', bpm: 132, pad: 'sawtooth', padVol: .012, kick: 'x...x...x...x...', snare: '....x.......x...', snareVol: .08, hat: '..x...x...x...x.', hatFast: .7, bass: 'xxxxxxxxxxxxxxxx', bassWave: 'sawtooth', bassVol: .05, acid: true,
    tracks: [P([45, MIN], [45, MIN], [48, MAJ], [43, MAJ]), P([40, MIN], [40, MIN], [43, MAJ], [45, MIN])] },
  rock: { n: 'Rock', bpm: 140, pad: 'sawtooth', padVol: .02, padLp: 2400, kick: 'x.....x.x.......', snare: '....x.......x...', snareVol: .18, hat: 'x.x.x.x.x.x.x.x.', bass: 'x.x.x.x.x.x.x.x.', bassWave: 'sawtooth', bassVol: .07, power: true,
    tracks: [P([45, PWR], [48, PWR], [43, PWR], [50, PWR]), P([40, PWR], [43, PWR], [45, PWR], [47, PWR]), P([45, PWR], [41, PWR], [48, PWR], [43, PWR])] },
  dnb: { n: 'Drum & Bass', bpm: 172, pad: 'triangle', padVol: .025, kick: 'x.........x.....', snare: '....x.......x...', snareVol: .16, hat: 'xxxxxxxxxxxxxxxx', hatVol: .03, bass: 'x...............', bassWave: 'sine', bassVol: .16, bassLen: 12,
    tracks: [P([50, MIN9], [46, MAJ7], [48, ADD9], [45, MIN7]), P([52, MIN7], [48, MAJ7], [55, ADD9], [50, MIN9])] },
  chip: { n: '8-Bit', bpm: 150, pad: 'square', padVol: .012, kick: 'x...x...x...x...', snare: '....x.......x...', snareVol: .1, hat: '..x...x...x...x.', bass: 'x.x.x.x.x.x.x.x.', bassWave: 'triangle', bassVol: .09, lead: 'arp', leadFrom: 0, leadWave: 'square',
    tracks: [P([60, MAJ], [57, MIN], [53, MAJ], [55, MAJ]), P([57, MIN], [53, MAJ], [55, MAJ], [52, MIN]), P([62, MIN], [58, MAJ], [60, MAJ], [57, MIN])] },
};
export const MUSIC = { off: 'Aus', ...Object.fromEntries(Object.entries(STYLES).map(([k, v]) => [k, `${v.n} (${v.bpm} BPM)`])), own: 'Eigene Musikdateien' };
function drum(kind, t, vol) {
  if (kind === 'kick') { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .14); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + .3); o.connect(g).connect(mus); o.start(t); o.stop(t + .32); return; }
  const s = ctx.createBufferSource(); s.buffer = kind === 'hat' ? NB.hat : NB.snare;
  const f = ctx.createBiquadFilter(); f.type = kind === 'hat' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'hat' ? 7000 : 1800;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + (kind === 'hat' ? .05 : .18));
  s.connect(f).connect(g).connect(mus); s.start(t);
}
function pad(notes, t, dur, S) {
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = S.padLp || (S.pad === 'sawtooth' || S.pad === 'square' ? 600 + M.intensity * 1600 : 900); f.connect(mus);
  for (const n of notes) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = S.pad; o.frequency.value = NOTE(n); o.detune.value = (Math.random() - .5) * 12; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(S.padVol, t + .4); g.gain.setValueAtTime(S.padVol, t + dur - .3); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(g).connect(f); o.start(t); o.stop(t + dur + .05); }
}
// Tempo: wie der Stil, fest eingestellt oder im Takt der Trittfrequenz (90 U/min = 90 BPM, langsame Kadenz verdoppelt)
function bpmNow(S) {
  const m = profile.musicTempo || 'style';
  if (m === 'fixed') return Math.max(50, Math.min(190, +profile.musicBpm || S.bpm));
  if (m === 'cadence' && M.cad > 30) { let b = M.cad; while (b < S.bpm * .7) b *= 2; while (b > S.bpm * 1.4) b /= 2; M.bpmS = (M.bpmS || b) + (b - (M.bpmS || b)) * .05; return M.bpmS; }
  return S.bpm;
}
// Stück: fest gewählt oder automatisch alle 32 Takte wechselnd
function trackNow(S) { const t = profile.musicTrack ?? 'auto'; return t === 'auto' ? (M.track ?? 0) % S.tracks.length : Math.min(S.tracks.length - 1, +t || 0); }
// Musik in Schichten: je mehr Watt, desto mehr Instrumente (0 Fläche, 1 Bass, 2 Bassdrum, 3 volles Schlagzeug, 4 Melodie, 5 Flow)
const STEP_AT = [0, .3, .42, .56, .74];
function layerNow() {
  if (profile.musicLayers === false) return 9; M.iS = (M.iS ?? M.intensity) + (M.intensity - (M.iS ?? M.intensity)) * .35; // je Takt träge nachführen
  let L = M.lay ?? 1; while (L < 4 && M.iS > STEP_AT[L + 1] + .02) L++; while (L > 0 && M.iS < STEP_AT[L] - .05) L--; return L;
}
function schedule() {
  if (!M.on || !ctx || ctx.state !== 'running') return;
  const S = STYLES[M.style]; if (!S) return;
  const spb = 60 / bpmNow(S) / 4, drums = profile.musicDrums !== false, lead = profile.musicLead !== false;
  if (M.next < now()) M.next = now() + .05;
  while (M.next < now() + .4) {
    const s = M.step % 64, beat = s % 16, tr = S.tracks[trackNow(S)], [root, chord] = tr[Math.floor(s / 16)], hi = M.intensity;
    const t = M.next + (S.swing && s % 2 ? spb * S.swing : 0), on = (pat, i = beat) => pat && pat[i] === 'x';
    if (beat === 0) { const L = layerNow(); if (M.lay != null && L > M.lay && L < 9) { const s2 = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); s2.buffer = NB.whoosh; f.type = 'highpass'; f.frequency.value = 4500; g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.0001, t + .85); s2.connect(f).connect(g).connect(mus); s2.start(t); } M.lay = L; }
    const lay = M.lay ?? 9;
    if (beat === 0) pad(chord.map(c => root + 12 + c), t, spb * 16, S);
    if (drums) {
      if (lay >= 2 && on(S.kick)) drum('kick', t, M.style === 'chill' || M.style === 'lofi' ? .25 : .45);
      if (lay >= 3 && on(S.snare)) drum('snare', t, S.snareVol || .14);
      if (lay >= 3 && on(S.hat) && (lay < 9 || hi >= (S.hatFrom || 0))) drum('hat', t, S.hatVol || .1);
      if (S.hatFast && hi > S.hatFast && s % 2 === 1) drum('hat', t, .05);
      if (S.crackle && Math.random() < .12) drum('hat', t, .012);
    }
    if (lay >= 1 && on(S.bass)) {
      const n = S.acid ? root - 12 + (s % 3 === 0 ? 12 : 0) : S.power ? root - 12 : root - 12;
      tone(NOTE(n), t, spb * (S.bassLen || 1.6), { type: S.bassWave, vol: S.bassVol || .1, out: mus, attack: S.bassLen > 4 ? .05 : .005, lp: S.acid ? 300 + hi * 2200 : 0 });
    }
    if (lay >= 2 && S.power && on(S.bass)) for (const c of chord) tone(NOTE(root + c), t, spb * 1.4, { type: 'sawtooth', vol: .018, out: mus, lp: 1800 });
    if (lay >= 3 && S.stab && on(S.stab)) for (const c of chord) tone(NOTE(root + 12 + c), t, spb * .9, { type: 'triangle', vol: .022, out: mus });
    if (lead && S.lead === 'arp' && (lay < 9 ? lay >= 4 : hi >= (S.leadFrom || 0))) tone(NOTE(root + 24 + chord[s % chord.length]), t, spb * .9, { type: S.leadWave || 'square', vol: .022 + Math.max(0, hi - .6) * .03, out: mus });
    // Stile ohne eigene Melodie bekommen oben eine ruhige; im Flow kommt eine helle Stimme eine Oktave höher dazu
    if (lead && lay === 4 && !S.lead && s % 2 === 0 && 'x.xx.x.x'[s / 2 % 8] === 'x') tone(NOTE(root + 24 + chord[(s / 2 * 3 + (s >> 4)) % chord.length]), t, spb * 2.4, { type: 'triangle', vol: .026, out: mus, attack: .01 });
    if (M.flow && s % 2 === 0) tone(NOTE(root + 36 + chord[(s / 2) % chord.length]), t, spb * 3, { type: 'sine', vol: .02, out: mus, attack: .01, pan: s % 4 ? .6 : -.6 });
    if (lead && S.sparkle && s % 4 === 0 && Math.random() < S.sparkle) tone(NOTE(root + 24 + chord[Math.floor(Math.random() * chord.length)]), t, spb * 6, { type: 'sine', vol: .03, out: mus, attack: .02 });
    M.step++; M.next += spb;
    if (M.step % 512 === 0) M.track = (M.track || 0) + 1; // nach 32 Takten nächstes Stück
  }
}
async function playOwn() {
  const files = await kv.get('musicFiles', []);
  if (!files.length) return false;
  M.list = files.sort(() => Math.random() - .5); M.idx = 0;
  const a = M.audio = new Audio(); a.crossOrigin = 'anonymous';
  ctx.createMediaElementSource(a).connect(mus);
  const next = () => { if (!M.on) return; const f = M.list[M.idx++ % M.list.length]; if (a.src) URL.revokeObjectURL(a.src); a.src = URL.createObjectURL(f.blob); a.play().catch(() => { }); };
  a.onended = next; a.onerror = next; next();
  return true;
}
export const music = {
  async start() {
    const style = profile.music || 'off';
    this.stop(); if (style === 'off' || !ctx) return;
    M.on = true; M.style = style; M.step = 0; M.next = 0; M.lay = null; M.iS = null; apply();
    if (style === 'own') { if (!(await playOwn())) M.on = false; return; }
    M.timer = setInterval(schedule, 100); schedule();
  },
  stop() {
    M.on = false; clearInterval(M.timer); M.timer = null;
    if (M.audio) { M.audio.pause(); if (M.audio.src) URL.revokeObjectURL(M.audio.src); M.audio = null; }
  },
  // Nächstes Stück (eigene Dateien) bzw. nächste Akkordfolge (erzeugte Musik)
  skip() { if (M.audio && M.list.length) M.audio.onended(); else if (M.on) { M.track = (M.track || 0) + 1; M.step = Math.ceil(M.step / 16) * 16; } },
  get trackName() { const S = STYLES[M.style]; return S ? `${S.n} · Stück ${trackNow(S) + 1}/${S.tracks.length} · ${Math.round(bpmNow(S))} BPM` : ''; },
  set flow(v) { M.flow = !!v; },
  get layer() { return M.lay; },
  get playing() { return M.on; },
  get bpm() { const S = STYLES[M.style]; return M.on && S ? bpmNow(S) : 0; },
};

const ok = () => ctx && ctx.state === 'running' && !muted();
// App im Hintergrund / Gerät gesperrt: alles verstummt (Musik, Fahrgeräusche, Sprachansagen); zurück: weiter wie vorher
let hushed = false;
export function pauseAll() {
  if (hushed) return; hushed = true;
  try { if (ctx && ctx.state === 'running') ctx.suspend(); } catch (e) { }
  if (M.audio && !M.audio.paused) { M.audio.pause(); M.resumeAudio = true; }
  try { speechSynthesis?.cancel(); } catch (e) { }
}
export function resumeAll() {
  if (!hushed) return; hushed = false;
  try { if (ctx && ctx.state === 'suspended') ctx.resume(); } catch (e) { }
  if (M.resumeAudio && M.audio) { M.audio.play().catch(() => { }); } M.resumeAudio = false;
}
export const sound = {
  unlock, apply, update,
  shift(up) { if (!ok() || !V('shift')) return; const t = now(); click(t, .2 * V('shift'), 2200); click(t + .035, .12 * V('shift'), 3200); tone(up ? 880 : 660, t, .05, { type: 'triangle', vol: .035 * V('shift') }); },
  beep(last = false) { if (!ok() || !V('beep')) return; bell(last ? 1320 : 880, now(), last ? 1.1 : .2, (last ? .28 : .22) * V('beep')); },
  gate() { if (!ok() || !V('gate')) return; const t = now(); [784, 1047, 1319, 1568].forEach((f, i) => bell(f, t + i * .065, .7, .13 * V('gate'))); },
  fanfare() { if (!ok() || !V('fanfare')) return; const t = now(), v = V('fanfare'); [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, t + i * .11, i === 5 ? .8 : .22, { type: 'sawtooth', vol: .07 * v, lp: 2400, attack: .015 })); [523, 659, 784].forEach((f, i) => tone(f, t + .55, 1.1, { type: 'triangle', vol: .1 * v, pan: (i - 1) * .4, attack: .02 })); },
  levelUp() { if (!ok() || !V('levelup')) return; const t = now(); [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * .09, .5, { type: 'triangle', vol: .2 * V('levelup') })); },
  pass() { if (!ok() || !V('pass')) return; const t = now(); bell(1175, t, .25, .06 * V('pass')); bell(1568, t + .08, .35, .05 * V('pass')); },
  // Foto, Portal, Flow
  shutter() { if (!ok() || !V('gate')) return; const t = now(); click(t, .3, 3800); click(t + .07, .22, 2400); },
  portal() { if (!ok() || !V('whoosh')) return; const t = now(), v = V('whoosh'); tone(90, t, 2.2, { type: 'sawtooth', vol: .09 * v, slide: 9, lp: 1400, attack: .4 }); [523, 784, 1047, 1568, 2093].forEach((f, i) => tone(f, t + .5 + i * .16, 1.2, { type: 'sine', vol: .06 * v, attack: .05, pan: (i % 2 ? 1 : -1) * .7 })); },
  flowUp() { if (!ok() || !V('gate')) return; const t = now(); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, t + i * .07, .9, { type: 'triangle', vol: .08 * V('gate'), attack: .01, pan: (i - 2.5) * .25 })); },
  roar(near = 1, ang = null) { if (!ok()) return; const t = now(); voice(t, { ang, pts: [[0, 120], [.3, 190], [1.5, 60]], dur: 1.7, vol: .3 * near * V('animals'), vib: 19, vibD: 24, form: [[420, 2, 1], [900, 3, .7]], noise: .9, nf: 600, nq: .7 }); },
  warn() { if (!ok() || !V('warn')) return; const t = now(); tone(523, t, .2, { type: 'triangle', vol: .16 * V('warn'), lp: 1800 }); tone(392, t + .22, .32, { type: 'triangle', vol: .16 * V('warn'), lp: 1800 }); },
  // Vorbeifahrendes Auto oder Lkw: Rauschen, das an- und abschwillt, darunter Motorbrummen; knapp = lauter
  carPass(kind = 'car', near = 1) {
    if (!ok() || !V('traffic')) return; const t = now(), v = (kind === 'truck' ? .5 : .32) * near * V('traffic');
    const s = ctx.createBufferSource(); s.buffer = NB.whoosh; s.playbackRate.value = kind === 'truck' ? .6 : 1;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(kind === 'truck' ? 300 : 600, t); f.frequency.exponentialRampToValueAtTime(kind === 'truck' ? 900 : 1800, t + .45); f.frequency.exponentialRampToValueAtTime(250, t + 1.3);
    const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .45); g.gain.exponentialRampToValueAtTime(.0001, t + 1.5);
    let out = fx; if (profile.sound3d !== false && ctx.createPanner) { const p = ctx.createPanner(); if (p.positionX) { p.panningModel = 'HRTF'; p.rolloffFactor = 0; p.positionX.value = -1; p.positionZ.setValueAtTime(4, t); p.positionZ.linearRampToValueAtTime(-6, t + 1.5); p.connect(fx); out = p; } }
    s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + 1.6);
    const o = ctx.createOscillator(), og = ctx.createGain(), lp = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(kind === 'truck' ? 62 : 110, t); o.frequency.linearRampToValueAtTime(kind === 'truck' ? 50 : 85, t + 1.3);
    lp.type = 'lowpass'; lp.frequency.value = kind === 'truck' ? 260 : 420; og.gain.setValueAtTime(.0001, t); og.gain.exponentialRampToValueAtTime(v * .5, t + .4); og.gain.exponentialRampToValueAtTime(.0001, t + 1.4);
    o.connect(lp).connect(og).connect(out); o.start(t); o.stop(t + 1.5);
  },
  horn(kind = 'car') { if (!ok() || !V('traffic')) return; const t = now(), b = kind === 'truck' ? 220 : 420; for (const [f, d] of [[b, 0], [b * 1.26, 0]]) tone(f, t + d, .45, { type: 'square', vol: .05 * V('traffic'), lp: 1600, attack: .01 }); },
  // Donner: erst ein scharfer Knall (nah) bzw. nur dumpfes Grollen (fern), dann langes Rollen
  thunder(near = .5) { if (!ok() || !V('rain')) return; const t = now(), s = ctx.createBufferSource(); s.buffer = NB.whoosh; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(300 + near * 900, t); f.frequency.exponentialRampToValueAtTime(90, t + 4);
    const g = ctx.createGain(), v = (.35 + near * .5) * V('rain'); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (near > .6 ? .03 : .4));
    for (let i = 1; i < 6; i++) g.gain.linearRampToValueAtTime(v * (.4 + Math.random() * .6) * (1 - i / 7), t + .4 + i * .55);
    g.gain.linearRampToValueAtTime(0, t + 4.6); s.connect(f).connect(g).connect(amb); s.start(t); s.stop(t + 4.8); },
  splash(k = 1) { if (!ok() || !V('whoosh')) return; const t = now(), s = ctx.createBufferSource(); s.buffer = NB.whoosh; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(700, t + .35); const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35 * Math.min(1, k) * V('whoosh'), t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + .45); s.connect(f).connect(g).connect(fx); s.start(t); s.stop(t + .5); },
  whoosh() { if (!ok() || !V('whoosh')) return; const s = ctx.createBufferSource(); s.buffer = NB.whoosh; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.5; f.frequency.setValueAtTime(300, now()); f.frequency.exponentialRampToValueAtTime(3000, now() + .6); const g = ctx.createGain(); g.gain.setValueAtTime(.0001, now()); g.gain.exponentialRampToValueAtTime(.4 * V('whoosh'), now() + .25); g.gain.exponentialRampToValueAtTime(.0001, now() + .75); s.connect(f).connect(g).connect(fx); s.start(); },
  // Einzelnes Geräusch zum Probehören
  preview(k) {
    unlock(); if (!ctx) return; const t = now();
    if (k === 'traffic') { this.carPass('truck', 1); setTimeout(() => this.horn('car'), 900); return; }
    if (this[k === 'levelup' ? 'levelUp' : k]) return this[k === 'levelup' ? 'levelUp' : k](k === 'shift' ? true : undefined);
    if (k === 'birds') return bird(t);
    if (k === 'animals') { ['dog', 'cat', 'pig', 'donkey', 'cow', 'monkey', 'hippo'].forEach((x, i) => setTimeout(() => animal(x, 1, (i % 3 - 1) * .5), i * 1700)); return; }
    if (k === 'free') { for (let i = 0; i < 40; i++) pawl(t + i * .04, .02 * V('free')); return; }
    const n = nodes[{ wind: 'wind', roll: 'roll', hum: 'hum', sea: 'sea', rain: 'breeze', chain: 'chain', insects: 'insects' }[k]]; if (!n) return;
    const lvl = { wind: .14, roll: .26, hum: .07, sea: .2, rain: .06, chain: .02, insects: .05 }[k] * V(k);
    n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(lvl, t, .1); n.g.gain.setTargetAtTime(0, t + 1.6, .3);
  },
  animal,
  silence() { if (!ctx || !nodes) return; for (const k of ['wind', 'roll', 'hum', 'sea', 'surf', 'breeze', 'chain', 'insects']) { nodes[k].g.gain.cancelScheduledValues(now()); nodes[k].g.gain.setTargetAtTime(0, now(), .2); } nodes.lfoG.gain.setTargetAtTime(0, now(), .2); nodes.toothG.gain.setTargetAtTime(0, now(), .2); nodes.tick = 0; nodes.wave = 0; },
  toggle() { profile.soundOn = profile.soundOn === false; apply(); return !muted(); },
};
