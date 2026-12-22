// Verfolgungsjagd in harten Workout-Intervallen: hinter dir taucht etwas auf (je Strecke passend) und holt auf,
// wenn du unter dem Ziel trittst. Hier nur die 3D-Figur; Regeln, Anzeige und XP stehen in ride.js.
import * as THREE from 'three';

// Strecke → [Figur, Symbol, Name]
export const CHASERS = {
  dino: ['dino', '🦖', 'T-Rex'], jungle: ['dino', '🦖', 'T-Rex'], lava: ['lava', '🌋', 'Lavawelle'],
  pirate: ['ship', '🏴‍☠️', 'Piratenschiff'], tropical: ['ship', '🏴‍☠️', 'Piratenschiff'], coast: ['ship', '🏴‍☠️', 'Piratenschiff'], viking: ['ship', '⛵', 'Drachenboot'],
  alpine: ['snow', '❄️', 'Riesenschneeball'], peaks: ['snow', '❄️', 'Riesenschneeball'], himalaya: ['snow', '❄️', 'Riesenschneeball'], glacier: ['snow', '❄️', 'Riesenschneeball'], winter: ['snow', '❄️', 'Riesenschneeball'],
  space: ['ufo', '🛸', 'UFO'], moon: ['ufo', '🛸', 'UFO'], deepsea: ['shark', '🦈', 'Hai'], candy: ['candy', '🍬', 'Riesenbonbon'], mushroom: ['candy', '🍬', 'Riesenbonbon'],
  toykitchen: ['rock', '🥔', 'Riesenkartoffel'], toyroom: ['candy', '🏀', 'Riesenball'], toygarden: ['rock', '🟤', 'Mistkugel'],
  spin: ['candy', '🏐', 'Riesen-Gymnastikball'], egypt: ['sand', '🌪️', 'Sandsturm'], desert: ['sand', '🌪️', 'Sandsturm'], savanna: ['bull', '🦏', 'Nashorn'],
  farm: ['bull', '🐂', 'Stier'], meadow: ['bull', '🐂', 'Stier'], tuscany: ['bull', '🐂', 'Stier'], medieval: ['bull', '🐂', 'Stier'], lavender: ['bull', '🐂', 'Stier'],
};
// Actionszenen in freien Fahrten: je Landschaft mehrere mögliche Verfolger
const COLD = ['alpine', 'peaks', 'himalaya', 'glacier', 'winter', 'ridge'];
export function sceneFor(key, winter, nr = Math.random()) { const L = [CHASERS[key], ['rock', '🪨', 'Riesenkugel']]; if (winter || COLD.includes(key)) L.unshift(['avalanche', '🏔️', 'Lawine']); if (['jungle', 'dino', 'mushroom', 'toygarden'].includes(key)) L.push(['dino', '🦖', 'T-Rex']); const Q = L.filter(Boolean); return Q[Math.floor(nr * Q.length)]; }
export const chaserFor = key => CHASERS[key] || ['rock', '🪨', 'Felsbrocken'];

