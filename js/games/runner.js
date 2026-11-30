// Lauf-Spiele auf dem Rad (3rd Person, mit deinem Avatar und der echten 3D-Welt):
//  • „ruins“  – Ruinen-Sprint: Dschungelpfad mit scharfen Abzweigungen (rechtzeitig ← / → wählen, sonst Absturz),
//               umgestürzte Stämme (springen) und Steinblöcke (ausweichen), goldene Münzen.
//  • „city“   – Stadt-Slalom: drei Spuren durch die Stadt, geparkte Transporter (ausweichen), Baustellen-Schranken
//               (springen), entgegenkommende Busse, Münzen, Turbo (kurz unverwundbar) und Magnet.
// Tempo: mit verbundenem Trainer bestimmt deine Leistung die Geschwindigkeit, sonst steigt sie automatisch.
// Steuerung: ← / → (oder A / D, Wischen, Lenkertasten) Spur bzw. Abzweig, ↑ / Leertaste (Wischen nach oben) springen.
import * as THREE from 'three';
import { World, colored, merge } from '../world.js';
import { buildPath, prepare } from '../routes.js';
import { vehicleGeos } from '../vehicles.js';
import { profile, live } from '../state.js';
import { bus } from '../util.js';

const rnd0 = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const LANES = { ruins: [-1.9, 0, 1.9], city: [-3, 0, 3] };

export function makeCourse(kind, seed) {
  const r = rnd0(seed), len = kind === 'ruins' ? 9000 : 10000, turns = [];
  if (kind === 'ruins') { let d = 320; while (d < len - 300) { turns.push({ d, dir: r() < .5 ? -1 : 1 }); d += 170 + r() * 220; } }
  const ARC = 26;
  const heading = d => { let h = .3; for (const t of turns) { if (d <= t.d) break; h += t.dir * Math.PI / 2 * Math.min(1, (d - t.d) / ARC); } return h + (kind === 'city' ? .25 * Math.sin(d / 900) : .02 * Math.sin(d / 70)); };
  const ele = d => kind === 'ruins' ? 60 + 7 * Math.sin(d / 340) + 3 * Math.sin(d / 97) : 120 + 4 * Math.sin(d / 800);
  const P = buildPath({ len, heading, ele, lat0: kind === 'ruins' ? -3.4 : 48.2, lon0: kind === 'ruins' ? -62.2 : 11.5 });
  const raw = { id: 'g-' + kind + '-' + seed, name: kind === 'ruins' ? 'Ruinen-Sprint' : 'Stadt-Slalom', theme: kind === 'ruins' ? 'jungle' : 'meadow', surface: kind === 'ruins' ? 'dirt' : 'asphalt', width: kind === 'ruins' ? 3.4 : 4.6, loop: false, pts: P.pts, climbNames: [],
    towns: kind === 'city' ? [[60, len - 200, 'Neustadt']] : [] };
  const R = prepare(raw);
  // Hindernisse, Münzen, Extras (nach dem Start ein ruhiger Anlauf)
  const L = LANES[kind], obs = [], coins = [], pups = [];
  const nearTurn = d => turns.some(t => d > t.d - 45 && d < t.d + ARC + 20);
  for (let d = 120; d < len - 120; d += (kind === 'ruins' ? 34 : 28) * (.7 + r() * .7) * Math.max(.55, 1 - d / len * .5)) {
    if (nearTurn(d)) continue;
    const x = r();
    if (kind === 'ruins') { if (x < .38) obs.push({ d, kind: 'log', lanes: [0, 1, 2], jump: true }); else { const ln = (r() * 3) | 0; obs.push({ d, kind: 'stone', lanes: [ln] }); if (r() < .35) obs.push({ d, kind: 'stone', lanes: [(ln + 1 + ((r() * 2) | 0)) % 3] }); } }
    else { if (x < .25) obs.push({ d, kind: 'barrier', lanes: [0, 1, 2].filter(() => r() < .7).concat([(r() * 3) | 0]), jump: true }); else if (x < .75) { const ln = (r() * 3) | 0; obs.push({ d, kind: 'van', lanes: [ln] }); if (r() < .4) obs.push({ d, kind: 'van', lanes: [(ln + 1) % 3] }); } else obs.push({ d: d + 120, kind: 'bus', lanes: [(r() * 3) | 0], v: -7 }); }
    if (r() < .55) { const ln = (r() * 3) | 0; for (let k = 0; k < 6; k++) coins.push({ d: d + 9 + k * 2.6, lane: ln }); }
    if (kind === 'city' && r() < .06) pups.push({ d: d + 16, lane: (r() * 3) | 0, kind: r() < .5 ? 'turbo' : 'magnet' });
  }
  for (const o of obs) o.lanes = [...new Set(o.lanes)];
  return { R, turns, obs, coins, pups, lanes: L, len, ARC };
}

