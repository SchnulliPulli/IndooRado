// Stadt-Labyrinth: finde mit dem Rad den Ausgang aus einer verwinkelten Altstadt. Straßen, Kreuzungen, Sackgassen
// (dort umdrehen), Häuserblocks mit Fenstern, Laternen, geparkte Autos, Bäume, Münzen in Sackgassen als Trost.
// Steuerung: ← / → an der nächsten Kreuzung abbiegen (vorab merken), ↓ wenden, ↑ weiterfahren. Ein Kompass zeigt
// grob zum Ausgang (abschaltbar = schwerer). Tempo wie bei den anderen Spielen: Trainer-Leistung oder automatisch.
import * as THREE from 'three';
import { World, colored, merge } from '../world.js';
import { buildPath, prepare } from '../routes.js';
import { vehicleGeos } from '../vehicles.js';
import { profile, live } from '../state.js';
import { bus } from '../util.js';
import { controls } from './ctl.js';
import { fxLayer } from './fx.js';

const T = 16; // Kachelgröße in Metern (Straße bzw. Häuserblock)
function genMaze(n, seed) {
  let s = seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const W = 2 * n + 1, g = Array.from({ length: W }, () => new Array(W).fill(1)); // 1 = Haus, 0 = Straße
  const st = [[1, 1]]; g[1][1] = 0;
  while (st.length) {
    const [x, y] = st[st.length - 1], nb = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([a, b]) => a > 0 && b > 0 && a < W - 1 && b < W - 1 && g[b][a] === 1);
    if (!nb.length) { st.pop(); continue; }
    const [a, b, dx, dy] = nb[(r() * nb.length) | 0]; g[y + dy / 2][x + dx / 2] = 0; g[b][a] = 0; st.push([a, b]);
  }
  // ein paar zusätzliche Durchgänge: mehrere Wege, echte Kreuzungen
  for (let k = 0; k < n * 1.6; k++) { const x = 1 + ((r() * (W - 2)) | 0), y = 1 + ((r() * (W - 2)) | 0); if (g[y][x] === 1 && ((x % 2 === 1 && y % 2 === 0) || (x % 2 === 0 && y % 2 === 1))) g[y][x] = 0; }
  // Ausgang: am Rand gegenüber dem Start
  const ex = W - 2, ey = W - 2 - 2 * ((r() * (n / 2)) | 0); g[ey][W - 1] = 0;
  return { g, W, start: [1 + 2 * ((n / 2) | 0), 1 + 2 * ((n / 2) | 0)], exit: [W - 1, ey], r };
}

