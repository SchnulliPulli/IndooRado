// Boss-Kämpfe: große Figur vor dem Fahrer, die Treffer kassiert, zurückschlägt, besiegt wird oder flieht.
// Hier nur die 3D-Figur und ihre Effekte; Regeln, Energie und XP stehen in ridex.js.
import * as THREE from 'three';

const L = c => new THREE.MeshStandardMaterial({ color: c, roughness: .8, metalness: 0, flatShading: true });
const G = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: op != null, opacity: op ?? 1, depthWrite: op == null });
const at = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; return o; };
const bx = (w, h, d) => new THREE.BoxGeometry(w, h, d), ico = (r, n = 1) => new THREE.IcosahedronGeometry(r, n), cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n);
const grp = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };

// Alle Figuren schauen nach +z (zum Fahrer hin), Füße bei y = 0
function build(kind) {
  const g = new THREE.Group(), u = g.userData = { arms: [], legs: [], wings: [], tails: [], hover: 0 };
  const eyes = (p, x, y, z, r, c = '#fff27a') => { u.eyes = G(c); for (const s of [-1, 1]) p.add(at(ico(r, 1), u.eyes, s * x, y, z)); };
  if (kind === 'drache') {
    const m = L('#b3382e'), d = L('#7a1f22'), b = L('#f0b35a'); u.hover = 3.2;
    const body = at(ico(1.5), m, 0, 2.2, 0); body.scale.set(1, .95, 1.5); g.add(body); const belly = at(ico(1.25), b, 0, 1.95, .55); belly.scale.set(.85, .8, 1.2); g.add(belly);
    let px = 0, py = 3, pz = 1.6; for (let i = 0; i < 4; i++) { g.add(at(ico(.62 - i * .05), m, px, py, pz)); py += .5; pz += .42; }
    const head = u.head = grp(0, 5.1, 3.3); g.add(head); const sk = at(bx(1.1, .8, 1.3), m); head.add(sk, at(bx(.8, .45, .9), m, 0, -.05, 1)); u.jaw = at(bx(.75, .22, .95), d, 0, -.45, .85); head.add(u.jaw); eyes(head, .38, .25, .6, .15);
    for (const s of [-1, 1]) { const h = at(cone(.16, .9), b, s * .4, .75, -.5); h.rotation.x = -.7; head.add(h); head.add(at(ico(.09, 0), d, s * .2, .12, 1.45)); }
    for (let i = 0; i < 6; i++) g.add(at(cone(.22, .6, 4), b, 0, 3.75 - i * .18, .6 - i * .55));
    for (const s of [-1, 1]) { const w = grp(s * .9, 3, -.2), sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(4.6, 1.6); sh.lineTo(4.2, .1); sh.lineTo(3, -.9); sh.lineTo(2.3, -.3); sh.lineTo(1.4, -1.2); sh.lineTo(0, -.9); const wm = L('#d9603a'); wm.side = THREE.DoubleSide; const f = new THREE.Mesh(new THREE.ShapeGeometry(sh), wm); f.castShadow = true; f.scale.x = s; w.add(f); const bone = at(new THREE.CylinderGeometry(.09, .13, 4.8, 6), d, s * 2.3, .8, 0); bone.rotation.z = -s * 1.23; w.add(bone); g.add(w); u.wings.push([w, s]); }
    let tz = -2; const T = grp(0, 2, -1.6); g.add(T); for (let i = 0; i < 6; i++) T.add(at(ico(.62 - i * .09, 0), m, 0, -.08 * i, -i * .7)); const tip = at(cone(.4, .8, 4), b, 0, -.5, -4.4); tip.rotation.x = -Math.PI / 2; T.add(tip); u.tails.push(T);
    for (const s of [-1, 1]) { const l = grp(s * .8, 1.4, .3); l.add(at(bx(.45, 1, .5), m, 0, -.4, 0), at(bx(.55, .2, .8), b, 0, -.95, .2)); g.add(l); u.legs.push(l); }
  } else if (kind === 'krake') {
    const m = L('#7b4fd6'), b = L('#c7a6ff'); u.hover = .4;
    const head = u.head = grp(0, 3.6, 0); g.add(head); const h = at(ico(2, 2), m); h.scale.set(1, 1.25, 1); head.add(h); const wh = G('#ffffff'); for (const s of [-1, 1]) { head.add(at(ico(.5, 2), wh, s * .75, .2, 1.7)); } eyes(head, .75, .2, 2.12, .22, '#1b1e22');
    for (let i = 0; i < 6; i++) head.add(at(ico(.22, 0), b, Math.sin(i * 2.1) * 1.5, .9 + (i % 3) * .5, -Math.cos(i * 2.1) * 1.1));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, seg = []; let p = grp(Math.sin(a) * 1.4, 2.2, Math.cos(a) * 1.4); p.rotation.order = 'YXZ'; p.rotation.y = a; g.add(p); for (let k = 0; k < 6; k++) { const r = .46 - k * .065, c = at(new THREE.CylinderGeometry(r, r + .05, .9, 7), m, 0, 0, .4); c.rotation.x = Math.PI / 2; p.add(c); p.add(at(ico(r * .45, 0), b, 0, -r, .4)); const n = grp(0, 0, .82); p.add(n); seg.push(p); p = n; } u.tent = u.tent || []; u.tent.push(seg); }
  } else if (kind === 'robo') {
    const m = L('#7f8c99'), d = L('#39434e'), o = L('#ff6a3d'); m.metalness = d.metalness = .5; m.roughness = d.roughness = .45; u.core = G('#5fe0ff');
    g.add(at(bx(2.4, 2.4, 1.6), m, 0, 4.2, 0), at(bx(1.8, .7, 1.3), d, 0, 2.7, 0), at(bx(2.6, .35, 1.8), o, 0, 5.2, 0), at(new THREE.CylinderGeometry(.5, .5, .2, 16).rotateX(Math.PI / 2), u.core, 0, 4.3, .85));
    const head = u.head = grp(0, 6.1, 0); g.add(head); head.add(at(bx(1.3, 1, 1.1), m), at(bx(1.1, .32, .1), d, 0, .1, .56), at(new THREE.CylinderGeometry(.04, .04, .8, 5), d, .4, .85, 0), at(ico(.13, 0), o, .4, 1.3, 0)); eyes(head, .28, .1, .6, .13, '#ff4a3d');
    for (const s of [-1, 1]) { const a = grp(s * 1.6, 5, 0); a.add(at(ico(.55, 1), o), at(bx(.55, 1.7, .6), m, s * .15, -1.1, 0), at(bx(.8, .9, .9), d, s * .15, -2.3, .1)); g.add(a); u.arms.push([a, s]); const l = grp(s * .65, 2.4, 0); l.add(at(bx(.6, 1.9, .7), m, 0, -1, 0), at(bx(.9, .45, 1.3), d, 0, -2.15, .2)); g.add(l); u.legs.push(l); }
  } else { // Riese aus Stein, Yeti aus Fell
    const Y = kind === 'yeti', m = L(Y ? '#e9f1f6' : '#8b8378'), d = L(Y ? '#7fa9c4' : '#5f584f'), k = L(Y ? '#c9dbe6' : '#6f8a45');
    const body = at(ico(1.7, Y ? 2 : 0), m, 0, 3.9, 0); body.scale.set(1.15, 1.2, .9); g.add(body); const ch = at(ico(1.1, 0), Y ? d : k, 0, Y ? 3.9 : 5, Y ? .75 : -.3); ch.scale.set(1, 1.1, .6); g.add(ch);
    const head = u.head = grp(0, 6.2, .3); g.add(head); head.add(at(ico(.95, Y ? 2 : 0), m)); if (Y) { const f = at(ico(.72, 1), d, 0, -.08, .38); f.scale.z = .8; head.add(f); for (const s of [-1, 1]) { const h = at(cone(.2, .9), L('#d9c9a0'), s * .75, .7, 0); h.rotation.z = -s * .6; head.add(h); } head.add(at(cone(.09, .3, 4).rotateX(Math.PI), G('#fff'), -.22, -.5, 1), at(cone(.09, .3, 4).rotateX(Math.PI), G('#fff'), .22, -.5, 1)); } else head.add(at(bx(1.3, .3, .5), d, 0, .32, .65), at(bx(.8, .18, .3), d, 0, -.45, .75));
    eyes(head, .32, .06, Y ? .98 : .85, .13, Y ? '#3df0ff' : '#ffb03a');
    for (const s of [-1, 1]) { const a = grp(s * 1.9, 5, 0); a.add(at(ico(.7, Y ? 1 : 0), m), at(ico(.6, Y ? 1 : 0), m, s * .25, -1.1, .1), at(ico(.85, Y ? 1 : 0), Y ? m : d, s * .3, -2.3, .25)); a.children[1].scale.y = 1.4; g.add(a); u.arms.push([a, s]); const l = grp(s * .8, 2.4, 0); l.add(at(ico(.75, Y ? 1 : 0), m, 0, -.7, 0), at(bx(1, .7, 1.5), Y ? m : d, 0, -2.05, .2)); l.children[0].scale.y = 1.5; g.add(l); u.legs.push(l); }
  }
  return g;
}

