// Sprint-Duell: 250 m gegen einen Rivalen. Startampel abwarten (Frühstart kostet Zeit), dann so schnell wie möglich
// auf den Bildschirm tippen (oder mit dem Trainer sprinten). Kurz vor dem Ziel: Windschatten-Bonus hinter dem Rivalen.
import { World } from '../world.js';
import { buildPath, prepare } from '../routes.js';
import { profile, live } from '../state.js';
import { controls, DIFF } from './ctl.js';
import { fxLayer } from './fx.js';

const RIVALS = [
  { name: 'Blitz-Bruno', jersey: '#e8392f', bikeColor: '#1a1a1a', helmet: '#ffffff', skin: '#e0b48f' },
  { name: 'Turbo-Tina', jersey: '#2f6fd6', bikeColor: '#f2c230', helmet: '#2f6fd6', skin: '#8d5a3b' },
  { name: 'Kurbel-Karl', jersey: '#2fa866', bikeColor: '#ffffff', helmet: '#111111', skin: '#f1c9a5' },
  { name: 'Rakete-Rita', jersey: '#b06cf0', bikeColor: '#ff6a3d', helmet: '#ffffff', skin: '#c68b5e' },
];
export async function playDuel(host, onEnd, opts = {}) {
  const D = DIFF[opts.diff] || DIFF.normal, LEN = +opts.len || 250, START = 20;
  const P = buildPath({ len: LEN + 400, heading: () => .4, ele: d => 50 + .6 * Math.sin(d / 90), lat0: 48.14, lon0: 11.58 });
  const R = prepare({ id: 'g-duel', name: 'Sprint-Duell', theme: opts.theme || 'meadow', surface: 'asphalt', width: 4.2, loop: false, pts: P.pts, climbNames: [], towns: [[0, LEN + 380, 'Zielstadt']] });
  const rv = RIVALS[(Math.random() * RIVALS.length) | 0];
  host.innerHTML = `<canvas class="gcv"></canvas>
    <div class="ghud"><div><b class="num" id="gDist">${LEN}</b><small>m bis Ziel</small></div><div><b class="num" id="gT">0.00</b><small>s</small></div><div><b class="num" id="gV">0</b><small>km/h</small></div><div class="gpw" hidden><b class="num" id="gPw">0</b><small>W</small></div></div>
    <div class="glights" id="gLights"><i></i><i></i><i></i></div>
    <div class="gduelbar"><span>Du</span><div><i id="gMe"></i><i id="gRv" class="rv"></i></div><span>${rv.name}</span></div>
    <div class="gmsg" id="gMsg"></div>
    <div class="gtaphint" id="gTap">TIPPEN! TIPPEN! TIPPEN!</div>
    <button class="btn sm gquit" data-quit>✕</button>`;
  const cv = host.querySelector('canvas'), $ = s => host.querySelector(s);
  const world = new World(cv, R, { ...profile, quality: profile.quality === 'low' ? 'low' : 'medium', living: true }); const fx = fxLayer(host);
  world.resize(); world.setEnv({ time: opts.time && opts.time !== 'auto' ? opts.time : 'day', weather: opts.weather || 'clear' }); world.view = opts.cam === 'side' ? 2 : 1; world.showNames = true; world.setRiders([rv]);
  world.preload(0);
  const S = { d: START, v: 0, t: 0, phase: 'ready', go: 0, taps: [], pen: 0, crank: 0, over: false, rd: START, rvv: 0, rcrank: 0, react: .22 + Math.random() * .25 / D.v, top: (15.2 + Math.random() * .8) * D.v };
  const msg = (t, ms = 1200) => { const m = $('#gMsg'); m.textContent = t; m.classList.add('on'); clearTimeout(msg.t); msg.t = setTimeout(() => m.classList.remove('on'), ms); };
  const tap = () => {
    if (S.over) return;
    if (S.phase === 'ready') { S.pen += .5; ctl.buzz(120); fx.flash('rgba(239,68,88,.4)'); fx.shake(host, .8); ctl.beep(160, 200, .07, 'sawtooth'); msg('Frühstart! +0,5 s', 900); return; }
    if (S.react0 == null) { S.react0 = S.t; if (S.t < .35) { S.v += 2.5; S.bonus = 150; fx.big(`⚡ Blitzstart! ${S.t.toFixed(2).replace('.', ',')} s`, '#ffd23f', 1200); ctl.beep(1400, 90); } else fx.pop(`Reaktion ${S.t.toFixed(2).replace('.', ',')} s`, 50, 30, '#fff', 20); }
    S.taps.push(performance.now()); ctl.buzz(6); if (S.taps.length % 3 === 0) fx.pop('⚡', 30 + Math.random() * 40, 55 + Math.random() * 20, '#ffd23f', 22);
  };
  const ctl = controls(host, { opts, keys: { ' ': tap, ArrowUp: tap, Enter: tap, ArrowLeft: tap, ArrowRight: tap } });
  host.addEventListener('pointerdown', e => { if (!e.target.closest('button')) tap(); }); // jede Berührung zählt (auch mehrere Finger)
  const trainerOn = () => opts.speed !== 'auto' && live.fresh && live.power > 0;
  let raf = 0, last = performance.now(), t0 = performance.now();
  const lights = [...host.querySelectorAll('#gLights i')];
  const finish = (won, quit) => { cancelAnimationFrame(raf); cleanup(); const time = +(S.t + S.pen).toFixed(2); onEnd({ kind: 'duel', quit, won, sec: time, dist: Math.round(S.d - START), coins: 0, rival: rv.name, score: (won ? Math.max(100, Math.round(2000 - time * 50)) : Math.round((S.d - START) * 2)) + (S.bonus || 0), react: S.react0 }); };
  const cleanup = () => { ctl.off(); try { world.dispose(); } catch (e) { } };
  const frame = now => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (document.hidden) return;
    const el = (now - t0) / 1000;
    if (S.phase === 'ready') { const k = Math.floor(el / .9); lights.forEach((l, i) => l.className = i < k ? 'red' : ''); if (k >= 3 && el > 2.7 + (S.go ||= Math.random() * 1.2)) { S.phase = 'race'; lights.forEach(l => l.className = 'green'); fx.big('LOS!', '#4fd18b', 900); fx.flash('rgba(79,209,139,.3)'); ctl.beep(1000, 250, .08); ctl.buzz(40); setTimeout(() => $('#gLights').classList.add('off'), 900); } else if (k < 3 && el % .9 < dt) ctl.beep(500, 120, .06); }
    if (S.phase === 'race' && !S.over) {
      S.t += dt;
      const tr = trainerOn(), cut = now - 1000; S.taps = S.taps.filter(x => x > cut);
      const rate = S.taps.length, draft = S.rd - S.d > 1 && S.rd - S.d < 6 ? 1.08 : 1;
      const target = (tr ? Math.min(19.5, 3 + live.power / 55) : Math.min(19, 2 + rate * 1.45)) * draft;
      S.v += (target - S.v) * Math.min(1, dt * (target > S.v ? 1.3 : .8));
      S.d += S.v * dt; S.crank += (tr && live.cadence ? live.cadence : 60 + rate * 9) / 60 * Math.PI * 2 * dt;
      // Rivale: reagiert, beschleunigt, im Finale etwas müde oder mit Endspurt
      if (S.t > S.react) { const fin = (S.rd - START) / LEN, tgt = S.top * (fin > .75 ? (Math.random() < .5 ? .96 : 1.03) : 1); S.rvv += (tgt - S.rvv) * Math.min(1, dt * 1.1); }
      S.rd += S.rvv * dt; S.rcrank += S.rvv / 2.1 * Math.PI * 2 * dt;
      const lead = Math.sign(S.d - S.rd); if (S.t > 1 && lead && lead !== S.lead) { if (S.lead != null) { if (lead > 0) { fx.big('💨 Vorbei!', '#4fd18b', 900); ctl.beep(1100, 80); ctl.buzz(20); } else { msg(`${rv.name} zieht vorbei!`, 900); ctl.beep(300, 120, .05, 'sawtooth'); } } S.lead = lead; }
      if (draft > 1 && !S.drafting) { S.drafting = true; fx.pop('🌀 Windschatten', 50, 40, '#3fa7f5', 22); } else if (draft === 1) S.drafting = false;
      if (!tr && S.t > 3 && LEN - (S.d - START) < 60 && !S.finalCall) { S.finalCall = true; fx.big('🔥 ENDSPURT!', '#ff6a3d', 1000); $('#gTap').classList.add('on'); setTimeout(() => $('#gTap')?.classList.remove('on'), 1500); }
      $('#gTap').classList.toggle('on', !tr && (S.t < 3 || (S.finalCall && LEN - (S.d - START) < 60))); fx.speed(S.v / 17);
      const left = Math.max(0, LEN - (S.d - START));
      $('#gDist').textContent = Math.ceil(left); $('#gT').textContent = (S.t + S.pen).toFixed(2); $('#gV').textContent = Math.round(S.v * 3.6);
      $('#gMe').style.left = Math.min(100, (S.d - START) / LEN * 100) + '%'; $('#gRv').style.left = Math.min(100, (S.rd - START) / LEN * 100) + '%';
      const pw = $('.gpw'); pw.hidden = !tr; if (tr) $('#gPw').textContent = Math.round(live.power);
      const meIn = S.d - START >= LEN, rvIn = S.rd - START >= LEN;
      if (meIn || rvIn) {
        S.over = true;
        // Zielfoto: wer zuerst über der Linie ist (Strafzeit eingerechnet)
        const myT = meIn ? S.t + S.pen : Infinity, rvT = rvIn ? S.t : Infinity, won = myT < rvT || (meIn && rvIn && S.d - S.rd > S.pen * S.v);
        ctl.buzz(won ? [40, 40, 40] : 200); ctl.beep(won ? 1200 : 220, 300);
        msg(won ? '🏆 Gewonnen!' : `😤 ${rv.name} war schneller`, 2500); if (won) { fx.confetti(); fx.big('🏆 SIEG!', '#ffd23f', 1500); } else fx.big('📸 Zielfoto …', '#fff', 1200); setTimeout(() => finish(won), 1600);
      }
    } else if (S.over) { S.v *= Math.pow(.4, dt); S.rvv *= Math.pow(.4, dt); S.d += S.v * dt; S.rd += S.rvv * dt; }
    world.update({ dist: S.d, lat: -1, v: S.v, crank: S.crank, npcs: [{ d: S.rd, lat: 1, v: S.rvv, crank: S.rcrank }] }, dt);
  };
  msg('Warte auf Grün …', 2200);
  host.querySelector('[data-quit]').onclick = () => { if (!S.over) { S.over = true; finish(false, true); } };
  raf = requestAnimationFrame(frame);
  return { stop: () => { if (!S.over) { S.over = true; cancelAnimationFrame(raf); cleanup(); } } };
}
