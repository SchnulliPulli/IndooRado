// Takt-Tritt: Rhythmus-Spiel auf einer Straße. Noten rollen im Pedaltakt heran (links, Klingel in der Mitte, rechts),
// im richtigen Moment auf die Spur tippen. Die Musik wird live erzeugt (Schlagzeug, Bass, Akkorde), jeder Treffer
// spielt einen passenden Ton. Alle 8 Takte wird es schneller. Mit Trainer: Bonus, wenn die Trittfrequenz zum Takt passt.
// Steuerung: Spur antippen (mehrere Finger erlaubt) oder ← ↓ → bzw. A S D.
import { live } from '../state.js';
import { controls, DIFF } from './ctl.js';
import { fxLayer } from './fx.js';

const rnd0 = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const LANE_C = ['#3fa7f5', '#ffd23f', '#ff4d6d'], LANE_I = ['🦶', '🔔', '🦶'];
const SECTIONS = 7, BARS = 8;
// Akkordfolge (Grundtöne in Hz) und Tonleiter für die Treffer-Töne
const PROG = [[110, [220, 261.6, 329.6]], [87.31, [174.6, 220, 261.6]], [130.8, [261.6, 329.6, 392]], [98, [196, 246.9, 293.7]]];
// Notenmuster je Takt (Achtel 0..7), nach Dichte
const PAT = [[[0, 2, 4, 6]], [[0, 2, 3, 4, 6], [0, 2, 4, 6, 7], [0, 1, 2, 4, 6]], [[0, 1, 2, 4, 5, 6], [0, 2, 3, 4, 6, 7], [0, 1, 2, 3, 4, 6]], [[0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 2, 4, 5, 6, 7], [0, 2, 3, 4, 5, 6, 7]]];

