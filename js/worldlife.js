// Lebendige Welt auf allen Grafikstufen: Bauernhöfe (Haus, Scheune, Silo, Schweine, Esel, Hühner, Hofhund, Katze),
// Hunde und Katzen in Ortschaften, der Dschungel (Urwaldriesen mit Lianen, Farne, Affen – einige schwingen –, Papageien)
// und Ägypten (Pyramiden, Sphinx, Pharaonen-Kolosse, Obelisken, Tempelsäulen, Krokodile am Nilufer, Nilpferde, Kamelkarawane).
// Alle Tiere melden sich als Geräuschquellen (src: Art, Position an der Strecke, Abstand zur Straße) für sound.js.
import * as THREE from 'three';
import { animalGeo } from './worldplus.js';

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FARM = new Set(['farm', 'meadow', 'plains', 'tuscany', 'autumn', 'lavender', 'lake', 'sakura']);
const PETS = new Set(['farm', 'meadow', 'plains', 'tuscany', 'autumn', 'lavender', 'lake', 'sakura', 'alpine', 'coast', 'fjord', 'forest', 'winter', 'tropical', 'egypt', 'desert', 'himalaya']);

export function buildLife(w, R, H) {
  const th = R.theme, key = R.themeKey || '', L = { src: [], upd: [], t: 0 }, r = rng(911 + Math.round(R.total));
  const { colored, merge } = H, vc = w.vcMat, scene = w.scene;
  const W = R.roadW || 3.3, EDGE = W + (W < 3 ? .6 : 1.7);
  const at = (d, off) => { const h = R.headAt(d), x = R.xAt(d) + Math.cos(h) * off, z = R.zAt(d) + Math.sin(h) * off; return V3(x, R.heightAt(x, z), z); };
  const src = (k, d, off) => L.src.push({ k, d, off: Math.abs(off) });
  const inTown = (d, pad = 0) => R.towns.some(t => d > t.from - pad && d < t.to + pad);
  const free = (x, z, m) => { const n = R.nearest(x, z); return !n || n.dist > m; };
  const B = (w_, h, d, x, y, z, c) => colored(new THREE.BoxGeometry(w_, h, d).translate(x, y, z), c);
  const geo = {}; const G = k => geo[k] ||= animalGeo(k, colored, merge);
  const mesh = (g, p, yaw, s = 1) => { const m = new THREE.Mesh(g, vc); m.position.copy(p); m.rotation.y = yaw; m.scale.setScalar(s); m.castShadow = true; scene.add(m); return m; };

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
      const m = new THREE.Mesh(merge(parts), vc); m.castShadow = m.receiveShadow = true; g.add(m); scene.add(g);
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
    // Urwaldriesen mit Brettwurzeln, Ästen und Lianen
    const tree = merge([
      colored(new THREE.CylinderGeometry(.7, 1.2, 26, 10).translate(0, 13, 0), '#5d4a36'),
      ...[0, 2.1, 4.2].map(a => colored(new THREE.BoxGeometry(.25, 3, 2.6).translate(0, 1.4, 1.4).rotateY(a), '#54412f')),
      ...[[5, 17, 0], [-4, 19, 1]].map(([x, y, z]) => colored(new THREE.BoxGeometry(Math.abs(x) * 2, .5, .5).translate(x / 2, y, z), '#5d4a36')),
      ...[[0, 27, 0, 7], [5, 23, 1, 5], [-4, 24, -2, 5.5], [2, 25, -4, 4.5]].map(([x, y, z, s]) => colored(new THREE.IcosahedronGeometry(1, 1).scale(s, s * .45, s).translate(x, y, z), '#2f6a2a')),
      ...[[4, 0], [-3, 1], [1.5, 3], [-1, -3], [6, 1]].map(([x, z], i) => colored(new THREE.CylinderGeometry(.06, .06, 14 - i * 2, 4).translate(x, 23 - (14 - i * 2) / 2, z), '#3f5a2a')),
    ]);
    const nT = Math.min(1100, Math.floor(R.total / 8)), trees = new THREE.InstancedMesh(tree, w.vegMat || vc, nT), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = V3(0, 1, 0);
    const monkeyG = G('monkey'), monk = new THREE.InstancedMesh(monkeyG, vc, nT); let tk = 0, mk = 0;
    for (let i = 0; i < nT; i++) {
      const d = r() * R.total, s = r() < .5 ? -1 : 1, off = s * (EDGE + 3.5 + Math.pow(r(), 1.5) * 50), p = at(d, off); if (!free(p.x, p.z, EDGE + 3) || R.tunnelAt(d, 10)) continue;
      const yaw = r() * 6.28, sc = .8 + r() * .5; q.setFromAxisAngle(UP, yaw); m4.compose(p.clone().setY(p.y - .3), q, V3(sc, sc, sc)); trees.setMatrixAt(tk++, m4);
      if (r() < .3) { const lm = new THREE.Matrix4().compose(V3(r() < .5 ? 4 : -3.5, r() < .5 ? 17.25 : 19.25, r() < .5 ? 0 : 1), new THREE.Quaternion().setFromAxisAngle(UP, r() * 6), V3(1, 1, 1)); monk.setMatrixAt(mk++, m4.clone().multiply(lm)); src('monkey', d, Math.abs(off)); }
    }
    trees.count = tk; monk.count = mk; trees.castShadow = monk.castShadow = true; trees.frustumCulled = monk.frustumCulled = false; scene.add(trees, monk);
    // Farne und große Blätter am Wegesrand
    const fernG = merge([0, 1, 2, 3, 4, 5, 6].map(i => colored(new THREE.ConeGeometry(.35, 2.2, 4).scale(1, 1, .15).translate(0, 1.1, 0).rotateX(.9).rotateY(i * .9), i % 2 ? '#3f8a35' : '#4f9a3f')));
    const nF = Math.min(6000, Math.floor(R.total / 2.5)), ferns = new THREE.InstancedMesh(fernG, w.vegMat || vc, nF); let fk = 0;
    for (let i = 0; i < nF; i++) { const d = r() * R.total, s = r() < .5 ? -1 : 1, p = at(d, s * (EDGE + .6 + Math.pow(r(), 1.6) * 25)); if (!free(p.x, p.z, EDGE + .3)) continue; const sc = .6 + r() * 1.1; q.setFromAxisAngle(UP, r() * 6); m4.compose(p, q, V3(sc, sc, sc)); ferns.setMatrixAt(fk++, m4); }
    ferns.count = fk; ferns.frustumCulled = false; scene.add(ferns);
    // dichtes Unterholz
    const bushG = (() => { const g = new THREE.IcosahedronGeometry(1, 1), p0 = g.attributes.position, q2 = rng(5); for (let i = 0; i < p0.count; i++) { const f = .75 + q2() * .4; p0.setXYZ(i, p0.getX(i) * f, p0.getY(i) * f * .8 + .6, p0.getZ(i) * f); } g.computeVertexNormals(); return colored(g, '#2f7a2a'); })();
    const nB = Math.min(5000, Math.floor(R.total / 3)), bush = new THREE.InstancedMesh(bushG, w.vegMat || vc, nB); let bk = 0;
    for (let i = 0; i < nB; i++) { const d = r() * R.total, s = r() < .5 ? -1 : 1, p = at(d, s * (EDGE + 2 + Math.pow(r(), 1.4) * 40)); if (!free(p.x, p.z, EDGE + 1.5)) continue; const sc = .8 + r() * 1.8; q.setFromAxisAngle(UP, r() * 6); m4.compose(p.setY(p.y - .2), q, V3(sc, sc * (.7 + r() * .6), sc)); bush.setMatrixAt(bk++, m4); }
    bush.count = bk; bush.frustumCulled = false; bush.castShadow = true; scene.add(bush);
    // Affen, die an Lianen schaukeln (nahe der Strecke)
    const lianaM = new THREE.MeshLambertMaterial({ color: 0x3f5a2a });
    for (let i = 0; i < Math.min(14, R.total / 900); i++) {
      const d = (i + .5) / Math.min(14, R.total / 900) * R.total, s = i % 2 ? 1 : -1, off = s * (EDGE + 6), p = at(d, off);
      const piv = new THREE.Group(); piv.position.set(p.x, p.y + 15, p.z); scene.add(piv);
      const li = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 11, 5).translate(0, -5.5, 0), lianaM); piv.add(li);
      const mo = new THREE.Mesh(monkeyG, vc); mo.position.y = -11.6; mo.rotation.x = Math.PI; mo.scale.setScalar(1.1); mo.castShadow = true; piv.add(mo);
      const ph = r() * 6, sp = 1.2 + r() * .6, yaw = -R.headAt(d); piv.rotation.y = yaw;
      L.upd.push(t => { piv.rotation.x = Math.sin(t * sp + ph) * .55; });
      src('monkey', d, Math.abs(off));
    }
    // Papageien-Schwärme
    const cols = ['#e8322f', '#2f8fe0', '#f2c230', '#2e9b4e', '#ff7a1a'];
    const parrot = c => { const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }); g.add(new THREE.Mesh(new THREE.ConeGeometry(.12, .7, 6).rotateX(Math.PI / 2), m)); const tail = new THREE.Mesh(new THREE.BoxGeometry(.08, .02, .6).translate(0, 0, .55), m); g.add(tail);
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.15, .7, 0, .1, 0, 0, .2], 3)); wg.computeVertexNormals(); const l = new THREE.Mesh(wg, m), rr = new THREE.Mesh(wg, m); rr.scale.x = -1; g.add(l, rr); g.userData.w = [l, rr]; scene.add(g); return g; };
    const flocks = []; for (let f = 0; f < 5; f++) { const birds = []; for (let b = 0; b < 6; b++) birds.push({ m: parrot(cols[(f + b) % cols.length]), o: V3((r() - .5) * 8, (r() - .5) * 3, (r() - .5) * 8), ph: r() * 6 }); flocks.push({ birds, c: null, a: r() * 6, rr: 20 + r() * 30, y: 18 + r() * 12, v: (.35 + r() * .2) * (r() < .5 ? 1 : -1) }); }
    L.parrots = flocks;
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
      if (r() < .6) { const p = at(d, side * (b - 2.5)); p.y = Math.max(p.y, R.water) + .05; const m = mesh(G('croc'), p, -R.headAt(d) + (r() < .5 ? Math.PI / 2 : -Math.PI / 2) * side + (r() - .5), 1 + r() * .4); crocs.push({ m, ph: r() * 6 }); src('croc', d, b); }
      if (r() < .5) for (let k = 0; k < 1 + (r() * 3 | 0); k++) { const p = at(d + (r() - .5) * 20, side * (b + 8 + r() * 25)); p.y = R.water - .9; const m = mesh(G('hippo'), p, r() * 6, 1 + r() * .3); hippos.push({ m, y: p.y, ph: r() * 6 }); src('hippo', d, b + 15); }
    }
    L.upd.push(t => { for (const h of hippos) { h.m.position.y = h.y + Math.sin(t * .6 + h.ph) * .25; h.m.rotation.y += Math.sin(t * .2 + h.ph) * .0015; } for (const c of crocs) c.m.rotation.y += Math.sin(t * .3 + c.ph) * .0008; });
    // Kamelkarawane läuft gemächlich neben der Straße mit
    const cam = []; for (let i = 0; i < 5; i++) cam.push({ m: mesh(G('camel'), V3(), 0), d: R.total * .12 + i * 6, off: -(EDGE + 11) });
    L.upd.push((t, dt) => { for (const c of cam) { c.d = (c.d + 1.1 * dt) % R.total; const p = at(c.d, c.off); c.m.position.set(p.x, p.y + Math.abs(Math.sin(t * 2.2 + c.d)) * .08, p.z); c.m.rotation.y = -R.headAt(c.d) + Math.PI; } });
    L.caravan = cam;
  }
  L.update = (st, dt) => {
    L.t += dt; const t = L.t; for (const f of L.upd) f(t, dt);
    if (L.parrots) { const d = st.dist, h = R.headAt(d), me = V3(R.xAt(d), R.eleAt(d), R.zAt(d));
      for (const f of L.parrots) { if (!f.c || f.c.distanceTo(me) > 400) { const a = 60 + Math.random() * 200, sd = (Math.random() - .5) * 120; f.c = V3(me.x - Math.sin(h) * a + Math.cos(h) * sd, 0, me.z + Math.cos(h) * a + Math.sin(h) * sd); f.c.y = R.heightAt(f.c.x, f.c.z) + f.y; }
        f.a += f.v * dt; const cx = f.c.x + Math.cos(f.a) * f.rr, cz = f.c.z + Math.sin(f.a) * f.rr;
        for (const b of f.birds) { b.m.position.set(cx + b.o.x, f.c.y + b.o.y + Math.sin(t + b.ph), cz + b.o.z); b.m.rotation.y = -f.a + (f.v > 0 ? Math.PI : 0); const fl = Math.sin(t * 13 + b.ph) * .7; b.m.userData.w[0].rotation.z = fl; b.m.userData.w[1].rotation.z = -fl; } } }
  };
  // Dschungel und Papageien: immer irgendwo in der Nähe
  L.ambient = th.jungle ? { parrot: 35, monkey: 70, frog: 60 } : th.egypt ? {} : null;
  L.camel = () => L.caravan;
  L.stats = () => ({ src: L.src.length });
  return L;
}