const L = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const B = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: op != null, opacity: op ?? 1 });
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; return o; };
const bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function build(kind) {
  const g = new THREE.Group(), u = g.userData; // lokal: −z = Fahrtrichtung
  switch (kind) {
    case 'rock': case 'snow': case 'candy': {
      const r = kind === 'snow' ? 2.6 : 2.2, m = kind === 'rock' ? L('#7d7468') : kind === 'snow' ? L('#f3f7fb') : L('#ff5fa2');
      const ball = mesh(new THREE.IcosahedronGeometry(r, kind === 'rock' ? 0 : 1), m, 0, r, 0); g.add(ball); u.roll = ball; u.r = r;
      if (kind === 'candy') for (let i = 0; i < 3; i++) { const t = mesh(new THREE.TorusGeometry(r * .98, .18, 6, 20), B('#ffffff')); t.rotation.y = i * Math.PI / 3; ball.add(t); }
      break; }
    case 'dino': {
      const m = L('#5f8a3a'), d = L('#3d5a26');
      const body = mesh(bx(1.8, 2, 4), m, 0, 3, 0), head = mesh(bx(1.4, 1.3, 2.2), m, 0, 4.7, -2.6), jaw = mesh(bx(1.2, .4, 1.8), d, 0, 3.9, -2.5);
      const tail = mesh(bx(.8, .8, 3.6), m, 0, 3.2, 3.4); tail.rotation.x = .25;
      const l1 = mesh(bx(.6, 2.4, .8), d, -.6, 1.2, .3), l2 = mesh(bx(.6, 2.4, .8), d, .6, 1.2, .3);
      const eye = mesh(bx(.2, .2, .2), B('#ffeb3b'), .55, 5.05, -3.2), eye2 = eye.clone(); eye2.position.x = -.55;
      g.add(body, head, jaw, tail, l1, l2, eye, eye2); g.scale.setScalar(1.6); u.legs = [l1, l2]; u.jaw = jaw; break; }
    case 'bull': {
      const m = L('#4a2f1f'), d = L('#2a1a10');
      g.add(mesh(bx(1.6, 1.5, 3), m, 0, 1.9, 0), mesh(bx(1.1, 1, 1.2), m, 0, 2.2, -1.9), mesh(bx(2, .2, .2), L('#e8e0cc'), 0, 2.8, -2));
      const legs = [[-.5, -1], [.5, -1], [-.5, 1], [.5, 1]].map(([x, z]) => mesh(bx(.35, 1.2, .35), d, x, .6, z)); g.add(...legs); u.legs = legs; break; }
    case 'avalanche': { // Lawine: rollende Schneemassen quer über den Hang, davor stiebt Pulverschnee
      const w = L('#eef4fa'), w2 = L('#d5e2ee'); u.balls = []; for (let i = 0; i < 26; i++) { const r = 1.5 + (i * 7 % 5) * .55, x = (i % 13 - 6) * 2.6, m = mesh(new THREE.IcosahedronGeometry(r, 1), i % 3 ? w : w2, x, r * .7 + (i > 12 ? 2.4 : 0), (i > 12 ? 2.6 : 0) + (i * 5 % 4) * .5); g.add(m); u.balls.push(m); }
      const dm = B('#ffffff', .35); dm.depthWrite = false; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(3 + i % 3, 1), dm); m.position.set((i - 4) * 3.8, 3 + i % 2 * 2, 4); g.add(m); (u.dust ||= []).push(m); }
      break; }
    case 'hare': { // Goldhase zum Fangen
      const m = new THREE.MeshPhongMaterial({ color: '#ffc928', emissive: '#7a4a00', specular: '#fff2b0', shininess: 90, flatShading: true });
      const body = mesh(new THREE.SphereGeometry(.42, 10, 8), m, 0, .55, 0); body.scale.set(.85, 1, 1.35); const head = mesh(new THREE.SphereGeometry(.27, 10, 8), m, 0, .98, -.5);
      g.add(body, head, mesh(new THREE.SphereGeometry(.15, 8, 6), L('#fff8dc'), 0, .62, .58)); for (const x of [-.11, .11]) { const e = mesh(new THREE.ConeGeometry(.08, .55, 6), m, x, 1.4, -.42); e.rotation.x = .3; g.add(e); }
      const legs = [[-.2, -.3], [.2, -.3], [-.22, .35], [.22, .35]].map(([x, z]) => mesh(bx(.13, .35, .2), m, x, .2, z)); g.add(...legs); g.scale.setScalar(1.7); u.legs = legs; u.hop = true; break; }
    case 'ship': {
      g.add(mesh(bx(3.6, 2, 12), L('#5a3a22'), 0, 1.6, 0), mesh(bx(3.7, 1, 2.5), L('#3a2414'), 0, 3, 4.5), mesh(new THREE.CylinderGeometry(.2, .2, 10, 6), L('#3a2616'), 0, 6.5, 0));
      const sail = mesh(bx(.15, 5.5, 6.5), L('#1d1d1d'), 0, 7, 0); sail.rotation.y = Math.PI / 2; g.add(sail);
      for (const z of [-4, 0, 4]) for (const x of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(.45, .45, .5, 8), L('#222'), x * 2, .45, z)).children.at(-1).rotation.z = Math.PI / 2;
      u.rock = true; break; }
    case 'lava': case 'sand': {
      const m = kind === 'lava' ? B('#ff5a1a') : B('#d9b98a', .82), w = 26; m.side = THREE.DoubleSide;
      const wave = mesh(new THREE.CylinderGeometry(3, 3, w, 14, 1, true, 0, Math.PI), m, 0, 0, 0); wave.rotation.z = Math.PI / 2; wave.scale.set(1.1, 1, 1.2); // Walze quer über die Straße
      g.add(wave); u.wave = wave;
      if (kind === 'lava') { const crust = mesh(bx(w, .6, 2), L('#2a1d1a'), 0, 4.6, .6); g.add(crust); u.crust = crust; }
      break; }
    case 'ufo': {
      g.add(mesh(new THREE.CylinderGeometry(1.2, 4, 1.2, 16), L('#9aa3ad'), 0, 7, 0), mesh(new THREE.SphereGeometry(1.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), B('#7fe0ff', .7), 0, 7.6, 0));
      const beam = mesh(new THREE.ConeGeometry(3.2, 7, 16, 1, true), B('#7dff9a', .22), 0, 3.4, 0); g.add(beam); u.beam = beam; u.float = true; break; }
    case 'shark': {
      const m = L('#5d7184'), body = mesh(new THREE.SphereGeometry(1.4, 10, 8), m, 0, 2.6, 0); body.scale.set(1, .9, 3.4);
      const fin = mesh(new THREE.ConeGeometry(.6, 1.8, 4), m, 0, 4, .4), tail = mesh(bx(.25, 2.4, 1.2), m, 0, 2.6, 4.6);
      g.add(body, fin, tail, mesh(bx(1.6, .25, .9), B('#f5f5f5'), 0, 2.1, -3.6)); u.tail = tail; u.float = true; break; }
  }
  return g;
}

