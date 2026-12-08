// Fun-Modus (nur freie Fahrten): Boost-Ringe, Sprungrampen mit Zeitlupen-Kamera, Gänse-Eskorte und Wortspiel-Schilder.
// Alles rein optisch: Tempo, Strecke und Wertung bleiben unverändert.
// Außerdem Fotospots (alle Fahrten): Kamera-Symbol an schönen Stellen, beim Durchfahren entsteht ein Foto fürs Album.
import * as THREE from 'three';
import { tr } from './i18n.js';

export const PUNS = ['Hier wird nicht gebremst, hier wird gelebt', 'Kette rechts, Kopf frei', 'Speichen ist Silber, Treten ist Gold', 'Radlos? Nicht auf dieser Strecke!', 'Ein Platten kommt selten allein', 'Gänse haben Vorfahrt', 'Ohne Fleiß kein Kreis', 'Bergab ist auch eine Haltung', 'Schalt mal einen Gang runter', 'Lass die Pedale sprechen', 'Achtung: Rückenwind nur gegen Aufpreis', 'Wer bremst, verliert. Wer tritt, gewinnt Kuchen', 'Sattelfest seit heute Morgen', 'Hier wohnt der Muskelkater', 'Watt? Schon wieder bergauf?', 'Langsam fahren: spielende Wadenkrämpfe'];
const NOFUN = new Set(['space', 'moon', 'deepsea', 'spin']);
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const L = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });

function goose() {
  const g = new THREE.Group(), w = L('#f4f1ea'), o = L('#ff9a1f');
  const body = new THREE.Mesh(new THREE.SphereGeometry(.32, 8, 6), w); body.scale.set(1, .85, 1.5); body.position.y = .42;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, .5, 6), w); neck.position.set(0, .78, -.36); neck.rotation.x = -.25;
  const head = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), w); head.position.set(0, 1.04, -.44);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.05, .2, 5), o); beak.rotation.x = -Math.PI / 2; beak.position.set(0, 1.02, -.6);
  const eye = new THREE.Mesh(new THREE.BoxGeometry(.03, .03, .03), new THREE.MeshBasicMaterial({ color: '#111' })); eye.position.set(.1, 1.07, -.5); const eye2 = eye.clone(); eye2.position.x = -.1;
  const legs = [-.1, .1].map(x => { const l = new THREE.Mesh(new THREE.BoxGeometry(.05, .26, .05), o); l.position.set(x, .13, 0); return l; });
  const wings = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.BoxGeometry(.05, .22, .55), L('#dcd7cc')); m.position.set(s * .3, .5, .05); return m; });
  g.add(body, neck, head, beak, eye, eye2, ...legs, ...wings); g.userData = { legs, wings }; g.scale.setScalar(.8);
  return g;
}

