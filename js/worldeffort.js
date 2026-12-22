// Sichtbare Anstrengung: Der Avatar atmet schwerer, schwitzt, bekommt ein rotes Gesicht und wird bei Regen
// und auf Schotter schmutzig; bei Kälte sieht man seinen Atem.
import * as THREE from 'three';
const COLD = new Set(['winter', 'glacier', 'himalaya', 'viking']);
const DIRT = { gravel: 1, dirt: 1.4, trail: 1.5, sand: .5, cobble: .15 };
export function makeEffort(world, cold = false) {
  const R = world.route, th = R.theme || {}, scene = world.scene, r = world.rider, airless = th.moon || th.underwater;
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(.5, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const puffs = Array.from({ length: 8 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xf2f7fb, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); return { s, life: 0, v: new THREE.Vector3() }; });
  const dg = new THREE.SphereGeometry(.014, 6, 5), dm = new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: .9 }), drops = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(dg, dm); m.visible = false; scene.add(m); return { m, life: 0, v: new THREE.Vector3() }; });
  const base = {}; for (const k of ['skin', 'jersey', 'shorts', 'sock', 'shoes', 'bike', 'tire']) if (r.mat[k]) base[k] = [r.mat[k].color.clone(), r.mat[k].roughness];
  const red = new THREE.Color('#e0563f'), mud = new THREE.Color('#5a4128'), c = new THREE.Color(), p = new THREE.Vector3();
  let load = .4, heat = 0, dirt = 0, br = 0, prev = null, tick = 0, dt0 = 0; const E = { get heat() { return heat; }, get dirt() { return dirt; }, get load() { return load; } };
  E.update = (st, dt) => {
    dt = Math.min(dt, .1); const f = st.ftp ? (st.power || 0) / st.ftp : 0; load += (f - load) * Math.min(1, dt * .25); // träge wie der Kreislauf
    heat += ((load > .82 ? 1 : load > .65 ? .5 : 0) - heat) * Math.min(1, dt * (load > .65 ? .02 : .035)); heat = Math.max(heat, Math.min(1, (load - .85) * 1.6));
    const dm1 = prev == null ? 0 : st.dist - prev; prev = st.dist; const w = world.env?.weather, wet = w === 'rain' || w === 'storm', sf = R.mixed ? R.surfaceAt(st.dist) : R.surface;
    if (dm1 > 0 && dm1 < 60 && !airless) dirt = Math.min(1, dirt + dm1 * ((DIRT[sf] || 0) / 9000 + (wet ? 1 / 7000 : 0) * (DIRT[sf] ? 1.6 : 1)));
    const h = r.head; h.getWorldPosition(p); const yaw = -(R.headAt(st.dist)), fx = -Math.sin(yaw), fz = -Math.cos(yaw), v = st.v || 0, show = r.root.visible;
    // Atem: Tempo der Atemzüge steigt mit der Last
    const rate = .28 + Math.min(1.3, load) * .55; br += dt * rate; const breath = Math.sin(br * Math.PI * 2); r.torso.scale.set(1.15 * (1 + breath * .012 * (1 + load * 2)), 1, .85 * (1 + breath * .022 * (1 + load * 2)));
    const isCold = !airless && (cold || COLD.has(R.themeKey) || w === 'snow' || (world.env?.time === 'night' && !th.dry && !th.jungle && !th.palm) || (th.snow < 5000 && R.eleAt(st.dist) > th.snow - 250));
    if (isCold && show && breath > .3 && (E.pt = (E.pt || 0) - dt) <= 0) { E.pt = .16; const q = puffs.find(q => q.life <= 0); if (q) { q.life = 1; q.s.visible = true; q.s.position.set(p.x + fx * .2, p.y - .05, p.z + fz * .2); q.v.set(fx * (v * .62 + .9), .22, fz * (v * .62 + .9)); q.k = .5 + load * .5; } }
    for (const q of puffs) if (q.life > 0) { q.life -= dt * 1.1; q.s.position.addScaledVector(q.v, dt); q.v.multiplyScalar(1 - dt * .8); const u = 1 - q.life; q.s.scale.setScalar(.16 + u * .75); q.s.material.opacity = Math.max(0, .55 * q.k * q.life); if (q.life <= 0) q.s.visible = false; }
    // Schweißtropfen
    if (heat > .35 && show && !airless && Math.random() < dt * heat * 9) { const q = drops.find(q => q.life <= 0); if (q) { q.life = .7; q.m.visible = true; q.m.position.set(p.x + (Math.random() - .5) * .18, p.y - .02, p.z + (Math.random() - .5) * .14); q.v.set(fx * v * .85 + (Math.random() - .5) * .9, .5 + Math.random() * .6, fz * v * .85 + (Math.random() - .5) * .9); } }
    for (const q of drops) if (q.life > 0) { q.life -= dt; q.v.y -= 9.8 * dt; q.m.position.addScaledVector(q.v, dt); if (q.life <= 0) q.m.visible = false; }
    // Farben nur ab und zu nachführen
    if ((dt0 += dt) > .4) { dt0 = 0; const set = (k, fn) => { const b = base[k]; if (b) { c.copy(b[0]); fn(c, r.mat[k], b[1]); r.mat[k].color.copy(c); } };
      set('skin', (x, m, ro) => { x.lerp(red, heat * .34).lerp(mud, dirt * .22); m.roughness = ro - heat * .45; }); // rot und glänzend
      set('jersey', (x, m) => { x.multiplyScalar(1 - heat * .14).lerp(mud, dirt * .42); }); set('shorts', x => x.lerp(mud, dirt * .5)); set('sock', x => x.lerp(mud, dirt * .75)); set('shoes', x => x.lerp(mud, dirt * .7)); set('bike', x => x.lerp(mud, dirt * .55)); set('tire', x => x.lerp(mud, dirt * .7)); }
  };
  E.dispose = () => { for (const q of puffs) { scene.remove(q.s); q.s.material.dispose(); } for (const q of drops) scene.remove(q.m); dg.dispose(); dm.dispose(); tex.dispose(); };
  return E;
}
