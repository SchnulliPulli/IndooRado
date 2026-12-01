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
import { controls, DIFF } from './ctl.js';
import { fxLayer } from './fx.js';

const rnd0 = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const LANES = { ruins: [-1.9, 0, 1.9], city: [-3, 0, 3], balloon: [-3.2, 0, 3.2] };

export function makeCourse(kind, seed, dens = 1) {
  const r = rnd0(seed), len = kind === 'ruins' ? 9000 : kind === 'balloon' ? 4200 : 10000, turns = [];
  if (kind === 'ruins') { let d = 320; while (d < len - 300) { turns.push({ d, dir: r() < .5 ? -1 : 1 }); d += 170 + r() * 220; } }
  const ARC = 26;
  const heading = d => { let h = .3; for (const t of turns) { if (d <= t.d) break; h += t.dir * Math.PI / 2 * Math.min(1, (d - t.d) / ARC); } return h + (kind === 'city' ? .25 * Math.sin(d / 900) : kind === 'balloon' ? .5 * Math.sin(d / 500) : .02 * Math.sin(d / 70)); };
  const ele = d => kind === 'ruins' ? 60 + 7 * Math.sin(d / 340) + 3 * Math.sin(d / 97) : kind === 'balloon' ? 300 + 12 * Math.sin(d / 600) : 120 + 4 * Math.sin(d / 800);
  const P = buildPath({ len, heading, ele, lat0: kind === 'ruins' ? -3.4 : 48.2, lon0: kind === 'ruins' ? -62.2 : 11.5 });
  const raw = { id: 'g-' + kind + '-' + seed, name: { ruins: 'Ruinen-Sprint', city: 'Stadt-Slalom', balloon: 'Ballon-Jagd' }[kind], theme: { ruins: 'jungle', city: 'meadow', balloon: 'lavender' }[kind], surface: kind === 'ruins' ? 'dirt' : 'asphalt', width: { ruins: 3.4, city: 4.6, balloon: 5 }[kind], loop: false, pts: P.pts, climbNames: [],
    towns: kind === 'city' ? [[60, len - 200, 'Neustadt']] : [] };
  const R = prepare(raw);
  // Hindernisse, Münzen, Extras (nach dem Start ein ruhiger Anlauf)
  const L = LANES[kind], obs = [], coins = [], pups = [];
  const nearTurn = d => turns.some(t => d > t.d - 45 && d < t.d + ARC + 20);
  if (kind === 'balloon') { // Ballons frei verteilt (ganze Breite), Hütchen als Hindernisse, Tore geben Zeit
    for (let d = 80; d < len - 100; d += 9 + r() * 10) coins.push({ d, lat: (r() * 2 - 1) * 3.6, balloon: true, col: ['#ff4d6d', '#ffd166', '#3fa7f5', '#4fd18b', '#b06cf0'][(r() * 5) | 0] });
    for (let d = 150; d < len - 100; d += (40 + r() * 50) / dens) obs.push({ d, kind: 'cone', lat: (r() * 2 - 1) * 3.4, lanes: [] });
    for (let d = 500; d < len; d += 500) pups.push({ d, lane: 1, kind: 'gate' });
    return { R, turns, obs, coins, pups, lanes: L, len, ARC };
  }
  for (let d = 120; d < len - 120; d += (kind === 'ruins' ? 34 : 28) * (.7 + r() * .7) * Math.max(.55, 1 - d / len * .5) / dens) {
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

export async function playRunner(host, kind, onEnd, opts = {}) {
  const D = DIFF[opts.diff] || DIFF.normal, ball = kind === 'balloon';
  const C = makeCourse(kind, opts.seed || (Date.now() % 100000) + 7, D.n), START = 12;
  host.innerHTML = `<canvas class="gcv"></canvas>
    <div class="ghud"><div class="gscore"><b class="num" id="gPts">0</b><small>Punkte</small></div><div><b class="num" id="gDist">0</b><small>m</small></div><div><b class="num" id="gCoins">0</b><small>${ball ? '🎈' : '🪙'}</small></div>${ball ? '<div><b class="num" id="gTime">60</b><small>s</small></div>' : ''}<div><b class="num" id="gV">0</b><small>km/h</small></div><div class="gpw" hidden><b class="num" id="gPw">0</b><small>W</small></div></div>
    <div class="gfever" id="gFever"${ball ? ' hidden' : ''}><i></i><span>🔥 RAUSCH</span></div><div class="gshield" id="gShield" hidden></div>
    <div class="gmsg" id="gMsg"></div><div class="gturn" id="gTurn" hidden></div>
    <div class="gpad${opts.pad === false ? ' hide' : ''}"><button data-a="l" aria-label="Links">◀</button>${ball ? '' : '<button data-a="j" aria-label="Springen">▲</button>'}<button data-a="r" aria-label="Rechts">▶</button></div>
    <button class="btn sm gquit" data-quit>✕</button>`;
  const cv = host.querySelector('canvas'), $ = s => host.querySelector(s);
  const world = new World(cv, C.R, { ...profile, quality: profile.quality === 'low' ? 'low' : 'medium', living: true }); // Spiele: leichtere Grafik, flüssiger
  world.resize(); world.setEnv({ time: opts.time && opts.time !== 'auto' ? opts.time : kind === 'ruins' ? 'evening' : 'day', weather: opts.weather || 'clear' }); world.view = opts.cam === 'far' ? 1 : 0; world.showNames = false; world.setRiders?.([]);
  world.preload(0);
  const sc = world.scene, place = (m, d, lat) => world.place(m, d, lat);
  // Hindernis-Modelle
  const G = {
    log: merge([colored(new THREE.CylinderGeometry(.42, .48, 7.4, 10).rotateZ(Math.PI / 2).translate(0, .42, 0), '#6b4a2e'), colored(new THREE.CylinderGeometry(.43, .43, .1, 10).rotateZ(Math.PI / 2).translate(3.7, .42, 0), '#c9a477'), colored(new THREE.CylinderGeometry(.43, .43, .1, 10).rotateZ(Math.PI / 2).translate(-3.7, .42, 0), '#c9a477'), colored(new THREE.BoxGeometry(.3, .5, .3).translate(1.2, .9, 0), '#4f7a3a')]),
    stone: merge([colored(new THREE.BoxGeometry(1.6, 1.7, 1.4).translate(0, .85, 0), '#8f8a7c'), colored(new THREE.BoxGeometry(1.7, .25, 1.5).translate(0, 1.75, 0), '#6f6a5e'), colored(new THREE.BoxGeometry(.6, .5, .05).translate(0, 1.1, -.71), '#4f8a3a')]),
    barrier: merge([colored(new THREE.BoxGeometry(2.6, .35, .15).translate(0, .75, 0), '#e8392f'), colored(new THREE.BoxGeometry(.9, .35, .16).translate(-.45, .75, 0), '#ffffff'), colored(new THREE.BoxGeometry(.9, .35, .16).translate(.85, .75, 0), '#ffffff'), ...[-1.1, 1.1].map(x => colored(new THREE.BoxGeometry(.12, .9, .5).translate(x, .45, 0), '#3a3a3a'))]),
    cone: merge([colored(new THREE.ConeGeometry(.32, .8, 10).translate(0, .45, 0), '#ff7a1a'), colored(new THREE.CylinderGeometry(.24, .27, .14, 10).translate(0, .42, 0), '#ffffff'), colored(new THREE.BoxGeometry(.7, .06, .7).translate(0, .03, 0), '#ff7a1a')]),
  };
  const VC = world.vcMat || new THREE.MeshLambertMaterial({ vertexColors: true });
  const mk = (o) => {
    if (o.kind === 'van' || o.kind === 'bus') { const v = vehicleGeos(o.kind === 'bus' ? 'truck' : 'van'), g = new THREE.Group(); const body = new THREE.Mesh(v.body, new THREE.MeshLambertMaterial({ vertexColors: true, color: ['#d8322f', '#2f6fd6', '#f2c230', '#ffffff', '#2fa866'][(o.d | 0) % 5] })), parts = new THREE.Mesh(v.parts, VC); g.add(body, parts); if (o.kind === 'bus') g.rotation.y = Math.PI; return g; }
    return new THREE.Mesh(G[o.kind], VC);
  };
  const objs = C.obs.map(o => { const m = mk(o); m.visible = false; sc.add(m); return { ...o, m, x: o.d }; });
  const coinG = new THREE.CylinderGeometry(.42, .42, .1, 18).rotateX(Math.PI / 2), coinM = new THREE.MeshStandardMaterial({ color: '#f2c230', metalness: .8, roughness: .25, emissive: '#6b4a00' });
  const balG = merge([new THREE.SphereGeometry(.5, 14, 10).scale(1, 1.2, 1), new THREE.ConeGeometry(.1, .14, 6).rotateX(Math.PI).translate(0, -.62, 0), new THREE.CylinderGeometry(.008, .008, 1.2, 3).translate(0, -1.25, 0)].map(g => colored(g, '#ffffff'))), balM = {};
  const coins = C.coins.map(c => { const m = c.balloon ? new THREE.Mesh(balG, balM[c.col] ||= new THREE.MeshStandardMaterial({ color: c.col, roughness: .35, emissive: c.col, emissiveIntensity: .15 })) : new THREE.Mesh(coinG, coinM); m.visible = false; sc.add(m); return { ...c, m, got: false }; });
  const pupG = { turbo: new THREE.OctahedronGeometry(.6), magnet: new THREE.TorusGeometry(.45, .14, 8, 16, Math.PI) }, pupM = { turbo: new THREE.MeshStandardMaterial({ color: '#ff6a3d', emissive: '#7a2a10' }), magnet: new THREE.MeshStandardMaterial({ color: '#e8392f', emissive: '#5a1010' }) };
  const gateMesh = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(merge([colored(new THREE.BoxGeometry(.3, 4.2, .3).translate(-5.4, 2.1, 0), '#2fa866'), colored(new THREE.BoxGeometry(.3, 4.2, .3).translate(5.4, 2.1, 0), '#2fa866'), colored(new THREE.BoxGeometry(11.1, .7, .3).translate(0, 4.2, 0), '#2fa866')]), VC)); const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#2fa866'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#fff'; x.font = '700 44px Barlow, sans-serif'; x.textAlign = 'center'; x.fillText('+15 s', 256, 48); const p = new THREE.Mesh(new THREE.PlaneGeometry(4, .5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide })); p.position.set(0, 4.2, .17); g.add(p); return g; };
  const pups = C.pups.map(p => { const m = p.kind === 'gate' ? gateMesh() : new THREE.Mesh(pupG[p.kind], pupM[p.kind]); m.visible = false; sc.add(m); return { ...p, m, got: false }; });
  // Richtungspfeile vor den Abzweigungen
  const arrowTex = (dir) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f2c230'; x.beginPath(); if (dir > 0) { x.moveTo(20, 40); x.lineTo(80, 40); x.lineTo(80, 14); x.lineTo(118, 64); x.lineTo(80, 114); x.lineTo(80, 88); x.lineTo(20, 88); } else { x.moveTo(108, 40); x.lineTo(48, 40); x.lineTo(48, 14); x.lineTo(10, 64); x.lineTo(48, 114); x.lineTo(48, 88); x.lineTo(108, 88); } x.fill(); return new THREE.CanvasTexture(c); };
  const AT = { '-1': arrowTex(-1), '1': arrowTex(1) };
  for (const t of C.turns) { const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: AT[t.dir], transparent: true, side: THREE.DoubleSide })); place(s, t.d - 22, 0); s.position.y += 3.4; s.rotation.y += Math.PI; sc.add(s); }

  const fx = fxLayer(host);
  const S = { started: false, pts: 0, combo: 0, maxCombo: 0, lastCoin: -9, nextMile: 500, d: START, lane: 1, lat: C.lanes[1], latT: 0, hold: 0, v: 0, t: 0, coins: 0, yOff: 0, vy: 0, crank: 0, turbo: 0, magnet: 0, turnOk: new Set(), over: false, left: 60, slow: 0, tiltLane: 1, fever: 0, feverT: 0, tier: 1, shield: opts.helm ? 1 : 0, revives: 0 };
  if (opts.magnetStart) S.magnet = 12;
  const msg = (t, ms = 1200) => { const m = $('#gMsg'); m.textContent = t; m.classList.add('on'); clearTimeout(msg.t); msg.t = setTimeout(() => m.classList.remove('on'), ms); };
  const act = a => {
    if (S.over || !S.started) return;
    if (a === 'j') { if (!ball && S.yOff <= .01) { S.vy = 7.2; ctl.buzz(15); } return; }
    if (a === 'u' || a === 'd') return;
    const dir = a === 'l' ? -1 : 1;
    if (ball) { S.latT = Math.max(-3.8, Math.min(3.8, S.latT + dir * 1.6)); return; }
    const next = C.turns.find(t => S.d > t.d - 32 && S.d < t.d + 4 && !S.turnOk.has(t));
    if (next) { if (next.dir === dir) { S.turnOk.add(next); ctl.beep(880, 80); msg(dir < 0 ? '↰ Gut abgebogen!' : '↱ Gut abgebogen!', 700); } else crash('Falsche Richtung!'); return; }
    S.lane = Math.max(0, Math.min(2, S.lane + dir)); ctl.buzz(6);
  };
  const ctl = controls(host, { opts, onSwipe: d => act(d === 'u' ? 'j' : d), onTap: () => act('j'),
    keys: { ArrowLeft: () => act('l'), a: () => act('l'), A: () => act('l'), ArrowRight: () => act('r'), d: () => act('r'), D: () => act('r'), ArrowUp: () => act('j'), w: () => act('j'), W: () => act('j'), ' ': () => act('j') } });
  // Knöpfe: gedrückt halten lenkt bei der Ballon-Jagd stufenlos
  const pad = host.querySelector('.gpad');
  pad.addEventListener('pointerdown', e => { const b = e.target.closest('[data-a]'); if (!b) return; e.preventDefault(); if (ball) S.hold = b.dataset.a === 'l' ? -1 : b.dataset.a === 'r' ? 1 : 0; else act(b.dataset.a); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) pad.addEventListener(ev, () => { S.hold = 0; });
  const offShift = bus.on('shift', d => act(d > 0 ? 'r' : 'l')); // Lenkertasten
  let raf = 0, last = performance.now();
  const nearTurnNow = () => C.turns.find(t => S.d > t.d - 34 && S.d < t.d + 12 && !S.turnOk.has(t));
  const clearAhead = () => { for (const o of objs) if (o.x - S.d > -4 && o.x - S.d < 26) { o.hit = true; o.m.visible = false; o.x = -1e9; } const t = nearTurnNow(); if (t) S.turnOk.add(t); };
  const crash = why => {
    if (S.over) return;
    if (S.turbo > 0 && why !== 'Falsche Richtung!' && why !== 'Abgestürzt!') { msg('🛡️ Turbo schützt!', 700); return; }
    if (S.shield > 0) { S.shield--; clearAhead(); S.turbo = Math.max(S.turbo, 1.2); fx.flash('rgba(63,167,245,.45)', 220); fx.big('🪖 Gerettet!', '#3fa7f5', 1200); ctl.buzz([40, 30, 40]); ctl.beep(700, 120); updShield(); return; }
    S.over = true; world.shake = 1.2; fx.flash('rgba(239,68,88,.55)', 260); fx.shake(host, 1.4); fx.big('💥', '#fff', 900); ctl.buzz([60, 40, 120]); ctl.beep(140, 300, .08, 'sawtooth'); msg('💥 ' + why, 3000);
    setTimeout(() => offerRevive(), 1100);
  };
  // Zweite Chance: für Münzen aus der Spielbank weiterfahren (höchstens zweimal, wird teurer)
  const offerRevive = async () => {
    const cost = 50 * (S.revives + 1);
    if (!opts.revive || S.revives >= 2 || ball || !(await opts.revive(cost, true))) return finish();
    const ov = document.createElement('div'); ov.className = 'grevive';
    ov.innerHTML = `<div class="card"><b>Zweite Chance?</b><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="26"/><circle cx="30" cy="30" r="26" class="v"/></svg><button class="btn pri big" data-rv>↻ Weiterfahren · 🪙 ${cost}</button><button class="btn ghost" data-no>Nein danke</button></div>`;
    host.appendChild(ov);
    let tm = 0;
    const done = async yes => { if (!ov.isConnected) return; ov.remove(); clearTimeout(tm);
      if (yes && await opts.revive(cost)) { S.revives++; clearAhead(); S.over = false; S.turbo = 2.5; S.v = Math.max(S.v, 6); fx.big('↻ Weiter!', '#4fd18b'); ctl.beep(990, 140); last = performance.now(); } else finish(); };
    tm = setTimeout(() => done(false), 4500);
    ov.onclick = e => { if (e.target.closest('[data-rv]')) done(true); else if (e.target.closest('[data-no]')) done(false); };
  };
  const updShield = () => { const e = $('#gShield'); e.hidden = !S.shield; e.textContent = '🪖'.repeat(S.shield); };
  // Rausch: Münzen und knappe Manöver füllen die Leiste, voll = 7 s doppelte Punkte, Magnet und Funken
  const feverAdd = n => { if (S.feverT > 0 || ball) return; S.fever = Math.min(1, S.fever + n); if (S.fever >= 1) { S.fever = 0; S.feverT = 7; S.magnet = Math.max(S.magnet, 7); fx.flash('rgba(255,106,61,.45)', 240); fx.big('🔥 RAUSCH! ×2', '#ff6a3d', 1300); fx.burst(50, 50, 22, ['🔥', '✦', '★'], '#ff6a3d'); ctl.buzz([30, 30, 30, 30, 60]); ctl.beep(660, 90); setTimeout(() => ctl.beep(990, 90), 90); setTimeout(() => ctl.beep(1320, 160), 180); host.classList.add('fever'); } };
  const mul = () => S.feverT > 0 ? 2 : 1;
  const dist = () => Math.round(S.d - START);
  const finish = (won, quit) => { host.classList.remove('fever'); cancelAnimationFrame(raf); cleanup(); onEnd({ kind, daily: !!opts.daily, tier: S.tier, quit, dist: dist(), coins: S.coins, score: Math.round(dist() * (ball ? .5 : 1)) + S.pts + (won ? 500 : 0), won, combo: S.maxCombo }); };
  const cleanup = () => { ctl.off(); offShift(); try { world.dispose(); } catch (e) { } };
  const trainerOn = () => opts.speed !== 'auto' && live.fresh && live.power > 0;
  const frame = now => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (document.hidden) return;
    if (!S.over && S.started) {
      S.t += dt;
      const auto = Math.min(19 + S.tier * .4, 8 + S.t * .07 + (S.tier - 1) * .6) * D.v, tr = trainerOn(), target = (tr ? Math.max(4, Math.min(20, 3 + live.power / 17)) : auto) * (S.slow > 0 ? .55 : 1);
      S.v += (target * (S.turbo > 0 ? 1.35 : 1) - S.v) * Math.min(1, dt * 1.5);
      S.d += S.v * dt; S.crank += (tr && live.cadence ? live.cadence : 85) / 60 * Math.PI * 2 * dt;
      if (S.feverT > 0) { S.feverT -= dt; if (S.feverT <= 0) { host.classList.remove('fever'); msg('Rausch vorbei', 700); } }
      $('#gFever').style.setProperty('--f', S.feverT > 0 ? S.feverT / 7 : S.fever); $('#gFever').classList.toggle('on', S.feverT > 0);
      if (!ball && S.t > S.tier * 25) { S.tier++; S.pts += 100 * S.tier; fx.big(`⚡ Stufe ${S.tier}`, '#3fa7f5', 1200); fx.pop('+' + 100 * S.tier, 50, 30, '#3fa7f5', 24); ctl.beep(784, 90); setTimeout(() => ctl.beep(1175, 140), 100); ctl.buzz(25); }
      S.turbo = Math.max(0, S.turbo - dt); S.magnet = Math.max(0, S.magnet - dt); S.slow = Math.max(0, S.slow - dt);
      // Neigen: Spur (Lauf-Spiele) bzw. stufenlos lenken (Ballon-Jagd); kräftig kippen = abbiegen
      const tl = ctl.tilt();
      if (ctl.tiltOn()) {
        if (ball) S.latT = tl * 3.8;
        else {
          const want = tl < -.45 ? 0 : tl > .45 ? 2 : 1, nt = C.turns.find(t => S.d > t.d - 32 && S.d < t.d + 4 && !S.turnOk.has(t));
          if (nt && Math.abs(tl) > .7) act(tl < 0 ? 'l' : 'r'); else if (!nt && want !== S.tiltLane) { S.tiltLane = want; S.lane = want; }
        }
      }
      if (ball && S.hold) S.latT = Math.max(-3.8, Math.min(3.8, S.latT + S.hold * 6 * dt));
      // Sprung
      if (S.vy || S.yOff > 0) { S.vy -= 18 * dt; S.yOff = Math.max(0, S.yOff + S.vy * dt); if (S.yOff === 0 && S.vy < 0) S.vy = 0; }
      // Spurwechsel weich
      const wantLat = ball ? S.latT : C.lanes[S.lane]; const dl = wantLat - S.lat; S.lat += dl * Math.min(1, dt * (ball ? 7 : 16)); // schneller Spurwechsel
      // Abzweigung verpasst?
      for (const t of C.turns) if (!S.turnOk.has(t) && S.d > t.d + 3 && S.d < t.d + 10) { crash('Abgestürzt!'); break; }
      const tn = C.turns.find(t => S.d > t.d - 60 && S.d < t.d + 4 && !S.turnOk.has(t)), tb = $('#gTurn');
      tb.hidden = !tn; if (tn) tb.textContent = tn.dir < 0 ? '↰ Links abbiegen!' : 'Rechts abbiegen! ↱';
      // Hindernisse
      for (const o of objs) {
        if (o.kind === 'bus') o.x += (o.v || 0) * dt;
        const gap = o.x - S.d; o.m.visible = gap > -10 && gap < 170;
        if (o.m.visible) place(o.m, o.x, o.lat != null ? o.lat : o.lanes.length === 3 ? 0 : C.lanes[o.lanes[0]]);
        if (!o.hit && !o.passed && gap < -1 && !ball) { o.passed = true; const near = o.lanes.length < 3 && o.lanes.some(l => Math.abs(C.lanes[l] - S.lat) < (C.lanes[1] - C.lanes[0]) * 1.25); if (near) { S.pts += 25 * mul(); fx.pop('Knapp! +' + 25 * mul(), 50, 38, '#4fd18b', 24); ctl.beep(1500, 40, .03); feverAdd(.12); } else if (o.jump) { S.pts += 15 * mul(); fx.pop('Drüber! +' + 15 * mul(), 50, 38, '#3fa7f5', 22); feverAdd(.08); } }
        if (!o.hit && Math.abs(gap) < (o.kind === 'bus' ? 3.2 : o.kind === 'van' ? 2.6 : 1.0)) {
          if (o.kind === 'cone') { if (Math.abs(o.lat - S.lat) < .8) { o.hit = true; S.slow = 1.2; S.left -= 3; world.shake = .5; ctl.buzz(80); ctl.beep(200, 160, .07, 'sawtooth'); msg('🚧 Hütchen! −3 s', 900); } continue; }
          const inLane = o.lanes.length === 3 || o.lanes.some(l => Math.abs(C.lanes[l] - S.lat) < (C.lanes[1] - C.lanes[0]) * .55);
          if (inLane && !(o.jump && S.yOff > .55)) { o.hit = true; crash(o.kind === 'log' ? 'Am Baumstamm hängen geblieben!' : o.kind === 'stone' ? 'Gegen einen Steinblock!' : o.kind === 'barrier' ? 'Schranke übersehen!' : 'Zusammenstoß!'); }
        }
      }
      for (const c of coins) { if (c.got) continue; const gap = c.d - S.d; c.m.visible = gap > -3 && gap < 120; if (!c.m.visible) continue; const cl = c.lat != null ? c.lat : C.lanes[c.lane]; place(c.m, c.d, cl); c.m.position.y += (c.balloon ? 1.9 : 1) + Math.sin(now / (c.balloon ? 500 : 200) + c.d) * .12; if (!c.balloon) c.m.rotation.y = now / 300;
        if (Math.abs(gap) < 1.2 && (S.magnet > 0 || Math.abs(cl - S.lat) < (c.balloon ? 1 : 1.2))) { c.got = true; c.m.visible = false; S.coins++; S.combo = S.t - S.lastCoin < (c.balloon ? 2.2 : 1.1) ? S.combo + 1 : 1; S.lastCoin = S.t; S.maxCombo = Math.max(S.maxCombo, S.combo); const mult = Math.min(5, 1 + Math.floor(S.combo / 4)), pts = (c.balloon ? 20 : 10) * mult * mul(); S.pts += pts; feverAdd(.035); fx.combo(S.combo, mult); fx.pop('+' + pts, 50 + (cl - S.lat) * 7, 52, mult > 1 ? '#ff6a3d' : '#ffd23f', 20 + mult * 3); if (c.balloon) fx.burst(50 + (cl - S.lat) * 7, 45, 8, ['●', '✦'], c.col); ctl.beep(c.balloon ? 520 + (S.coins % 5) * 80 : 900 + mult * 150, 50, .04); if (c.balloon || mult > 1) ctl.buzz(10); } }
      for (const p of pups) { if (p.got) continue; const gap = p.d - S.d; p.m.visible = gap > -3 && gap < 160; if (!p.m.visible) continue; place(p.m, p.d, p.kind === 'gate' ? 0 : C.lanes[p.lane]); if (p.kind !== 'gate') { p.m.position.y += 1.2; p.m.rotation.y = now / 400; }
        if (p.kind === 'gate') { if (gap < 0) { p.got = true; S.left += 15; ctl.beep(990, 120); ctl.buzz(25); fx.flash('rgba(79,209,139,.35)'); fx.big('+15 s', '#4fd18b'); } continue; }
        if (Math.abs(gap) < 1.3 && Math.abs(C.lanes[p.lane] - S.lat) < 1.3) { p.got = true; p.m.visible = false; ctl.buzz(25); fx.flash(p.kind === 'turbo' ? 'rgba(255,106,61,.4)' : 'rgba(232,57,47,.3)'); fx.burst(50, 55, 16, ['⚡', '✦'], '#ffd23f'); if (p.kind === 'turbo') { S.turbo = 5; fx.big('⚡ TURBO!', '#ff6a3d'); } else { S.magnet = 8; fx.big('🧲 MAGNET!', '#e8392f'); } } }
      if (S.combo && S.t - S.lastCoin > (ball ? 2.2 : 1.1)) { S.combo = 0; fx.combo(0, 1); }
      if (dist() >= S.nextMile) { const m = S.nextMile; S.nextMile += 500; S.pts += 50; fx.big(`${m} m`, '#ffd23f', 1000); fx.pop('+50', 50, 30, '#ffd23f', 24); ctl.beep(1320, 120); ctl.buzz(20); }
      fx.speed(S.v / 20 + (S.turbo > 0 ? .4 : 0));
      if (ball) { S.left -= dt; $('#gTime').textContent = Math.max(0, Math.ceil(S.left)); if (S.left <= 0) { S.over = true; msg('⏱️ Zeit abgelaufen!', 2500); ctl.buzz(200); setTimeout(() => finish(false), 1300); } }
      if (!S.over && S.d > C.len - 150) { S.over = true; ctl.buzz([40, 40, 40]); fx.confetti(); msg('🏁 Geschafft! Bonus +500', 3000); setTimeout(() => finish(true), 1500); }
      $('#gDist').textContent = dist(); $('#gCoins').textContent = S.coins; $('#gPts').textContent = Math.round(dist() * (ball ? .5 : 1)) + S.pts; $('#gV').textContent = Math.round(S.v * 3.6);
      const pw = $('.gpw'); pw.hidden = !trainerOn(); if (!pw.hidden) $('#gPw').textContent = Math.round(live.power);
    } else S.v *= Math.pow(.2, dt);
    world.update({ dist: S.d, lat: S.lat, v: S.v, crank: S.crank, npcs: [], yOff: S.yOff, roll: (S.lat - (ball ? S.latT : C.lanes[S.lane])) * .12 }, dt);
  };
  updShield(); if (opts.magnetStart) setTimeout(() => fx.big('🧲 Start-Magnet', '#e8392f'), 3200);
  setTimeout(() => fx.countdown(() => { S.started = true; ctl.recenter(); }, (f, ms) => ctl.beep(f, ms)), 400);
  msg(ctl.tiltOn() ? (ball ? 'Handy neigen zum Lenken' : 'Handy neigen: Spur · tippen: springen') : ball ? '◀ ▶ halten oder wischen zum Lenken' : 'Wischen: ← → Spur · ↑ springen', 2600);
  host.querySelector('[data-quit]').onclick = () => { if (!S.over) { S.over = true; finish(false, true); } };
  raf = requestAnimationFrame(frame);
  return { stop: () => { if (!S.over) { S.over = true; cancelAnimationFrame(raf); cleanup(); } }, pause: () => { cancelAnimationFrame(raf); }, resume: () => { last = performance.now(); raf = requestAnimationFrame(frame); } };
}
