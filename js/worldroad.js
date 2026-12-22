// Straße als Bühne (alle Fahrten): Pfützen in der Fahrspur mit Spritzern und enge Ortsdurchfahrten
// (Häuserzeilen dicht an der Fahrbahn, Wimpelketten über der Straße). Rein optisch.
import * as THREE from 'three';
import { colored, merge } from './world.js';

const EARTHLY = t => !(t.indoor || t.underwater || t.moon || t.gravity || t.candy || t.lava || t.dry || t.cactus || t.spin || t.toy);
const NOTOWN = new Set(['space', 'moon', 'clouds', 'deepsea', 'spin', 'candy', 'lava', 'mushroom', 'dino', 'toykitchen', 'toyroom', 'toygarden']);

export function buildRoadFx(world) {
  const R = world.route, th = R.theme || {}, scene = world.scene, W = R.roadW || 3.3, root = new THREE.Group(); scene.add(root);
  let seed = 4242 + Math.round(R.total); const q = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const F = { puddles: [] };
  // Pfützen in der Fahrspur (immer da, bei Regen ohnehin mehr am Rand)
  if (EARTHLY(th) && (R.surface || 'asphalt') !== 'gym') {
    // Umriss unregelmäßig, Rand läuft weich aus (Alpha je Ecke) – sonst wirkt die Pfütze wie eine Betonscheibe
    const mkGeo = (ph, grow) => { const N = 40, pos = [0, 0, 0], colr = [1, 1, 1, 1], ix = []; for (let r = 1; r <= 2; r++) for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, k = (1 + .16 * Math.sin(a * 2 + ph) + .1 * Math.sin(a * 3 + ph * 2.3) + .06 * Math.sin(a * 5 + ph * 1.7)) * (r === 1 ? .8 : 1) * grow; pos.push(Math.cos(a) * k, 0, Math.sin(a) * k); colr.push(1, 1, 1, r === 1 ? .95 : 0); }
      for (let i = 0; i < N; i++) { const j = (i + 1) % N, A = 1 + i, B = 1 + j, C = 1 + N + i, D = 1 + N + j; ix.push(0, B, A, A, B, D, A, D, C); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 4)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); return g; };
    const geos = [0, 1.7, 3.1, 4.6].map(p => [mkGeo(p, 1), mkGeo(p, 1.12)]), mat = new THREE.MeshPhongMaterial({ vertexColors: true, color: 0x3a4854, emissive: 0x0c1014, specular: 0xffffff, shininess: 220, transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    const rimMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x14181c, transparent: true, opacity: .45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -5 }); F.mat = mat;
    for (let d = 500 + q() * 300; d < R.total - 100; d += 420 + q() * 520) {
      if (R.tunnelAt?.(d, 10) || Math.abs(R.gradeAt(d)) > 7) continue;
      const lat = .6 + q() * 1.6, h = R.headAt(d), [ga, gb] = geos[F.puddles.length % 4], m = new THREE.Mesh(ga, mat), rim = new THREE.Mesh(gb, rimMat); rim.position.y = -.004; m.add(rim); m.rotation.order = 'YXZ'; m.rotation.y = -h + q() * .5; m.rotation.x = Math.atan(R.gradeAt(d) / 100);
      m.scale.set(.6 + q() * .5, 1, 1 + q() * 1.1); m.position.set(R.xAt(d) + Math.cos(h) * lat, R.eleAt(d) + .128, R.zAt(d) + Math.sin(h) * lat); m.renderOrder = 1; root.add(m); F.puddles.push({ d, lat, hit: false });
    }
  }
  // Spritzer: ein Partikelschwarm, der bei jeder Pfütze neu losfliegt
  const N = 60, pg = new THREE.BufferGeometry(), pp = new Float32Array(N * 3), pv = new Float32Array(N * 3); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: .16, color: 0xcfe3f5, transparent: true, opacity: .9, depthWrite: false })); pts.visible = false; pts.frustumCulled = false; root.add(pts); let sT = 0;
  const splash = (p, v) => { for (let i = 0; i < N; i++) { pp.set([p.x + (q() - .5) * .5, p.y + .1, p.z + (q() - .5) * .5], i * 3); const a = q() * Math.PI * 2, s = 1 + q() * 2 + v * .15; pv.set([Math.cos(a) * s, 2 + q() * 2.5, Math.sin(a) * s], i * 3); } pg.attributes.position.needsUpdate = true; pts.visible = true; sT = 0; };
  // Enge Ortsdurchfahrten: Häuserzeilen dicht an der Straße, Wimpel quer darüber (nicht mit Ultra-Städten)
  const ultra = world.Q?.ultra;
  if (!ultra && !NOTOWN.has(R.themeKey) && EARTHLY(th) && R.towns?.length) {
    const COL = ['#e8d6b0', '#d99a6c', '#f2e8d5', '#c97b63', '#e6c87a', '#b9c7a5', '#d8b4a0', '#a9b8c9'], ROOF = ['#8a3b2a', '#6b3a2a', '#5a5f66', '#9a4a32'];
    for (const t of R.towns) {
      const mid = (t.from + t.to) / 2, a = mid - 90, b = mid + 90, parts = [], flags = [];
      if (R.tunnelAt?.(mid, 120)) continue;
      for (const s of [-1, 1]) for (let d = a + q() * 4; d < b; ) {
        const len = 6 + q() * 4, dd = d + len / 2, h = R.headAt(dd), off = s * (W + 2.6 + q() * .8), dep = 5, hgt = 6 + q() * 4.5, x = R.xAt(dd) + Math.cos(h) * (off + s * dep / 2), z = R.zAt(dd) + Math.sin(h) * (off + s * dep / 2), y = R.eleAt(dd) - .4;
        const box = colored(new THREE.BoxGeometry(dep, hgt, len - .4), COL[(q() * COL.length) | 0]); box.translate(0, hgt / 2, 0);
        const roof = colored(new THREE.CylinderGeometry(.01, dep * .78, 2.4, 4, 1).rotateY(Math.PI / 4).scale(1, 1, (len - .4) / dep * 1.05), ROOF[(q() * ROOF.length) | 0]); roof.translate(0, hgt + 1.2, 0);
        const win = colored(new THREE.BoxGeometry(dep + .06, 1, len * .7), '#3b4652'); win.translate(0, hgt * .55, 0); const win2 = colored(new THREE.BoxGeometry(dep + .06, 1, len * .7), '#3b4652'); win2.translate(0, hgt * .82, 0);
        const door = colored(new THREE.BoxGeometry(dep + .08, 2.1, 1.1), '#5a3a22'); door.translate(0, 1.05 + .4, (q() - .5) * (len - 3));
        for (const g of [box, roof, win, win2, door]) { g.rotateY(-h); g.translate(x, y, z); parts.push(g); }
        d += len + (q() < .25 ? 3 + q() * 4 : .3); // ab und zu eine Gasse
      }
      for (let d = a + 15; d < b; d += 30) flags.push(d);
      if (parts.length) { const m = new THREE.Mesh(merge(parts), world.vcMat || new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; root.add(m); }
      // Wimpelketten
      const fl = []; const FC = ['#ef4458', '#f5c542', '#3fa7f5', '#4fd18b', '#ffffff'];
      for (const d of flags) { const h = R.headAt(d), cx = R.xAt(d), cz = R.zAt(d), y0 = R.eleAt(d) + 6.2, span = W + 2.6;
        for (let k = 0; k <= 12; k++) { const u = k / 12 * 2 - 1, sag = (1 - u * u) * 1.1, x = cx + Math.cos(h) * u * span, z = cz + Math.sin(h) * u * span;
          const tri = colored(new THREE.ConeGeometry(.22, .5, 3).rotateX(Math.PI), FC[k % FC.length]); tri.rotateY(-h); tri.translate(x, y0 - sag - .25, z); fl.push(tri); } }
      if (fl.length) root.add(new THREE.Mesh(merge(fl), new THREE.MeshBasicMaterial({ vertexColors: true })));
    }
  }
  let prev = null;
  F.update = (st, dt) => {
    dt = Math.min(dt || 0, .1); const dm = R.loop ? ((st.dist % R.total) + R.total) % R.total : st.dist, L = st.lat ?? 1.5;
    if (prev != null && dm > prev && dm - prev < 30) for (const p of F.puddles) if (prev < p.d && dm >= p.d && Math.abs(p.lat - L) < 1.3 && (st.v || 0) > 2.5 && !world.forks?.active?.(dm)) { splash(world.rider.root.position, st.v); world.onSet?.('splash', Math.min(1, st.v / 10)); }
    prev = dm;
    if (F.mat && scene.fog && (F.tc = (F.tc || 0) - dt) <= 0) { F.tc = 1; F.mat.color.copy(scene.fog.color).lerp(new THREE.Color(0x1c242c), .78); F.mat.emissive.copy(scene.fog.color).multiplyScalar(.07); } // Himmel spiegeln
    if (pts.visible) { sT += dt; for (let i = 0; i < N; i++) { pv[i * 3 + 1] -= 9.8 * dt; pp[i * 3] += pv[i * 3] * dt; pp[i * 3 + 1] += pv[i * 3 + 1] * dt; pp[i * 3 + 2] += pv[i * 3 + 2] * dt; } pg.attributes.position.needsUpdate = true; pts.material.opacity = Math.max(0, .9 - sT * 1.2); if (sT > .8) pts.visible = false; }
  };
  F.dispose = () => { scene.remove(root); root.traverse(o => { o.geometry?.dispose?.(); if (o.material && o.material !== world.vcMat) o.material.dispose?.(); }); };
  return F;
}