export async function playBeat(host, onEnd, opts = {}) {
  const D = DIFF[opts.diff] || DIFF.normal, r = rnd0(opts.seed || (Date.now() % 100000) + 5);
  host.innerHTML = `<canvas class="gcv gbeatcv"></canvas>
    <div class="ghud"><div class="gscore"><b class="num" id="gPts">0</b><small>Punkte</small></div><div><b class="num" id="gCombo">0</b><small>Combo</small></div><div><b class="num" id="gBpm">0</b><small>BPM</small></div><div class="gpw" id="gCadBox" hidden><b class="num" id="gCad">0</b><small>U/min</small></div></div>
    <div class="genergy gbeaten"><i id="gEn"></i><small>❤️ Energie</small></div>
    <div class="gmsg" id="gMsg"></div>
    <button class="btn sm gquit" data-quit>✕</button>`;
  const cv = host.querySelector('canvas'), g = cv.getContext('2d'), $ = s => host.querySelector(s), fx = fxLayer(host);
  let W = 0, H = 0, dpr = 1;
  const resize = () => { dpr = Math.min(2, devicePixelRatio || 1); W = host.clientWidth; H = host.clientHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
  resize(); addEventListener('resize', resize);

  // ---- Zeitplan: Abschnitte mit steigendem Tempo, Schläge und Noten ----
  const bpm0 = Math.round(88 * (D.v > 1 ? 1.1 : D.v < 1 ? .92 : 1)), step = D.v > 1 ? 10 : 8;
  const LEAD = 4; // Vorzähler in Schlägen
  const beats = [], notes = []; let t = 0;
  for (let s = 0; s < SECTIONS; s++) {
    const bpm = bpm0 + s * step, spb = 60 / bpm;
    const dens = Math.min(3, Math.floor(s * .55 * D.n + (D.n > 1 ? 1 : 0)));
    for (let b = 0; b < BARS; b++) {
      const bar = s * BARS + b, chord = PROG[bar % 4];
      for (let q = 0; q < 4; q++) beats.push({ t: t + q * spb, q, bar, s, bpm, chord, spb });
      const last = b === BARS - 1, pats = PAT[last ? Math.max(0, dens - 1) : dens], pat = pats[(r() * pats.length) | 0];
      let side = r() < .5 ? 0 : 2;
      for (const e of pat) {
        if (last && e > 4) continue;
        const nt = t + e * spb / 2;
        let lane;
        if (e === 0 && (b % 2 === 0)) lane = 1; // Klingel auf der Eins
        else { lane = side; side = 2 - side; if (r() < .12 + s * .02) lane = 1; }
        notes.push({ t: nt, lane, bar, s });
        // Doppelnoten (beide Pedale) ab Abschnitt 3 auf betonten Zählzeiten
        if (s >= 3 && e % 4 === 0 && r() < .25 * D.n && lane !== 1) notes.push({ t: nt, lane: 2 - lane, bar, s, chord: true });
      }
      t += 4 * spb;
    }
  }
  const END = t, total = notes.length;

  // ---- Klang ----
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const master = ac.createGain(); master.gain.value = opts.sound === false ? 0 : .55; master.connect(ac.destination);
  const comp = ac.createDynamicsCompressor(); comp.connect(master);
  const noise = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const env = (node, at, a, peak, dec) => { node.gain.setValueAtTime(.0001, at); node.gain.exponentialRampToValueAtTime(peak, at + a); node.gain.exponentialRampToValueAtTime(.0001, at + a + dec); };
  const osc = (type, f, at, dur, vol, f2) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + dur); env(v, at, .005, vol, dur); o.connect(v).connect(comp); o.start(at); o.stop(at + dur + .05); };
  const nz = (at, dur, vol, hp) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; f.type = 'highpass'; f.frequency.value = hp; env(v, at, .002, vol, dur); s.connect(f).connect(v).connect(comp); s.start(at); s.stop(at + dur + .05); };
  const kick = at => osc('sine', 150, at, .28, .9, 42), snare = at => { nz(at, .16, .35, 1800); osc('triangle', 210, at, .08, .25, 120); }, hat = (at, v = .08) => nz(at, .04, v, 7000);
  const bass = (at, f, dur) => { const o = ac.createOscillator(), fl = ac.createBiquadFilter(), v = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.setValueAtTime(900, at); fl.frequency.exponentialRampToValueAtTime(180, at + dur); env(v, at, .01, .22, dur); o.connect(fl).connect(v).connect(comp); o.start(at); o.stop(at + dur + .05); };
  const pad = (at, fs, dur) => { for (const f of fs) { const o = ac.createOscillator(), v = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; v.gain.setValueAtTime(.0001, at); v.gain.linearRampToValueAtTime(.035, at + .3); v.gain.linearRampToValueAtTime(.0001, at + dur); o.connect(v).connect(comp); o.start(at); o.stop(at + dur + .05); } };
  const pluck = (f, vol = .22) => { const at = ac.currentTime; osc('square', f, at, .18, vol * .5); osc('triangle', f * 2, at, .25, vol * .6); };

  const T0 = ac.currentTime + .4, spb0 = 60 / bpm0, START = T0 + LEAD * spb0; // Spielzeit 0 = START
  const lat = () => (ac.outputLatency || ac.baseLatency || 0);
  const now = () => ac.currentTime - START - lat();
  // Vorzähler
  for (let i = 0; i < LEAD; i++) osc('square', i === LEAD - 1 ? 1320 : 880, T0 + i * spb0, .06, .15);
  let sched = 0;
  const schedule = () => {
    const until = ac.currentTime + .25;
    while (sched < beats.length && START + beats[sched].t < until) {
      const b = beats[sched++], at = START + b.t, sp = b.spb;
      if (b.q % 2 === 0 || b.s >= 3) kick(at);
      if (b.q === 1 || b.q === 3) snare(at); if (b.s >= 5 && b.q === 3) snare(at + sp / 2);
      hat(at + sp / 2, .1); if (b.s >= 2) { hat(at, .05); }
      bass(at, b.chord[0] * (b.q === 2 ? 2 : 1), sp * .45); bass(at + sp / 2, b.chord[0] * (b.s >= 4 && b.q % 2 ? 2 : 1), sp * .4);
      if (b.q === 0) pad(at, b.chord[1], sp * 4);
      if (b.q === 0 && b.bar % BARS === 0 && b.bar) { nz(at, .9, .12, 3000); } // Becken zum neuen Abschnitt
    }
  };

  // ---- Spielzustand ----
  const S = { pts: 0, combo: 0, maxCombo: 0, en: 1, hits: 0, perf: 0, miss: 0, over: false, ni: 0, judge: null, judgeT: 0, press: [0, 0, 0], pulse: 0, sec: -1, fever: false, coins: 0, cadOk: 0, lastBeat: -1 };
  const msg = (t, ms = 1200) => { const m = $('#gMsg'); m.textContent = t; m.classList.add('on'); clearTimeout(msg.t); msg.t = setTimeout(() => m.classList.remove('on'), ms); };
  const mult = () => Math.min(4, 1 + Math.floor(S.combo / 10)) * (S.fever ? 2 : 1);
  const trainerOn = () => opts.speed !== 'auto' && live.fresh && live.cadence > 0;
  const bpmAt = tt => (beats.find((b, i) => b.t <= tt && (beats[i + 1]?.t ?? 1e9) > tt) || beats[0]).bpm;
  const cadMatch = tt => { if (!trainerOn()) return false; const b = bpmAt(tt), c = live.cadence; return Math.abs(c - b) <= 6 || Math.abs(c - b / 2) <= 4 || Math.abs(c - b * 2) <= 8; };
  const judge = (txt, col) => { S.judge = { txt, col }; S.judgeT = .55; };
  const hitLane = lane => {
    if (S.over) return;
    S.press[lane] = .18; const tt = now();
    let best = null, bd = 1;
    for (let i = S.ni; i < notes.length && notes[i].t < tt + .3; i++) { const n = notes[i]; if (n.done || n.lane !== lane) continue; const d = Math.abs(n.t - tt); if (d < bd) { bd = d; best = n; } }
    if (!best || bd > .16) { S.combo = 0; S.en = Math.max(0, S.en - .02); ctl.beep?.(120, 40, .02); return; } // ins Leere getippt
    best.done = true; const chord = (beats.find(b => b.bar === best.bar) || beats[0]).chord[1];
    const q = bd < .05 ? 0 : bd < .1 ? 1 : 2, base = [100, 60, 25][q];
    S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo); S.hits++; if (!q) { S.perf++; if (S.perf % 5 === 0) S.coins++; }
    const cb = cadMatch(tt); if (cb) S.cadOk++;
    const pts = Math.round(base * mult() * (cb ? 1.5 : 1)); S.pts += pts;
    S.en = Math.min(1, S.en + (q ? .01 : .025));
    judge(['PERFEKT!', 'GUT', 'OK'][q] + (cb ? ' ⚙️' : ''), ['#ffd23f', '#4fd18b', '#9fb3c8'][q]);
    pluck(chord[lane] * (q ? 1 : 2), q ? .16 : .24); ctl.buzz(q ? 6 : 14);
    if (!q) S.spark.push({ lane, t: .35 });
    if (S.combo && S.combo % 25 === 0) { fx.big(`🔥 ${S.combo} Combo!`, '#ff6a3d', 900); fx.burst(50, 70, 14, ['★', '✦', '♪'], LANE_C[lane]); }
    if (!S.fever && S.combo >= 40) { S.fever = true; host.classList.add('fever'); fx.flash('rgba(255,106,61,.4)', 220); fx.big('🔥 RAUSCH! ×2', '#ff6a3d', 1200); }
    fx.combo(S.combo, mult());
  };
  S.spark = [];
  const ctl = controls(host, { opts, keys: { ArrowLeft: () => hitLane(0), a: () => hitLane(0), A: () => hitLane(0), ArrowDown: () => hitLane(1), s: () => hitLane(1), S: () => hitLane(1), ' ': () => hitLane(1), ArrowRight: () => hitLane(2), d: () => hitLane(2), D: () => hitLane(2) } });
  const laneAt = x => x < W / 3 ? 0 : x > W * 2 / 3 ? 2 : 1;
  const pd = e => { if (e.target.closest('button,.gameover,.grevive')) return; e.preventDefault(); const rc = cv.getBoundingClientRect(); hitLane(laneAt(e.clientX - rc.left)); };
  cv.addEventListener('pointerdown', pd);
  const offLenk = (await import('../util.js')).bus.on('shift', d => hitLane(d > 0 ? 2 : 0)); // Lenkertasten

  // ---- Zeichnen ----
  const LOOK = 1.6; // Sekunden Vorschau
  const proj = (lx, z) => { const hor = H * .22, hit = H * .84, d = 1 + z * 5, y = hor + (hit - hor) / d, half = Math.min(W * .31, H * .3) / d; return { x: W / 2 + lx * half, y, s: 1 / d }; };
  const draw = (tt, dt) => {
    const sec = Math.max(0, Math.min(SECTIONS - 1, Math.floor((tt / END) * SECTIONS))), hue = 230 + sec * 22;
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, `hsl(${hue},55%,${10 + S.pulse * 8}%)`); bg.addColorStop(.3, `hsl(${hue + 30},60%,${18 + S.pulse * 10}%)`); bg.addColorStop(1, '#07080d');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // Sonne am Horizont
    const hor = H * .22; g.save(); g.globalAlpha = .55 + S.pulse * .35; const sg = g.createRadialGradient(W / 2, hor, 4, W / 2, hor, Math.min(W, H) * .35); sg.addColorStop(0, `hsl(${hue + 60},95%,70%)`); sg.addColorStop(1, 'transparent'); g.fillStyle = sg; g.fillRect(0, 0, W, H * .5); g.restore();
    // Berge
    g.fillStyle = `hsl(${hue},40%,8%)`; g.beginPath(); g.moveTo(0, hor); for (let x = 0; x <= W; x += W / 12) g.lineTo(x, hor - 12 - 26 * Math.abs(Math.sin(x * .013 + sec))); g.lineTo(W, hor); g.fill();
    // Straße
    const a = proj(-1.5, 1.2), b = proj(1.5, 1.2), c = proj(1.5, 0), d0 = proj(-1.5, 0);
    g.fillStyle = '#16181f'; g.beginPath(); g.moveTo(a.x, hor); g.lineTo(b.x, hor); g.lineTo(c.x + 40, H); g.lineTo(d0.x - 40, H); g.fill();
    // Spuren-Leuchten beim Tippen
    for (let l = 0; l < 3; l++) { if (S.press[l] <= 0 && !S.fever) continue; const p1 = proj(-1.5 + l, 1.2), p2 = proj(-.5 + l, 1.2), p3 = proj(-.5 + l, -.05), p4 = proj(-1.5 + l, -.05); const gr = g.createLinearGradient(0, hor, 0, H); gr.addColorStop(0, 'transparent'); gr.addColorStop(1, LANE_C[l]); g.globalAlpha = Math.max(S.fever ? .12 : 0, S.press[l] * 2.4); g.fillStyle = gr; g.beginPath(); g.moveTo(p1.x, hor); g.lineTo(p2.x, hor); g.lineTo(p3.x, p3.y); g.lineTo(p4.x, p4.y); g.fill(); g.globalAlpha = 1; }
    // Spurlinien (gestrichelt, laufen im Takt)
    const spb = 60 / bpmAt(Math.max(0, tt));
    for (const lx of [-1.5, -.5, .5, 1.5]) {
      const edge = Math.abs(lx) > 1;
      for (let k = 0; k < 14; k++) { const z1 = ((k * .5 - (tt / spb) % .5 * 1) / 7) * LOOK, z2 = z1 + .05; if (z1 < 0 || z1 > LOOK) continue; const p = proj(lx, z1 / LOOK * 1.2), q2 = proj(lx, z2 / LOOK * 1.2); g.strokeStyle = edge ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.22)'; g.lineWidth = 3 * p.s * 2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q2.x, q2.y); g.stroke(); }
    }
    // Trefferlinie
    const hitY = H * .84;
    for (let l = 0; l < 3; l++) { const p = proj(-1 + l, 0), rr = Math.min(W / 9, 46) * (1 + S.press[l]); g.strokeStyle = LANE_C[l]; g.lineWidth = 4; g.globalAlpha = .9; g.beginPath(); g.arc(p.x, hitY, rr, 0, 7); g.stroke(); g.globalAlpha = .18 + S.press[l] * 3; g.fillStyle = LANE_C[l]; g.fill(); g.globalAlpha = 1; g.font = `${rr * .8}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(LANE_I[l], p.x, hitY + 1); }
    // Noten
    for (let i = S.ni; i < notes.length; i++) {
      const n = notes[i], z = (n.t - tt) / LOOK; if (z > 1.2) break; if (n.done || z < -.08) continue;
      const p = proj(-1 + n.lane, Math.max(0, z)), rr = Math.min(W / 9, 46) * .78 * p.s * (1 + .08 * S.pulse);
      const y = z < 0 ? hitY - z * LOOK * 400 : p.y;
      g.shadowColor = LANE_C[n.lane]; g.shadowBlur = 18 * p.s; g.fillStyle = LANE_C[n.lane]; g.beginPath(); g.arc(p.x, y, rr, 0, 7); g.fill(); g.shadowBlur = 0;
      g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(p.x - rr * .2, y - rr * .25, rr * .35, 0, 7); g.fill();
      if (n.chord) { const o = proj(1 - n.lane, Math.max(0, z)); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3 * p.s * 2; g.beginPath(); g.moveTo(p.x, y); g.lineTo(o.x, y); g.stroke(); }
    }
    // Funken bei Perfekt
    for (const s of S.spark) { const p = proj(-1 + s.lane, 0), k = 1 - s.t / .35; g.strokeStyle = LANE_C[s.lane]; g.globalAlpha = 1 - k; g.lineWidth = 3; g.beginPath(); g.arc(p.x, hitY, Math.min(W / 9, 46) * (1 + k * 1.2), 0, 7); g.stroke(); g.globalAlpha = 1; }
    // Bewertung
    if (S.judge && S.judgeT > 0) { g.globalAlpha = Math.min(1, S.judgeT * 3); g.fillStyle = S.judge.col; g.font = `900 ${Math.round(Math.min(W, 700) / 13 * (1 + (S.judgeT - .4) * .6))}px system-ui`; g.textAlign = 'center'; g.fillText(S.judge.txt, W / 2, H * .62); g.globalAlpha = 1; }
    // Radfahrer tritt im Takt
    const bob = Math.sin(tt / spb * Math.PI) * 4; g.font = `${Math.min(W / 10, 54)}px system-ui`; g.textAlign = 'center'; g.fillText('🚴', W / 2, H * .97 + bob - 8);
    // Vorzähler
    if (tt < 0) { const k = Math.ceil(-tt / spb0); g.fillStyle = '#fff'; g.font = `900 ${Math.min(W, H) / 5}px system-ui`; g.fillText(k > LEAD - 1 ? '' : k > 0 ? k : 'LOS!', W / 2, H * .45); }
    // Fortschritt
    g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(0, H - 4, W, 4); g.fillStyle = `hsl(${hue + 60},90%,60%)`; g.fillRect(0, H - 4, W * Math.max(0, Math.min(1, tt / END)), 4);
  };

  // ---- Ablauf ----
  let raf = 0, lastF = performance.now();
  const finish = (won, quit) => { if (S.done) return; S.done = true; S.over = true; cancelAnimationFrame(raf); host.classList.remove('fever'); cleanup(); const acc = total ? S.hits / total : 0;
    onEnd({ kind: 'beat', quit, won, dist: 0, coins: S.coins, combo: S.maxCombo, score: S.pts + (won ? Math.round(acc * 2000) : 0), acc: Math.round(acc * 100), perfect: S.perf, cad: S.cadOk }); };
  const cleanup = () => { ctl.off(); offLenk(); removeEventListener('resize', resize); removeEventListener('visibilitychange', vis); cv.removeEventListener('pointerdown', pd); setTimeout(() => { try { ac.close(); } catch (e) { } }, 600); };
  const vis = () => { if (document.hidden) ac.suspend?.(); else if (!S.over) ac.resume?.(); };
  addEventListener('visibilitychange', vis);
  const frame = n => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (n - lastF) / 1000); lastF = n; if (document.hidden) return;
    schedule(); const tt = now();
    // Schlag-Puls und Abschnittswechsel
    const bi = beats.findIndex((b, i) => b.t <= tt && (beats[i + 1]?.t ?? 1e9) > tt);
    if (bi >= 0 && bi !== S.lastBeat) { S.lastBeat = bi; S.pulse = beats[bi].q === 0 ? 1 : .55; const sc = beats[bi].s; if (sc !== S.sec) { S.sec = sc; $('#gBpm').textContent = beats[bi].bpm; if (sc > 0) { fx.big(`⏩ ${beats[bi].bpm} BPM`, '#3fa7f5', 1100); S.pts += 200 * sc; fx.pop('+' + 200 * sc, 50, 30, '#3fa7f5', 22); ctl.buzz(20); } } }
    S.pulse = Math.max(0, S.pulse - dt * 3.2);
    for (let l = 0; l < 3; l++) S.press[l] = Math.max(0, S.press[l] - dt);
    S.judgeT -= dt; S.spark = S.spark.filter(s => (s.t -= dt) > 0);
    if (!S.over) {
      // Verpasste Noten
      while (S.ni < notes.length && (notes[S.ni].done || notes[S.ni].t < tt - .16)) {
        const nn = notes[S.ni++]; if (nn.done) continue;
        S.miss++; S.combo = 0; S.en -= .06 * D.n; judge('DANEBEN', '#ef4458'); ctl.buzz(30); fx.combo(0, 1);
        if (S.fever) { S.fever = false; host.classList.remove('fever'); }
      }
      $('#gPts').textContent = S.pts; $('#gCombo').textContent = S.combo; $('#gEn').style.width = Math.max(0, S.en * 100) + '%';
      const tr = trainerOn(); $('#gCadBox').hidden = !tr; if (tr) { $('#gCad').textContent = Math.round(live.cadence); $('#gCadBox').classList.toggle('ok', cadMatch(tt)); }
      if (S.en <= 0) { S.over = true; fx.flash('rgba(239,68,88,.5)', 260); fx.shake(host, 1.2); msg('💥 Aus dem Takt gekommen!', 2500); ctl.buzz([60, 40, 120]); master.gain.setTargetAtTime(0, ac.currentTime, .3); setTimeout(() => finish(false), 1500); }
      else if (tt > END + .3) { S.over = true; fx.confetti(); const acc = Math.round(S.hits / total * 100); msg(`🏁 Geschafft! ${acc} % getroffen`, 3000); fx.big(S.miss === 0 ? '💎 FEHLERFREI!' : '🏁 GESCHAFFT!', '#ffd23f', 1500); ctl.buzz([40, 40, 40]); setTimeout(() => finish(true), 1800); }
    }
    draw(tt, dt);
  };
  host.querySelector('[data-quit]').onclick = () => { if (!S.over) finish(false, true); };
  msg(trainerOn() ? 'Im Takt tippen – und im Takt treten für Bonus ⚙️' : 'Tippe auf die Spur, wenn die Kugel den Ring trifft', 2600);
  try { await ac.resume(); } catch (e) { }
  raf = requestAnimationFrame(frame);
  return { stop: () => { if (!S.done) { S.done = true; S.over = true; cancelAnimationFrame(raf); host.classList.remove('fever'); cleanup(); } } };
}