export function buildFun(world) {
  const R = world.route, th = R.theme || {}, scene = world.scene, root = new THREE.Group(); scene.add(root);
  const W = R.roadW || 3.3, T = R.total, F = { rings: 0, ringsAll: 0, jumps: 0 };
  const along = (d, lat, y) => { const h = R.headAt(d); return [R.xAt(d) + Math.cos(h) * lat, R.eleAt(d) + y, R.zAt(d) + Math.sin(h) * lat, h]; };
  const free = (d, pad = 30) => !R.tunnelAt?.(d, pad) && Math.abs(R.gradeAt(d)) < 6;
  // Boost-Ringe
  const ringGeo = new THREE.TorusGeometry(2.1, .16, 8, 32), ringMat = new THREE.MeshBasicMaterial({ color: '#ffd23f' }), rings = [];
  for (let d = 420; d < T - 150; d += 760 + (rings.length % 3) * 140) { if (!free(d)) continue; const m = new THREE.Mesh(ringGeo, ringMat.clone()); const [x, y, z, h] = along(d, 1.2, 2.15); m.position.set(x, y, z); m.rotation.y = -h; root.add(m); rings.push({ d, m, hit: false }); }
  F.ringsAll = rings.length; F.dbg = { rings, ramps: null, signs: null };
  // Sprungrampen (über die ganze Straßenbreite, nur auf flachen Stücken)
  const rampTex = tex(256, 64, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#1b1b1b' : '#ffb400'; x.beginPath(); x.moveTo(i * 36 - 20, h); x.lineTo(i * 36 + 12, 0); x.lineTo(i * 36 + 48, 0); x.lineTo(i * 36 + 16, h); x.fill(); } });
  const RL = 3.4, RH = .55, rampGeo = new THREE.BoxGeometry(W * .92, .08, Math.hypot(RL, RH)), rampMat = new THREE.MeshLambertMaterial({ map: rampTex }), ramps = [];
  for (let d = 1100; d < T - 250; d += 1500) { let dd = d; while (dd < d + 400 && !(free(dd, 40) && Math.abs(R.gradeAt(dd)) < 3 && Math.abs(R.gradeAt(dd + RL)) < 3)) dd += 20; if (dd >= d + 400) continue;
    const m = new THREE.Mesh(rampGeo, rampMat); const [x, y, z, h] = along(dd + RL / 2, 0, .1 + RH / 2); m.position.set(x, y, z); m.rotation.order = 'YXZ'; m.rotation.y = -h; m.rotation.x = Math.atan2(RH, RL); m.castShadow = m.receiveShadow = true; root.add(m); ramps.push({ d: dd, m }); }
  // Wortspiel-Schilder am Rand
  const puns = [...PUNS].sort(() => Math.random() - .5), signs = [];
  for (let d = 650, i = 0; d < T - 100 && i < 16; d += 1250, i++) { if (R.tunnelAt?.(d, 20)) continue; const txt = tr(puns[i % puns.length]) || puns[i % puns.length];
    const t = tex(512, 256, (x, w, h) => { x.fillStyle = '#fffbe8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d9480f'; x.lineWidth = 14; x.strokeRect(7, 7, w - 14, h - 14); x.fillStyle = '#222'; x.textAlign = 'center'; x.textBaseline = 'middle';
      let fs = 54; x.font = `800 ${fs}px "Barlow Condensed", Impact, sans-serif`; const words = txt.split(' '), lines = []; let cur = '';
      for (const wd of words) { const tst = cur ? cur + ' ' + wd : wd; if (x.measureText(tst).width > w - 60 && cur) { lines.push(cur); cur = wd; } else cur = tst; } lines.push(cur);
      if (lines.length > 3) { fs = 40; x.font = `800 ${fs}px "Barlow Condensed", Impact, sans-serif`; } lines.slice(0, 4).forEach((l, k) => x.fillText(l, w / 2, h / 2 + (k - (Math.min(4, lines.length) - 1) / 2) * fs * 1.1, w - 40)); });
    const g = new THREE.Group(), board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshLambertMaterial({ map: t })); board.position.y = 2.2;
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.7, .08), L('#6b4a2b')); back.position.set(0, 2.2, -.05);
    for (const px of [-1.3, 1.3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.12, 2.2, .12), L('#6b4a2b')); p.position.set(px, 1.1, -.05); g.add(p); }
    g.add(back, board); const side = i % 2 ? -1 : 1, [x, , z, h] = along(d, side * (W / 2 + 2.2), 0); g.position.set(x, R.heightAt(x, z), z); g.rotation.y = -h + side * .25; g.scale.setScalar(1.35); root.add(g); signs.push(g); }
  F.dbg.ramps = ramps; F.dbg.signs = signs;
  // Gänse-Eskorte
  const geese = NOFUN.has(R.themeKey) || th.underwater || th.indoor ? [] : [0, 1, 2].map(() => { const g = goose(); g.visible = false; root.add(g); return g; });
  let gState = 0, gT = 0, gNext = 900 + Math.random() * 600, gBack = 0, t = 0, prev = null, jump = null, honkT = 0;
  F.update = (st, dt) => {
    dt = Math.min(dt || 0, .25); t += dt; const on = st.free !== false; root.visible = on; if (!on) { world.funCam = 0; world.slowmo = 1; return; }
    const dm = R.loop ? ((st.dist % T) + T) % T : st.dist, wrap = prev != null && dm < prev - 50; if (wrap) { rings.forEach(r => { r.hit = false; r.m.visible = true; }); }
    const step = prev == null ? 0 : dm - prev, crossed = d => prev != null && !wrap && step < 30 && prev < d && dm >= d; // Sprünge (Teleport, Wiedereinstieg) zählen nicht
    for (const r of rings) { r.m.rotation.z += dt * 1.4; if (!r.hit) { r.m.material.color.setHSL(.13, 1, .55 + Math.sin(t * 6) * .12); if (crossed(r.d)) { r.hit = true; F.rings++; r.m.visible = false; world.funFov = 1; world.onSet?.('ring', `💫 ${tr('Boost-Ring') || 'Boost-Ring'} ${F.rings}/${F.ringsAll}`); } } }
    if (world.funFov > 0) world.funFov = Math.max(0, world.funFov - dt * .9);
    // Rampe hoch, dann Sprung mit Zeitlupen-Seitenkamera
    const rider = world.rider.root;
    for (const r of ramps) if (dm >= r.d && dm < r.d + RL && !jump) rider.position.y += (dm - r.d) / RL * RH;
    for (const r of ramps) if (crossed(r.d + RL) && !jump && step / Math.max(dt, .001) > 3) { jump = { t: 0, dur: 1.25 }; F.jumps++; world.onSet?.('jump', '🛹 ' + (tr('Zeitlupen-Sprung!') || 'Zeitlupen-Sprung!')); }
    if (jump) { jump.t += dt; const u = Math.min(1, jump.t / jump.dur); rider.position.y += RH * (1 - u) + 1.9 * Math.sin(Math.PI * u); rider.rotation.z += Math.sin(u * Math.PI * 2) * .18; world.funCam = Math.sin(Math.PI * Math.min(1, u * 1.15)); world.slowmo = world.profile?.reduceMotion === true ? 1 : 1 - .68 * Math.sin(Math.PI * u); if (u >= 1) { jump = null; world.funCam = 0; world.slowmo = 1; world.shake = .8; } }
    // Gänse: tauchen ab und zu auf, watscheln hinterher und bleiben irgendwann zurück
    if (geese.length) {
      if (gState === 0 && st.dist > gNext) { gState = 1; gT = 0; gBack = 0; geese.forEach(g => g.visible = true); world.onSet?.('geese', '🪿 ' + (tr('Gänse-Eskorte!') || 'Gänse-Eskorte!')); honkT = 1; }
      if (gState === 1) { gT += dt; if (gT > 75) gBack += dt * Math.max(2, (st.v || 0) * .6); if (gBack > 60) { gState = 0; geese.forEach(g => g.visible = false); gNext = st.dist + 2600 + Math.random() * 2400; }
        honkT -= dt; if (honkT <= 0) { honkT = 9 + Math.random() * 12; world.onSet?.('honk'); }
        const Lr = st.lat ?? 1.5, v = Math.max(st.v || 0, 1);
        geese.forEach((g, i) => { let d = st.dist + 1 - i * 1 - gBack; if (R.loop) d = ((d % T) + T) % T; else d = Math.max(0, d);
          const lat = Lr + 1.05 + (i % 2) * .55, [x, y, z, h] = along(d, lat, .1); const hop = Math.abs(Math.sin(t * 11 + i)) * .08;
          g.position.set(x, y + hop, z); g.rotation.set(0, -h, Math.sin(t * 11 + i) * .14); const U = g.userData;
          U.legs.forEach((l, k) => { l.rotation.x = Math.sin(t * 11 + i + k * Math.PI) * .7; }); const flap = v > 9 ? Math.sin(t * 18 + i) * .9 : .1; U.wings[0].rotation.z = flap; U.wings[1].rotation.z = -flap; }); }
    }
    prev = dm;
  };
  F.dispose = () => { scene.remove(root); world.funCam = 0; world.slowmo = 1; world.funFov = 0; root.traverse(o => { o.geometry?.dispose?.(); const m = o.material; if (m) { m.map?.dispose?.(); m.dispose?.(); } }); };
  return F;
}

