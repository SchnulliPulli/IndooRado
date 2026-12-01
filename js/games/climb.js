// Gipfelstürmer: bergauf, so weit es geht. Gas geben (rechts halten oder Watt am Trainer), bremsen (links halten),
// Gewicht verlagern (Handy neigen oder Knöpfe): Zu viel Druck am steilen Hang hebt das Vorderrad bis zum Überschlag,
// bergab kippt man ohne Zurücklehnen über den Lenker. Trinkflaschen füllen die Energie auf, Münzen geben Punkte.
import * as THREE from 'three';
import { World } from '../world.js';
import { buildPath, prepare } from '../routes.js';
import { profile, live } from '../state.js';
import { controls, DIFF } from './ctl.js';
import { fxLayer } from './fx.js';

const rnd0 = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
export async function playClimb(host, onEnd, opts = {}) {
  const D = DIFF[opts.diff] || DIFF.normal, r = rnd0(opts.seed || (Date.now() % 100000) + 11), len = 6000, START = 15;
  // Steigung: wird stetig steiler, mit Buckeln, kurzen Abfahrten und Rampen
  const ph = [r() * 6, r() * 6, r() * 6];
  const grade = d => d < 60 ? 2 : Math.max(-14, Math.min(32, (3 + d / 140) * D.n + 9 * Math.sin(d / 45 + ph[0]) + 5 * Math.sin(d / 17 + ph[1]) - 8 * Math.max(0, Math.sin(d / 230 + ph[2]) - .6) * 5));
  const E = [0]; for (let d = 1; d <= len + 10; d++) E.push(E[d - 1] + grade(d) / 100);
  const P = buildPath({ len, heading: d => .2 + .15 * Math.sin(d / 400), ele: d => 400 + E[Math.max(0, Math.min(E.length - 1, Math.round(d)))], lat0: 46.6, lon0: 10.4 });
  const R = prepare({ id: 'g-climb', name: 'Gipfelstürmer', theme: opts.theme || 'alpine', surface: 'gravel', width: 2.8, loop: false, pts: P.pts, climbNames: [], towns: [] });
  host.innerHTML = `<canvas class="gcv"></canvas>
    <div class="ghud"><div class="gscore"><b class="num" id="gPts">0</b><small>Punkte</small></div><div><b class="num" id="gDist">0</b><small>m</small></div><div><b class="num" id="gHm">0</b><small>Hm</small></div><div><b class="num" id="gCoins">0</b><small>🪙</small></div><div><b class="num" id="gGr">0</b><small>%</small></div><div class="gpw" hidden><b class="num" id="gPw">0</b><small>W</small></div></div>
    <div class="genergy"><i id="gEn"></i><small>⚡ Energie</small></div>
    <div class="gbal"><i id="gBal"></i><small>Balance</small></div>
    <div class="gmsg" id="gMsg"></div>
    <div class="gpedals"><button data-p="brake" aria-label="Bremse">BREMSE</button><div class="glean"><button data-l="-1" aria-label="Zurücklehnen">↶</button><button data-l="1" aria-label="Nach vorn">↷</button></div><button data-p="gas" aria-label="Gas">GAS</button></div>
    <button class="btn sm gquit" data-quit>✕</button>`;
  const cv = host.querySelector('canvas'), $ = s => host.querySelector(s);
  const world = new World(cv, R, { ...profile, quality: profile.quality === 'low' ? 'low' : 'medium', living: true }); const fx = fxLayer(host);
  world.resize(); world.setEnv({ time: opts.time && opts.time !== 'auto' ? opts.time : 'day', weather: opts.weather || 'clear' }); world.view = opts.cam === 'behind' ? 1 : 2; world.showNames = false; world.setRiders?.([]);
  world.preload(0);
  const sc = world.scene, place = (m, d, lat) => world.place(m, d, lat);
  // Flaschen und Münzen
  const botG = new THREE.CylinderGeometry(.18, .2, .62, 12), botM = new THREE.MeshStandardMaterial({ color: '#3fa7f5', emissive: '#103a5a', roughness: .3 });
  const coinG = new THREE.CylinderGeometry(.38, .38, .08, 16).rotateX(Math.PI / 2), coinM = new THREE.MeshStandardMaterial({ color: '#f2c230', metalness: .8, roughness: .25, emissive: '#6b4a00' });
  const items = [];
  for (let d = 180; d < len; d += 170 + r() * 160 / D.n) items.push({ d, kind: 'bottle' });
  for (let d = 40; d < len; d += 22 + r() * 30) for (let k = 0; k < 4; k++) items.push({ d: d + k * 2.2, kind: 'coin' });
  for (const it of items) { it.m = new THREE.Mesh(it.kind === 'bottle' ? botG : coinG, it.kind === 'bottle' ? botM : coinM); it.m.visible = false; sc.add(it.m); }
  // Fahnen alle 500 m
  for (let d = 500; d < len; d += 500) { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#ff6a3d'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#fff'; x.font = '700 60px Barlow, sans-serif'; x.textAlign = 'center'; x.fillText(d + ' m', 128, 70); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.8, .7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide })); place(f, d, -2.4); f.position.y += 2.4; f.rotation.y += Math.PI / 2; sc.add(f); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.8), new THREE.MeshLambertMaterial({ color: '#ddd' })); place(pole, d, -2.4); pole.position.y += 1.4; sc.add(pole); }

  const S = { started: false, pts: 0, wh: 0, d: START, v: 0, w: 0, en: 100, coins: 0, crank: 0, over: false, gas: 0, brake: 0, lean: 0, stall: 0, best: 0 };
  const msg = (t, ms = 1200) => { const m = $('#gMsg'); m.textContent = t; m.classList.add('on'); clearTimeout(msg.t); msg.t = setTimeout(() => m.classList.remove('on'), ms); };
  const keyLean = { v: 0 };
  const ctl = controls(host, { opts, keys: {} });
  const kd = e => { if (e.repeat) return; if (e.key === 'ArrowUp' || e.key === ' ' || e.key === 'w') S.gas = 1; else if (e.key === 'ArrowDown' || e.key === 's') S.brake = 1; else if (e.key === 'ArrowLeft' || e.key === 'a') keyLean.v = -1; else if (e.key === 'ArrowRight' || e.key === 'd') keyLean.v = 1; else return; e.preventDefault(); };
  const ku = e => { if (['ArrowUp', ' ', 'w'].includes(e.key)) S.gas = 0; else if (['ArrowDown', 's'].includes(e.key)) S.brake = 0; else if (['ArrowLeft', 'a', 'ArrowRight', 'd'].includes(e.key)) keyLean.v = 0; };
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  // Pedale und Lehnknöpfe: gedrückt halten (Mehrfachberührung)
  const held = new Map();
  const ped = host.querySelector('.gpedals');
  ped.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); b.setPointerCapture?.(e.pointerId); held.set(e.pointerId, b); b.classList.add('on'); sync(); ctl.buzz(8); });
  const rel = e => { const b = held.get(e.pointerId); if (b) { b.classList.remove('on'); held.delete(e.pointerId); sync(); } };
  for (const ev of ['pointerup', 'pointercancel']) ped.addEventListener(ev, rel);
  const sync = () => { const bs = [...held.values()]; S.gas = bs.some(b => b.dataset.p === 'gas') ? 1 : 0; S.brake = bs.some(b => b.dataset.p === 'brake') ? 1 : 0; const l = bs.find(b => b.dataset.l); keyLean.v = l ? +l.dataset.l : 0; };
  const trainerOn = () => opts.speed !== 'auto' && live.fresh && live.power > 0;
  let raf = 0, last = performance.now();
  const crash = why => { if (S.over) return; S.over = true; world.shake = 1.3; fx.flash('rgba(239,68,88,.55)', 260); fx.shake(host, 1.4); fx.big('💥', '#fff', 900); ctl.buzz([80, 40, 160]); ctl.beep(130, 320, .08, 'sawtooth'); msg('💥 ' + why, 2600); setTimeout(() => finish(false), 1500); };
  const dist = () => Math.round(S.d - START), hm = () => Math.max(0, Math.round(R.eleAt(S.d) - R.eleAt(START)));
  const finish = (won, quit) => { cancelAnimationFrame(raf); cleanup(); onEnd({ kind: 'climb', quit, won, dist: dist(), hm: hm(), coins: S.coins, score: dist() + hm() * 3 + S.coins * 10 + S.pts + (won ? 1000 : 0) }); };
  const cleanup = () => { ctl.off(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); try { world.dispose(); } catch (e) { } };
  const frame = now => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (document.hidden) return;
    const g = R.gradeAt(S.d);
    if (!S.over && S.started) {
      const tr = trainerOn(), drive = S.en > 0 ? (tr ? Math.min(1.6, live.power / 220) : S.gas) : 0;
      // Gewicht: Neigen (zur Fahrtrichtung = nach vorn) oder Knöpfe/Pfeiltasten
      S.lean = keyLean.v || (ctl.tiltOn() ? ctl.tilt() : 0);
      const acc = drive * (tr ? 1 : 1) * 4.2 / Math.max(1, S.v * .35) - 9.81 * Math.sin(Math.atan(g / 100)) * .62 - .018 * S.v * S.v - S.brake * 5 * Math.sign(S.v) - .15;
      S.v = Math.max(-3, S.v + acc * dt); if (S.brake && Math.abs(S.v) < .3) S.v = 0;
      S.d = Math.max(START, S.d + S.v * dt);
      S.en = Math.max(0, S.en - dt * (1.2 + drive * 4.5 * D.v));
      S.crank += Math.max(0, S.v) / 2.1 * Math.PI * 2 * dt * (drive ? 1 : .2);
      // Balance: Vorderrad hebt sich bei Druck am steilen Hang, bergab kippt das Rad nach vorn
      const target = drive * (.25 + Math.max(0, g) * .03) + g * .018 - S.lean * .75 + (S.brake ? -.25 : 0);
      S.w += (target - S.w) * Math.min(1, dt * 1.6) + (Math.random() - .5) * dt * .3;
      if (S.w > 1) crash('Überschlag! Nach vorn lehnen!');
      else if (S.w < -.85) crash('Über den Lenker! Zurücklehnen!');
      // Sammeln
      for (const it of items) { if (it.got) continue; const gap = it.d - S.d; it.m.visible = gap > -3 && gap < 90; if (!it.m.visible) continue; place(it.m, it.d, 0); it.m.position.y += it.kind === 'bottle' ? 1.1 : 1.3 + Math.sin(now / 220 + it.d) * .1; it.m.rotation.y = now / 400;
        if (Math.abs(gap) < 1.1) { it.got = true; it.m.visible = false; if (it.kind === 'bottle') { S.en = Math.min(100, S.en + 38); ctl.beep(700, 90); ctl.buzz(20); fx.burst(50, 55, 12, ['💧', '✦'], '#3fa7f5'); fx.pop('+Energie', 50, 45, '#3fa7f5', 24); } else { S.coins++; fx.pop('+10', 52, 50, '#ffd23f', 20); ctl.beep(1250, 40, .04); } } }
      // Stillstand ohne Energie = Ende
      if (S.en <= 0 && Math.abs(S.v) < .4) { S.stall += dt; if (S.stall > 2.2) { S.over = true; msg('🪫 Keine Energie mehr', 2500); setTimeout(() => finish(false), 1300); } } else S.stall = 0;
      // Wheelie-Bonus: Vorderrad oben halten, ohne zu kippen
      if (S.w > .5 && S.w < .98 && S.v > 1) { S.wh += dt; if (S.wh > 1) { S.pts += Math.round(dt * 40); if ((S.whT = (S.whT || 0) + dt) > .5) { S.whT = 0; fx.pop('Wheelie! +' + Math.round(S.wh * 10), 50, 35, '#ff6a3d', 22); } } } else if (S.wh > 1.5) { const b = Math.round(S.wh * 15); S.pts += b; fx.big(`🤸 Wheelie ${S.wh.toFixed(1)} s · +${b}`, '#ff6a3d', 1200); S.wh = 0; } else S.wh = 0;
      if (dist() > S.best + 250) { S.best = dist(); if (S.best >= 250) { ctl.buzz(15); S.pts += 50; fx.big(`🚩 ${S.best} m`, '#ffd23f'); } }
      if (S.d > len - 30) { S.over = true; ctl.buzz([40, 40, 40]); fx.confetti(); msg('🏔️ Gipfel erreicht! +1000', 3000); setTimeout(() => finish(true), 1600); }
      $('#gPts').textContent = dist() + hm() * 3 + S.coins * 10 + S.pts; fx.speed(S.v / 12); $('#gDist').textContent = dist(); $('#gHm').textContent = hm(); $('#gCoins').textContent = S.coins; $('#gGr').textContent = Math.round(g);
      $('#gEn').style.width = S.en + '%'; $('#gEn').classList.toggle('low', S.en < 25);
      const b = $('#gBal'); b.style.left = (50 + Math.max(-1, Math.min(1, S.w)) * 46) + '%'; b.classList.toggle('warn', S.w > .7 || S.w < -.6);
      const pw = $('.gpw'); pw.hidden = !tr; if (tr) $('#gPw').textContent = Math.round(live.power);
    } else S.v *= Math.pow(.15, dt);
    world.update({ dist: S.d, lat: 0, v: Math.abs(S.v), crank: S.crank, npcs: [], pitch: Math.max(-.6, Math.min(1.1, S.w)) * .55 }, dt);
  };
  setTimeout(() => fx.countdown(() => { S.started = true; ctl.recenter(); }, (f, ms) => ctl.beep(f, ms)), 400);
  msg(ctl.tiltOn() ? 'GAS halten · Handy neigen = Gewicht verlagern' : 'GAS halten · ↶ ↷ Gewicht verlagern', 3000);
  host.querySelector('[data-quit]').onclick = () => { if (!S.over) { S.over = true; finish(false, true); } };
  raf = requestAnimationFrame(frame);
  return { stop: () => { if (!S.over) { S.over = true; cancelAnimationFrame(raf); cleanup(); } } };
}