export function makeBoss(world, kind) {
  const R = world.route, g = build(kind), u = g.userData, scene = world.scene, S0 = kind === 'drache' ? .8 : kind === 'krake' ? .85 : .8; g.scale.setScalar(.01); scene.add(g);
  const mats = new Set(); g.traverse(o => { if (o.material?.emissive) mats.add(o.material); });
  // Funken: Treffer fliegen vom Fahrer zum Boss, beim Sieg platzt ein Funkenregen
  const N = 90, pos = new Float32Array(N * 3).fill(-9999), col = new Float32Array(N * 3), P = Array.from({ length: N }, () => ({ life: 0 })), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dc = document.createElement('canvas'); dc.width = dc.height = 32; { const x = dc.getContext('2d'), q = x.createRadialGradient(16, 16, 1, 16, 16, 15); q.addColorStop(0, '#fff'); q.addColorStop(.45, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 32, 32); } const dot = new THREE.CanvasTexture(dc);
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: .3, map: dot, vertexColors: true, transparent: true, depthWrite: false })); pts.frustumCulled = false; scene.add(pts);
  const spark = (p, v, life, c, grav = 9) => { const i = P.findIndex(q => q.life <= 0); if (i < 0) return; Object.assign(P[i], { p: p.clone(), v, life, grav }); c = new THREE.Color(c); col.set([c.r, c.g, c.b], i * 3); geo.attributes.color.needsUpdate = true; };
  const rnd = k => (Math.random() - .5) * k, V = (x, y, z) => new THREE.Vector3(x, y, z);
  // Geschoss des Bosses (Feuerball, Fels, Tinte, Schneeball)
  const ball = at(ico(.55, 1), G({ drache: '#ff8a2a', riese: '#8b8378', krake: '#2a1a5a', robo: '#5fe0ff', yeti: '#ffffff' }[kind])); ball.visible = false; scene.add(ball); let bt = null, bs = null;
  let t = 0, grow = 0, flash = 0, wob = 0, mood = 'rest', end = null, et = 0, lat = 0, gap = 26, swing = 0;
  return {
    kind, group: g,
    mood(m) { mood = m; }, hit(crit) { flash = crit ? .5 : .3; wob = crit ? 1 : .6; const a = world.rider.root.position.clone().add(V(0, 1.3, 0)), b = g.position.clone().add(V(0, 3.6 * S0 + u.hover * S0, 0)); for (let i = 0; i < (crit ? 7 : 4); i++) spark(a.clone().add(V(rnd(.4), rnd(.3), rnd(.4))), b.clone().sub(a).multiplyScalar(2.1).add(V(rnd(2), rnd(2), rnd(2))), .5, crit ? '#fff27a' : '#ff9a4a', 0); },
    attack() { swing = 1; bs = g.position.clone().add(V(0, 4, 0)); bt = 0; ball.visible = true; }, die() { end = 'die'; et = 0; }, flee() { end = 'flee'; et = 0; },
    update(st, dt) {
      dt = Math.min(dt, .1); t += dt; if (end) et += dt; grow = Math.min(1, grow + dt * .7);
      const want = mood === 'fight' ? 15 : 22; gap += (want - gap) * Math.min(1, dt * .9); lat += ((mood === 'fight' ? -1.7 : -2.6) + Math.sin(t * .6) * .9 - lat) * Math.min(1, dt * 1.2);
      let d = st.dist + gap + (end === 'flee' ? et * et * 9 : 0); if (R.loop) d = ((d % R.total) + R.total) % R.total; else d = Math.min(d, R.total + 0);
      const h = R.headAt(d), x = R.xAt(d) + Math.cos(h) * lat, z = R.zAt(d) + Math.sin(h) * lat, fly = u.hover * S0 + (u.hover ? Math.sin(t * 2.2) * .35 : 0) + (end === 'flee' ? et * et * 5 : 0);
      g.position.set(x, R.eleAt(d) + fly, z); g.rotation.set(0, -h + Math.sin(t * .8) * .12 + (end === 'die' ? et * 5 : 0), 0); // schaut den Fahrer an und läuft rückwärts
      wob = Math.max(0, wob - dt * 3); g.rotation.x = -wob * .22 * Math.cos(t * 30) - wob * .12; let sc = S0 * (1 - Math.pow(1 - grow, 3)) * (1 + wob * .05 * Math.sin(t * 40));
      if (end === 'die') { g.position.y -= et * .8; sc *= Math.max(.001, 1 - et / 1.6); if (et < 1.4 && Math.random() < dt * 60) for (let i = 0; i < 3; i++) spark(g.position.clone().add(V(rnd(3), 3 + rnd(3), rnd(3))), V(rnd(9), 4 + Math.random() * 6, rnd(9)), 1.3, ['#ff6a3d', '#f5c542', '#4fd18b', '#3fa7f5'][Math.random() * 4 | 0]); }
      g.scale.setScalar(sc); if (end && et > (end === 'die' ? 1.7 : 4)) g.visible = false;
      flash = Math.max(0, flash - dt); for (const m of mats) m.emissive.setRGB(flash * 1.6, flash * .5, flash * .3);
      swing = Math.max(0, swing - dt * 1.1); const run = t * (3 + Math.min(12, st.v || 0) * .45), sw = Math.sin(swing * Math.PI);
      u.legs.forEach((l, i) => { l.rotation.x = u.hover ? .5 + Math.sin(t * 3 + i) * .2 : Math.sin(run + i * Math.PI) * .55; }); if (u.legs.length && !u.hover) g.position.y += Math.abs(Math.sin(run)) * .18;
      u.arms.forEach(([a, s], i) => { a.rotation.x = Math.sin(run + (i ? 0 : Math.PI)) * .5 - (mood === 'fight' ? .5 : 0) - sw * 2.2; a.rotation.z = s * (.12 + sw * .3); });
      u.wings.forEach(([w, s]) => { w.rotation.z = s * (Math.sin(t * 6.5) * .5 + .15); w.rotation.y = -s * .25; }); u.tails.forEach(q => { q.rotation.y = Math.sin(t * 2.6) * .45; q.rotation.x = .1 + Math.sin(t * 1.8) * .12; });
      u.tent?.forEach((seg, i) => seg.forEach((p, k) => { if (k) p.rotation.x = Math.sin(t * 2.6 + i * 1.3 - k * .7) * .32 + (k < 3 ? .12 : -.22); else p.rotation.x = .5 + Math.sin(t * 1.7 + i) * .15 - sw * .8; }));
      if (u.head) { u.head.rotation.y = Math.sin(t * 1.3) * .2; u.head.rotation.x = Math.sin(t * 1.9) * .08 - sw * .2; } if (u.jaw) u.jaw.rotation.x = (mood === 'fight' ? .3 : .08) + Math.sin(t * 4) * .12 + sw * .5; if (u.core) u.core.color.setHSL(.53, 1, .55 + Math.sin(t * 5) * .15);
      if (bt != null) { bt += dt / 1.1; const to = world.rider.root.position.clone().add(V(-Math.cos(h) * 2.4, .3, -Math.sin(h) * 2.4)); ball.position.lerpVectors(bs, to, Math.min(1, bt)); ball.position.y += Math.sin(Math.min(1, bt) * Math.PI) * 2.4; ball.rotation.x += dt * 8; if (bt >= 1) { bt = null; ball.visible = false; for (let i = 0; i < 16; i++) spark(to, V(rnd(7), 2 + Math.random() * 5, rnd(7)), .8, ball.material.color); } }
      for (let i = 0; i < N; i++) { const q = P[i]; if (q.life <= 0) { if (pos[i * 3 + 1] > -9000) pos[i * 3 + 1] = -9999; continue; } q.life -= dt; q.v.y -= q.grav * dt; q.p.addScaledVector(q.v, dt); pos.set([q.p.x, q.p.y, q.p.z], i * 3); } geo.attributes.position.needsUpdate = true;
    },
    dispose() { scene.remove(g, pts, ball); for (const r of [g, pts, ball]) r.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); dot.dispose(); },
  };
}
