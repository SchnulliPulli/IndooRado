// Leben für die Weltreise-Strecken („Weltwunder-Reise“ und „Gipfelblicke“): jede Station bekommt ihre kleine Welt –
// Torbogen über der Straße mit Willkommensschild, typische Bäume, Häuser, Tiere, Menschen und vor allem Bewegung
// (Karawanen, Züge, Seilbahnen, Heißluftballone, Gleitschirme, Kondore, Buschflugzeug, Hubschrauber, Safari-Jeep …).
// spots: [{ key, d, side }] – Station, Streckenmeter und Seite, auf der das Wunder bzw. der Berg steht.
import { human } from './figures.js';
import * as THREE from 'three';
import { settle } from './worldground.js';
import { animalGeo } from './worldplus.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function buildTourLife(w, R, H, spots) {
  const { colored, merge, labelTex } = H, vc = w.vcMat, scene = w.scene, upd = [], r = rng(777 + Math.round(R.total));
  const W = R.roadW || 3.3, EDGE = W + (W < 3 ? .6 : 1.7);
  const at = (d, off) => { d = Math.max(0, Math.min(R.total, d)); const h = R.headAt(d), x = R.xAt(d) + Math.cos(h) * off, z = R.zAt(d) + Math.sin(h) * off; return V3(x, R.heightAt(x, z), z); };
  const B = (w_, h, d, x, y, z, c) => colored(new THREE.BoxGeometry(w_, h, d).translate(x, y, z), c);
  const Cy = (rt, rb, h, x, y, z, c, seg = 10) => colored(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), c);
  const Sp = (rad, x, y, z, c, sx = 1, sy = 1, sz = 1) => colored(new THREE.SphereGeometry(rad, 12, 9).scale(sx, sy, sz).translate(x, y, z), c);
  const Cone = (rad, h, x, y, z, c, seg = 10) => colored(new THREE.ConeGeometry(rad, h, seg).translate(x, y, z), c);
  const geo = {}, G = k => geo[k] ||= animalGeo(k, colored, merge);
  const mesh = (g, p, yaw = 0, s = 1) => { const m = new THREE.Mesh(g, vc); m.position.copy(p); m.rotation.y = yaw; m.scale.setScalar(s); m.castShadow = true; settle(R, m, g); scene.add(m); return m; };
  const face = (d, side) => -R.headAt(d) + (side > 0 ? -Math.PI / 2 : Math.PI / 2); // Vorderseite (+z) zur Straße
  const fwd = d => -R.headAt(d); // in Fahrtrichtung
  const free = (p, m) => { const n = R.nearest(p.x, p.z); return !n || n.dist > m; };
  const T = () => performance.now() / 1000;
  const put = (m, x, y, z, s = 1) => { m.position.set(x, y, z); m.scale.setScalar(s); return m; };
  const sign = (text, wd, ht, bg, fg, size = 64) => new THREE.Mesh(new THREE.PlaneGeometry(wd, ht), new THREE.MeshLambertMaterial({ map: labelTex(text, { w: 1024, h: Math.round(1024 * ht / wd), size, bg, fg }), side: THREE.DoubleSide }));

  /* ---------- Bausteine ---------- */
  const person = (shirt, pants = '#2b3a55', skin = '#d9a77f', hat) => merge([...human({ shirt, pants, skin, hair: ['#4a3020', '#1f1a17', '#8a5a2e', '#c9a25a'][shirt.charCodeAt(3) % 4] }), ...(hat ? [hat] : [])]);
  const SHIRTS = ['#c8102e', '#2f6fd6', '#f2c230', '#2fa866', '#ff7a2f', '#7a4fd6', '#ffffff', '#e05aa0'];
  const crowd = (d, side, n, off = EDGE + 4, extra) => { for (let i = 0; i < n; i++) { const p = at(d + (r() - .5) * 14, side * (off + r() * 5)); const pm = mesh(person(SHIRTS[(r() * SHIRTS.length) | 0], r() < .5 ? '#2b3a55' : '#c9b48a', ['#f0c8a8', '#d9a77f', '#a8714f', '#6b4a32'][(r() * 4) | 0], r() < .3 ? Cy(.2, .2, .08, 0, 1.78, 0, '#f4f0e6') : extra?.()), p, face(d, side) + (r() - .5)); if (r() < .4) pm.add(new THREE.Mesh(B(.16, .1, .1, 0, 1.45, -.25, '#1b1b1d'), vc)); const ph = r() * 6; upd.push(t => { pm.rotation.z = Math.sin(t * 1.3 + ph) * .03; }); } };
  const palm = () => merge([Cy(.16, .26, 8, 0, 4, 0, '#7a6448', 6), ...[0, 1, 2, 3, 4, 5].map(i => colored(new THREE.ConeGeometry(.5, 3.8, 4).scale(1, 1, .15).translate(0, 1.9, 0).rotateX(1.25).rotateY(i * 1.05).translate(0, 7.9, 0), '#3f8a3a'))]);
  const cypress = () => merge([Cy(.15, .2, 1.4, 0, .7, 0, '#5a4636', 6), colored(new THREE.SphereGeometry(1, 8, 8).scale(.8, 3.6, .8).translate(0, 4.4, 0), '#2f5a32')]);
  const pine = () => merge([Cy(.2, .3, 6, 0, 3, 0, '#6b4a32', 6), Sp(1, 0, 6.6, 0, '#3d6b35', 2.8, .9, 2.8)]); // Pinie (Schirm)
  const acacia = () => merge([Cy(.18, .3, 4, 0, 2, 0, '#6b4a32', 6), Cy(4.2, 3.6, .9, 0, 4.6, 0, '#5d7a33', 12)]);
  const cherry = () => merge([Cy(.18, .28, 2.6, 0, 1.3, 0, '#5a3a2a', 6), Sp(1, 0, 3.6, 0, '#ffb7d0', 2.2, 1.6, 2.2), Sp(1, .9, 3.2, .4, '#ffc8dc', 1.3, 1, 1.3)]);
  const bamboo = () => merge([...[0, 1, 2, 3, 4, 5].map(i => Cy(.08, .1, 6 + i % 3, Math.cos(i) * .6, 3 + (i % 3) / 2, Math.sin(i) * .6, '#6f9a3a', 6)), Sp(1, 0, 7, 0, '#4f8a33', 1.4, 1.2, 1.4)]);
  const fir = () => merge([Cy(.15, .2, 1.2, 0, .6, 0, '#5a4636', 6), Cone(1.6, 4.5, 0, 3.2, 0, '#2c4f33', 8), Cone(1.1, 3, 0, 5.2, 0, '#2f5636', 8)]);
  const rowOf = (mk, d0, d1, every, off, sides = [-1, 1], s = 1) => { const g0 = mk(); for (let d = d0; d < d1; d += every * (.8 + r() * .4)) for (const sd of sides) { const p = at(d, sd * (off + r() * 6)); if (free(p, EDGE + 2)) mesh(g0, p.setY(p.y - .1), r() * 6, s * (.8 + r() * .4)); } };
  // Torbogen über der Straße mit Willkommensschild (Text zeigt zum ankommenden Fahrer)
  const gate = (d, title, sub, c1, c2, style = 'plain') => {
    const p = at(d, 0), g = new THREE.Group(); g.position.copy(p); g.rotation.y = fwd(d); const s = EDGE + 1.2, P = [];
    if (style === 'torii') P.push(Cy(.45, .5, 8, -s, 4, 0, c1), Cy(.45, .5, 8, s, 4, 0, c1), B(2 * s + 4, .8, 1, 0, 8.3, 0, '#1e1e1e'), B(2 * s + 2, .7, .8, 0, 7.2, 0, c1), B(.5, 1.2, .5, 0, 7.8, 0, c1));
    else if (style === 'pagoda') { P.push(B(1, 7, 1, -s, 3.5, 0, c1), B(1, 7, 1, s, 3.5, 0, c1), B(2 * s + 2, 1, 1.4, 0, 7.2, 0, c1), B(2 * s + 4, .5, 2.6, 0, 8, 0, c2)); for (const sd of [-1, 1]) P.push(colored(new THREE.ConeGeometry(.6, 1.6, 4).rotateZ(sd * -1.2).translate(sd * (s + 2.2), 8.4, 0), c2)); }
    else if (style === 'mughal') { P.push(B(1.6, 9, 1.6, -s - .3, 4.5, 0, c1), B(1.6, 9, 1.6, s + .3, 4.5, 0, c1), B(2 * s + 3.4, 2.2, 1.6, 0, 9.4, 0, c1), Sp(1, -s - .3, 9.8, 0, c2), Sp(1, s + .3, 9.8, 0, c2), Sp(1.6, 0, 11.4, 0, c2, 1, 1.2, 1)); }
    else if (style === 'triumph') { P.push(B(3, 10, 3, -s - 1, 5, 0, c1), B(3, 10, 3, s + 1, 5, 0, c1), B(2 * s + 8, 3, 3.2, 0, 11.5, 0, c1), B(2 * s + 8.4, .6, 3.4, 0, 13.3, 0, c2)); for (const sd of [-1, 1]) for (const z of [-1.7, 1.7]) P.push(Cy(.3, .3, 9, sd * (s + 1), 4.5, z, c2, 8)); }
    else P.push(B(1, 7.5, 1, -s, 3.75, 0, c1), B(1, 7.5, 1, s, 3.75, 0, c1), B(2 * s + 2, 1.1, 1.1, 0, 7.6, 0, c2));
    const m = new THREE.Mesh(merge(P), vc); m.castShadow = true; g.add(m);
    const y = style === 'triumph' ? 11.5 : style === 'mughal' ? 9.4 : style === 'torii' ? 7.2 : 7.6, sg = sign(title, 2 * s - .4, 1.3, '#1f2a36', '#f4efe2', 78); sg.position.set(0, y - (style === 'triumph' ? 3.6 : 1.7), .75); g.add(sg);
    if (sub) { const s2 = sign(sub, 2 * s - 2, .7, '#f4efe2', '#1f2a36', 56); s2.position.set(0, y - (style === 'triumph' ? 4.6 : 2.7), .75); g.add(s2); }
    scene.add(g);
  };
  // Wimpel-/Gebetsfahnen-Leinen über der Straße
  const bunting = (d, cols, n = 1, h = 6.5, fl = .7) => { for (let k = 0; k < n; k++) { const dd = d + k * 14, p1 = at(dd, -(EDGE + 2)), p2 = at(dd, EDGE + 2), P = [], len = p1.distanceTo(p2), cnt = Math.round(len / 1.1);
      for (const p of [p1, p2]) P.push(Cy(.08, .1, h + .5, p.x, p.y + (h + .5) / 2, p.z, '#6b5a48', 6));
      for (let i = 1; i < cnt; i++) { const f = i / cnt, x = p1.x + (p2.x - p1.x) * f, z = p1.z + (p2.z - p1.z) * f, y = p1.y + (p2.y - p1.y) * f + h - Math.sin(f * Math.PI) * 1.2; P.push(colored(new THREE.PlaneGeometry(.8, fl).rotateY(-R.headAt(dd) + Math.PI / 2).translate(x, y - fl / 2, z), cols[i % cols.length])); }
      const m = new THREE.Mesh(merge(P), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); scene.add(m); } };
  // Hin- und herpendeln entlang der Strecke (Karawane, Zug, Jeep …): obj ist eine Gruppe, Front −z
  const shuttle = (obj, d0, len, off, v, ph = 0, yOff = 0) => { scene.add(obj); upd.push(t => { const s = (t * v + ph) % (2 * len), back = s > len, d = d0 + (back ? 2 * len - s : s), p = at(d, off); obj.position.set(p.x, p.y + yOff, p.z); obj.rotation.y = fwd(d) + (back ? Math.PI : 0); }); };
  // Kreisen in der Luft (Vögel, Gleitschirme, Flugzeuge)
  const circle = (obj, c, rad, hgt, sp, ph = 0, bob = 3) => { scene.add(obj); upd.push(t => { const a = t * sp + ph; obj.position.set(c.x + Math.cos(a) * rad, c.y + hgt + Math.sin(t * .7 + ph) * bob, c.z + Math.sin(a) * rad); obj.rotation.y = -a - (sp > 0 ? 0 : Math.PI); obj.rotation.z = sp > 0 ? .25 : -.25; }); };
  const balloon = (cols) => { const g = new THREE.Group(), P = [];
    for (let i = 0; i < 8; i++) P.push(colored(new THREE.SphereGeometry(7, 12, 10, i / 8 * Math.PI * 2, Math.PI / 4).scale(1, 1.2, 1).translate(0, 14, 0), cols[i % cols.length]));
    P.push(Cone(3.4, 4, 0, 6.5, 0, cols[0], 12), B(2, 1.6, 2, 0, 1, 0, '#7a5a3a'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => Cy(.04, .04, 4.6, x * .9, 3.8, z * .9, '#3a2a1a', 4)));
    g.add(new THREE.Mesh(merge(P), vc)); g.add(put(new THREE.Mesh(person('#c8102e'), vc), 0, .3, 0, .8)); return g; };
  const glider = (c) => { const g = new THREE.Group(); g.add(new THREE.Mesh(merge([colored(new THREE.CylinderGeometry(6, 6, 2.6, 16, 1, true, -1, 2).rotateZ(Math.PI / 2).translate(0, 7, 0), c), ...[-1, 1].map(s => Cy(.02, .02, 7, s * 2.4, 3.6, 0, '#333', 3))]), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))); const p = new THREE.Mesh(person('#2f6fd6'), vc); p.rotation.x = -.5; g.add(p); return g; };
  const bird = (c, s = 1) => { const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }); g.add(new THREE.Mesh(new THREE.ConeGeometry(.25 * s, 1.4 * s, 6).rotateX(Math.PI / 2), m)); for (const sd of [-1, 1]) { const wg = new THREE.Mesh(new THREE.PlaneGeometry(2.4 * s, .7 * s).translate(sd * 1.2 * s, 0, 0).rotateX(-Math.PI / 2), m); g.add(wg); upd.push(t => { wg.rotation.z = sd * Math.sin(t * 2.2) * .35; }); } return g; };
  const plane = (c) => { const g = new THREE.Group(); g.add(new THREE.Mesh(merge([Cy(.6, .5, 7, 0, 0, 0, c, 10).rotateX(Math.PI / 2), B(11, .15, 1.6, 0, .4, -.6, c), B(3.4, .12, 1, 0, .3, 3, c), B(.12, 1.6, 1, 0, 1, 3.1, '#c8102e'), B(1.6, .9, 1.2, 0, .55, -2, '#1c2a36'), Cy(.08, .08, 3, 0, 0, -3.6, '#333', 4).rotateZ(Math.PI / 2)]), vc)); return g; };
  const heli = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(merge([Sp(1.4, 0, 0, 0, '#c8102e', 1, .9, 1.4), Cy(.25, .15, 5, 0, .3, 3.4, '#c8102e', 8).rotateX(Math.PI / 2), B(1.6, .8, .1, 0, .3, -1.3, '#1c2a36'), ...[-1, 1].map(s => B(.1, .1, 3, s * 1, -1.2, 0, '#333'))]), vc)); const rot = new THREE.Mesh(B(9, .06, .4, 0, 1.4, 0, '#222'), vc); g.add(rot); upd.push((t, dt) => { rot.rotation.y += dt * 30; }); return g; };
  const tent = (c) => merge([colored(new THREE.ConeGeometry(1.8, 2.2, 4).rotateY(Math.PI / 4).scale(1, 1, 1.6).translate(0, 1.1, 0), c), B(.6, 1, .05, 0, .5, 1.42, '#2a2a2a')]);
  const chalet = (wall = '#7a5232') => merge([B(8, 4, 7, 0, 2, 0, '#e8e2d6'), B(8.2, 3, 7.2, 0, 5.5, 0, wall), colored(new THREE.CylinderGeometry(.01, 6.4, 3, 4, 1).rotateY(Math.PI / 4).scale(1.05, 1, .85).translate(0, 8.5, 0), '#4a3a2c'), B(8.6, .2, 1.6, 0, 4.2, 3.9, '#6b4a32'), ...[-2.4, 0, 2.4].map(x => B(1, 1.2, .1, x, 2.4, 3.55, '#3a5a8a')), ...[-2.6, 2.6].map(x => B(.9, .6, .4, x, 1.4, 3.7, '#c8102e'))]);
  const logCabin = () => merge([...[0, 1, 2, 3, 4, 5].map(i => B(8, .6, 6, 0, .3 + i * .6, 0, i % 2 ? '#7a5232' : '#8a6038')), colored(new THREE.CylinderGeometry(.01, 5.4, 2.6, 4, 1).rotateY(Math.PI / 4).scale(1.1, 1, .85).translate(0, 4.9, 0), '#3f4a3a'), B(.8, 2.6, .8, 2.5, 4.6, -1, '#7a6a5a'), B(1.2, 2, .1, 0, 1, 3.05, '#4a3020')]);
  const pagoda = (c = '#b3261e', rf = '#2f3a3a') => merge([B(6, 3, 6, 0, 1.5, 0, c), ...[0, 1, 2, 3, 4].flatMap(i => [B(6.4 - i * .9, 2.4, 6.4 - i * .9, 0, 4 + i * 3.2, 0, c), colored(new THREE.CylinderGeometry(3.6 - i * .5, 5.8 - i * .7, 1, 4).rotateY(Math.PI / 4).translate(0, 3 + i * 3.2 + 2.6, 0), rf)]), Cy(.15, .15, 4, 0, 20, 0, '#d9b24a', 6)]);
  const stupa = () => merge([B(9, 2, 9, 0, 1, 0, '#efeae0'), Sp(4, 0, 3.4, 0, '#f6f3ec', 1, .7, 1), B(2.6, 2.4, 2.6, 0, 6.4, 0, '#f6f3ec'), ...[0, 1, 2, 3, 4, 5, 6].map(i => Cy(1.2 - i * .14, 1.3 - i * .14, .5, 0, 7.9 + i * .55, 0, '#d9b24a', 10)), B(1.2, .4, .05, 0, 6.8, 1.31, '#1e3a8a'), Sp(.25, -.5, 6.9, 1.32, '#1e1e1e'), Sp(.25, .5, 6.9, 1.32, '#1e1e1e')]);
  const lantern = () => merge([Cy(.08, .1, 4.2, 0, 2.1, 0, '#4a3a2c', 6), B(.9, .08, .08, .4, 4.1, 0, '#4a3a2c'), Sp(.42, .8, 3.5, 0, '#d8322f', 1, 1.2, 1), Cy(.2, .2, .15, .8, 3.0, 0, '#d9b24a', 8), Cy(.2, .2, .15, .8, 4.0, 0, '#d9b24a', 8)]);
  const llama = (c) => merge([Sp(1, 0, 1.2, 0, c, .38, .42, .7), Cy(.14, .16, 1.1, 0, 1.9, -.55, c, 8), Sp(.2, 0, 2.5, -.68, c, 1, 1, 1.4), ...[-1, 1].map(s => Cone(.06, .3, s * .1, 2.75, -.62, c, 5)), ...[[-.18, -.45], [.18, -.45], [-.18, .45], [.18, .45]].map(([x, z]) => Cy(.06, .07, .95, x, .48, z, c, 6)), B(.5, .2, .5, 0, 1.6, 0, '#c8102e')]);
  const peacock = () => merge([Sp(1, 0, .55, 0, '#1e5aa8', .2, .28, .3), Cy(.05, .06, .5, 0, .95, -.15, '#1e5aa8', 6), Sp(.09, 0, 1.22, -.2, '#1e5aa8'), colored(new THREE.CylinderGeometry(1.4, .1, .1, 16, 1, false, -1.2, 2.4).rotateX(-1.2).translate(0, 1.2, .55), '#2f7a4a'), ...[0, 1, 2, 3, 4].map(i => Sp(.1, Math.sin(-1 + i * .5) * 1.1, 1.2 + Math.cos(-1 + i * .5) * .9, .7, '#1e3a8a')), ...[-1, 1].map(s => Cy(.02, .02, .4, s * .07, .2, 0, '#8a6a4a', 4))]);
  const bear = () => merge([Sp(1, 0, .9, 0, '#4a3222', .7, .62, 1.1), Sp(.42, 0, 1.25, -1, '#4a3222'), Sp(.16, 0, 1.12, -1.4, '#6b4a32'), ...[-1, 1].map(s => Sp(.12, s * .28, 1.62, -.95, '#4a3222')), ...[[-.4, -.6], [.4, -.6], [-.4, .6], [.4, .6]].map(([x, z]) => Cy(.18, .2, .7, x, .35, z, '#3e2a1c', 6))]);
  const jeep = (c = '#c9b06a') => { const g = new THREE.Group(); g.add(new THREE.Mesh(merge([B(2, 1, 4, 0, .9, 0, c), B(1.9, .9, 2, 0, 1.8, .4, c), B(1.8, .6, .05, 0, 1.9, -.62, '#1c2a36'), ...[[-1, -1.3], [1, -1.3], [-1, 1.3], [1, 1.3]].map(([x, z]) => Cy(.42, .42, .3, x, .42, z, '#1b1b1d', 12).rotateZ(0)).map(gg => gg), B(2.1, .1, 2.2, 0, 2.3, .4, '#3a3a2a')]), vc)); for (const x of [-.4, .4]) g.add(put(new THREE.Mesh(person(SHIRTS[(r() * 8) | 0]), vc), x, .8, .4, .75)); return g; };
  const tuktuk = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(merge([B(1.4, 1, 2.4, 0, .9, 0, '#2fa866'), B(1.5, .15, 2.6, 0, 2.1, 0, '#f2c230'), ...[-.7, .7].map(x => B(.08, 1.1, .08, x, 1.6, -1, '#222')), Cy(.3, .3, .2, 0, .3, -1.1, '#1b1b1d', 10), Cy(.3, .3, .2, -.7, .3, .8, '#1b1b1d', 10), Cy(.3, .3, .2, .7, .3, .8, '#1b1b1d', 10)]), vc)); return g; };
  const chariot = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(merge([B(1.4, .9, 1, 0, .9, 1.2, '#b3261e'), Cy(.55, .55, .1, -.8, .55, 1.2, '#d9b24a', 12), Cy(.55, .55, .1, .8, .55, 1.2, '#d9b24a', 12), B(.1, .1, 2.6, 0, .9, -.4, '#6b4a32')]), vc)); for (const x of [-.45, .45]) { const h = new THREE.Mesh(G('horse'), vc); h.position.set(x, 0, -1.6); g.add(h); } const p = new THREE.Mesh(person('#d9b24a', '#b3261e'), vc); p.position.set(0, .6, 1.2); g.add(p); return g; };
  const train = (cols, n = 3) => { const g = new THREE.Group(); for (let i = 0; i < n; i++) g.add(new THREE.Mesh(merge([B(2.6, 2.6, 9, 0, 1.9, i * 9.6, cols[i % cols.length]), B(2.7, .5, 9.2, 0, 3.4, i * 9.6, '#e8e2d6'), ...[-1, 1].flatMap(s => [-3, -1, 1, 3].map(z => B(.05, 1, 1.4, s * 1.31, 2.3, i * 9.6 + z, '#1c2a36'))), Cy(.4, .4, 2.6, 0, .4, i * 9.6 - 3, '#222', 8).rotateZ(0), B(2.4, .4, 8, 0, .5, i * 9.6, '#2a2a2a')]), vc)); return g; };
  const camelRider = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(G('camel'), vc)); const p = new THREE.Mesh(person('#f4f0e6', '#f4f0e6', '#a8714f', Sp(.2, 0, 1.75, 0, '#f4f0e6')), vc); p.position.set(0, 1.55, .15); p.scale.setScalar(.8); g.add(p); return g; };
  const caravan = (d, side, off, n, v, mk) => { for (let i = 0; i < n; i++) { const o = mk(); shuttle(o, d, 260, side * off, v, i * 5); } };
  const herd = (d, side, n, kind, s = 1, spread = 30) => { for (let i = 0; i < n; i++) { const p = at(d + (r() - .5) * spread * 2, side * (EDGE + 10 + r() * spread)); if (!free(p, EDGE + 6)) continue; const m = mesh(typeof kind === 'string' ? G(kind) : kind, p, r() * 6, s * (.85 + r() * .3)); const ph = r() * 6; upd.push(t => { m.rotation.x = Math.max(0, Math.sin(t * .4 + ph)) * .12; }); } };
  const lake = (d, side, off, rx, rz, c = '#3f8fc8') => { const p = at(d, side * off); const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(rx, 1, rz), new THREE.MeshLambertMaterial({ color: c, transparent: true, opacity: .9 })); m.position.set(p.x, p.y + .4, p.z); m.rotation.y = r() * 3; scene.add(m); (w.clearings ||= []).push({ x: p.x, z: p.z, r2: (Math.max(rx, rz) + 4) ** 2 }); return p; };
  const cable = (a, b, cabC = '#c8102e') => { const len = a.distanceTo(b), m = a.clone().add(b).multiplyScalar(.5), line = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, len, 4), new THREE.MeshLambertMaterial({ color: 0x222222 })); line.position.copy(m); line.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()); scene.add(line);
    const cab = new THREE.Mesh(merge([B(3, 2.4, 2.4, 0, -2.2, 0, cabC), B(2.8, .9, 2.5, 0, -1.6, 0, '#1c2a36'), Cy(.05, .05, 1.2, 0, -.6, 0, '#333', 4)]), vc); scene.add(cab);
    upd.push(t => { const f = (Math.sin(t * .12) + 1) / 2; cab.position.lerpVectors(a, b, f); }); };

  /* ======================= Weltwunder ======================= */
  const S = Object.fromEntries(spots.map(s => [s.key, s]));
  if (S.wall) { // China
    const { d, side } = S.wall; gate(d - 380, 'Willkommen in China', '欢迎 · Große Mauer', '#b3261e', '#2f6a4a', 'pagoda');
    for (let dd = d - 360; dd < d + 900; dd += 38) for (const sd of [-1, 1]) { const p = at(dd, sd * (EDGE + 1.6)); mesh(lantern(), p, fwd(dd) + (sd > 0 ? Math.PI : 0)); }
    rowOf(bamboo, d - 300, d + 900, 60, EDGE + 9, [-side]); { const p = at(d + 500, -side * (EDGE + 40)); mesh(pagoda(), p.setY(p.y - .3), face(d + 500, -side)); }
    for (let k = 0; k < 4; k++) { const c = at(d + k * 220, side * (EDGE + 40)), kite = new THREE.Mesh(merge([colored(new THREE.PlaneGeometry(2.2, 2.2).rotateZ(Math.PI / 4), ['#d8322f', '#f2c230', '#2f6fd6', '#2fa866'][k])]), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); scene.add(kite); const ph = k * 1.7; upd.push(t => { kite.position.set(c.x + Math.sin(t * .5 + ph) * 6, c.y + 26 + Math.sin(t * .9 + ph) * 3, c.z + Math.cos(t * .4 + ph) * 6); kite.rotation.set(Math.sin(t + ph) * .3, t * .2, Math.sin(t * 1.3 + ph) * .4); }); }
    crowd(d + 80, -side, 8);
  }
  if (S.petra) { // Jordanien: durch die Schlucht (Siq) zum Schatzhaus
    const { d, side } = S.petra; gate(d - 420, 'Willkommen in Jordanien', 'أهلا وسهلا · Petra', '#c9805e', '#3a2a20');
    for (let dd = d - 330; dd < d - 90; dd += 11) for (const sd of [-1, 1]) { const p = at(dd, sd * (EDGE + 4 + r() * 3)), hh = 14 + r() * 22; const m = mesh(merge([colored(new THREE.DodecahedronGeometry(1, 0).scale(5 + r() * 4, hh, 7), r() < .5 ? '#c47a58' : '#b5684a')]), p.setY(p.y + hh * .35), r() * 6); m.castShadow = true; }
    caravan(d + 60, -side, EDGE + 8, 5, 1.1, camelRider);
    for (let k = 0; k < 3; k++) { const p = at(d + 200 + k * 30, -side * (EDGE + 25)); mesh(merge([colored(new THREE.CylinderGeometry(3, 3.6, 2.2, 6, 1, true).translate(0, 1.1, 0), '#2a2420'), colored(new THREE.ConeGeometry(3.8, 1.2, 6).translate(0, 2.7, 0), '#3a302a'), B(1.4, 1.8, .1, 0, .9, 3.2, '#c8102e')]), p, face(d, -side)); }
    crowd(d - 60, side, 6);
  }
  if (S.stones) { // England: Schafweide, Hecken, Feldsteinmauern, Druiden zur Sonnenwende
    const { d, side } = S.stones; gate(d - 300, 'Welcome to England', 'Salisbury Plain · Stonehenge', '#4a5a3a', '#e8e2d6');
    herd(d + 120, side, 12, 'sheep', 1, 40); herd(d - 160, -side, 7, 'sheep', 1, 30);
    for (let dd = d - 260; dd < d + 500; dd += 7) { const p = at(dd, -side * (EDGE + 2.2)); mesh(merge([B(7.2, 1, .7, 0, .5, 0, '#8a8478'), B(7, .3, .5, 0, 1.1, 0, '#7a7468')]), p.setY(p.y - .1), fwd(dd) + Math.PI / 2); }
    rowOf(() => merge([Sp(1, 0, 1.2, 0, '#3f6a32', 1.6, 1.2, 1.6)]), d + 200, d + 700, 9, EDGE + 3, [side]);
    crowd(d - 40, side, 9, EDGE + 4, () => Cy(.22, .3, .5, 0, 1.9, 0, '#f4f0e6', 10));
    for (let k = 0; k < 3; k++) { const c = at(d + 300 + k * 60, -side * (EDGE + 30)); circle(bird('#1e1e1e', 1), c, 18 + k * 6, 25 + k * 4, .4 - k * .1, k * 2, 3); }
  }
  if (S.chichen) { // Mexiko
    const { d, side } = S.chichen; gate(d - 320, '¡Bienvenidos a México!', 'Chichén Itzá', '#2fa866', '#c8102e');
    bunting(d - 300, ['#e8338a', '#f2c230', '#2fa866', '#2f6fd6', '#ff7a2f', '#8a4fd6'], 4, 6, .6);
    rowOf(palm, d - 250, d + 600, 35, EDGE + 6); lake(d + 260, -side, EDGE + 40, 14, 14, '#2fb3b8');
    const pc = at(d, side * (EDGE + 65)); for (let k = 0; k < 4; k++) circle(bird(['#e8323a', '#2f6fd6', '#f2c230', '#2fa866'][k], 1.2), pc, 30 + k * 8, 42 + k * 4, .35 + k * .05, k * 1.6, 3);
    crowd(d - 40, side, 7, EDGE + 4, () => Cone(.45, .25, 0, 1.82, 0, '#d9b24a', 12));
  }
  if (S.machu) { // Peru
    const { d, side } = S.machu; gate(d - 360, 'Bienvenidos al Perú', 'Machu Picchu · 2430 m', '#c8102e', '#f4efe2');
    for (let i = 0; i < 9; i++) { const p = at(d - 150 + (r() - .5) * 120, -side * (EDGE + 10 + r() * 25)); if (!free(p, EDGE + 6)) continue; const m = mesh(llama(['#f4f0e6', '#8a6a4a', '#c9b49a', '#3a2a20'][i % 4]), p, r() * 6); const ph = r() * 6; upd.push(t => { m.rotation.x = Math.max(0, Math.sin(t * .5 + ph)) * .15; }); }
    for (let k = 0; k < 6; k++) { const p = at(d - 100 + k * 6, -side * (EDGE + 4)); mesh(merge([B(5, .7, 3, 0, .35 + k * .0, 0, '#5f8f45'), B(5.2, .3, .3, 0, .7, 1.5, '#8a8478')]), p.setY(p.y + k * .7 - 1), fwd(d)); }
    const pc = at(d, side * (EDGE + 160)); circle(bird('#1e1e1e', 3), pc, 70, 150, .12, 0, 8); circle(bird('#1e1e1e', 2.6), pc, 50, 130, -.15, 2, 8);
    crowd(d - 70, side, 5, EDGE + 4, () => Cy(.24, .22, .25, 0, 1.85, 0, '#c8102e', 10));
  }
  if (S.cristo) { // Brasilien: Zuckerhut mit Seilbahn
    const { d, side } = S.cristo; gate(d - 380, 'Bem-vindo ao Brasil', 'Rio de Janeiro', '#2fa866', '#f2c230');
    bunting(d - 360, ['#2fa866', '#f2c230', '#2f6fd6'], 3, 6, .6); rowOf(palm, d - 300, d + 500, 28, EDGE + 5);
    const sl = at(d + 250, -side * (EDGE + 260)), m = new THREE.Mesh(colored(new THREE.SphereGeometry(1, 20, 16).scale(70, 150, 60), '#5f6a5a'), vc); m.position.set(sl.x, sl.y - 20, sl.z); scene.add(m);
    const hill = at(d + 120, -side * (EDGE + 120)), m2 = new THREE.Mesh(colored(new THREE.SphereGeometry(1, 16, 12).scale(40, 60, 40), '#4f7a3e'), vc); m2.position.set(hill.x, hill.y - 10, hill.z); scene.add(m2);
    cable(V3(hill.x, hill.y + 50, hill.z), V3(sl.x, sl.y + 128, sl.z));
    const cc = at(d, side * (EDGE + 230)); for (let k = 0; k < 3; k++) circle(glider(['#f2c230', '#2fa866', '#ff7a2f'][k]), cc, 60 + k * 25, 120 - k * 20, .1 + k * .03, k * 2, 6);
    crowd(d - 60, side, 8);
  }
  if (S.taj) { // Indien
    const { d, side } = S.taj; gate(d - 340, 'स्वागत है · Willkommen in Indien', 'Agra · Taj Mahal', '#b5563a', '#f4f1ea', 'mughal');
    bunting(d - 320, ['#ff8c1a', '#ffb31a', '#ffffff', '#ff8c1a'], 3, 6.2, .5);
    const el = new THREE.Group(), em = new THREE.Mesh(G('elephant'), vc); el.add(em); el.add(new THREE.Mesh(merge([B(2.2, .2, 2.4, 0, 3.0, 0, '#b3261e'), B(2.3, .9, .1, 0, 2.6, 1.2, '#d9b24a'), B(1.6, 1, 1.4, 0, 3.6, 0, '#d9b24a')]), vc)); shuttle(el, d - 220, 200, -side * (EDGE + 9), .9);
    const tk = tuktuk(); shuttle(tk, d - 300, 500, -side * (EDGE + 3.5), 6, 40);
    for (let k = 0; k < 4; k++) { const p = at(d - 60 + k * 9, side * (EDGE + 8 + k * 2)); mesh(peacock(), p, r() * 6, 1.2); }
    crowd(d - 30, side, 9);
  }
  if (S.moai) { // Rapa Nui: Palmen, wilde Pferde, Auslegerkanus in der Bucht
    const { d, side } = S.moai; gate(d - 380, 'Iorana · Willkommen auf Rapa Nui', 'Osterinsel · Ahu Tongariki', '#6e6258', '#2f8fb0');
    rowOf(palm, d - 300, d + 500, 40, EDGE + 6); herd(d - 150, -side, 6, 'horse', 1, 35);
    for (let k = 0; k < 3; k++) { const c = at(d + 40 + k * 30, side * (EDGE + 95)), ca = new THREE.Mesh(merge([B(.8, .5, 7, 0, .25, 0, '#7a5232'), B(.15, .15, 3, 1.6, .3, 0, '#5a4636'), B(.2, .2, 1.8, 1, .4, 0, '#5a4636').rotateY(Math.PI / 2)]), vc); scene.add(ca); const ph = k * 2.1; upd.push(t => { ca.position.set(c.x + Math.sin(t * .1 + ph) * 15, c.y - 2.8 + Math.sin(t * 1.3 + ph) * .15, c.z + Math.cos(t * .08 + ph) * 15); ca.rotation.y = t * .1 + ph; }); }
    for (let k = 0; k < 4; k++) { const pc = at(d, side * (EDGE + 55)); circle(bird('#f4f4f4', 1.1), pc, 30 + k * 10, 30 + k * 5, .3 + k * .05, k * 1.5, 3); }
    crowd(d - 60, -side, 6);
  }

  /* ======================= Berühmte Berge ======================= */
  if (S.Matterhorn) { const { d, side } = S.Matterhorn; // Zermatt: Chalets, Kühe mit Glocken, rote Zahnradbahn, Gleitschirme
    for (let k = 0; k < 6; k++) { const p = at(d + 60 + k * 45, (k % 2 ? 1 : -1) * (EDGE + 18 + r() * 8)); if (free(p, EDGE + 10)) mesh(chalet(), p.setY(p.y - .3), face(d + 60 + k * 45, k % 2 ? 1 : -1)); }
    herd(d + 400, -side, 8, 'cow'); const tr = train(['#c8102e', '#c8102e'], 2); shuttle(tr, d + 100, 700, -side * (EDGE + 28), 6, 0, .2);
    const c = at(d + 900, side * 500); for (let k = 0; k < 3; k++) circle(glider(['#c8102e', '#ffffff', '#2f6fd6'][k]), c, 120 + k * 40, 220 - k * 30, .07 + k * .02, k * 2, 10);
    bunting(d + 30, ['#c8102e', '#ffffff'], 2, 6, .7);
  }
  if (S['Mount Everest']) { const { d, side } = S['Mount Everest']; // Gebetsfahnen, Stupa, Yaks, Basislager, Träger
    bunting(d, ['#2f6fd6', '#ffffff', '#c8102e', '#2fa866', '#f2c230'], 6, 6.5, .8);
    { const p = at(d + 220, -side * (EDGE + 16)); mesh(stupa(), p.setY(p.y - .3), face(d + 220, -side)); }
    herd(d + 450, side, 7, 'yak'); for (let k = 0; k < 10; k++) { const p = at(d + 650 + (k % 5) * 8, side * (EDGE + 22 + Math.floor(k / 5) * 7)); mesh(tent(['#ff7a2f', '#f2c230', '#2f6fd6', '#c8102e', '#2fa866'][k % 5]), p, face(d + 650, side)); }
    for (let k = 0; k < 4; k++) { const po = new THREE.Group(); po.add(new THREE.Mesh(person('#7a4fd6', '#3a2a20', '#a8714f'), vc)); po.add(new THREE.Mesh(B(.7, .9, .5, 0, 1.4, .35, '#c9b48a'), vc)); shuttle(po, d + 300, 260, -side * (EDGE + 3.5), .9, k * 4); }
  }
  if (S.Kilimandscharo) { const { d, side } = S.Kilimandscharo; // Savanne: Akazien, Giraffen, Elefanten, Zebras, Safari-Jeep
    rowOf(acacia, d - 100, d + 1200, 70, EDGE + 14); herd(d + 200, -side, 4, 'giraffe'); herd(d + 500, -side, 3, 'elephant'); herd(d + 700, side, 8, 'zebra'); herd(d + 900, -side, 6, 'gazelle');
    const j = jeep(); shuttle(j, d + 100, 900, -side * (EDGE + 14), 5, 0);
    bunting(d + 10, ['#2fa866', '#f2c230', '#1e1e1e', '#2f6fd6'], 1, 6, .7);
  }
  if (S.Fuji) { const { d, side } = S.Fuji; // Torii, Kirschblüten, Pagode, See
    gate(d + 20, 'ようこそ · Willkommen in Japan', 'Fuji-san · 3776 m', '#d8322f', '#1e1e1e', 'torii');
    rowOf(cherry, d + 40, d + 900, 22, EDGE + 4); { const p = at(d + 400, -side * (EDGE + 30)); mesh(pagoda('#d8322f', '#2f3a3a'), p.setY(p.y - .3), face(d + 400, -side)); }
    lake(d + 650, side, EDGE + 70, 55, 30, '#4f9ad0');
  }
  if (S.Eiger) { const { d, side } = S.Eiger; // Kleine Scheidegg: Hotel, gelb-grüne Bahn, Gleitschirme
    { const p = at(d + 250, -side * (EDGE + 24)); mesh(merge([B(18, 9, 10, 0, 4.5, 0, '#e8e2d6'), B(18.4, 3, 10.4, 0, 10.5, 0, '#7a5232'), colored(new THREE.CylinderGeometry(.01, 12, 4, 4, 1).rotateY(Math.PI / 4).scale(1.1, 1, .7).translate(0, 14, 0), '#4a3a2c'), ...[-6, -2, 2, 6].flatMap(x => [B(1.4, 1.6, .1, x, 3, 5.05, '#3a5a8a'), B(1.4, 1.6, .1, x, 6.5, 5.05, '#3a5a8a')])]), p.setY(p.y - .3), face(d + 250, -side)); }
    const tr = train(['#f2c230', '#2fa866', '#f2c230'], 3); shuttle(tr, d + 80, 800, -side * (EDGE + 40), 5, 0, .2);
    const c = at(d + 600, side * 400); for (let k = 0; k < 4; k++) circle(glider(['#ff7a2f', '#2fa866', '#e8338a', '#2f6fd6'][k]), c, 90 + k * 35, 180 - k * 25, .09 - k * .045, k * 1.6, 10);
    herd(d + 500, side, 6, 'cow');
  }
  if (S['Mont Blanc']) { const { d, side } = S['Mont Blanc']; // Chamonix: Chalets, Seilbahn zur Felsnadel, Seilschaft
    for (let k = 0; k < 5; k++) { const p = at(d + 40 + k * 50, (k % 2 ? -1 : 1) * (EDGE + 20)); if (free(p, EDGE + 10)) mesh(chalet('#8a6038'), p.setY(p.y - .3), face(d + 40 + k * 50, k % 2 ? -1 : 1)); }
    const nd = at(d + 700, side * (EDGE + 320)), needle = new THREE.Mesh(colored(new THREE.ConeGeometry(30, 220, 7).translate(0, 110, 0), '#6f6a66'), vc); needle.position.copy(nd); needle.position.y -= 10; scene.add(needle);
    const st = new THREE.Mesh(merge([B(14, 8, 12, 0, 4, 0, '#d8d4cc'), B(14.4, .5, 12.4, 0, 8.2, 0, '#8a8478')]), vc); st.position.set(nd.x, nd.y + 200, nd.z); scene.add(st);
    const base = at(d + 300, side * (EDGE + 30)); cable(V3(base.x, base.y + 12, base.z), V3(nd.x, nd.y + 212, nd.z), '#c8102e');
    for (let k = 0; k < 4; k++) { const p = new THREE.Group(); p.add(new THREE.Mesh(person(['#c8102e', '#f2c230', '#2f6fd6', '#2fa866'][k], '#2a2a2a', '#d9a77f', Sp(.17, 0, 1.75, 0, '#f4f4f4')), vc)); shuttle(p, d + 500 + k * 4, 300, -side * (EDGE + 6), 1, 0); }
  }
  if (S.K2) { const { d, side } = S.K2; // Karakorum: Gletscher-Moräne, Expeditionszelte, Träger, Rettungshubschrauber
    for (let k = 0; k < 40; k++) { const p = at(d + r() * 1100, (r() < .5 ? -1 : 1) * (EDGE + 6 + r() * 60)); if (free(p, EDGE + 4)) mesh(merge([colored(new THREE.DodecahedronGeometry(1, 0), '#8f8a84')]), p, r() * 6, 1 + r() * 3); }
    for (let k = 0; k < 8; k++) { const p = at(d + 400 + (k % 4) * 9, -side * (EDGE + 20 + Math.floor(k / 4) * 8)); mesh(tent(['#f2c230', '#ff7a2f'][k % 2]), p, face(d + 400, -side)); }
    for (let k = 0; k < 6; k++) { const po = new THREE.Group(); po.add(new THREE.Mesh(person('#3a5a8a', '#3a2a20', '#a8714f'), vc)); po.add(new THREE.Mesh(B(.7, 1, .5, 0, 1.4, .35, '#c9b48a'), vc)); shuttle(po, d + 150, 400, side * (EDGE + 3.5), .8, k * 3.5); }
    const hc = at(d + 600, side * 300); circle(heli(), hc, 150, 140, .18, 0, 10);
  }
  if (S.Denali) { const { d, side } = S.Denali; // Alaska: Blockhütten, Elch, Bär, Totempfahl, Buschflugzeug
    rowOf(fir, d - 100, d + 1200, 30, EDGE + 8);
    for (let k = 0; k < 3; k++) { const p = at(d + 150 + k * 60, -side * (EDGE + 18)); if (free(p, EDGE + 10)) mesh(logCabin(), p.setY(p.y - .2), face(d + 150 + k * 60, -side)); }
    { const p = at(d + 120, side * (EDGE + 6)); mesh(merge([...[0, 1, 2, 3].map(i => Cy(.6, .65, 1.6, 0, .8 + i * 1.6, 0, ['#b3261e', '#2f6a8a', '#f2c230', '#2a2a2a'][i], 10)), B(3, .4, .6, 0, 5.4, 0, '#2f6a8a'), Sp(.2, -.3, 4.3, .55, '#fff'), Sp(.2, .3, 4.3, .55, '#fff')]), p, face(d + 120, side)); }
    herd(d + 500, side, 2, 'reindeer', 1.5); { const p = at(d + 700, -side * (EDGE + 26)); mesh(bear(), p, r() * 6, 1.3); }
    const pc = at(d + 600, side * 350); circle(plane('#f2c230'), pc, 260, 190, .1, 0, 15);
  }

  return { update: (st, dt) => { dt = Math.min(dt || .016, .1); const t = T(); for (const f of upd) f(t, dt); } };
}
