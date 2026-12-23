// Lebendige Welt auf allen Grafikstufen: Bauernhöfe (Haus, Scheune, Silo, Schweine, Esel, Hühner, Hofhund, Katze),
// Hunde und Katzen in Ortschaften, der Dschungel (Urwaldriesen mit Lianen, Farne, Affen – einige schwingen –, Papageien)
// und Ägypten (Pyramiden, Sphinx, Pharaonen-Kolosse, Obelisken, Tempelsäulen, Krokodile am Nilufer, Nilpferde, Kamelkarawane).
// Alle Tiere melden sich als Geräuschquellen (src: Art, Position an der Strecke, Abstand zur Straße) für sound.js.
import * as THREE from 'three';
import { settle, drape, lean } from './worldground.js';
import { animalGeo } from './worldplus.js';

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FARM = new Set(['farm', 'meadow', 'plains', 'autumn', 'lake']); // Toskana, Provence und Japan haben eigene Höfe (worldstyle.js), keine rote Scheune mit Silo
const PETS = new Set(['farm', 'meadow', 'plains', 'tuscany', 'autumn', 'lavender', 'lake', 'sakura', 'alpine', 'coast', 'fjord', 'forest', 'winter', 'tropical', 'egypt', 'desert', 'himalaya']);

// Große Instanz-Gruppen (über die ganze Strecke verteilt) in Felder von cell Metern zerlegen: jedes Feld bekommt eine
// Hülle (Sichtfeld-Prüfung der Grafikkarte) und wird jenseits von maxD Metern zur Kamera ganz ausgeblendet. Vorher wurde
// z. B. im Dschungel jeder Farn und jeder Affe der ganzen 14 km in jedem Bild gezeichnet.
function cellify(im, scene, cells, maxD, cell = 250) {
  const n = im.count; if (!n) { scene.remove(im); return; }
  const m4 = new THREE.Matrix4(), groups = new Map(), p = new THREE.Vector3();
  for (let i = 0; i < n; i++) { im.getMatrixAt(i, m4); p.setFromMatrixPosition(m4); const k = Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell); (groups.get(k) || groups.set(k, []).get(k)).push(i); }
  for (const idx of groups.values()) {
    const c = new THREE.InstancedMesh(im.geometry, im.material, idx.length);
    idx.forEach((i, j) => { im.getMatrixAt(i, m4); c.setMatrixAt(j, m4); if (im.instanceColor) { const col = new THREE.Color(); im.getColorAt(i, col); c.setColorAt(j, col); } });
    c.castShadow = im.castShadow; c.receiveShadow = im.receiveShadow; c.computeBoundingSphere(); c.frustumCulled = true;
    c.userData.cc = c.boundingSphere.center.clone(); c.userData.r2 = (maxD + c.boundingSphere.radius) ** 2; scene.add(c); cells.push(c);
  }
  scene.remove(im); im.dispose();
}
export function buildLife(w, R, H) {
  const th = R.theme, key = R.themeKey || '', L = { src: [], upd: [], t: 0, cells: [] }, r = rng(911 + Math.round(R.total));
  const { colored, merge } = H, vc = w.vcMat, scene = w.scene;
  const W = R.roadW || 3.3, EDGE = W + (W < 3 ? .6 : 1.7);
  const at = (d, off) => { const h = R.headAt(d), x = R.xAt(d) + Math.cos(h) * off, z = R.zAt(d) + Math.sin(h) * off; return V3(x, R.heightAt(x, z), z); };
  const src = (k, d, off) => L.src.push({ k, d, off: Math.abs(off) });
  const inTown = (d, pad = 0) => R.towns.some(t => d > t.from - pad && d < t.to + pad);
  const free = (x, z, m) => { const n = R.nearest(x, z); return !n || n.dist > m; };
  const B = (w_, h, d, x, y, z, c) => colored(new THREE.BoxGeometry(w_, h, d).translate(x, y, z), c);
  const geo = {}; const G = k => geo[k] ||= animalGeo(k, colored, merge);
  // Vogelschwärme (Papageien, Raben, Möwen): kreisen in der Nähe des Fahrers
  const addFlocks = (cols, nf, per, sc = 1, tail = true) => {
    const bird = c => { const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }); g.add(new THREE.Mesh(new THREE.ConeGeometry(.12, .7, 6).rotateX(Math.PI / 2), m)); if (tail) g.add(new THREE.Mesh(new THREE.BoxGeometry(.08, .02, .6).translate(0, 0, .55), m));
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.15, .7, 0, .1, 0, 0, .2], 3)); wg.computeVertexNormals(); const l = new THREE.Mesh(wg, m), rr = new THREE.Mesh(wg, m); rr.scale.x = -1; g.add(l, rr); g.userData.w = [l, rr]; g.scale.setScalar(sc); scene.add(g); return g; };
    for (let f = 0; f < nf; f++) { const birds = []; for (let b = 0; b < per; b++) birds.push({ m: bird(cols[(f + b) % cols.length]), o: V3((r() - .5) * 8, (r() - .5) * 3, (r() - .5) * 8), ph: r() * 6 }); (L.flocks ||= []).push({ birds, c: null, a: r() * 6, rr: 20 + r() * 30, y: 18 + r() * 12, v: (.35 + r() * .2) * (r() < .5 ? 1 : -1) }); }
  };
  const walkers = []; // bewegte Gruppen entlang der Strecke { m, d, off, v }
  const stone = '#d9cfba', marble = '#f2efe8';
  const mesh = (g, p, yaw, s = 1) => { const m = new THREE.Mesh(g, vc); m.position.copy(p); m.rotation.y = yaw; m.scale.setScalar(s); m.castShadow = true; settle(R, m, g); scene.add(m); return m; };

  /* ---------- Bauernhöfe ---------- */
  if (FARM.has(key) || th.cows) {
    const n = Math.max(R.total > 5000 ? 1 : 0, Math.floor(R.total / 2600));
    for (let i = 0; i < n; i++) {
      let d = (i + .3 + r() * .4) / n * R.total; if (inTown(d, 150) || R.tunnelAt(d, 60)) continue;
      const s = i % 2 ? 1 : -1, off = s * (EDGE + 26 + r() * 14), p = at(d, off), h = R.headAt(d);
      if (!free(p.x, p.z, EDGE + 18)) continue;
      const g = new THREE.Group(); g.position.copy(p); g.rotation.y = -h + (s > 0 ? Math.PI / 2 : -Math.PI / 2); // Hofseite zur Straße
      const parts = [
        B(9, 6, 7, 0, 2.5, 0, '#f1ebdf'), B(9.6, .3, 7.6, 0, -.6, 0, '#9a8f80'), // Wohnhaus mit Sockel
        colored(new THREE.CylinderGeometry(.01, 5.6, 3.2, 4, 1).rotateY(Math.PI / 4).scale(1.15, 1, .9).translate(0, 7.1, 0), '#8b3a2b'),
        B(1.2, 2.2, .1, 0, 1.1, 3.55, '#6b4a2a'), ...[-2.8, 2.8].map(x => B(1.2, 1.2, .1, x, 3, 3.55, '#5e6f80')),
        B(12, 7, 9, -15, 3, -2, '#a8382b'), colored(new THREE.CylinderGeometry(.01, 7.6, 3.6, 4, 1).rotateY(Math.PI / 4).scale(1.15, 1, .85).translate(-15, 8.3, -2), '#5f5a55'), B(4, 4.5, .1, -15, 2.2, 2.55, '#5a2a20'),
        colored(new THREE.CylinderGeometry(2, 2, 11, 16).translate(-24, 5, -3), '#c9ced3'), colored(new THREE.SphereGeometry(2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(-24, 10.5, -3), '#aab2ba'),
        B(3, 1.6, 2, 5, .3, 9, '#8a6a48'), // Futtertrog / Hütte im Pferch
      ];
      // Pferch mit Zaun
      for (let k = 0; k <= 10; k += 2.5) for (const z of [6, 14]) parts.push(B(.12, 1.1, .12, 1 + k, .55, z, '#7a5a3a'));
      for (const z of [6, 14]) parts.push(B(10, .1, .08, 6, .9, z, '#8a6a48'), B(10, .1, .08, 6, .5, z, '#8a6a48'));
      for (const x of [1, 11]) parts.push(B(.08, .1, 8, x, .9, 10, '#8a6a48'), B(.08, .1, 8, x, .5, 10, '#8a6a48'));
      parts.push(B(10, .05, 8, 6, .03, 10, '#7a5a3e')); // Matsch
      const m = new THREE.Mesh(merge(parts), vc); m.castShadow = m.receiveShadow = true; g.add(m); settle(R, g, m.geometry); scene.add(g);
      const local = (x, z) => { const v = V3(x, 0, z).applyEuler(g.rotation).add(g.position); v.y = R.heightAt(v.x, v.z); return v; };
      for (let k = 0; k < 3 + (r() * 3 | 0); k++) mesh(G('pig'), local(2 + r() * 8, 7.5 + r() * 5.5), r() * 6);
      mesh(G('donkey'), local(-6 - r() * 4, 9 + r() * 4), r() * 6);
      for (let k = 0; k < 5; k++) mesh(G('chicken'), local(-2 + r() * 6, 3 + r() * 3), r() * 6);
      const dog = mesh(G('dog'), local(3, 4.5), g.rotation.y + Math.PI); L.upd.push(t => { dog.rotation.z = Math.sin(t * 9) * .02; });
      mesh(G('cat'), local(1.1, 6).add(V3(0, 1.05, 0)), g.rotation.y);
      for (const k of ['pig', 'donkey', 'dog', 'rooster', 'chicken', 'cat']) src(k, d, Math.abs(off) + 6);
      if (th.cows || key === 'farm') src('cow', d, Math.abs(off) + 20);
    }
  }
  /* ---------- Hunde und Katzen im Ort ---------- */
  if (PETS.has(key)) for (const t of R.towns) {
    const len = t.to - t.from;
    for (let k = 0; k < Math.max(2, Math.round(len / 150)); k++) {
      const d = t.from + r() * len, s = r() < .5 ? -1 : 1, kind = k % 3 === 2 ? 'cat' : 'dog', off = s * (EDGE + 2.8 + r() * 2.5), p = at(d, off);
      if (!free(p.x, p.z, EDGE + 1.5)) continue;
      p.y = Math.max(p.y, R.eleAt(d) + .26);
      mesh(G(kind), p, -R.headAt(d) + (s > 0 ? -Math.PI / 2 : Math.PI / 2) + (r() - .5), kind === 'dog' ? .9 + r() * .4 : 1);
      src(kind, d, off);
    }
    if (key === 'egypt' || key === 'desert') src('donkey', (t.from + t.to) / 2, 20);
  }

  /* ---------- Dschungel ---------- */
  if (th.jungle) {
    // Lichtungen (frei von Bäumen und Unterholz) – in einigen steht ein Maya-Tempel
    const clears = [], nC = Math.max(2, Math.round(R.total / 2600));
    for (let k = 0; k < nC; k++) { const d = (k + .35 + r() * .3) / nC * R.total; if (inTown(d, 120) || R.tunnelAt(d, 60)) continue; const s = k % 2 ? 1 : -1, rad = 34 + r() * 22, c = at(d, s * (EDGE + rad * .85)); clears.push({ d, s, rad, c, temple: k % 3 !== 2 }); }
    w.clearings = clears.map(c => ({ x: c.c.x, z: c.c.z, r2: c.rad * c.rad })); // auch die normalen Bäume der Welt (world.js) sparen die Lichtungen aus
    const inClear = p => clears.some(c => (p.x - c.c.x) ** 2 + (p.z - c.c.z) ** 2 < c.rad * c.rad);
    // Urwaldriesen mit Brettwurzeln, Ästen und Lianen
    const tree = merge([
      colored(new THREE.CylinderGeometry(.7, 1.2, 26, 10).translate(0, 13, 0), '#5d4a36'),
      ...[0, 2.1, 4.2].map(a => colored(new THREE.BoxGeometry(.25, 3, 2.6).translate(0, 1.4, 1.4).rotateY(a), '#54412f')),
      ...[[5, 17, 0], [-4, 19, 1]].map(([x, y, z]) => colored(new THREE.BoxGeometry(Math.abs(x) * 2, .5, .5).translate(x / 2, y, z), '#5d4a36')),
      ...[[0, 27, 0, 7], [5, 23, 1, 5], [-4, 24, -2, 5.5], [2, 25, -4, 4.5]].map(([x, y, z, s]) => colored(new THREE.IcosahedronGeometry(1, 1).scale(s, s * .45, s).translate(x, y, z), '#2f6a2a')),
      ...[[4, 0], [-3, 1], [1.5, 3], [-1, -3], [6, 1]].map(([x, z], i) => colored(new THREE.CylinderGeometry(.06, .06, 14 - i * 2, 4).translate(x, 23 - (14 - i * 2) / 2, z), '#3f5a2a')),
    ]);
    const nT = Math.min(2600, Math.floor(R.total / 4)), trees = new THREE.InstancedMesh(tree, w.vegMat || vc, nT), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = V3(0, 1, 0);
    const monkeyG = G('monkey'), monk = new THREE.InstancedMesh(monkeyG, vc, nT); let tk = 0, mk = 0;
    for (let i = 0; i < nT; i++) {
      const d = r() * R.total, s = r() < .5 ? -1 : 1, off = s * (EDGE + 3.5 + Math.pow(r(), 1.5) * 70), p = at(d, off); if (!free(p.x, p.z, EDGE + 3) || R.tunnelAt(d, 10) || inClear(p)) continue;
      const yaw = r() * 6.28, sc = .8 + r() * .5; q.setFromAxisAngle(UP, yaw); m4.compose(p.clone().setY(p.y - .3), q, V3(sc, sc, sc)); trees.setMatrixAt(tk++, m4);
      if (r() < .12) { const lm = new THREE.Matrix4().compose(V3(r() < .5 ? 4 : -3.5, r() < .5 ? 17.25 : 19.25, r() < .5 ? 0 : 1), new THREE.Quaternion().setFromAxisAngle(UP, r() * 6), V3(1, 1, 1)); monk.setMatrixAt(mk++, m4.clone().multiply(lm)); src('monkey', d, Math.abs(off)); }
    }
    trees.count = tk; monk.count = mk; trees.castShadow = monk.castShadow = true; trees.frustumCulled = monk.frustumCulled = false; scene.add(trees, monk);
    cellify(trees, scene, L.cells, 1400, 300); cellify(monk, scene, L.cells, 220, 200);
    // Farne und große Blätter am Wegesrand
    const fernG = merge([0, 1, 2, 3, 4, 5, 6].map(i => colored(new THREE.ConeGeometry(.35, 2.2, 4).scale(1, 1, .15).translate(0, 1.1, 0).rotateX(.9).rotateY(i * .9), i % 2 ? '#3f8a35' : '#4f9a3f')));
    const nF = Math.min(12000, Math.floor(R.total / 1.3)), ferns = new THREE.InstancedMesh(fernG, w.vegMat || vc, nF); let fk = 0;
    for (let i = 0; i < nF; i++) { const d = r() * R.total, s = r() < .5 ? -1 : 1, p = at(d, s * (EDGE + .6 + Math.pow(r(), 1.6) * 30)); if (!free(p.x, p.z, EDGE + .3) || inClear(p)) continue; const sc = .6 + r() * 1.1; q.setFromAxisAngle(UP, r() * 6); m4.compose(p, q, V3(sc, sc, sc)); ferns.setMatrixAt(fk++, m4); }
    ferns.count = fk; ferns.frustumCulled = false; scene.add(ferns); cellify(ferns, scene, L.cells, 260, 150);
    // dichtes Unterholz
    const bushG = (() => { const g = new THREE.IcosahedronGeometry(1, 1), p0 = g.attributes.position, q2 = rng(5); for (let i = 0; i < p0.count; i++) { const f = .75 + q2() * .4; p0.setXYZ(i, p0.getX(i) * f, p0.getY(i) * f * .8 + .6, p0.getZ(i) * f); } g.computeVertexNormals(); return colored(g, '#2f7a2a'); })();
    const nB = Math.min(10000, Math.floor(R.total / 1.5)), bush = new THREE.InstancedMesh(bushG, w.vegMat || vc, nB); let bk = 0;
    for (let i = 0; i < nB; i++) { const d = r() * R.total, s = r() < .5 ? -1 : 1, p = at(d, s * (EDGE + 2 + Math.pow(r(), 1.4) * 55)); if (!free(p.x, p.z, EDGE + 1.5) || inClear(p)) continue; const sc = .8 + r() * 1.8; q.setFromAxisAngle(UP, r() * 6); m4.compose(p.setY(p.y - .2), q, V3(sc, sc * (.7 + r() * .6), sc)); bush.setMatrixAt(bk++, m4); }
    bush.count = bk; bush.frustumCulled = false; bush.castShadow = true; scene.add(bush); cellify(bush, scene, L.cells, 450, 200);
    // Affen, die an Lianen schaukeln (nahe der Strecke)
    const lianaM = new THREE.MeshLambertMaterial({ color: 0x3f5a2a });
    for (let i = 0; i < Math.min(34, R.total / 400); i++) {
      const d = (i + .5) / Math.min(34, R.total / 400) * R.total, s = i % 2 ? 1 : -1, off = s * (EDGE + 6), p = at(d, off);
      const piv = new THREE.Group(); piv.position.set(p.x, p.y + 15, p.z); scene.add(piv);
      const li = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 11, 5).translate(0, -5.5, 0), lianaM); piv.add(li);
      const mo = new THREE.Mesh(monkeyG, vc); mo.position.y = -11.6; mo.rotation.x = Math.PI; mo.scale.setScalar(1.1); mo.castShadow = true; piv.add(mo);
      const ph = r() * 6, sp = 1.2 + r() * .6, yaw = -R.headAt(d); piv.rotation.y = yaw;
      L.upd.push(t => { piv.rotation.x = Math.sin(t * sp + ph) * .55; });
      src('monkey', d, Math.abs(off));
    }
    // Mittlere Baumschicht: Palmen und Bananenstauden zwischen den Riesen, macht den Wald dicht
    { const palm = merge([colored(new THREE.CylinderGeometry(.18, .28, 9, 7).translate(0, 4.5, 0), '#6b5a40'), ...[0, 1, 2, 3, 4, 5, 6].map(i => colored(new THREE.ConeGeometry(.6, 4.2, 4).scale(1, 1, .18).translate(0, 2.1, 0).rotateX(1.25).rotateY(i * .9).translate(0, 9, 0), i % 2 ? '#3f8a35' : '#2f7a2a'))]);
      const banana = merge([colored(new THREE.CylinderGeometry(.15, .2, 2.6, 6).translate(0, 1.3, 0), '#5f7a3a'), ...[0, 1, 2, 3, 4].map(i => colored(new THREE.PlaneGeometry(.9, 2.6).translate(0, 1.3, 0).rotateX(-.7).rotateY(i * 1.26).translate(0, 2.4, 0), '#4f9a3f'))]);
      for (const [g, n, maxOff, scl] of [[palm, Math.min(3000, Math.floor(R.total / 3.5)), 60, [.7, .6]], [banana, Math.min(3000, Math.floor(R.total / 3.5)), 35, [.8, .7]]]) {
        const im = new THREE.InstancedMesh(g, w.vegMat || vc, n); let k = 0;
        for (let i = 0; i < n; i++) { const d = r() * R.total, s = r() < .5 ? -1 : 1, p = at(d, s * (EDGE + 1.8 + Math.pow(r(), 1.3) * maxOff)); if (!free(p.x, p.z, EDGE + 1.2) || inClear(p) || R.tunnelAt(d, 8)) continue; const sc = scl[0] + r() * scl[1]; q.setFromAxisAngle(UP, r() * 6); m4.compose(p.setY(p.y - .1), q, V3(sc, sc, sc)); im.setMatrixAt(k++, m4); }
        im.count = k; im.castShadow = true; im.frustumCulled = false; scene.add(im); cellify(im, scene, L.cells, 700, 250);
      }
    }
    // Affen am Boden und auf Felsen am Wegesrand (sitzen, schauen dem Fahrer nach)
    { const mg = new THREE.InstancedMesh(monkeyG, vc, 400); let k = 0;
      for (let i = 0; i < Math.min(400, R.total / 30); i++) { const d = r() * R.total, s = r() < .5 ? -1 : 1, off = s * (EDGE + 1.5 + r() * 8), p = at(d, off); if (!free(p.x, p.z, EDGE + 1)) continue; q.setFromAxisAngle(UP, -R.headAt(d) + (s > 0 ? -Math.PI / 2 : Math.PI / 2) + (r() - .5)); m4.compose(p, q, V3(1, 1, 1)); mg.setMatrixAt(k++, m4); if (k % 4 === 0) src('monkey', d, Math.abs(off)); }
      mg.count = k; mg.castShadow = true; mg.frustumCulled = false; scene.add(mg); cellify(mg, scene, L.cells, 200, 200); }
    // Maya-Tempel in den Lichtungen: Stufenpyramide mit Mitteltreppe, Tempelhaus mit Tür und Dachkamm, Moos, Stelen und Ruinen
    { const st = '#a9a28c', st2 = '#8f8a76', moss = '#4f7a3a', dark = '#2a2620';
      for (const c of clears) {
        const g = new THREE.Group(), base = R.heightAt(c.c.x, c.c.z); g.position.set(c.c.x, base - .4, c.c.z); g.rotation.y = -R.headAt(c.d) + (c.s > 0 ? Math.PI / 2 : -Math.PI / 2); // Treppe zur Straße
        const parts = [colored(new THREE.CircleGeometry(c.rad * .95, 24).rotateX(-Math.PI / 2).translate(0, .45, 0), '#6f9a4a')]; // Gras der Lichtung
        if (c.temple) {
          const tiers = 6 + (r() * 3 | 0), b0 = 24 + r() * 8, th_ = 2.6;
          for (let i = 0; i < tiers; i++) { const w_ = b0 - i * (b0 - 7) / tiers; parts.push(B(w_, th_, w_, 0, i * th_ + th_ / 2, 0, i % 2 ? st : st2)); parts.push(B(w_ + .3, .3, w_ + .3, 0, (i + 1) * th_ - .1, 0, '#c2bba2')); if (r() < .6) parts.push(B(w_ * (.3 + r() * .4), .25, 1.2, (r() - .5) * w_ * .5, i * th_ + th_ * .7, w_ / 2 + .05, moss)); }
          const H = tiers * th_, stairW = 4.6;
          for (let i = 0; i < tiers * 4; i++) { const y = i * th_ / 4, zz = b0 / 2 - i * (b0 - 7) / tiers / 4 * .5 + .3; parts.push(B(stairW, th_ / 4, 1.1, 0, y + th_ / 8, zz, i % 2 ? '#bdb59c' : '#b3ab92')); }
          for (const x of [-1, 1]) parts.push(colored(new THREE.BoxGeometry(.7, H, (b0 - 7) / 2 + 1).rotateX(-Math.atan2(H, (b0 - 7) / 2)).translate(x * (stairW / 2 + .35), H / 2, b0 / 4 + 1.8), st2));
          parts.push(B(7, 4.2, 6, 0, H + 2.1, 0, st), B(2, 2.8, .4, 0, H + 1.4, 3.05, dark), B(7.6, .5, 6.6, 0, H + 4.45, 0, '#c2bba2'));
          parts.push(B(5, 3.6, .8, 0, H + 6.5, 0, st2)); for (const x of [-1.6, 0, 1.6]) parts.push(B(.8, 1.2, .9, x, H + 6.9, 0, dark));
          for (const x of [-2.6, 2.6]) parts.push(B(1.4, 1.1, .3, x, H + 2.8, 3.05, '#8f6a4a')); // Reliefs
          // Stelen, umgestürzte Säulen, Ruinenmauern und Feuerschalen vor dem Tempel
          for (const x of [-8, 8]) { parts.push(B(1.4, 4.5, .8, x, 2.25, b0 / 2 + 7, st), B(1.5, .3, .9, x, 4.6, b0 / 2 + 7, moss)); parts.push(colored(new THREE.CylinderGeometry(.9, .6, 1, 10).translate(x * .6, .5, b0 / 2 + 11), '#5a5246')); }
          parts.push(colored(new THREE.CylinderGeometry(.7, .7, 5, 10).rotateZ(Math.PI / 2).translate(-12, .7, b0 / 2 + 3), st2), B(9, 2.2, 1.2, 14, 1.1, -4, st2), B(1.2, 3, 7, 18, 1.5, 2, st2));
        } else {
          for (let i = 0; i < 6; i++) { const a = r() * 6.28, rr = r() * c.rad * .6; parts.push(B(1 + r() * 2, .6 + r() * 2.5, 1 + r() * 2, Math.cos(a) * rr, .8, Math.sin(a) * rr, r() < .5 ? st2 : moss)); }
        }
        const m = new THREE.Mesh(merge(parts), vc); m.castShadow = m.receiveShadow = true; g.add(m); settle(R, g, m.geometry); scene.add(g);
        // Lianen und Affen auf dem Tempel
        if (c.temple) for (let k = 0; k < 3; k++) { const mo = new THREE.Mesh(monkeyG, vc); mo.position.set((r() - .5) * 6, 2.6 * (2 + k * 2), (r() - .5) * 6); mo.rotation.y = r() * 6; mo.castShadow = true; g.add(mo); src('monkey', c.d, Math.abs(c.rad)); }
      }
    }
    // Papageien-Schwärme
    const cols = ['#e8322f', '#2f8fe0', '#f2c230', '#2e9b4e', '#ff7a1a'];
    addFlocks(['#e8322f', '#2f8fe0', '#f2c230', '#2e9b4e', '#ff7a1a'], 8, 7, 1);
  }

  /* ---------- Ägypten ---------- */
  if (th.egypt) {
    const sand = '#d8bf8a', stone = '#cdb07a', dark = '#b8975e', blue = '#2f5fa8', gold = '#e0b23a';
    const pm = new THREE.MeshLambertMaterial({ color: sand, flatShading: true });
    // Pyramiden von Gizeh (abgewandt vom Nil)
    for (const [f, off, list] of [[.22, -(EDGE + 230), [[138, 230, 0, 0], [118, 200, 250, 120], [58, 100, 430, 210]]], [.62, -(EDGE + 200), [[90, 150, 0, 0], [50, 85, 180, -90]]]]) {
      const d = R.total * f, h = R.headAt(d), c = at(d, off);
      for (const [hgt, base, dx, dz] of list) {
        const x = c.x + Math.cos(h) * -dz + Math.sin(h) * dx, z = c.z + Math.sin(h) * -dz - Math.cos(h) * dx, y = R.heightAt(x, z) - 3;
        const py = new THREE.Mesh(new THREE.ConeGeometry(base / Math.SQRT2, hgt, 4, 1).rotateY(Math.PI / 4), pm); py.position.set(x, y + hgt / 2, z); py.rotation.y = -h; py.castShadow = true; scene.add(py);
        if (hgt > 130) { const cap = new THREE.Mesh(new THREE.ConeGeometry(4.2, 6, 4).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ color: gold, metalness: .8, roughness: .3 })); cap.position.set(x, y + hgt - 3, z); cap.rotation.y = -h; scene.add(cap); }
      }
    }
    // Sphinx vor den Pyramiden, blickt zur Straße
    { const d = R.total * .205, s = -1, p = at(d, s * (EDGE + 40)), g = new THREE.Group(); g.position.copy(p); g.rotation.y = -R.headAt(d) - Math.PI / 2 * s;
      const parts = [B(8, 6, 22, 0, 3, 3, stone), B(3, 2, 10, -2.4, 1, -12, stone), B(3, 2, 10, 2.4, 1, -12, stone), B(7, 3, 6, 0, 7, -4, stone), // Körper, Pranken, Brust
        B(4.5, 5, 4.5, 0, 10.5, -6, stone), B(3.2, 1, 1.4, 0, 9.2, -8.6, dark), // Kopf, Kinn
        B(7, 5.5, 3.8, 0, 10.2, -5.2, '#c7a86f'), B(1.2, 4.5, 3, -3.3, 8.3, -4.8, '#c7a86f'), B(1.2, 4.5, 3, 3.3, 8.3, -4.8, '#c7a86f'), // Kopftuch (Nemes)
        ...[0, 1, 2].map(i => B(7.05, .25, 3.85, 0, 8.6 + i * 1.5, -5.2, '#a88c55')), B(.6, 1.6, .6, 0, 7.3, -8.6, dark), B(2, .4, 6, 0, .5, 15, stone)];
      const m = new THREE.Mesh(merge(parts), vc); m.castShadow = true; g.add(m); g.scale.setScalar(1.1); scene.add(g); }
    // Pharaonen-Kolosse links und rechts der Straße
    { const d = R.total * .5;
      for (const s of [-1, 1]) { const p = at(d, s * (EDGE + 9)), g = new THREE.Group(); g.position.copy(p); g.rotation.y = -R.headAt(d) + Math.PI; // blicken dem ankommenden Fahrer entgegen
        const parts = [B(5, 6, 6, 0, 3, 1, dark), B(4, 1.2, 3.6, 0, 6.6, 1, stone), // Thron, Sitz
          B(1.2, 5.5, 1.4, -1, 2.8, -2.2, stone), B(1.2, 5.5, 1.4, 1, 2.8, -2.2, stone), B(1.3, 1.2, 4, -1, 6.4, -.6, stone), B(1.3, 1.2, 4, 1, 6.4, -.6, stone), // Beine
          B(3.6, 5, 2.4, 0, 9.5, 1.2, stone), B(.9, 4, 1, -2.2, 9, 0, stone), B(.9, 4, 1, 2.2, 9, 0, stone), B(.9, 1, 3, -2.2, 7, -1.4, stone), B(.9, 1, 3, 2.2, 7, -1.4, stone), // Rumpf, Arme auf den Knien
          B(2, 2.4, 2, 0, 13.2, 1, stone), B(3.6, 2.6, 2.2, 0, 13, 1.4, blue), ...[0, 1, 2].map(i => B(3.65, .3, 2.25, 0, 12.1 + i * .8, 1.4, gold)), B(.5, 1.2, .4, 0, 11.7, -.1, dark), // Kopf, Nemes, Bart
          colored(new THREE.CylinderGeometry(.9, 1.2, 2.2, 10).translate(0, 15.4, 1), '#f2ece0'), colored(new THREE.CylinderGeometry(.01, .9, 1.4, 10).translate(0, 17.2, 1), '#c8102e'), // Doppelkrone
          B(1.6, .7, .3, 0, 8.4, -.15, gold)];
        const m = new THREE.Mesh(merge(parts), vc); m.castShadow = true; g.add(m); scene.add(g); } }
    // Obelisken und Tempelsäulen
    const obG = merge([colored(new THREE.CylinderGeometry(.45, .75, 12, 4, 1).rotateY(Math.PI / 4).translate(0, 6, 0), '#c9a76c'), colored(new THREE.ConeGeometry(.64, 1.2, 4).rotateY(Math.PI / 4).translate(0, 12.6, 0), gold), colored(new THREE.BoxGeometry(2.2, .8, 2.2).translate(0, .4, 0), dark)]);
    for (let d = 900; d < R.total - 200; d += 1600 + r() * 600) { if (inTown(d, 40)) continue; const s = Math.round(d / 1600) % 2 ? 1 : -1, p = at(d, s * (EDGE + 6)); mesh(obG, p.setY(p.y - .2), r() * 6); }
    { const d = R.total * .72, c = at(d, -(EDGE + 30)), h = R.headAt(d), colG = merge([colored(new THREE.CylinderGeometry(1, 1.1, 10, 12).translate(0, 5, 0), stone), colored(new THREE.CylinderGeometry(1.5, 1, 1.2, 12).translate(0, 10.6, 0), '#c9a76c'), colored(new THREE.BoxGeometry(2.6, .6, 2.6).translate(0, .3, 0), dark)]);
      for (let i = 0; i < 6; i++) for (const row of [0, 1]) { const fx = -Math.sin(h), fz = Math.cos(h), x = c.x + fx * (i * 5 - 12) - Math.cos(h) * row * 7, z = c.z + fz * (i * 5 - 12) - Math.sin(h) * row * 7, m = mesh(colG, V3(x, R.heightAt(x, z) - .3, z), 0); if ((i + row) % 4 === 3) m.scale.y = .45 + r() * .3; }
      const lint = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 28), new THREE.MeshLambertMaterial({ color: stone })); lint.position.set(c.x, c.y + 11.8, c.z); lint.rotation.y = -h; scene.add(lint); }
    // Nilufer suchen (Wasser auf der Seite theme.coast) und Krokodile, Nilpferde setzen
    const side = th.coast || 1, bank = d => { for (let o = EDGE + 6; o < 260; o += 3) { const p = at(d, side * o); if (p.y < R.water + .2) return o; } return null; };
    const crocs = [], hippos = [];
    for (let d = 300; d < R.total - 200; d += 260 + r() * 300) {
      const b = bank(d); if (b == null) continue;
      if (r() < .6) { const p = at(d, side * (b - 2.5)); p.y = Math.max(p.y, R.water) + .05; const m = mesh(G('croc'), p, -R.headAt(d) + (r() < .5 ? Math.PI / 2 : -Math.PI / 2) * side + (r() - .5), 1 + r() * .4); lean(R, m); crocs.push({ m, ph: r() * 6 }); src('croc', d, b); }
      if (r() < .5) for (let k = 0; k < 1 + (r() * 3 | 0); k++) { const p = at(d + (r() - .5) * 20, side * (b + 8 + r() * 25)); p.y = R.water - .9; const m = mesh(G('hippo'), p, r() * 6, 1 + r() * .3); hippos.push({ m, y: p.y, ph: r() * 6 }); src('hippo', d, b + 15); }
    }
    L.upd.push(t => { for (const h of hippos) { h.m.position.y = h.y + Math.sin(t * .6 + h.ph) * .25; h.m.rotation.y += Math.sin(t * .2 + h.ph) * .0015; } for (const c of crocs) c.m.rotation.y += Math.sin(t * .3 + c.ph) * .0008; });
    // Kamelkarawane läuft gemächlich neben der Straße mit
    const cam = []; for (let i = 0; i < 5; i++) cam.push({ m: mesh(G('camel'), V3(), 0), d: R.total * .12 + i * 6, off: -(EDGE + 11) });
    L.upd.push((t, dt) => { for (const c of cam) { c.d = (c.d + 1.1 * dt) % R.total; const p = at(c.d, c.off); c.m.position.set(p.x, p.y + Math.abs(Math.sin(t * 2.2 + c.d)) * .08, p.z); c.m.rotation.y = -R.headAt(c.d) + Math.PI; } });
    L.caravan = cam;
  }
  /* ---------- Altes Rom ---------- */
  if (th.rome) {
    // Aquädukt neben der Strecke
    const bay = merge([B(2.4, 15, 3, -6, 7.5, 0, stone), colored(new THREE.TorusGeometry(4.8, 1.2, 6, 14, Math.PI).translate(0, 10, 0), stone), B(12, 2.6, 3, 0, 16.3, 0, stone), B(12, 1, 2.2, 0, 18, 0, '#cbbf9f'), B(2.6, 1, 3.2, -6, .5, 0, '#bfb393')]);
    const n0 = Math.floor(R.total * .08 / 12), n1 = Math.floor(R.total * .36 / 12), aq = new THREE.InstancedMesh(bay, vc, n1 - n0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = V3(0, 1, 0); let k = 0;
    for (let i = n0; i < n1; i++) { const d = i * 12, p = at(d, 75); q.setFromAxisAngle(UP, -R.headAt(d) + Math.PI / 2); m4.compose(p.setY(p.y - 1), q, V3(1, 1, 1)); aq.setMatrixAt(k++, m4); }
    aq.count = k; aq.castShadow = true; scene.add(aq);
    // Triumphbogen über der Straße
    { const d = R.total * .45, g = new THREE.Group(), p = at(d, 0); p.y = R.eleAt(d); g.position.copy(p); g.rotation.y = -R.headAt(d);
      const half = W + 2.5, parts = [B(6, 20, 8, -half - 3, 10, 0, marble), B(6, 20, 8, half + 3, 10, 0, marble), B(half * 2 + 12, 7, 8.4, 0, 23.5, 0, marble), B(half * 2 + 13, 1, 8.8, 0, 20.3, 0, '#d8d2c4'), B(half * 2 + 13, 1, 8.8, 0, 27.3, 0, '#d8d2c4')];
      for (const x of [-half - 5.2, -half - .8, half + .8, half + 5.2]) parts.push(colored(new THREE.CylinderGeometry(.5, .55, 18, 12).translate(x, 9, -4.3), '#ebe6da'));
      parts.push(colored(new THREE.TorusGeometry(half, .9, 6, 20, Math.PI).translate(0, 17, 0), marble));
      const m = new THREE.Mesh(merge(parts), vc); m.castShadow = true; g.add(m);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.4), new THREE.MeshBasicMaterial({ map: H.labelTex ? H.labelTex('SPQR', { w: 512, h: 128, size: 90, bg: '#d9cfb0', fg: '#5a4a2a' }) : null, color: H.labelTex ? 0xffffff : 0xd9cfb0 })); plate.position.set(0, 23.8, -4.25); plate.rotation.y = Math.PI; g.add(plate);
      scene.add(g); }
    // Kolosseum in Roma
    { const t = R.towns[0], d = t ? (t.from + t.to) / 2 : R.total * .7, c = at(d, -(EDGE + 95)), parts = [], segs = 56, RX = 62, RZ = 50;
      for (let i = 0; i < segs; i++) { const a = i / segs * Math.PI * 2, a2 = (i + 1) / segs * Math.PI * 2, x = Math.cos(a) * RX, z = Math.sin(a) * RZ, ruin = a > 3.6 && a < 5.2;
        const yaw = -Math.atan2(Math.sin(a2) * RZ - z, Math.cos(a2) * RX - x), len = Math.hypot(Math.cos(a2) * RX - x, Math.sin(a2) * RZ - z);
        for (let lv = 0; lv < (ruin ? 2 : 4); lv++) { const y0 = lv * 11; parts.push(B(1.4, 9, 2.2, 0, y0 + 4.5, 0, stone).rotateY(yaw).translate(x, 0, z)); parts.push(B(len + .2, 2, 2.4, len / 2, y0 + 10, 0, '#cfc4aa').rotateY(yaw).translate(x, 0, z)); if (lv === 3) parts.push(B(len + .2, 9, 2.2, len / 2, y0 + 4.5, 0, stone).rotateY(yaw).translate(x, 0, z)); }
        parts.push(B(len + .2, 1, 30, len / 2, -.4, 0, '#bfb393').rotateY(yaw).translate(x * .78, 0, z * .78));
      }
      const m = new THREE.Mesh(merge(parts), vc); m.position.set(c.x, R.heightAt(c.x, c.z) - .6, c.z); m.castShadow = true; scene.add(m);
      const arena = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xd9c49a })); arena.scale.set(RX * .62, 1, RZ * .62); arena.position.set(c.x, m.position.y + .7, c.z); scene.add(arena);
      src('crowd', d, EDGE + 95); }
    // Tempel
    { const d = R.total * .72, p = at(d, EDGE + 45), parts = [B(22, 3, 32, 0, 1.5, 0, '#d8d2c4')];
      for (const z of [-14, -9.3, -4.6, 0, 4.6, 9.3, 14]) for (const x of [-9, 9]) parts.push(colored(new THREE.CylinderGeometry(.8, .9, 12, 14).translate(x, 9, z), marble));
      for (const x of [-4.5, 0, 4.5]) parts.push(colored(new THREE.CylinderGeometry(.8, .9, 12, 14).translate(x, 9, -14), marble));
      parts.push(B(21, 1.6, 31, 0, 15.8, 0, '#ebe6da'), colored(new THREE.CylinderGeometry(.01, 12, 4.5, 3, 1).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).scale(1, 1, 2.6).translate(0, 18.6, 0), '#e3dccd'), B(14, 10, 20, 0, 8, 3, '#e6dcc4'));
      const m = mesh(merge(parts), p.setY(p.y - .5), -R.headAt(d) + Math.PI / 2); }
    // Schirmpinien
    const pine = merge([colored(new THREE.CylinderGeometry(.35, .5, 11, 8).translate(0, 5.5, 0), '#6a4a32'), colored(new THREE.SphereGeometry(1, 14, 8).scale(6, 1.8, 6).translate(.6, 12, 0), '#3f6a32'), colored(new THREE.SphereGeometry(1, 12, 8).scale(3.5, 1.3, 3.5).translate(-2.5, 11, 1.5), '#4a7a3a')]);
    const np = Math.min(400, Math.floor(R.total / 45)), pines = new THREE.InstancedMesh(pine, w.vegMat || vc, np); let pk = 0;
    for (let i = 0; i < np; i++) { const d = r() * R.total, sd = r() < .5 ? -1 : 1, p = at(d, sd * (EDGE + 7 + r() * 70)); if (!free(p.x, p.z, EDGE + 5) || inTown(d, 10)) continue; q.setFromAxisAngle(UP, r() * 6); const sc = .8 + r() * .5; m4.compose(p, q, V3(sc, sc, sc)); pines.setMatrixAt(pk++, m4); }
    pines.count = pk; pines.castShadow = true; pines.frustumCulled = false; scene.add(pines);
    // Statuen am Straßenrand
    const statue = merge([B(1.6, 2, 1.6, 0, 1, 0, '#cfc4aa'), colored(new THREE.CapsuleGeometry(.35, 1.2, 4, 10).translate(0, 3.2, 0), marble), colored(new THREE.SphereGeometry(.28, 12, 10).translate(0, 4.4, 0), marble), colored(new THREE.CylinderGeometry(.09, .09, 1.1, 6).rotateZ(-.9).translate(.6, 4.1, 0), marble), colored(new THREE.ConeGeometry(.55, 1.4, 10).translate(0, 2.3, 0), marble)]);
    for (let d = 500; d < R.total; d += 700) { if (inTown(d, 30)) continue; const sd = Math.round(d / 700) % 2 ? 1 : -1; mesh(statue, at(d, sd * (EDGE + 3.5)), -R.headAt(d) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2)); }
    // Marschierende Legion (eine Kohorte, 3 × 6) und zwei Streitwagen
    const soldier = (x, z) => [B(.5, .7, .3, x, 1.2, z, '#b3261e'), colored(new THREE.SphereGeometry(.16, 10, 8).translate(x, 1.75, z), '#e0b090'), colored(new THREE.SphereGeometry(.19, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, 1.8, z), '#d9b23a'), B(.05, .25, .35, x, 2.05, z, '#c8102e'), B(.12, .7, .12, x - .12, .4, z, '#6a4a32'), B(.12, .7, .12, x + .12, .4, z, '#6a4a32'), B(.08, 1.1, .7, x + .32, 1.15, z - .05, '#a01c1c'), B(.09, 1.12, .2, x + .37, 1.15, z - .05, '#e0b23a'), colored(new THREE.CylinderGeometry(.025, .025, 2.4, 4).translate(x - .35, 1.5, z), '#7a5a3a')];
    const coh = []; for (let row = 0; row < 6; row++) for (let col = 0; col < 3; col++) coh.push(...soldier((col - 1) * .8, row * 1.1));
    const cm = mesh(merge(coh), V3(), 0); walkers.push({ m: cm, d: R.total * .05, off: -(EDGE + 2.6), v: 1.3, bob: 5, snd: 'march' });
    for (let i = 0; i < 2; i++) { const parts = [B(1.6, .9, 1.4, 0, .9, 1.6, '#c9a23a'), colored(new THREE.CylinderGeometry(.6, .6, .1, 14).rotateZ(Math.PI / 2).translate(-.85, .6, 1.8), '#6a4a32'), colored(new THREE.CylinderGeometry(.6, .6, .1, 14).rotateZ(Math.PI / 2).translate(.85, .6, 1.8), '#6a4a32'), B(.1, .1, 2.2, 0, .9, .1, '#6a4a32'), colored(new THREE.CapsuleGeometry(.22, .6, 4, 8).translate(0, 1.9, 1.7), '#f2efe8'), colored(new THREE.SphereGeometry(.15, 8, 6).translate(0, 2.5, 1.7), '#e0b090')];
      const hg = G('horse'); const pos = hg.attributes.position.array; for (const sx of [-.45, .45]) { const hh = hg.clone(); hh.translate(sx, 0, -1.2); parts.push(hh); }
      const ch = mesh(merge(parts), V3(), 0); walkers.push({ m: ch, d: R.total * (.3 + i * .4), off: -(W * .55), v: -8.5, bob: 9, snd: 'horse' }); }
    L.chariots = true;
  }
  /* ---------- Wikinger ---------- */
  if (th.viking) {
    const wood = '#6b4a2e', turf = '#4f7a35';
    const longhouse = merge([B(7, 3, 20, 0, 1.5, 0, wood), colored(new THREE.CylinderGeometry(4.6, 4.6, 21, 16, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).scale(1, .62, 1).translate(0, 3, 0), turf), ...[-10.6, 10.6].map(z => B(.25, 3.4, .25, -1.3, 5.6, z, wood).rotateZ(.5)), ...[-10.6, 10.6].map(z => B(.25, 3.4, .25, 1.3, 5.6, z, wood).rotateZ(-.5)), B(1.4, 2, .2, 0, 1, 10.05, '#3a2a1a')]);
    for (const t of R.towns) { for (let d = t.from + 15; d < t.to - 10; d += 34) for (const sd of [-1, 1]) { if (r() < .25) continue; const p = at(d + r() * 8, sd * (EDGE + 16 + r() * 10)); mesh(longhouse, p.setY(p.y - .3), -R.headAt(d) + (r() < .5 ? 0 : Math.PI / 2) + r() * .3); }
      // Palisade
      { const pg = merge([B(.35, 3.2, .35, 0, 1.6, 0, '#5a3c22'), colored(new THREE.ConeGeometry(.26, .6, 6).translate(0, 3.5, 0), '#5a3c22')]), n = Math.ceil((t.to - t.from) / 1.2) * 2, pal = new THREE.InstancedMesh(pg, vc, n), m4 = new THREE.Matrix4(); let k = 0;
        for (let d = t.from; d < t.to; d += 1.2) for (const sd of [-1, 1]) { if (r() < .06) continue; const p = at(d, sd * (EDGE + 32)); m4.makeTranslation(p.x, p.y - .2, p.z); pal.setMatrixAt(k++, m4); }
        pal.count = k; pal.castShadow = true; scene.add(pal); }
      src('horn', (t.from + t.to) / 2, 30); src('dog', (t.from + t.to) / 2, 20); }
    // Runensteine
    const rune = (() => { const g = colored(new THREE.CylinderGeometry(.8, 1, 3.2, 10, 1).scale(1, 1, .4).translate(0, 1.6, 0), '#8a8a86'); return merge([g, colored(new THREE.TorusGeometry(.6, .06, 4, 16, Math.PI * 1.6).translate(0, 1.9, .42), '#b3261e')]); })();
    for (let d = 400; d < R.total; d += 900) { const sd = Math.round(d / 900) % 2 ? 1 : -1; mesh(rune, at(d, sd * (EDGE + 3)), -R.headAt(d) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2)); }
    // Krieger mit Rundschilden
    const shieldC = ['#b3261e', '#2f5fa8', '#d9b23a', '#2e7d4f'];
    const warrior = c => merge([B(.55, .8, .35, 0, 1.25, 0, '#6b5a3a'), colored(new THREE.SphereGeometry(.17, 10, 8).translate(0, 1.85, 0), '#e8c8a0'), colored(new THREE.SphereGeometry(.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.92, 0), '#8a8f96'), colored(new THREE.CylinderGeometry(.22, .1, .3, 8).translate(0, 1.6, -.12), '#c9a06a'), B(.13, .8, .13, -.13, .4, 0, '#4a3a2a'), B(.13, .8, .13, .13, .4, 0, '#4a3a2a'), colored(new THREE.CylinderGeometry(.45, .45, .06, 16).rotateX(Math.PI / 2).translate(-.35, 1.2, -.25), c), colored(new THREE.CylinderGeometry(.1, .1, .08, 8).rotateX(Math.PI / 2).translate(-.35, 1.2, -.3), '#c9ced3'), B(.05, 1, .05, .4, 1.3, 0, '#6b4a2e'), B(.25, .18, .05, .4, 1.85, 0, '#c9ced3')]);
    for (let d = 700; d < R.total; d += 1300) { const sd = Math.round(d / 1300) % 2 ? 1 : -1; for (let k = 0; k < 3 + (r() * 3 | 0); k++) { const p = at(d + k * 1.6, sd * (EDGE + 2.5 + (k % 2) * 1.2)); mesh(warrior(shieldC[k % 4]), p, -R.headAt(d) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2) + (r() - .5) * .5); } }
    // Drachenboote auf dem Fjord
    const sail = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f2ead8' : '#b3261e'; x.fillRect(i * 8, 0, 8, 64); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const side = th.coast || 1, bank = d => { for (let o = EDGE + 6; o < 300; o += 4) { const p = at(d, side * o); if (p.y < R.water + .2) return o; } return null; }, ships = [];
    for (let i = 0; i < 7; i++) { const d = (i + .5) / 7 * R.total, b = bank(d); if (b == null) continue; const p = at(d, side * (b + 25 + r() * 80)); p.y = R.water;
      const g = new THREE.Group(); g.position.copy(p); g.rotation.y = -R.headAt(d) + (r() < .5 ? 0 : Math.PI);
      const hull = merge([colored(new THREE.CylinderGeometry(1.6, 1.6, 16, 14, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, .7, 1).translate(0, .4, 0), '#5a3c22'), colored(new THREE.CylinderGeometry(.25, .35, 3, 8).rotateX(-.5).translate(0, 1.6, -8.6), '#5a3c22'), colored(new THREE.ConeGeometry(.45, .9, 6).rotateX(-1.6).translate(0, 3, -9.5), '#d9b23a'), colored(new THREE.CylinderGeometry(.25, .35, 3, 8).rotateX(.5).translate(0, 1.6, 8.6), '#5a3c22')]);
      g.add(new THREE.Mesh(hull, vc)); for (let k = -6; k <= 6; k += 1.5) for (const sx of [-1.45, 1.45]) { const sh = new THREE.Mesh(new THREE.CircleGeometry(.45, 12), new THREE.MeshLambertMaterial({ color: shieldC[(k * 2 + (sx > 0 ? 1 : 0)) & 3], side: THREE.DoubleSide })); sh.position.set(sx, .9, k); sh.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(sh); }
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(.12, .15, 9, 8), new THREE.MeshLambertMaterial({ color: 0x5a3c22 })); mast.position.y = 5; g.add(mast);
      const sl = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), new THREE.MeshLambertMaterial({ map: sail, side: THREE.DoubleSide })); sl.position.set(0, 6.2, 0); g.add(sl);
      scene.add(g); ships.push({ g, ph: r() * 6, y: p.y }); }
    L.upd.push(t => { for (const s of ships) { s.g.position.y = s.y + Math.sin(t * .8 + s.ph) * .12; s.g.rotation.z = Math.sin(t * .6 + s.ph) * .04; } });
    addFlocks(['#141416', '#1f1f22'], 3, 5, 1.2, false); L.ambient = { raven: 60 };
  }
  /* ---------- Mittelalter ---------- */
  if (th.medieval) {
    const wall = '#a9a49a', wall2 = '#948f86', roofB = '#3f4a6a', wood = '#5a3c22', plaster = '#efe6d2';
    const banner = c => { const cv = document.createElement('canvas'); cv.width = 32; cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 32, 64); x.fillStyle = '#f2c230'; x.beginPath(); x.moveTo(16, 14); x.lineTo(24, 30); x.lineTo(16, 46); x.lineTo(8, 30); x.fill(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const flagMats = ['#b3261e', '#2f5fa8', '#2e7d4f'].map(c => new THREE.MeshLambertMaterial({ map: banner(c), side: THREE.DoubleSide }));
    const flags = [];
    const tower = (x, z, rad, h, parts) => { parts.push(colored(new THREE.CylinderGeometry(rad, rad * 1.08, h, 16).translate(x, h / 2, z), wall)); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; parts.push(B(rad * .45, 1.4, rad * .45, x + Math.cos(a) * rad * .9, h + .7, z + Math.sin(a) * rad * .9, wall2)); } parts.push(colored(new THREE.ConeGeometry(rad * 1.15, rad * 1.8, 16).translate(x, h + rad * .9 + 1.4, z), roofB)); };
    // Burg auf dem höchsten Punkt neben der Strecke
    { let best = 0, bh = -1e9; for (let d = 0; d < R.total; d += 100) { const p = at(d, -(EDGE + 110)); if (p.y > bh) { bh = p.y; best = d; } }
      const c = at(best, -(EDGE + 110)), g = new THREE.Group(), S2 = 34; (R.mapMarks ||= []).push({ x: c.x, z: c.z, k: 'castle', icon: '🏰' });
      // Auf den tiefsten Punkt des Burgplatzes setzen und einen Felssockel bis tief in den Boden darunter bauen (sonst schwebt die Burg am Hang)
      let low = c.y; { const h = R.headAt(best), fx = -Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = Math.sin(h); for (const a of [-1, -.5, 0, .5, 1]) for (const b of [-1, -.5, 0, .5, 1]) low = Math.min(low, R.heightAt(c.x + rx * a * S2 + fx * b * S2, c.z + rz * a * S2 + fz * b * S2)); }
      g.position.set(c.x, low - .5, c.z); g.rotation.y = -R.headAt(best); const parts = [B(S2 * 2 + 10, 40, S2 * 2 + 10, 0, -19.5, 0, '#8a857a'), colored(new THREE.DodecahedronGeometry(S2 * 1.2, 1).scale(1, .35, 1).translate(0, -6, 0), '#7f7a70')];
      // Ringmauer mit Zinnen und vier Ecktürmen
      for (const [x1, z1, x2, z2] of [[-S2, -S2, S2, -S2], [S2, -S2, S2, S2], [S2, S2, -S2, S2], [-S2, S2, -S2, -S2]]) { const L = Math.hypot(x2 - x1, z2 - z1), yaw = Math.atan2(z2 - z1, x2 - x1); parts.push(B(L, 10, 2.4, 0, 5, 0, wall).rotateY(-yaw).translate((x1 + x2) / 2, 0, (z1 + z2) / 2)); for (let k = -L / 2 + 1; k < L / 2; k += 2.4) parts.push(B(1.2, 1.3, 2.4, k, 10.6, 0, wall2).rotateY(-yaw).translate((x1 + x2) / 2, 0, (z1 + z2) / 2)); }
      for (const [x, z] of [[-S2, -S2], [S2, -S2], [S2, S2], [-S2, S2]]) tower(x, z, 4.2, 16, parts);
      // Torhaus zur Straße mit Fallgitter und Zugbrücke
      parts.push(B(12, 14, 7, 0, 7, S2, wall), B(5, 7, 7.2, 0, 3.5, S2, '#2a2420')); for (let k = -2; k <= 2; k++) parts.push(B(.2, 6.5, .2, k, 3.6, S2 + 3.5, '#3a3a3a')); parts.push(B(5.2, .4, 9, 0, .3, S2 + 8, wood));
      for (let k = -5; k <= 5; k += 2.4) parts.push(B(1.2, 1.3, 7, k, 14.6, S2, wall2));
      // Bergfried, Palas mit Dach, Kapelle
      tower(-8, -8, 6, 30, parts); parts.push(B(22, 12, 11, 12, 6, -12, '#cfc6b4'), colored(new THREE.CylinderGeometry(.01, 9, 6, 4).rotateY(Math.PI / 4).scale(1.4, 1, .75).translate(12, 15, -12), '#8b3a2b'));
      for (let k = 0; k < 6; k++) parts.push(B(1.2, 2.4, .1, 4 + k * 3.2, 7, -6.45, '#3a4a6a'));
      parts.push(B(8, 9, 12, -14, 4.5, 16, '#d9d0bd'), colored(new THREE.CylinderGeometry(.01, 6, 5, 4).rotateY(Math.PI / 4).scale(1, 1, 1.5).translate(-14, 11.5, 16), '#5f5a55'), B(2.5, 8, 2.5, -14, 12, 9.5, '#d9d0bd'), colored(new THREE.ConeGeometry(2, 5, 4).rotateY(Math.PI / 4).translate(-14, 18.5, 9.5), '#5f5a55'));
      const m = new THREE.Mesh(merge(parts), vc); m.castShadow = m.receiveShadow = true; g.add(m); g.updateMatrix(); drape(R, m, g.matrix, false, 3);
      for (const [x, y, z, i] of [[-8, 43, -8, 0], [-S2, 26, -S2, 1], [S2, 26, -S2, 2], [S2, 26, S2, 0], [-S2, 26, S2, 1]]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 6, 6), new THREE.MeshLambertMaterial({ color: 0x3a3a3a })); pole.position.set(x, y, z); g.add(pole); const f = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.6).translate(1.5, 0, 0), flagMats[i]); f.position.set(x, y + 2.2, z); g.add(f); flags.push(f); }
      // Fahnen und Wimpel an der Straße zur Burg
      scene.add(g); src('horn', best, EDGE + 110); src('crowd', best, EDGE + 120); L.castle = best; }
    // Fachwerkhäuser in den Dörfern
    // Fachwerkhaus (giebelständig, Front lokal +x zur Straße): Bruchstein-Erdgeschoss mit Rundbogentür, vorkragendes Obergeschoss
    // aus Eichenbalken (Ständer, Riegel, Streben als Andreaskreuz und „Mann“), weiß verputzte Gefache, Butzenfenster mit Läden,
    // steiles Satteldach mit Biberschwanz-Ziegeln und Fachwerkgiebel, Schornstein.
    const house = (h2, rot) => {
      const P = [], Wd = 7, Dp = 9, G = 3, U = 2.8, J = .45, oak = '#4a2e1a', pl = ['#f2ece0', '#efe2c4', '#f4efe6'][r() * 3 | 0];
      const beamF = (x, z1, y1, z2, y2, t = .2) => { const L = Math.hypot(z2 - z1, y2 - y1); P.push(colored(new THREE.BoxGeometry(t, t, L).rotateX(-Math.atan2(y2 - y1, z2 - z1)).translate(x, (y1 + y2) / 2, (z1 + z2) / 2), oak)); }; // in der Giebelfront (Ebene x)
      const beamS = (z, x1, y1, x2, y2, t = .2) => { const L = Math.hypot(x2 - x1, y2 - y1); P.push(colored(new THREE.BoxGeometry(L, t, t).rotateZ(Math.atan2(y2 - y1, x2 - x1)).translate((x1 + x2) / 2, (y1 + y2) / 2, z), oak)); }; // in der Traufseite (Ebene z)
      // Erdgeschoss aus Bruchstein
      P.push(B(Dp, G, Wd, 0, G / 2, 0, '#9a948a')); for (let k = 0; k < 14; k++) P.push(B(.7 + r() * .6, .35, .06, (r() - .5) * (Dp - 1), .3 + r() * (G - .6), Wd / 2 + .03, '#8a847a'));
      P.push(B(.12, 2.1, 1.3, Dp / 2 + .03, 1.05, 0, '#5a3c22'), colored(new THREE.CylinderGeometry(.65, .65, .12, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).translate(Dp / 2 + .03, 2.1, 0), '#5a3c22'), colored(new THREE.TorusGeometry(.75, .1, 4, 10, Math.PI).rotateY(Math.PI / 2).translate(Dp / 2 + .06, 2.1, 0), '#c9c2b4'));
      for (const z of [-2.2, 2.2]) P.push(B(.08, .8, .8, Dp / 2 + .02, 1.6, z, '#2a3240'));
      // Obergeschoss vorkragend, Gefache verputzt
      const x0 = -Dp / 2, x1 = Dp / 2 + J, z0 = -Wd / 2 - J, z1 = Wd / 2 + J, y0 = G, y1 = G + U;
      P.push(B(x1 - x0, U, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, 0, pl));
      for (const z of [z0, z1]) P.push(B(x1 - x0 + .1, .25, .3, (x0 + x1) / 2, y0, z, oak)); // Schwelle (Stockwerk)
      P.push(B(.3, .25, z1 - z0 + .1, x1, y0, 0, oak));
      for (let k = 0; k < 9; k++) P.push(B(.25, .2, .5, x1 - .1, y0 - .2, z0 + .3 + k * (z1 - z0 - .6) / 8, oak)); // Balkenköpfe der Vorkragung
      // Giebelfront: Ständer, Riegel, Andreaskreuze, Fenster
      const zs = [z0, z0 + 1.6, -0.7, 0.7, z1 - 1.6, z1]; for (const z of zs) beamF(x1 + .02, z, y0, z, y1);
      beamF(x1 + .02, z0, y0 + 1, z1, y0 + 1, .16); beamF(x1 + .02, z0, y1, z1, y1);
      beamF(x1 + .02, z0, y0, z0 + 1.6, y0 + 1); beamF(x1 + .02, z0 + 1.6, y0, z0, y0 + 1); beamF(x1 + .02, z1, y0, z1 - 1.6, y0 + 1); beamF(x1 + .02, z1 - 1.6, y0, z1, y0 + 1); // Andreaskreuze unter den Fenstern
      for (const zc of [z0 + .8, 0, z1 - .8]) { P.push(B(.08, 1.1, zc === 0 ? 1.2 : .9, x1 + .03, y0 + 1.75, zc, '#33404a')); P.push(B(.1, .08, zc === 0 ? 1.3 : 1, x1 + .05, y0 + 1.75, zc, '#c9c2b4')); }
      for (const zc of [z0 + .8, z1 - .8]) P.push(B(.06, 1.1, .35, x1 + .06, y0 + 1.75, zc - .62, '#2e5a3a'), B(.06, 1.1, .35, x1 + .06, y0 + 1.75, zc + .62, '#2e5a3a'));
      // Traufseiten: Ständer im Abstand, Riegel, „Mann“-Streben an den Ecken
      for (const z of [z0 - .02, z1 + .02]) { for (let k = 0; k <= 6; k++) beamS(z, x0 + k * (x1 - x0) / 6, y0, x0 + k * (x1 - x0) / 6, y1, .18); beamS(z, x0, y0 + 1.2, x1, y0 + 1.2, .15); beamS(z, x0, y1, x1, y1);
        beamS(z, x0, y0, x0 + 1.4, y1); beamS(z, x1, y0, x1 - 1.4, y1); for (let k = 1; k < 6; k += 2) P.push(B(.9, .9, .08, x0 + (k + .5) * (x1 - x0) / 6, y0 + 1.95, z + (z > 0 ? .03 : -.03), '#33404a')); }
      // Steiles Satteldach, First quer zur Straße (Giebel zur Straße), mit Fachwerk im Giebeldreieck
      const rh = h2 + 1.2, half = (z1 - z0) / 2 + .5, rl = x1 - x0 + 1.2, slope = Math.atan2(rh, half), sl = Math.hypot(rh, half);
      for (const sd of [-1, 1]) P.push(colored(new THREE.BoxGeometry(rl, .22, sl).rotateX(sd * slope).translate((x0 + x1) / 2, y1 + rh / 2, sd * half / 2), rot ? '#9a3a2a' : '#6b4a38'));
      for (let k = 0; k < 6; k++) { const yy = y1 + .5 + k * rh / 6.5, ww = (1 - (yy - y1) / rh) * half * 2; if (ww > .3) P.push(B(.06, .06, ww, x1 + .55, yy, 0, rot ? '#7a2a1e' : '#4f3628')); } // Ziegelreihen sichtbar an der Giebelkante
      P.push(colored(new THREE.CylinderGeometry(.01, half * 1.414, rh, 4, 1).rotateY(Math.PI / 4).scale(.06, 1, .707).translate(x1 + .02, y1 + rh / 2, 0), pl)); // Giebeldreieck
      beamF(x1 + .06, -half + .5, y1, 0, y1 + rh - .3); beamF(x1 + .06, half - .5, y1, 0, y1 + rh - .3); beamF(x1 + .06, 0, y1, 0, y1 + rh - .3); beamF(x1 + .06, -half + .5, y1 + rh * .4, half - .5, y1 + rh * .4, .15);
      P.push(B(.7, 2, .7, -1.5, y1 + rh * .75, half * .35, '#7a5a4a'), B(.9, .2, .9, -1.5, y1 + rh * .75 + 1, half * .35, '#5a4a3a')); // Schornstein
      return merge(P).rotateY(-Math.PI / 2); }; // Front (+x) zur Straße drehen (bei der Aufstellung zeigt lokal +z zur Straße)
    const houses = [house(4.5, true), house(5.5, false)];
    for (const t of R.towns) { for (let d = t.from + 10; d < t.to - 8; d += 13 + r() * 5) for (const sd of [-1, 1]) { if (r() < .2) continue; const p = at(d, sd * (EDGE + 9 + r() * 4)); if (!free(p.x, p.z, EDGE + 5)) continue; mesh(houses[r() < .5 ? 0 : 1], p.setY(p.y - .3), -R.headAt(d) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2)); }
      // Marktplatz: Brunnen, Marktstände
      const dm = (t.from + t.to) / 2, mp = at(dm, EDGE + 6); mesh(merge([colored(new THREE.CylinderGeometry(2, 2.2, 1, 16).translate(0, .5, 0), wall), colored(new THREE.CylinderGeometry(1.7, 1.7, .1, 16).translate(0, 1, 0), '#3f7fc0'), B(.3, 2.6, .3, 0, 2, 0, wall2)]), mp, 0);
      for (let k = 0; k < 4; k++) { const p = at(dm - 14 + k * 9, -(EDGE + 5)); mesh(merge([B(3, .2, 2, 0, 1, 0, wood), ...[[-1.4, -.9], [1.4, -.9], [-1.4, .9], [1.4, .9]].map(([x, z]) => B(.12, 2.6, .12, x, 1.3, z, wood)), B(3.4, .1, 2.4, 0, 2.6, 0, ['#b3261e', '#f2ead8', '#2f5fa8', '#e0b23a'][k]).rotateZ(.15), B(.6, .4, .6, -.6, 1.3, 0, '#c9a23a'), B(.5, .5, .5, .7, 1.3, 0, '#8a3a2b')]), p, -R.headAt(dm) + Math.PI / 2); }
      src('crowd', dm, EDGE + 6); src('dog', dm, 15); src('chicken', dm, 20); src('bell', dm, 30); }
    // Windmühle mit drehenden Flügeln
    { const d = R.total * .62, p = at(d, EDGE + 40), g = new THREE.Group(); g.position.copy(p); g.rotation.y = -R.headAt(d) + Math.PI / 2;
      g.add(new THREE.Mesh(merge([colored(new THREE.CylinderGeometry(3, 4.2, 12, 12).translate(0, 6, 0), plaster), colored(new THREE.ConeGeometry(3.6, 4, 12).translate(0, 14, 0), '#6b4a38'), B(1.4, 2.4, .2, 0, 1.2, 4.1, wood)]), vc));
      const sails = new THREE.Group(); sails.position.set(0, 12, 3.8); for (let k = 0; k < 4; k++) { const arm = new THREE.Mesh(merge([B(.3, 9, .2, 0, 4.5, 0, wood), B(1.8, 7, .05, .9, 5.5, 0, '#efe6d2')]), vc); arm.rotation.z = k * Math.PI / 2; sails.add(arm); } g.add(sails); scene.add(g); L.upd.push((t, dt) => { sails.rotation.z += dt * .8; }); }
    // Turnierplatz: Schranke, Zelte, zwei Ritter, die aufeinander zureiten
    const knight = (shield, plume) => { const hg = G('horse').clone(); const parts = [hg, B(1.3, .12, 1.8, 0, 1.55, 0, shield), colored(new THREE.CapsuleGeometry(.3, .6, 4, 10).translate(0, 2.15, .05), '#b8bcc0'), colored(new THREE.CylinderGeometry(.22, .25, .45, 10).translate(0, 2.85, .05), '#b8bcc0'), B(.05, .4, .25, 0, 3.2, .05, plume), B(.14, .6, .14, -.28, 1.4, .1, '#b8bcc0'), B(.14, .6, .14, .28, 1.4, .1, '#b8bcc0'), colored(new THREE.CylinderGeometry(.04, .09, 4, 8).rotateX(Math.PI / 2 - .1).translate(.4, 2.2, -1.6), '#e0b23a'), colored(new THREE.CylinderGeometry(.45, .45, .06, 14).rotateZ(Math.PI / 2).translate(-.45, 2.1, 0), shield)]; return merge(parts); };
    { const d = R.total * .3, base = at(d, -(EDGE + 25)), h = R.headAt(d), fx = -Math.sin(h), fz = Math.cos(h);
      const tilt = new THREE.Group(); tilt.position.copy(base); tilt.rotation.y = -h; tilt.add(new THREE.Mesh(merge([B(.3, 1.3, 40, 0, .65, 0, '#e0b23a'), B(.32, .25, 40, 0, 1.1, 0, '#b3261e')]), vc)); scene.add(tilt);
      for (const [o, c] of [[-14, '#b3261e'], [14, '#2f5fa8'], [-8, '#f2ead8']]) { const p = at(d + o, -(EDGE + 42)); mesh(merge([colored(new THREE.ConeGeometry(4, 5, 12).translate(0, 4.5, 0), c), colored(new THREE.CylinderGeometry(3.6, 3.6, 2.2, 12, 1, true).translate(0, 1.1, 0), c)]), p, 0); }
      const k1 = mesh(knight('#b3261e', '#f2c230'), base.clone(), 0), k2 = mesh(knight('#2f5fa8', '#f4f4f0'), base.clone(), 0);
      L.upd.push(t => { const ph = (t * .12) % 1, s = ph < .5 ? ph * 2 : 2 - ph * 2, run = Math.min(1, Math.max(0, s)) * 34 - 17;
        k1.position.set(base.x + fx * run - Math.cos(h) * 1.2, base.y + Math.abs(Math.sin(t * 9)) * .08, base.z + fz * run - Math.sin(h) * 1.2); k1.rotation.y = -h + (ph < .5 ? 0 : Math.PI);
        k2.position.set(base.x - fx * run + Math.cos(h) * 1.2, base.y + Math.abs(Math.sin(t * 9 + 1)) * .08, base.z - fz * run + Math.sin(h) * 1.2); k2.rotation.y = -h + (ph < .5 ? Math.PI : 0); });
      src('horse', d, EDGE + 25); src('crowd', d, EDGE + 30); }
    // Ritter, die neben der Strecke reiten
    const pal = [['#b3261e', '#f2c230'], ['#2f5fa8', '#f4f4f0'], ['#2e7d4f', '#e0b23a']];
    for (let i = 0; i < 3; i++) { const m = mesh(knight(pal[i][0], pal[i][1]), V3(), 0); walkers.push({ m, d: R.total * (.1 + i * .3), off: -(EDGE + 4 + i * .3), v: 4.5 + i * .4, bob: 8, snd: 'horse' }); }
    // Wegkreuze und Wimpelmasten
    for (let d = 600; d < R.total; d += 1100) { if (inTown(d, 30)) continue; const sd = Math.round(d / 1100) % 2 ? 1 : -1; mesh(merge([B(.25, 2.6, .25, 0, 1.3, 0, wood), B(1.2, .22, .22, 0, 2, 0, wood)]), at(d, sd * (EDGE + 2.5)), -R.headAt(d)); }
    L.upd.push(t => { flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 2.2 + i) * .3; }); });
    addFlocks(['#141416', '#3a3530'], 2, 5, 1.1, false); L.ambient = { raven: 90 };
  }
  /* ---------- Piraten ---------- */
  if (th.pirate) {
    const flagTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 80; const x = c.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, 128, 80); x.fillStyle = '#f4f4f0'; x.beginPath(); x.arc(64, 34, 14, 0, 7); x.fill(); x.fillRect(56, 42, 16, 10); x.fillStyle = '#111'; x.beginPath(); x.arc(58, 33, 4, 0, 7); x.arc(70, 33, 4, 0, 7); x.fill(); x.strokeStyle = '#f4f4f0'; x.lineWidth = 6; x.beginPath(); x.moveTo(36, 58); x.lineTo(92, 74); x.moveTo(92, 58); x.lineTo(36, 74); x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const side = th.coast || -1, bank = d => { for (let o = EDGE + 6; o < 300; o += 4) { const p = at(d, side * o); if (p.y < R.water + .2) return o; } return null; }, ships = [];
    const shipMesh = (black) => { const g = new THREE.Group(), hullC = '#4a2e1a';
      g.add(new THREE.Mesh(merge([colored(new THREE.CylinderGeometry(3, 2.2, 24, 12, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, .9, 1).translate(0, 1.5, 0), hullC), B(6.2, 4, 6, 0, 3.5, 9, hullC), B(5, 1.2, 4, 0, 6, 9.5, '#6b4a2e'), B(6.3, .4, 24.6, 0, 2.6, 0, '#d9b23a'), colored(new THREE.CylinderGeometry(.2, .3, 6, 8).rotateX(-1.1).translate(0, 4, -14), hullC)]), vc));
      for (let k = -8; k <= 6; k += 2.8) for (const sx of [-3, 3]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.22, .25, 1.2, 8).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x1b1b1d })); c.position.set(sx * 1.02, 2.2, k); g.add(c); }
      const sailM = new THREE.MeshLambertMaterial({ color: black ? 0x1f1f22 : 0xf2ead8, side: THREE.DoubleSide });
      for (const [z, hgt] of [[-6, 16], [1, 19], [7.5, 14]]) { const mast = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, hgt, 8), new THREE.MeshLambertMaterial({ color: 0x4a2e1a })); mast.position.set(0, hgt / 2 + 2, z); g.add(mast); for (const [y, wdt] of [[hgt * .45, 9], [hgt * .75, 7]]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(wdt, 4.2), sailM); s.position.set(0, y + 2, z); s.rotation.y = Math.PI / 2 + .1; g.add(s); } }
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.9), new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide })); flag.position.set(0, 21.5, .2); flag.rotation.y = Math.PI / 2; g.add(flag); g.userData.flag = flag; return g; };
    for (let i = 0; i < 5; i++) { const d = (i + .3) / 5 * R.total, b = bank(d); if (b == null) continue; const p = at(d, side * (b + 30 + r() * 90)); p.y = R.water; const g = shipMesh(i % 2 === 0); g.position.copy(p); g.rotation.y = -R.headAt(d) + r() * .6; scene.add(g); ships.push({ g, ph: r() * 6, y: p.y, d, off: b + 60 }); }
    L.ships = ships;
    // Kanonendonner: Rauch und Mündungsfeuer an einem Schiff
    const smokeM = new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(230,230,230,.9)'); g.addColorStop(1, 'rgba(230,230,230,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), transparent: true, depthWrite: false });
    const puffs = []; L.cannon = t => { const s = ships[Math.floor(Math.random() * ships.length)]; if (!s) return; for (let k = 0; k < 4; k++) { const sp = new THREE.Sprite(smokeM.clone()); const off = V3(3.4, 2.2, -6 + k * 2.8).applyEuler(s.g.rotation).add(s.g.position); sp.position.copy(off); sp.scale.setScalar(2); scene.add(sp); puffs.push({ sp, t0: t + k * .15 }); } L.lastShip = s; };
    L.upd.push(t => { for (const s of ships) { s.g.position.y = s.y + Math.sin(t * .7 + s.ph) * .2; s.g.rotation.z = Math.sin(t * .5 + s.ph) * .05; s.g.userData.flag.rotation.x = Math.sin(t * 3 + s.ph) * .15; }
      for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i], a = t - p.t0; if (a < 0) continue; p.sp.scale.setScalar(2 + a * 6); p.sp.position.y += .02; p.sp.material.opacity = Math.max(0, 1 - a / 3); if (a > 3) { scene.remove(p.sp); p.sp.material.dispose(); puffs.splice(i, 1); } } });
    // Wrack am Strand, Schatztruhen, Fässer
    { const d = R.total * .6, b = bank(d); if (b != null) { const p = at(d, side * (b - 2)); p.y = Math.max(p.y, R.water) - .8; const g = shipMesh(true); g.position.copy(p); g.rotation.set(.35, -R.headAt(d) + .8, .5); g.scale.setScalar(.8); scene.add(g); } }
    const chest = merge([B(1.2, .7, .8, 0, .35, 0, '#6b4a2e'), colored(new THREE.CylinderGeometry(.4, .4, 1.2, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, .7, 0), '#6b4a2e'), B(1.25, .12, .85, 0, .45, 0, '#d9b23a'), B(.2, .25, .1, 0, .6, .42, '#d9b23a'), ...[0, 1, 2, 3, 4].map(k => colored(new THREE.CylinderGeometry(.1, .1, .03, 10).translate(-.3 + k * .15, .72, .1), '#f2c230'))]);
    const barrel = colored(new THREE.CylinderGeometry(.4, .4, 1, 12).translate(0, .5, 0), '#7a5a3a');
    for (let d = 300; d < R.total; d += 650) { const b = bank(d) || EDGE + 12; const p = at(d, side * Math.max(EDGE + 3, b - 6)); mesh(r() < .5 ? chest : barrel, p, r() * 6); }
    for (const t of R.towns) { const d = (t.from + t.to) / 2, b = bank(d); if (b == null) continue; // Steg und Taverne
      const g = new THREE.Group(), p = at(d, side * (b - 2)); p.y = R.water + .6; g.position.copy(p); g.rotation.y = -R.headAt(d) + (side > 0 ? Math.PI / 2 : -Math.PI / 2); g.add(new THREE.Mesh(merge([B(3, .2, 30, 0, 0, -15, '#7a5a3a'), ...[0, 6, 12, 18, 24, 30].map(z => B(.3, 3, .3, 1.3, -1.5, -z, '#5a3c22')), ...[0, 6, 12, 18, 24, 30].map(z => B(.3, 3, .3, -1.3, -1.5, -z, '#5a3c22'))]), vc)); scene.add(g);
      const tv = at(d + 25, -side * (EDGE + 12)); mesh(merge([B(10, 5, 8, 0, 2.5, 0, '#8a6a48'), colored(new THREE.CylinderGeometry(.01, 7.5, 3, 4).rotateY(Math.PI / 4).scale(1, 1, .8).translate(0, 6.5, 0), '#5a3c22'), B(2, 1, .2, 0, 4, 4.2, '#d9b23a')]), tv, -R.headAt(d)); src('crowd', d + 25, EDGE + 12); }
    addFlocks(['#e8322f', '#2f8fe0', '#2e9b4e'], 3, 4, 1); addFlocks(['#f4f4f0', '#e6e8ea'], 2, 6, 1.4, false);
    L.ambient = { parrot: 45, gull: 40 };
  }

  L.update = (st, dt) => {
    L.t += dt; const t = L.t; for (const f of L.upd) f(t, dt);
    if (L.cells.length && (L.cellT = (L.cellT || 0) - dt) <= 0) { L.cellT = .25; const cp = w.camera.position; for (const c of L.cells) c.visible = c.userData.cc.distanceToSquared(cp) < c.userData.r2; }
    if (L.cannon && t > (L.nextCannon ??= 20)) { L.nextCannon = t + 25 + Math.random() * 40; L.cannon(t); L.boom = performance.now(); }
    for (const wk of walkers) { wk.d = ((wk.d + wk.v * dt) % R.total + R.total) % R.total; const p = at(wk.d, wk.off); wk.m.position.set(p.x, Math.max(p.y, R.eleAt(wk.d) + .1) + Math.abs(Math.sin(t * (wk.bob || 4))) * .06, p.z); wk.m.rotation.y = -R.headAt(wk.d) + (wk.v < 0 ? Math.PI : 0); }
    if (L.flocks) { const d = st.dist, h = R.headAt(d), me = V3(R.xAt(d), R.eleAt(d), R.zAt(d));
      for (const f of L.flocks) { if (!f.c || f.c.distanceTo(me) > 400) { const a = 60 + Math.random() * 200, sd = (Math.random() - .5) * 120; f.c = V3(me.x - Math.sin(h) * a + Math.cos(h) * sd, 0, me.z + Math.cos(h) * a + Math.sin(h) * sd); f.c.y = R.heightAt(f.c.x, f.c.z) + f.y; }
        f.a += f.v * dt; const cx = f.c.x + Math.cos(f.a) * f.rr, cz = f.c.z + Math.sin(f.a) * f.rr;
        for (const b of f.birds) { b.m.position.set(cx + b.o.x, f.c.y + b.o.y + Math.sin(t + b.ph), cz + b.o.z); b.m.rotation.y = -f.a + (f.v > 0 ? Math.PI : 0); const fl = Math.sin(t * 13 + b.ph) * .7; b.m.userData.w[0].rotation.z = fl; b.m.userData.w[1].rotation.z = -fl; } } }
  };
  // Dschungel und Papageien: immer irgendwo in der Nähe
  L.ambient ||= th.jungle ? { parrot: 35, monkey: 70, frog: 60 } : th.egypt ? {} : null;
  L.walkers = walkers;
  L.camel = () => L.caravan;
  L.stats = () => ({ src: L.src.length });
  return L;
}
