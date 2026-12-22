// Feste Höhepunkte („Set-Pieces“) je Strecke wie in Konsolenspielen: an festen Stellen passiert jedes Mal etwas –
// ein Zug fährt neben dir her, eine Schafherde quert, eine Lawine donnert ins Tal, ein Vulkan bricht aus, ein Schiff
// segelt mit, Ballone steigen auf, eine Rakete startet … Dazu Aussichtsmomente: am Gipfel jedes größeren Anstiegs und
// an jeder Tunnelausfahrt schwenkt die Kamera kurz über die Landschaft.
import * as THREE from 'three';

const PLAN = {
  alpine: ['train', 'avalanche', 'herd'], winter: ['avalanche', 'train'], himalaya: ['avalanche', 'herd'], glacier: ['avalanche', 'herd'], peaks: ['avalanche', 'herd'],
  farm: ['herd', 'train', 'balloon'], meadow: ['train', 'herd', 'balloon'], tuscany: ['balloon', 'train', 'herd'], lavender: ['balloon', 'herd'], sakura: ['balloon', 'train'],
  lava: ['volcano', 'volcano'], dino: ['volcano', 'herd'], tropical: ['volcano', 'ship'], pirate: ['ship', 'volcano'], viking: ['ship', 'herd'], fjord: ['ship', 'train'],
  coast: ['ship', 'balloon'], lake: ['ship', 'train'], space: ['rocket', 'rocket'], moon: ['rocket'], deepsea: ['whale', 'whale'], clouds: ['zeppelin', 'balloon'],
  candy: ['balloon', 'zeppelin'], toykitchen: ['balloon'], toyroom: ['zeppelin', 'balloon'], toygarden: ['balloon'], mushroom: ['balloon', 'zeppelin'], egypt: ['herd', 'balloon'], desert: ['herd', 'balloon'], savanna: ['herd', 'balloon'],
  spin: [], jungle: ['volcano', 'herd'], medieval: ['herd', 'balloon'], rome: ['herd', 'balloon'], autumn: ['train', 'balloon'], forest: ['train', 'herd'], wonders: ['balloon', 'train'],
};
const HERD = { egypt: ['camel', 'Kamelkarawane kreuzt!'], desert: ['camel', 'Kamelkarawane kreuzt!'], savanna: ['zebra', 'Zebraherde kreuzt!'], himalaya: ['yak', 'Yaks auf der Straße!'],
  dino: ['dino', 'Dino-Herde kreuzt!'], farm: ['cow', 'Kühe auf der Straße!'], alpine: ['cow', 'Kühe auf der Straße!'], jungle: ['tapir', 'Tapire kreuzen!'] };
export const SET_TEXT = {
  train: '🚂 Zug von hinten!', avalanche: '🏔️ Lawine!', volcano: '🌋 Vulkanausbruch!', ship: '⛵ Schiff in Sicht!', balloon: '🎈 Ballone steigen auf!',
  rocket: '🚀 Raketenstart!', whale: '🐋 Wal über dir!', zeppelin: '🛸 Luftschiff!', herd: '🐑 Schafe auf der Straße!',
};

const M = new Map(); // Materialien wiederverwenden
const mat = (c, glow) => { const k = c + (glow ? 'g' : ''); if (!M.has(k)) M.set(k, glow ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c, flatShading: true })); return M.get(k); };
const box = (w, h, d, c, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); m.castShadow = true; return m; };
const ball = (r, c, x = 0, y = 0, z = 0, glow) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 7), mat(c, glow)); m.position.set(x, y, z); return m; };
const cyl = (r1, r2, h, c, x = 0, y = 0, z = 0, glow) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 10), mat(c, glow)); m.position.set(x, y, z); return m; };