export async function playRunner(host, kind, onEnd) {
  const C = makeCourse(kind, (Date.now() % 100000) + 7);
  host.innerHTML = `<canvas class="gcv"></canvas>
    <div class="ghud"><div><b class="num" id="gDist">0</b><small>m</small></div><div><b class="num" id="gCoins">0</b><small>🪙</small></div><div><b class="num" id="gV">0</b><small>km/h</small></div><div class="gpw" hidden><b class="num" id="gPw">0</b><small>W</small></div></div>
    <div class="gmsg" id="gMsg"></div><div class="gturn" id="gTurn" hidden></div>
    <div class="gpad"><button data-a="l" aria-label="Links">◀</button><button data-a="j" aria-label="Springen">▲</button><button data-a="r" aria-label="Rechts">▶</button></div>
    <button class="btn sm gquit" data-quit>✕ Beenden</button>`;
  const cv = host.querySelector('canvas'), $ = s => host.querySelector(s);
  const world = new World(cv, C.R, { ...profile, living: true });
  world.resize(); world.setEnv({ time: kind === 'ruins' ? 'evening' : 'day', weather: 'clear' }); world.view = 0; world.showNames = false; world.setRiders?.([]);
  world.preload(0);
  const sc = world.scene, place = (m, d, lat) => world.place(m, d, lat);
  // Hindernis-Modelle
  const G = {
    log: merge([colored(new THREE.CylinderGeometry(.42, .48, 7.4, 10).rotateZ(Math.PI / 2).translate(0, .42, 0), '#6b4a2e'), colored(new THREE.CylinderGeometry(.43, .43, .1, 10).rotateZ(Math.PI / 2).translate(3.7, .42, 0), '#c9a477'), colored(new THREE.CylinderGeometry(.43, .43, .1, 10).rotateZ(Math.PI / 2).translate(-3.7, .42, 0), '#c9a477'), colored(new THREE.BoxGeometry(.3, .5, .3).translate(1.2, .9, 0), '#4f7a3a')]),
    stone: merge([colored(new THREE.BoxGeometry(1.6, 1.7, 1.4).translate(0, .85, 0), '#8f8a7c'), colored(new THREE.BoxGeometry(1.7, .25, 1.5).translate(0, 1.75, 0), '#6f6a5e'), colored(new THREE.BoxGeometry(.6, .5, .05).translate(0, 1.1, -.71), '#4f8a3a')]),
    barrier: merge([colored(new THREE.BoxGeometry(2.6, .35, .15).translate(0, .75, 0), '#e8392f'), colored(new THREE.BoxGeometry(.9, .35, .16).translate(-.45, .75, 0), '#ffffff'), colored(new THREE.BoxGeometry(.9, .35, .16).translate(.85, .75, 0), '#ffffff'), ...[-1.1, 1.1].map(x => colored(new THREE.BoxGeometry(.12, .9, .5).translate(x, .45, 0), '#3a3a3a'))]),
  };
  const VC = world.vcMat || new THREE.MeshLambertMaterial({ vertexColors: true });
  const mk = (o) => {
    if (o.kind === 'van' || o.kind === 'bus') { const v = vehicleGeos(o.kind === 'bus' ? 'truck' : 'van'), g = new THREE.Group(); const body = new THREE.Mesh(v.body, new THREE.MeshLambertMaterial({ vertexColors: true, color: ['#d8322f', '#2f6fd6', '#f2c230', '#ffffff', '#2fa866'][(o.d | 0) % 5] })), parts = new THREE.Mesh(v.parts, VC); g.add(body, parts); if (o.kind === 'bus') g.rotation.y = Math.PI; return g; }
    return new THREE.Mesh(G[o.kind], VC);
  };
  const objs = C.obs.map(o => { const m = mk(o); m.visible = false; sc.add(m); return { ...o, m, x: o.d }; });
  const coinG = new THREE.CylinderGeometry(.42, .42, .1, 18).rotateX(Math.PI / 2), coinM = new THREE.MeshStandardMaterial({ color: '#f2c230', metalness: .8, roughness: .25, emissive: '#6b4a00' });
  const coins = C.coins.map(c => { const m = new THREE.Mesh(coinG, coinM); m.visible = false; sc.add(m); return { ...c, m, got: false }; });
  const pupG = { turbo: new THREE.OctahedronGeometry(.6), magnet: new THREE.TorusGeometry(.45, .14, 8, 16, Math.PI) }, pupM = { turbo: new THREE.MeshStandardMaterial({ color: '#ff6a3d', emissive: '#7a2a10' }), magnet: new THREE.MeshStandardMaterial({ color: '#e8392f', emissive: '#5a1010' }) };
  const pups = C.pups.map(p => { const m = new THREE.Mesh(pupG[p.kind], pupM[p.kind]); m.visible = false; sc.add(m); return { ...p, m, got: false }; });
  // Richtungspfeile vor den Abzweigungen
  const arrowTex = (dir) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f2c230'; x.beginPath(); if (dir > 0) { x.moveTo(20, 40); x.lineTo(80, 40); x.lineTo(80, 14); x.lineTo(118, 64); x.lineTo(80, 114); x.lineTo(80, 88); x.lineTo(20, 88); } else { x.moveTo(108, 40); x.lineTo(48, 40); x.lineTo(48, 14); x.lineTo(10, 64); x.lineTo(48, 114); x.lineTo(48, 88); x.lineTo(108, 88); } x.fill(); return new THREE.CanvasTexture(c); };
  const AT = { '-1': arrowTex(-1), '1': arrowTex(1) };
  for (const t of C.turns) { const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: AT[t.dir], transparent: true, side: THREE.DoubleSide })); place(s, t.d - 22, 0); s.position.y += 3.4; s.rotation.y += Math.PI; sc.add(s); }

  const S = { d: 12, lane: 1, lat: C.lanes[1], v: 0, t: 0, coins: 0, yOff: 0, vy: 0, crank: 0, alive: true, turbo: 0, magnet: 0, turnOk: new Set(), queued: null, over: false };
  const msg = (t, ms = 1200) => { const m = $('#gMsg'); m.textContent = t; m.classList.add('on'); clearTimeout(msg.t); msg.t = setTimeout(() => m.classList.remove('on'), ms); };
  const act = a => {
    if (S.over) return;
    if (a === 'j') { if (S.yOff <= .01) S.vy = 7.2; return; }
    const dir = a === 'l' ? -1 : 1;
    const next = C.turns.find(t => S.d > t.d - 32 && S.d < t.d + 4 && !S.turnOk.has(t));
    if (next) { if (next.dir === dir) { S.turnOk.add(next); msg(dir < 0 ? '↰ Gut abgebogen!' : '↱ Gut abgebogen!', 700); } else crash('Falsche Richtung!'); return; }
    S.lane = Math.max(0, Math.min(2, S.lane + dir));
  };
  const key = e => { if (S.over) return; const k = e.key; if (k === 'ArrowLeft' || k === 'a' || k === 'A') act('l'); else if (k === 'ArrowRight' || k === 'd' || k === 'D') act('r'); else if (k === 'ArrowUp' || k === ' ' || k === 'w' || k === 'W') act('j'); else return; e.preventDefault(); };
  addEventListener('keydown', key);
  host.querySelector('.gpad').onclick = e => { const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a); };
  let tx = null, ty = null; cv.addEventListener('pointerdown', e => { tx = e.clientX; ty = e.clientY; });
  cv.addEventListener('pointerup', e => { if (tx == null) return; const dx = e.clientX - tx, dy = e.clientY - ty; tx = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return; if (Math.abs(dx) > Math.abs(dy)) act(dx < 0 ? 'l' : 'r'); else if (dy < 0) act('j'); });
  const offShift = bus.on('shift', d => act(d > 0 ? 'r' : 'l')); // Lenkertasten
  let raf = 0, last = performance.now();
  const crash = why => { if (S.over || S.turbo > 0 && why !== 'Falsche Richtung!' && why !== 'Abgestürzt!') { if (S.turbo > 0) msg('🛡️ Turbo schützt!', 700); return; } S.over = true; world.shake = 1.2; msg('💥 ' + why, 3000); setTimeout(finish, 1400); };
  const finish = (won, quit) => { cancelAnimationFrame(raf); cleanup(); onEnd({ kind, quit, dist: Math.round(S.d - 12), coins: S.coins, score: Math.round(S.d - 12) + S.coins * 10 + (won ? 500 : 0), won }); };
  const cleanup = () => { removeEventListener('keydown', key); offShift(); try { world.dispose(); } catch (e) { } };
  const trainerOn = () => live.fresh && live.power > 0;
  const frame = now => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (document.hidden) return;
    if (!S.over) {
      S.t += dt;
      const auto = Math.min(18, 8 + S.t * .07), tr = trainerOn(), target = tr ? Math.max(4, Math.min(20, 3 + live.power / 17)) : auto;
      S.v += (target * (S.turbo > 0 ? 1.35 : 1) - S.v) * Math.min(1, dt * 1.5);
      S.d += S.v * dt; S.crank += (tr && live.cadence ? live.cadence : 85) / 60 * Math.PI * 2 * dt;
      S.turbo = Math.max(0, S.turbo - dt); S.magnet = Math.max(0, S.magnet - dt);
      // Sprung
      if (S.vy || S.yOff > 0) { S.vy -= 18 * dt; S.yOff = Math.max(0, S.yOff + S.vy * dt); if (S.yOff === 0 && S.vy < 0) S.vy = 0; }
      // Spurwechsel weich
      const wantLat = C.lanes[S.lane]; const dl = wantLat - S.lat; S.lat += dl * Math.min(1, dt * 10);
      // Abzweigung verpasst?
      for (const t of C.turns) if (!S.turnOk.has(t) && S.d > t.d + 3 && S.d < t.d + 10) { crash('Abgestürzt!'); break; }
      const tn = C.turns.find(t => S.d > t.d - 60 && S.d < t.d + 4 && !S.turnOk.has(t)), tb = $('#gTurn');
      tb.hidden = !tn; if (tn) tb.textContent = tn.dir < 0 ? '↰ Links abbiegen!' : 'Rechts abbiegen! ↱';
      // Hindernisse
      for (const o of objs) {
        if (o.kind === 'bus') o.x += (o.v || 0) * dt;
        const gap = o.x - S.d; o.m.visible = gap > -10 && gap < 170;
        if (o.m.visible) place(o.m, o.x, o.lanes.length === 3 ? 0 : C.lanes[o.lanes[0]]);
        if (o.m.visible && o.kind === 'log') o.m.rotation.y += 0; // Stamm quer (Geometrie liegt quer)
        if (!o.hit && Math.abs(gap) < (o.kind === 'bus' ? 3.2 : o.kind === 'van' ? 2.6 : 1.0)) {
          const inLane = o.lanes.length === 3 || o.lanes.some(l => Math.abs(C.lanes[l] - S.lat) < (C.lanes[1] - C.lanes[0]) * .55);
          if (inLane && !(o.jump && S.yOff > .55)) { o.hit = true; crash(o.kind === 'log' ? 'Am Baumstamm hängen geblieben!' : o.kind === 'stone' ? 'Gegen einen Steinblock!' : o.kind === 'barrier' ? 'Schranke übersehen!' : 'Zusammenstoß!'); }
        }
      }
      for (const c of coins) { if (c.got) continue; const gap = c.d - S.d; c.m.visible = gap > -3 && gap < 120; if (!c.m.visible) continue; place(c.m, c.d, C.lanes[c.lane]); c.m.position.y += 1 + Math.sin(now / 200 + c.d) * .12; c.m.rotation.y = now / 300;
        if (Math.abs(gap) < 1.2 && (S.magnet > 0 || Math.abs(C.lanes[c.lane] - S.lat) < 1.2)) { c.got = true; c.m.visible = false; S.coins++; } }
      for (const p of pups) { if (p.got) continue; const gap = p.d - S.d; p.m.visible = gap > -3 && gap < 120; if (!p.m.visible) continue; place(p.m, p.d, C.lanes[p.lane]); p.m.position.y += 1.2; p.m.rotation.y = now / 400;
        if (Math.abs(gap) < 1.3 && Math.abs(C.lanes[p.lane] - S.lat) < 1.3) { p.got = true; p.m.visible = false; if (p.kind === 'turbo') { S.turbo = 5; msg('⚡ Turbo! 5 s unverwundbar'); } else { S.magnet = 8; msg('🧲 Magnet! Münzen fliegen zu dir'); } } }
      if (S.d > C.len - 150) { S.over = true; msg('🏁 Geschafft! Bonus +500', 3000); setTimeout(() => finish(true), 1500); }
      $('#gDist').textContent = Math.round(S.d - 12); $('#gCoins').textContent = S.coins; $('#gV').textContent = Math.round(S.v * 3.6);
      const pw = $('.gpw'); pw.hidden = !trainerOn(); if (!pw.hidden) $('#gPw').textContent = Math.round(live.power);
    } else S.v *= Math.pow(.2, dt);
    world.update({ dist: S.d, lat: S.lat, v: S.v, crank: S.crank, npcs: [], yOff: S.yOff, roll: (S.lat - C.lanes[S.lane]) * .12 }, dt);
  };
  msg(kind === 'ruins' ? '← → an den Abzweigungen · ↑ springen' : '← → Spur wechseln · ↑ springen', 2600);
  host.querySelector('[data-quit]').onclick = () => { if (!S.over) { S.over = true; finish(false, true); } };
  raf = requestAnimationFrame(frame);
  return { stop: () => { if (!S.over) { S.over = true; cancelAnimationFrame(raf); cleanup(); } } };
}