export function makeChaser(world, kind) {
  const R = world.route, g = build(kind); g.visible = false; world.scene.add(g);
  let t = 0, gapV = null;
  return {
    kind, gap: 40,
    update(st, dt) {
      if (!g.visible) return; t += dt;
      gapV = gapV == null ? this.gap : gapV + (this.gap - gapV) * Math.min(1, dt * 3);
      let d = st.dist - gapV; if (R.loop) d = ((d % R.total) + R.total) % R.total; else d = Math.max(0, Math.min(R.total, d));
      const h = R.headAt(d), lat = (st.lat ?? 1.5) * .4, x = R.xAt(d) + Math.cos(h) * lat, z = R.zAt(d) + Math.sin(h) * lat;
      g.position.set(x, R.eleAt(d), z); g.rotation.set(0, -h, 0); const u = g.userData, v = Math.max(st.v || 0, 4);
      if (u.roll) u.roll.rotation.x -= v * dt / u.r;
      if (u.legs) u.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 9 + i * Math.PI) * .6; }); if (u.legs && kind === 'dino') g.position.y += Math.abs(Math.sin(t * 9)) * .25;
      if (u.balls) { u.balls.forEach((b, i) => { b.rotation.x -= v * dt / 2; b.position.y += Math.sin(t * 7 + i * 1.7) * .03; }); u.dust.forEach((b, i) => { b.scale.setScalar(1 + .3 * Math.sin(t * 4 + i)); b.rotation.y += dt; }); }
      if (u.hop) { const j = Math.abs(Math.sin(t * 6)); g.position.y += j * .75; g.rotation.x = Math.cos(t * 12) * .18; }
      if (u.jaw) u.jaw.rotation.x = .25 + Math.sin(t * 5) * .25;
      if (u.rock) { g.rotation.z = Math.sin(t * 2.2) * .07; g.rotation.x = Math.sin(t * 1.7) * .04; }
      if (u.wave) { u.wave.scale.y = 1 + Math.sin(t * 3) * .08; u.wave.position.y = Math.sin(t * 2) * .3; if (u.crust) u.crust.position.y = 4.6 + Math.sin(t * 2) * .3; }
      if (u.float) g.position.y += Math.sin(t * 1.8) * .4;
      if (u.beam) u.beam.material.opacity = .16 + Math.sin(t * 8) * .08;
      if (u.tail) u.tail.rotation.y = Math.sin(t * 6) * .4;
    },
    show(on) { g.visible = on; if (on) { t = 0; gapV = null; } },
    dispose() { world.scene.remove(g); g.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); },
  };
}