// Bausteine (lokal: +z = vorwärts, +x = rechts)
function train() {
  const g = new THREE.Group(), cars = [];
  const loco = new THREE.Group(); loco.add(box(3, 2.6, 10, '#2b3a55', 0, 2.1, 0), box(3.1, 1, 10.4, '#c8302c', 0, .9, 0), cyl(.7, .7, 1.4, '#222', 0, 3.9, -3.4), box(3.1, .5, 3, '#c8302c', 0, 3.6, 3));
  cars.push(loco);
  for (let i = 1; i < 5; i++) { const c = new THREE.Group(); c.add(box(2.9, 2.5, 11, ['#3a6ea5', '#e8e2d0', '#3a6ea5', '#5a8a4a'][i - 1], 0, 2.1, 0), box(2.95, .6, 10, '#222', 0, 2.6, 0)); cars.push(c); }
  const puffs = []; for (let i = 0; i < 8; i++) { const p = ball(.9, '#e8e8e8'); p.visible = false; puffs.push(p); g.add(p); }
  cars.forEach(c => g.add(c)); return { g, cars, puffs };
}
function animal(kind) {
  const C = { sheep: ['#f1efe8', '#2a2a2a', .8], cow: ['#f4f1ea', '#3b2a1f', 1.3], camel: ['#c9a06a', '#8a6a42', 1.5], yak: ['#3a2c22', '#1c1410', 1.2], zebra: ['#f3f3f3', '#111', 1.1], dino: ['#5f8a3a', '#3d5a26', 2.2], tapir: ['#3a3a40', '#222', .9] }[kind] || ['#f1efe8', '#2a2a2a', .8];
  const [b, h, s] = C, g = new THREE.Group();
  g.add(box(.7 * s, .6 * s, 1.2 * s, b, 0, .9 * s, 0), box(.35 * s, .4 * s, .45 * s, h, 0, (kind === 'dino' ? 1.6 : 1.15) * s, .75 * s));
  if (kind === 'camel') g.add(box(.5 * s, .4 * s, .5 * s, b, 0, 1.35 * s, 0));
  if (kind === 'dino') g.add(box(.3 * s, .3 * s, 1.2 * s, b, 0, 1 * s, -1 * s), box(.3 * s, .9 * s, .3 * s, b, 0, 1.3 * s, .6 * s));
  for (const [x, z] of [[-.25, .4], [.25, .4], [-.25, -.4], [.25, -.4]]) g.add(box(.14 * s, .6 * s, .14 * s, h, x * s, .3 * s, z * s));
  return g;
}
function ship(pirate) {
  const g = new THREE.Group(), sail = pirate ? '#1d1d1d' : '#c83a2e';
  g.add(box(4.5, 2, 16, pirate ? '#5a3a22' : '#7a5232', 0, 1, 0), box(4.6, .6, 3, '#4a2e18', 0, 2.2, 6.5), cyl(.25, .25, 13, '#3a2616', 0, 8, 0));
  const s = box(.15, 7, 8, sail, 0, 8.5, 0); s.rotation.y = Math.PI / 2; s.scale.set(1, 1, 1); g.add(s);
  if (!pirate) g.add(box(.6, 3, .6, '#c9a23a', 0, 3, -8.4)); else g.add(box(.1, 1.6, 2.4, '#111', 0, 15, 0));
  return g;
}
function balloon(c1, c2) {
  const g = new THREE.Group(); g.add(ball(5, c1, 0, 10, 0), box(1.6, 1.2, 1.6, '#7a5a3a', 0, 3, 0));
  const band = cyl(5.05, 5.05, 2, c2, 0, 10, 0); g.add(band); return g;
}
function rocket() {
  const g = new THREE.Group(); g.add(cyl(2, 2, 26, '#f2f2f2', 0, 13, 0), cyl(0, 2, 6, '#d33', 0, 29, 0), box(1, 6, 4, '#d33', 2.4, 3, 0), box(1, 6, 4, '#d33', -2.4, 3, 0));
  const fl = cyl(1.8, .2, 9, '#ffb347', 0, -4.5, 0, true); fl.visible = false; g.add(fl); g.userData.flame = fl;
  const tower = box(2, 34, 2, '#666', 6, 17, 0); return { g, tower };
}
function whale() { const g = new THREE.Group(); const b = ball(4, '#2f4a68'); b.scale.set(1, .8, 3.2); g.add(b, box(7, .3, 2.2, '#2f4a68', 0, 0, -12)); const belly = ball(3.2, '#b9c6cf', 0, -1.2, 1); belly.scale.set(1, .5, 3); g.add(belly); return g; }
function zeppelin() { const g = new THREE.Group(); const b = ball(5, '#b8bec6'); b.scale.set(1, 1, 3.6); g.add(b, box(2, 1.6, 5, '#5a4a3a', 0, -5.6, 2), box(6, .3, 3, '#b8bec6', 0, 0, -15), box(.3, 6, 3, '#b8bec6', 0, 0, -15)); return g; }
function volcano(lava) {
  const g = new THREE.Group(); const cone = new THREE.Mesh(new THREE.ConeGeometry(160, 230, 9, 1, true), mat(lava ? '#2a1d1a' : '#4a3c30')); cone.position.y = 100; g.add(cone);
  g.add(cyl(32, 40, 6, '#ff5a1a', 0, 213, 0, true));
  const blobs = []; for (let i = 0; i < 26; i++) { const b = ball(4 + Math.random() * 5, i % 3 ? '#ff7a1a' : '#ffd23a', 0, 215, 0, true); b.visible = false; blobs.push(b); g.add(b); }
  const smoke = []; for (let i = 0; i < 14; i++) { const s = ball(14 + Math.random() * 10, '#3a3533'); s.visible = false; smoke.push(s); g.add(s); }
  return { g, blobs, smoke };
}