export async function playMaze(host, onEnd, opts = {}) {
  const n = { easy: 7, normal: 9, hard: 12 }[opts.diff] || 9, compass = opts.compass !== false;
  const M = genMaze(n, opts.seed || (Date.now() % 100000) + 3), { g, W } = M, size = W * T, ox = -size / 2, oz = -size / 2;
  // Mini-Strecke nur für Himmel, Licht und Avatar der 3D-Welt (liegt weit weg, wird nicht befahren)
  const P = buildPath({ len: 400, heading: d => d / 60, ele: () => 0, lat0: 48.1, lon0: 11.6 });
  const R = prepare({ id: 'g-maze', name: 'Labyrinth', theme: 'meadow', loop: false, pts: P.pts, climbNames: [], towns: [] });
  host.innerHTML = `<canvas class="gcv"></canvas>
    <div class="ghud"><div><b class="num" id="gTime">0:00</b><small>Zeit</small></div><div><b class="num" id="gCoins">0</b><small>🪙</small></div><div><b class="num" id="gV">0</b><small>km/h</small></div><div class="gpw" hidden><b class="num" id="gPw">0</b><small>W</small></div></div>
    <div class="gcompass" id="gComp" ${compass ? '' : 'hidden'}><i>➤</i><small>Ausgang</small></div>
    <div class="gmsg" id="gMsg"></div><div class="gturn" id="gTurn" hidden></div>
    <div class="gpad${opts.pad === false ? ' hide' : ''}"><button data-a="l" aria-label="Links">◀</button><button data-a="u" aria-label="Wenden">↶</button><button data-a="f" aria-label="Weiter">▲</button><button data-a="r" aria-label="Rechts">▶</button></div>
    <button class="btn sm gquit" data-quit>✕</button>`;
  const cv = host.querySelector('canvas'), $ = s => host.querySelector(s);
  const world = new World(cv, R, { ...profile, quality: profile.quality === 'low' ? 'low' : 'medium', living: false }); const fx = fxLayer(host);
  world.resize(); world.setEnv({ time: opts.time && opts.time !== 'auto' ? opts.time : 'day', weather: opts.weather || 'clear' });
  const sc = world.scene, VC = world.vcMat, X0 = 6000; // Labyrinth weit weg von der Mini-Strecke
  const wx = i => X0 + ox + i * T + T / 2, wz = j => oz + j * T + T / 2;
  // Boden, Straßen, Häuser (zusammengefasst zu wenigen Geometrien)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(size * 4, size * 4).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#7aa35a' })); ground.position.set(X0, -.06, 0); ground.receiveShadow = true; sc.add(ground);
  const roads = [], houses = [], deco = [], rng = M.r;
  const WALL = ['#e8d9c0', '#d9b48a', '#c97a5a', '#e9e2d0', '#b8c4cf', '#d6c29a', '#f0e6d2', '#a9846a'], ROOF = ['#8a3a2b', '#5f5a55', '#6b4a38', '#3f4a5a'];
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = wx(i), z = wz(j);
    if (g[j][i] === 0) {
      roads.push(colored(new THREE.PlaneGeometry(T, T).rotateX(-Math.PI / 2).translate(x, 0, z), '#4a4d52'));
      const conn = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => g[j + b]?.[i + a] === 0).length;
      if (conn >= 3) for (let k = 0; k < 4; k++) roads.push(colored(new THREE.PlaneGeometry(T * .7, .5).rotateX(-Math.PI / 2).translate(x, .01, z - T * .35 + k * 1.2), '#e8e8e0')); // Zebrastreifen an Kreuzungen
      else if (g[j][i - 1] === 0 || g[j][i + 1] === 0) roads.push(colored(new THREE.PlaneGeometry(T * .4, .2).rotateX(-Math.PI / 2).translate(x, .01, z), '#e8e8e0'));
      else roads.push(colored(new THREE.PlaneGeometry(.2, T * .4).rotateX(-Math.PI / 2).translate(x, .01, z), '#e8e8e0'));
    } else if (i > 0 && j > 0 && i < W - 1 && j < W - 1) {
      // Häuserblock: 1–4 Häuser je Kachel mit Fensterreihen und Dach
      const parts = rng() < .3 ? 1 : 2;
      for (let a = 0; a < parts; a++) for (let b = 0; b < parts; b++) {
        const w = T / parts - .6, h = 8 + rng() * 16, hx = x - T / 2 + (a + .5) * T / parts, hz = z - T / 2 + (b + .5) * T / parts, wc = WALL[(rng() * WALL.length) | 0];
        houses.push(colored(new THREE.BoxGeometry(w, h, w).translate(hx, h / 2, hz), wc));
        if (rng() < .6) houses.push(colored(new THREE.ConeGeometry(w * .75, 3, 4).rotateY(Math.PI / 4).translate(hx, h + 1.5, hz), ROOF[(rng() * ROOF.length) | 0]));
        else houses.push(colored(new THREE.BoxGeometry(w + .3, .5, w + .3).translate(hx, h + .25, hz), '#7a7a7a'));
        for (let fy = 2.5; fy < h - 1.5; fy += 3) for (const [fx, fz, rx] of [[0, w / 2 + .02, 0], [0, -w / 2 - .02, 0], [w / 2 + .02, 0, 1], [-w / 2 - .02, 0, 1]]) for (let q = -1; q <= 1; q++) houses.push(colored(new THREE.BoxGeometry(rx ? .05 : 1, 1.4, rx ? 1 : .05).translate(hx + fx + (rx ? 0 : q * w / 3.4), fy, hz + fz + (rx ? q * w / 3.4 : 0)), rng() < .15 ? '#f2d36a' : '#33475a'));
      }
    }
  }
  // Rand: Stadtmauer und Tor am Ausgang
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if ((i === 0 || j === 0 || i === W - 1 || j === W - 1) && g[j][i] === 1) houses.push(colored(new THREE.BoxGeometry(T, 7, T).translate(wx(i), 3.5, wz(j)), '#9a8f7c'), colored(new THREE.BoxGeometry(T, 1, T + .4).translate(wx(i), 7.5, wz(j)), '#8a7f6c'));
  { const [ei, ej] = M.exit, x = wx(ei), z = wz(ej); houses.push(colored(new THREE.BoxGeometry(2.4, 11, T + 2).translate(x, 5.5, z - T / 2 - .5), '#8a7f6c'), colored(new THREE.BoxGeometry(2.4, 11, T + 2).translate(x, 5.5, z + T / 2 + .5), '#8a7f6c'), colored(new THREE.BoxGeometry(2.6, 2.4, T + 5).translate(x, 12, z), '#7a6f5c'));
    roads.push(colored(new THREE.PlaneGeometry(T * 6, T).rotateX(-Math.PI / 2).translate(x + T * 3.5, 0, z), '#4a4d52'));
    const s = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.8), new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 115; const t = c.getContext('2d'); t.fillStyle = '#2fa866'; t.fillRect(0, 0, 512, 115); t.fillStyle = '#fff'; t.font = '700 64px Barlow, sans-serif'; t.textAlign = 'center'; t.textBaseline = 'middle'; t.fillText('AUSGANG →', 256, 60); return new THREE.CanvasTexture(c); })(), side: THREE.DoubleSide })); s.position.set(x - 1.4, 9.6, z); s.rotation.y = -Math.PI / 2; sc.add(s); }
  // Laternen, geparkte Autos, Bäume an Straßenrändern
  const car = vehicleGeos('sedan'), carMats = ['#d8322f', '#2f6fd6', '#f2c230', '#ffffff', '#2fa866', '#3a3a3a'].map(c => new THREE.MeshLambertMaterial({ vertexColors: true, color: c }));
  for (let j = 1; j < W - 1; j++) for (let i = 1; i < W - 1; i++) {
    if (g[j][i] !== 0) continue; const x = wx(i), z = wz(j), horiz = g[j][i - 1] === 0 || g[j][i + 1] === 0;
    if (rng() < .35) deco.push(colored(new THREE.CylinderGeometry(.08, .1, 5, 6).translate(x + (horiz ? 0 : T / 2 - .8), 2.5, z + (horiz ? T / 2 - .8 : 0)), '#2f3338'), colored(new THREE.SphereGeometry(.3, 8, 6).translate(x + (horiz ? 0 : T / 2 - .8), 5.1, z + (horiz ? T / 2 - .8 : 0)), '#fff2c0'));
    if (rng() < .22) { const cg = new THREE.Group(); cg.add(new THREE.Mesh(car.body, carMats[(rng() * 6) | 0]), new THREE.Mesh(car.parts, VC)); cg.position.set(x + (horiz ? (rng() - .5) * 6 : -(T / 2 - 2)), 0, z + (horiz ? -(T / 2 - 2) : (rng() - .5) * 6)); cg.rotation.y = horiz ? Math.PI / 2 : 0; sc.add(cg); }
    if (rng() < .12) deco.push(colored(new THREE.CylinderGeometry(.15, .2, 2.4, 6).translate(x + T / 2 - 1.4, 1.2, z - T / 2 + 1.4), '#6b4a32'), colored(new THREE.SphereGeometry(1.4, 8, 6).translate(x + T / 2 - 1.4, 3.3, z - T / 2 + 1.4), '#4f8a3a'));
  }
  for (const [geo, rec] of [[roads, false], [houses, true], [deco, true]]) if (geo.length) { const m = new THREE.Mesh(merge(geo), VC); m.receiveShadow = true; m.castShadow = rec; sc.add(m); }
  // Münzen in Sackgassen
  const coinG = new THREE.CylinderGeometry(.45, .45, .1, 18).rotateX(Math.PI / 2), coinM = new THREE.MeshStandardMaterial({ color: '#f2c230', metalness: .8, roughness: .25, emissive: '#6b4a00' }), coins = [];
  for (let j = 1; j < W - 1; j += 2) for (let i = 1; i < W - 1; i += 2) { if (g[j][i] !== 0) continue; const c = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => g[j + b][i + a] === 0).length; if (c === 1) { const m = new THREE.Mesh(coinG, coinM); m.position.set(wx(i), 1.2, wz(j)); sc.add(m); coins.push({ m, i, j, got: false }); } }

  // Bewegung: von Kachel zu Kachel, Richtung als (dx, dz)
  const S = { i: M.start[0], j: M.start[1], dir: [1, 0], f: 0, v: 0, t: 0, crank: 0, queued: null, wait: null, coins: 0, over: false, yaw: 0 };
  const open = (i, j) => g[j]?.[i] === 0;
  const nbrs = (i, j) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => open(i + a, j + b));
  { const o = nbrs(S.i, S.j); S.dir = o[0] || [1, 0]; }
  S.yaw = Math.atan2(S.dir[0], -S.dir[1]);
  const left = ([a, b]) => [b, -a], right = ([a, b]) => [-b, a], back = ([a, b]) => [-a, -b], eq = (p, q) => p[0] === q[0] && p[1] === q[1];
  const msg = (t, ms = 1300) => { const m = $('#gMsg'); m.textContent = t; m.classList.add('on'); clearTimeout(msg.t); msg.t = setTimeout(() => m.classList.remove('on'), ms); };
  const act = a => {
    if (S.over) return;
    if (a === 'u') { if (S.f > 0) { S.i += S.dir[0]; S.j += S.dir[1]; S.f = 1 - S.f; } S.dir = back(S.dir); S.wait = null; S.queued = null; msg('↶ Gewendet', 700); return; }
    if (a === 'f') { if (S.wait === 'junction' && open(S.i + S.dir[0], S.j + S.dir[1])) S.wait = null; return; }
    const want = a === 'l' ? 'l' : 'r';
    if (S.wait === 'junction' || S.wait === 'dead') { const nd = want === 'l' ? left(S.dir) : right(S.dir); if (open(S.i + nd[0], S.j + nd[1])) { S.dir = nd; S.wait = null; } else msg('Da geht es nicht weiter', 700); return; }
    S.queued = want; msg(want === 'l' ? '↰ An der nächsten Kreuzung links' : 'An der nächsten Kreuzung rechts ↱', 900);
  };
  const ctl = controls(host, { opts, onSwipe: d => act(d === 'd' ? 'u' : d === 'u' ? 'f' : d), onTap: () => act('f'), keys: { ArrowLeft: () => act('l'), a: () => act('l'), A: () => act('l'), ArrowRight: () => act('r'), d: () => act('r'), D: () => act('r'), ArrowDown: () => act('u'), s: () => act('u'), S: () => act('u'), ArrowUp: () => act('f'), w: () => act('f'), W: () => act('f'), ' ': () => act('f') } });
  let tiltSide = 0; // Neigen: kräftig kippen merkt die Abbiegung vor (oder biegt an der Kreuzung ab)
  host.querySelector('.gpad').onclick = e => { const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a); };


  const offShift = bus.on('shift', d => act(d > 0 ? 'r' : 'l'));
  const trainerOn = () => opts.speed !== 'auto' && live.fresh && live.power > 0;
  // An einer Kachelmitte entscheiden, wie es weitergeht
  const atCenter = () => {
    const opts = nbrs(S.i, S.j).filter(d => !eq(d, back(S.dir)));
    if (S.i === M.exit[0] && S.j === M.exit[1]) { win(); return; }
    for (const c of coins) if (!c.got && c.i === S.i && c.j === S.j) { c.got = true; c.m.visible = false; S.coins++; fx.burst(50, 50, 14, ['🪙', '✦'], '#ffd23f'); fx.pop('+25', 50, 42, '#ffd23f', 28); ctl.beep(1200, 60, .05); msg('🪙 Münze! Aber Sackgasse …', 1200); }
    if (!opts.length) { S.wait = 'dead'; ctl.buzz(60); ctl.beep(220, 150, .06); fx.shake(host, .6); fx.flash('rgba(239,68,88,.25)'); msg('🚧 Sackgasse – ↓ wenden', 2000); return; }
    if (S.queued) { const nd = S.queued === 'l' ? left(S.dir) : right(S.dir); if (opts.some(o => eq(o, nd))) { S.dir = nd; S.queued = null; return; } }
    const straight = opts.some(o => eq(o, S.dir));
    if (opts.length === 1) { S.dir = opts[0]; return; } // Kurve: automatisch mitlenken
    if (!straight) { S.wait = 'junction'; msg('T-Kreuzung: ← oder → wählen', 1600); } // sonst geradeaus weiter
  };
  let raf = 0, last = performance.now(); const t0 = performance.now();
  const win = () => { S.over = true; ctl.buzz([40, 40, 80]); ctl.beep(990, 200); fx.confetti(); fx.big('🏁 AUSGANG!', '#4fd18b', 1600); msg('🏁 Ausgang gefunden!', 3000); setTimeout(() => finish(true), 1500); };
  const finish = (won, quit) => { cancelAnimationFrame(raf); cleanup(); const sec = Math.round(S.t); onEnd({ kind: 'maze', won, quit, sec, coins: S.coins, score: won ? Math.max(100, 3000 - sec * 8) + S.coins * 25 : S.coins * 25 }); };
  const cleanup = () => { ctl.off(); offShift(); try { world.dispose(); } catch (e) { } };
  const cam = new THREE.Vector3(), look = new THREE.Vector3(), camOff = new THREE.Vector3();
  const frame = now => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (document.hidden) return;
    if (!S.over) S.t += dt;
    { const tl = ctl.tilt(), side = tl < -.6 ? -1 : tl > .6 ? 1 : Math.abs(tl) < .3 ? 0 : tiltSide; if (side !== tiltSide) { tiltSide = side; if (side) { act(side < 0 ? 'l' : 'r'); ctl.buzz(15); } } }
    const tr = trainerOn(), target = S.wait || S.over ? 0 : tr ? Math.max(2, Math.min(12, 2 + live.power / 25)) : 7;
    S.v += (target - S.v) * Math.min(1, dt * (target < S.v ? 5 : 2));
    S.crank += (S.v > .3 ? (tr && live.cadence ? live.cadence : 80) : 0) / 60 * Math.PI * 2 * dt;
    if (!S.wait && !S.over) {
      S.f += S.v * dt / T;
      while (S.f >= 1) { S.f -= 1; S.i += S.dir[0]; S.j += S.dir[1]; if (!open(S.i, S.j)) { S.i -= S.dir[0]; S.j -= S.dir[1]; S.f = 0; } atCenter(); if (S.wait || S.over) { S.f = 0; break; } }
    }
    // Lage: zwischen Kachelmitte und nächster Kachel, Blickrichtung weich drehen
    const px = wx(S.i) + S.dir[0] * S.f * T, pz = wz(S.j) + S.dir[1] * S.f * T;
    let want = Math.atan2(S.dir[0], -S.dir[1]), dy = want - S.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; S.yaw += dy * Math.min(1, dt * 7);
    const rr = world.rider.root; rr.position.set(px + Math.cos(S.yaw) * 1.4, 0, pz + Math.sin(S.yaw) * 1.4); rr.rotation.set(0, -S.yaw, -dy * .25);
    world.rider.update(S.crank, S.v, dt, 0);
    const fwd = new THREE.Vector3(Math.sin(S.yaw), 0, -Math.cos(S.yaw));
    camOff.lerp(fwd.clone().multiplyScalar(-7).add(new THREE.Vector3(0, 3.2, 0)), Math.min(1, dt * 5) || 1);
    cam.copy(rr.position).add(camOff); look.copy(rr.position).addScaledVector(fwd, 6).add(new THREE.Vector3(0, 1.2, 0));
    world.camera.position.copy(cam); world.camera.lookAt(look);
    world.sky.position.copy(cam); world.far.position.set(cam.x, -60, cam.z); world.stars?.position.copy(cam);
    world.sun.position.copy(rr.position).addScaledVector(world.sunDir, 200); world.sun.target.position.copy(rr.position);
    for (const c of coins) if (!c.got) c.m.rotation.y = now / 300;
    // Kompass: Richtung zum Ausgang relativ zur Blickrichtung
    if (compass) { const ex = wx(M.exit[0]), ez = wz(M.exit[1]), a = Math.atan2(ex - px, -(ez - pz)) - S.yaw; $('#gComp i').style.transform = `rotate(${(a * 180 / Math.PI) - 90}deg)`; }
    const tb = $('#gTurn'); tb.hidden = !S.queued; if (S.queued) tb.textContent = S.queued === 'l' ? '↰ nächste Kreuzung links' : 'nächste Kreuzung rechts ↱';
    const sec = Math.floor(S.t); $('#gTime').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; $('#gCoins').textContent = S.coins; $('#gV').textContent = Math.round(S.v * 3.6);
    const pw = $('.gpw'); pw.hidden = !tr; if (tr) $('#gPw').textContent = Math.round(live.power);
    world.renderer.render(sc, world.camera);
  };
  msg(opts.tilt ? 'Finde den Ausgang! Neigen = abbiegen · nach unten wischen = wenden' : 'Finde den Ausgang! Wischen ← → abbiegen · ↓ wenden', 3200);
  host.querySelector('[data-quit]').onclick = () => { if (!S.over) { S.over = true; finish(false, true); } };
  raf = requestAnimationFrame(frame);
  return { stop: () => { if (!S.over) { S.over = true; cancelAnimationFrame(raf); cleanup(); } } };
}