// Fotospots: Gipfel der Anstiege, sonst zwei schöne Stellen. onShot(i, n) macht das Foto (ride.js).
export function buildPhotos(world, onShot) {
  const R = world.route, T = R.total, W = R.roadW || 3.3, scene = world.scene, root = new THREE.Group(); scene.add(root);
  let ds = (R.climbs || []).map(c => Math.min(T - 40, c.to + 25)).filter(d => d > 200);
  for (const f of [.3, .62, .86]) if (ds.length < 3) ds.push(T * f);
  ds = [...new Set(ds.map(Math.round))].sort((a, b) => a - b).filter((d, i, a) => !i || d - a[i - 1] > 400).slice(0, 5);
  const icon = tex(128, 128, (x, w, h) => { x.fillStyle = 'rgba(20,20,30,.78)'; x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 6; x.stroke(); x.font = '64px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('📷', 64, 70); });
  const spots = ds.map((d, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: icon, depthWrite: false })); const h = R.headAt(d), lat = W / 2 + 1.4; s.position.set(R.xAt(d) + Math.cos(h) * lat, R.eleAt(d) + 3.2, R.zAt(d) + Math.sin(h) * lat); s.scale.setScalar(1.3); root.add(s); return { d, s, i, done: false, y: s.position.y }; });
  let prev = null, t = 0;
  return {
    n: spots.length,
    update(st, dt) { t += dt || 0; const dm = R.loop ? ((st.dist % T) + T) % T : st.dist, wrap = prev != null && dm < prev - 50; if (wrap) spots.forEach(p => { p.done = false; p.s.visible = true; });
      for (const p of spots) { p.s.position.y = p.y + Math.sin(t * 2 + p.i) * .25; if (!p.done && prev != null && !wrap && dm - prev < 30 && prev < p.d && dm >= p.d) { p.done = true; p.s.visible = false; onShot?.(p.i, spots.length); } }
      prev = dm; },
    dispose() { scene.remove(root); icon.dispose(); spots.forEach(p => p.s.material.dispose()); },
  };
}