export function buildSets(world, opt = {}) {
  const R = world.route, key = R.themeKey, scene = world.scene, th = R.theme;
  if (R.total < 2500) return null;
  // Kombi-Strecken: je Zone das erste Set-Piece ihrer Landschaft, in der Zonenmitte
  const ZL = R.zones ? R.zones.map(Z => [(PLAN[Z.key] || ['herd'])[0], (Z.from + Z.to) / 2 / R.total]).filter(x => x[0]) : null;
  const list = ZL ? ZL.map(x => x[0]) : (PLAN[key] || ['train', 'herd', 'balloon']).slice(); if (!list.length) return null;
  const fr = ZL ? ZL.map(x => x[1]) : list.length === 1 ? [.45] : list.length === 2 ? [.3, .7] : [.2, .5, .8];
  const sets = list.map((kind, i) => {
    if (kind === 'ship' && R.water == null) kind = 'balloon';
    if (kind === 'train' && (R.roadW || 3.3) < 2.6 && !['fjord', 'lake', 'alpine'].includes(key)) kind = 'balloon';
    let d = fr[i] * R.total; for (let k = 0; k < 40 && R.tunnelAt?.(d, 400); k++) d += 250; // nicht im Tunnel
    return { kind, d, side: i % 2 ? -1 : 1, on: false, done: false, t: 0, obj: null };
  });
  const climbs = (R.climbs || []).filter(c => c.gain >= 60);
  let wasTun = false, panoLast = -1e9; const tmp = new THREE.Vector3();

  const W = (d, lat, up = 0) => { const h = R.headAt(d), x = R.xAt(d) + Math.cos(h) * lat, z = R.zAt(d) + Math.sin(h) * lat; return tmp.set(x, (R.heightAt ? R.heightAt(x, z) : R.eleAt(d)) + up, z); };
  const orient = (o, d) => { o.rotation.set(0, -R.headAt(d), 0); }; // lokal −z = Fahrtrichtung wie beim Fahrer
  const wrap = d => R.loop ? ((d % R.total) + R.total) % R.total : Math.max(0, Math.min(R.total, d));
  const say = (kind, txt) => world.onSet?.(kind, txt);
  // Seite wählen, auf der ein fernes Objekt am ehesten vor dem Fahrer liegt (Kurven!)
  const bestSide = (d0, ahead, lat) => { const h = R.headAt(d0), fx = Math.sin(h), fz = -Math.cos(h), x0 = R.xAt(d0), z0 = R.zAt(d0); let best = 1, bv = -2;
    for (const sd of [1, -1]) { const p = W(wrap(d0 + ahead), sd * lat), dx = p.x - x0, dz = p.z - z0, c = (dx * fx + dz * fz) / Math.hypot(dx, dz); if (c > bv) { bv = c; best = sd; } } return best; };

  function start(s, st) {
    s.on = true; s.t = 0; const d0 = st.dist, key = R.themeKeyAt ? R.themeKeyAt(d0) : R.themeKey;
    switch (s.kind) {
      case 'train': { const o = train(); s.obj = o; scene.add(o.g); s.td = d0 - 45; s.lat = s.side * (13 + (R.roadW || 3.3)); say('train', SET_TEXT.train); break; }
      case 'herd': { const [k, txt] = HERD[key] || ['sheep', SET_TEXT.herd]; const g = new THREE.Group(); s.an = []; const n = k === 'dino' ? 5 : 9;
        for (let i = 0; i < n; i++) { const a = animal(k); a.userData = { dd: 95 + (Math.random() - .5) * 16, l0: -s.side * (3 + Math.random() * 15), sp: 1 + Math.random() * .6, ph: Math.random() * 6 }; s.an.push(a); g.add(a); }
        s.obj = { g }; scene.add(g); s.hd = d0; say('herd', txt); break; }
      case 'avalanche': { const g = new THREE.Group(); s.parts = []; for (let i = 0; i < 46; i++) { const b = ball(3 + Math.random() * 4, i % 4 ? '#f4f7fb' : '#dfe6ee'); b.userData = { a: Math.random() * 30, l: Math.random() * 30, v: .7 + Math.random() * .6 }; s.parts.push(b); g.add(b); }
        s.obj = { g }; scene.add(g); s.ad = d0 + 170; world.shake = Math.max(world.shake || 0, .5); say('avalanche', SET_TEXT.avalanche); break; }
      case 'volcano': { const o = volcano(key === 'lava'); s.obj = o; const sd = bestSide(d0, 600, 300), p = W(wrap(d0 + 600), sd * 300); o.g.position.set(p.x, p.y - 20, p.z); scene.add(o.g); say('volcano', SET_TEXT.volcano); break; }
      case 'ship': { let lat = 0; if (R.eleAt(d0) - R.water < 25) for (const l of [30, 45, 60, 80]) { const f = [1, -1].find(sd => W(wrap(d0 + 120), sd * l).y < R.water - .3); if (f) { lat = f * l; break; } } /* Wasser in Sichtweite? sonst Ballone */
        if (!lat) { s.kind = 'balloon'; s.on = false; return start(s, st); }
        const o = ship(key === 'pirate'); s.obj = { g: o }; scene.add(o); s.sd = d0 + 70; s.lat = lat; say('ship', SET_TEXT.ship); break; }
      case 'balloon': { const g = new THREE.Group(); s.bl = []; const C = [['#e94b3c', '#f5c542'], ['#3a8fd8', '#ffffff'], ['#4fbf6a', '#f08a24'], ['#9b59b6', '#f1c40f'], ['#f06292', '#80deea'], ['#ffb300', '#5d4037']];
        for (let i = 0; i < 6; i++) { const b = balloon(...C[i]); const p = W(wrap(d0 + 130 + i * 40), (i % 2 ? -1 : 1) * (26 + i * 12)); b.position.copy(p); b.userData = { y0: p.y, v: 1.2 + Math.random() * .9, dl: Math.random() * 6 }; s.bl.push(b); g.add(b); }
        s.obj = { g }; scene.add(g); say('balloon', SET_TEXT.balloon); break; }
      case 'rocket': { const o = rocket(); s.obj = o; const p = W(wrap(d0 + 400), bestSide(d0, 400, 170) * 170); o.g.scale.setScalar(2.2); o.tower.scale.setScalar(2.2); o.tower.position.multiplyScalar(2.2).add(p); o.g.position.copy(p); s.y0 = p.y; scene.add(o.g, o.tower); say('rocket', '🚀 Countdown … 3 · 2 · 1'); break; }
      case 'whale': case 'zeppelin': { const o = s.kind === 'whale' ? whale() : zeppelin(); s.obj = { g: o }; scene.add(o); s.wd = d0 + 40; say(s.kind, SET_TEXT[s.kind]); break; }
    }
  }
  function stop(s) { s.on = false; s.done = true; if (s.obj) { scene.remove(s.obj.g); if (s.obj.tower) scene.remove(s.obj.tower); s.obj.g.traverse(o => o.geometry?.dispose?.()); s.obj.tower?.geometry?.dispose?.(); s.obj = null; } }

  function step(s, st, dt) {
    s.t += dt; const t = s.t; // Tempo aus der tatsächlichen Bewegung (st.v kann hinterherhinken)
    if (s.lastD != null && dt > 0) { let dd = st.dist - s.lastD; if (R.loop && Math.abs(dd) > R.total / 2) dd -= Math.sign(dd) * R.total; if (Math.abs(dd) < 60) s.vm = (s.vm ?? dd / dt) + (dd / dt - (s.vm ?? dd / dt)) * Math.min(1, dt * 2); }
    s.lastD = st.dist; const v = Math.max(st.v || 0, s.vm || 0, 3);
    switch (s.kind) {
      case 'train': { const sp = Math.max(v + 6, 14); s.td += sp * dt; const o = s.obj;
        o.cars.forEach((c, i) => { const d = wrap(s.td - i * 11.5); c.position.copy(W(d, s.lat, .1)); orient(c, d); });
        o.puffs.forEach((p, i) => { const k = ((t * 1.6 + i / o.puffs.length) % 1); if (k < .05) p.userData.at = o.cars[0].position.clone(); if (p.userData.at) { p.visible = true; p.position.copy(p.userData.at).add(new THREE.Vector3(0, 4.4 + k * 6, 0)); p.scale.setScalar(.6 + k * 2.2); } });
        if (t > 4 && t < 4.1) world.onSet?.('horn'); if (t > 34 || s.td - st.dist > 260) stop(s); break; }
      case 'herd': { for (const a of s.an) { const u = a.userData, lat = u.l0 + s.side * u.sp * Math.max(0, t - .5) * (Math.abs(st.dist - (s.hd + u.dd)) < 6 ? 2.2 : 1); const d = wrap(s.hd + u.dd);
          a.position.copy(W(d, lat, Math.abs(Math.sin(t * 7 + u.ph)) * .12)); a.rotation.y = -R.headAt(d) + (s.side > 0 ? Math.PI / 2 : -Math.PI / 2); }
        if (t > 40 || st.dist - s.hd > 160) stop(s); break; }
      case 'avalanche': { const k = Math.min(1, t / 9);
        for (const b of s.parts) { const u = b.userData, lat = s.side * (170 - k * 120 * u.v + u.l), d = wrap(s.ad + u.a - 15); b.position.copy(W(d, lat, 2 + Math.sin(t * 3 + u.a) * 1.5)); b.scale.setScalar((.5 + k * 1.3) * (t > 11 ? Math.max(0, 1 - (t - 11) / 3) : 1)); }
        if (t < 6) world.shake = Math.max(world.shake || 0, .25); if (t > 14) stop(s); break; }
      case 'volcano': { const o = s.obj;
        o.blobs.forEach((b, i) => { const ph = (t * .45 + i / o.blobs.length) % 1, a = i * 2.39, sp = 55 + (i % 5) * 12; if (t < 1.5) { b.visible = false; return; } b.visible = t < 20;
          b.position.set(Math.cos(a) * sp * ph * .9, 215 + sp * 1.8 * ph - 120 * ph * ph, Math.sin(a) * sp * ph * .9); });
        o.smoke.forEach((m, i) => { const ph = (t * .12 + i / o.smoke.length) % 1; m.visible = t > 1; m.position.set(Math.sin(i) * 20 + ph * 60, 225 + ph * 260, Math.cos(i * 1.7) * 20); m.scale.setScalar(1 + ph * 2.5); });
        if (t > 1.5 && t < 2) world.shake = Math.max(world.shake || 0, .7); if (t > 24) stop(s); break; }
      case 'ship': { s.sd += v * .8 * dt; const d = wrap(s.sd), p = W(d, s.lat); p.y = Math.max(R.water ?? -1e9, p.y - 1) + Math.sin(t * 1.3) * .25; s.obj.g.position.copy(p); orient(s.obj.g, d); s.obj.g.rotation.z = Math.sin(t * .9) * .05;
        if (t > 40) stop(s); break; }
      case 'balloon': { for (const b of s.bl) { const u = b.userData; b.position.y = u.y0 + Math.max(0, t - u.dl) * u.v; b.position.x += Math.sin(t * .2 + u.dl) * .02; } if (t > 60) stop(s); break; }
      case 'rocket': { const o = s.obj, T = Math.max(0, t - 5); o.g.userData.flame.visible = t > 4.5; o.g.userData.flame.scale.set(1, .8 + Math.random() * .5, 1); o.g.position.y = s.y0 + 5 * T * T;
        if (t > 4.9 && t < 5.15) world.onSet?.('liftoff'); if (t > 4.9 && t < 8.5) world.shake = Math.max(world.shake || 0, .35); if (t > 26) stop(s); break; }
      case 'whale': case 'zeppelin': { const g = s.obj.g, k = t / 22, d = wrap(s.wd + (s.kind === 'zeppelin' ? v * t : 0)), lat = s.side * (60 - k * 120), up = s.kind === 'whale' ? 16 + Math.sin(t * .6) * 3 : 45;
        g.position.copy(W(d, lat, up)); g.rotation.y = -R.headAt(d) + (s.side > 0 ? -Math.PI / 2 : Math.PI / 2) + (s.kind === 'zeppelin' ? .9 * s.side : 0); g.rotation.z = Math.sin(t) * .05;
        if (t > 24) stop(s); break; }
    }
  }

  return {
    sets,
    update(st, dt) {
      const d = st.dist;
      for (const s of sets) {
        const ahead = R.loop ? ((s.d - d) % R.total + R.total) % R.total : s.d - d;
        if (!s.on && !s.done && ahead > 0 && ahead < 120 && (st.v || 0) > 1) start(s, st);
        if (s.on) step(s, st, Math.min(dt, .25));
        if (s.done && ahead > 600 && ahead < R.total - 300) s.done = false; // nächste Runde wieder
      }
      // Aussicht: Gipfel und Tunnelausfahrt
      const now = performance.now(), tun = !!R.tunnelAt?.(d, 0);
      if (wasTun && !tun && now - panoLast > 20000) { panoLast = now; say('tunnel', '✨ Licht am Ende des Tunnels'); world.cinematic?.(3.2, 7); }
      wasTun = tun;
      for (const c of climbs) { const past = d - c.to; if (past > 0 && past < 25 && c.seen !== Math.floor((st.odo ?? d) / R.total) && now - panoLast > 20000) { c.seen = Math.floor((st.odo ?? d) / R.total); panoLast = now; say('summit', `⛰️ Gipfel${c.name ? ' ' + c.name : ''}: Aussicht genießen!`); if (world.highlight && world.profile?.tvCam !== false) world.highlight('summit', st, c); else world.cinematic?.(4.5, 7); } }
    },
    dispose() { for (const s of sets) if (s.on) stop(s); },
  };
}
