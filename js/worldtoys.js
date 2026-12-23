// Spielzeugwelt: haushohe Alltagsdinge neben der Strecke. Küche, Kinderzimmer, Garten – je Art ein Satz Instanzen.
import * as THREE from 'three';
import { B, S, C, K, L, X, T, prism, merge, vc, spot } from './propkit.js';
import { rng } from './util.js';

const RAIN = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#fb8c00', '#8e24aa'];
// Maße in Metern der Welt; der Fahrer ist 1,8 hoch, also etwa 1 : 25
const KITCHEN = {
  mug: () => [C(3.4, 3, 6.5, 0, 0, 0, '#e8584a', 24), C(3.1, 3.1, .3, 0, 6.3, 0, '#4a2a18', 24), T(1.9, .5, 3.9, 3.3, 0, '#e8584a'), S(.5, 0, 3.4, 3, '#fff', 1.4, 1.4, .5)],
  milk: () => [B(5, 10, 5, 0, 0, 0, '#ffffff'), B(5.05, 3.4, 5.05, 0, 2, 0, '#3f8fe0'), prism(5, 3, 5, 0, 10, 0, '#ffffff'), B(.5, 1.2, 5, 0, 12.6, 0, '#3f8fe0'), C(.8, .8, .8, 1.2, 11, 1.6, '#e53935')],
  egg: () => [S(2.2, 0, 3.2, 0, '#fbe9d2', 1, 1.3, 1, 20), C(1.8, 2.2, 1.5, 0, 0, 0, '#5fb8b0', 20)],
  fork: () => [B(.7, .5, 13, 0, .3, 2, '#c9d1d9'), B(2.8, .5, 2.4, 0, .4, -5.4, '#c9d1d9'), ...[-1.1, -.37, .37, 1.1].map(x => B(.4, .45, 4, x, .5, -8.4, '#c9d1d9'))],
  cheese: () => [C(5, 5, 3.4, 0, 0, 0, '#ffca3a', 3), ...Array.from({ length: 9 }, (_, i) => S(.6, Math.cos(i * 2.2) * 2, .8 + (i % 3) * 1.1, 2.3 - (i % 2) * .2, '#e0a01f'))],
  pot: () => [C(5, 4.8, 6, 0, 0, 0, '#8a97a5', 28), C(5.2, 5.2, .5, 0, 6, 0, '#aab6c2', 28), S(.7, 0, 7.1, 0, '#22262c'), X(.35, .35, 13, 0, 5, 0, '#22262c')],
  salt: () => [C(1.5, 1.9, 5, 0, 0, 0, '#eaf4fb', 14), S(1.6, 0, 5, 0, '#b8c2cc', 1, .7, 1), ...[0, 1, 2].map(i => S(.14, Math.cos(i * 2) * .6, 6.1, Math.sin(i * 2) * .6, '#333'))],
  tomato: () => [S(2.6, 0, 2.2, 0, '#e0352a', 1, .85, 1, 18), ...[0, 1, 2, 3, 4].map(i => S(.5, Math.cos(i * 1.256) * .8, 4.3, Math.sin(i * 1.256) * .8, '#3f9a3a', 1.7, .3, 1)), C(.18, .22, .9, 0, 4.2, 0, '#3f7a2a')],
  books: () => ['#7a3b6a', '#2f6f8a', '#c98a2a', '#4a7a3a'].flatMap((c, i) => [B(9 - i * .6, 1.4, 6.6, i * .4, i * 1.45, i * .2, c, i * .12), B(8.4 - i * .6, 1.05, 6.7, i * .4 + .2, i * 1.45 + .18, i * .2, '#f7f0e0', i * .12)]),
};
const ROOM = {
  bricks: () => [0, 1, 2, 3, 4].flatMap(i => { const y = i * 2, x = (i % 2) * 1.6 - .8; return [B(6, 2, 3, x, y, 0, RAIN[i]), ...[-2.2, -.75, .75, 2.2].flatMap(a => [-.75, .75].map(z => C(.45, .45, .35, x + a, y + 2, z, RAIN[i], 12)))]; }),
  cubes: () => [[0, 0, 0], [4.6, 0, .6], [2.2, 4, .2]].flatMap(([x, y, z], i) => [B(4, 4, 4, x, y, z, '#f3dcb0', i * .2), B(3, 3, 4.1, x, y + .5, z, RAIN[i + 1], i * .2), B(4.1, 3, 3, x, y + .5, z, RAIN[i + 1], i * .2)]),
  teddy: () => [S(3.4, 0, 4, 0, '#b9834a', 1, 1.1, .9, 18), S(2.6, 0, 9.2, 0, '#b9834a', 1, 1, 1, 18), S(1.7, 0, 4, 2.2, '#e3c08a', 1, 1.1, .6), S(1, -2, 11.3, 0, '#b9834a'), S(1, 2, 11.3, 0, '#b9834a'), S(1.1, 0, 8.7, 2.2, '#e3c08a'), S(.38, 0, 9.1, 3.2, '#2a1a12'), S(.33, -.9, 9.9, 2.3, '#2a1a12'), S(.33, .9, 9.9, 2.3, '#2a1a12'), ...[-1, 1].flatMap(s => [S(1.2, s * 3.4, 5, 1, '#b9834a', 1, 1.7, 1), S(1.4, s * 2, 1.2, 2.6, '#b9834a', 1, 1, 1.7)]), B(3, .9, .5, 0, 6.7, 2.4, '#e53935')],
  ball: () => [S(4, 0, 4, 0, '#fafafa', 1, 1, 1, 22), ...RAIN.slice(0, 5).map((c, i) => T(3.75, .55, 0, 4, 0, c, Math.PI).rotateX(0))].map((g, i) => i ? g.translate(0, -4, 0).rotateY((i - 1) * 1.256).translate(0, 4, 0) : g),
  crayon: () => [X(.9, .9, 13, 0, .9, 0, '#8e24aa', 10), X(.93, .93, 1, -4, .9, 0, '#2a1030', 10), K(.9, 2.2, 0, 0, 0, '#b04ad0', 10).rotateZ(-Math.PI / 2).translate(6.5, .9, 0)],
  train: () => [L(1.6, 1.6, 6, 0, 3, -1, '#e53935', 16), B(4, 5, 3.4, 0, 1.4, 3.6, '#1e88e5'), B(4.8, .6, 4.2, 0, 6.4, 3.6, '#fdd835'), C(.5, .8, 2.2, 0, 4.3, -2.6, '#22262c'), B(3.6, .8, 10, 0, .9, .6, '#22262c'), ...[-3, 0, 3].flatMap(z => [-1, 1].map(s => X(1.1, 1.1, .5, s * 2.1, 1.1, z, '#fdd835', 14))), ...[1, 2].flatMap(i => [B(4, 3, 5.4, 0, 1.4, 5 + i * 6.4, RAIN[i + 2]), ...[-1.6, 1.6].flatMap(z => [-1, 1].map(s => X(1, 1, .5, s * 2.1, 1, 5 + i * 6.4 + z, '#22262c', 12)))])],
  top: () => [K(3, 3.4, 0, 0, 0, '#43a047', 20).rotateX(Math.PI).translate(0, 3.6, 0), C(3, 3, .8, 0, 3.4, 0, '#fdd835', 20), K(3, 1.8, 0, 4.2, 0, '#e53935', 20), C(.25, .25, 2, 0, 5.4, 0, '#7a4a22')],
  duck: () => [S(3, 0, 2.6, 0, '#ffd93d', 1, .85, 1.25, 16), S(1.8, 0, 6, 1.7, '#ffd93d', 1, 1, 1, 16), S(.8, 0, 5.7, 3.6, '#ff8a2a', 1.2, .4, 1), S(.24, -.7, 6.5, 3.2, '#111'), S(.24, .7, 6.5, 3.2, '#111')],
};
const flower = (c, m, h, n = 9) => [C(.28, .4, h, 0, 0, 0, '#3f8a35', 8), ...Array.from({ length: n }, (_, i) => S(1.1, 0, 0, 0, c, 1, .28, 2.1, 10).translate(0, 0, 2.4).rotateX(-.25).rotateY(i / n * 6.2832).translate(0, h, 0)), S(1.3, 0, h + .1, 0, m, 1, .6, 1), S(1.3, 1.4, h * .4, 0, '#4f9a3f', 1.6, .2, .8), S(1.3, -1.4, h * .55, .3, '#4f9a3f', 1.6, .2, .8)];
const GARDEN = {
  daisy: () => flower('#ffffff', '#ffc928', 11), sunflower: () => flower('#ffc21f', '#6a3f1d', 17, 13), pink: () => flower('#ff7ab0', '#ffe27a', 9, 6), blue: () => flower('#6f8bff', '#fff3a0', 7.5, 7),
  blades: () => Array.from({ length: 9 }, (_, i) => K(.55, 9 + (i * 5 % 4) * 1.6, 0, 0, 0, i % 2 ? '#4f9a36' : '#74b84a', 4).rotateX(Math.sin(i * 1.7) * .22).rotateZ(Math.cos(i * 2.3) * .24).translate(Math.cos(i * 2.4) * 1.8, 0, Math.sin(i * 2.4) * 1.8)),
  shroom: () => [C(1, 1.4, 5, 0, 0, 0, '#f5ead6', 14), S(3.6, 0, 5, 0, '#e0332f', 1, .62, 1, 18), ...Array.from({ length: 9 }, (_, i) => S(.45, Math.cos(i * 2.4) * (1 + i * .22), 7 - i * .16, Math.sin(i * 2.4) * (1 + i * .22), '#fff', 1, .5, 1))],
  can: () => [C(3, 3.4, 7, 0, 0, 0, '#3fa7a0', 22), T(2.8, .35, 0, 7.4, 0, '#2f8a84', Math.PI), C(.5, .8, 7, 0, 0, 0, '#3fa7a0', 10).rotateZ(-.8).translate(2.4, 1.6, 0), C(1.4, .6, .9, 0, 0, 0, '#2f8a84', 14).rotateZ(-.8).translate(7.5, 6.5, 0)],
  gnome: () => [C(1.6, 2.2, 4, 0, 0, 0, '#2f6fd0', 14), S(1.5, 0, 5, 0, '#f0c8a8'), K(1.7, 4.4, 0, 5.6, 0, '#e0332f', 14), S(1.4, 0, 4, .7, '#fafafa', 1, 1.4, .6), S(.4, 0, 5, 1.6, '#e8a080'), S(.16, -.5, 5.4, 1.35, '#222'), S(.16, .5, 5.4, 1.35, '#222'), B(1.3, .8, 1.8, -.9, 0, .6, '#4a3020'), B(1.3, .8, 1.8, .9, 0, .6, '#4a3020')],
  snail: () => [S(1.2, 0, .8, 0, '#c9b28a', 1, .6, 3), S(2.1, 0, 2.6, -.4, '#c4763a', .7, 1, 1), T(1.3, .3, 0, 2.6, -.4, '#8a4a22').translate(0, -2.6, .4).rotateY(Math.PI / 2).translate(0, 2.6, -.4), C(.12, .12, 1.6, -.4, 1.2, 3, '#c9b28a', 6), C(.12, .12, 1.6, .4, 1.2, 3, '#c9b28a', 6), S(.25, -.4, 2.9, 3, '#222'), S(.25, .4, 2.9, 3, '#222')],
};
const SETS = { kitchen: KITCHEN, room: ROOM, garden: GARDEN }, DENSE = { kitchen: 15, room: 15, garden: 9 }, SEG = 400;

export function buildToys(world, V) {
  const R = V, set = SETS[V.theme.toy], low = world.qKey === 'low', keys = Object.keys(set), r = rng(4711 + keys.length), mat = vc(world), n = Math.min(low ? 900 : 1700, Math.floor(R.total / DENSE[V.theme.toy] * (low ? .6 : 1))), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), sc = new THREE.Vector3(), W = R.roadW || 3.3;
  const L1 = keys.map(() => ({})), segs = {}; // je 400 m eigene Instanzen, damit Fernes und Verdecktes nicht gerechnet wird
  for (let i = 0; i < n; i++) { const d = (i + r() * .8) / n * R.total, side = r() < .5 ? -1 : 1, far = r(), off = side * (W + 6.5 + far * far * far * 80), k = (i * 5 + (r() * 3 | 0)) % keys.length; if (R.tunnelAt?.(d, 20)) continue; const p = spot(R, d, off), q = world.route.nearest(p.x, p.z); if (q && q.dist < W + 5.5) continue; const s = .75 + r() * .55 + far * .5; Q.setFromAxisAngle(U, -p.h + (side > 0 ? -Math.PI / 2 : Math.PI / 2) + (r() - .5) * 1.4); (L1[k][d / SEG | 0] ||= []).push(M.compose(P.set(p.x, p.y - .25 - Math.min(.8, (world.route.slopeAt?.(p.x, p.z) || 0) * s * 1.6), p.z), Q, sc.setScalar(s)).clone()); }
  keys.forEach((k, i) => { const geo = merge(set[k]()); for (const [s, ms] of Object.entries(L1[i])) { const im = new THREE.InstancedMesh(geo, mat, ms.length); ms.forEach((m, j) => im.setMatrixAt(j, m)); im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); im.visible = false; world.scene.add(im); (segs[s] ||= []).push(im); } });
  // Hintergrund: Zimmerwand mit Fenster, Schrankzeile und Tischbeine – weit weg, nur als Silhouette
  const g = new THREE.Group();
  if (V.theme.toy !== 'garden') for (let i = 0; i < Math.max(3, R.total / 700); i++) { const d = (i + .5) * 700; if (d > R.total) break; for (const s of [-1, 1]) { const p = spot(R, d, s * (170 + (i % 3) * 30)), a = new THREE.Mesh(merge(V.theme.toy === 'kitchen' ? (i % 2 ? [B(90, 60, 30, 0, 0, 0, '#dfe8ea'), B(94, 5, 34, 0, 60, 0, '#8a6a4a'), ...[-1, 0, 1].flatMap(q => [B(27, 48, 1, q * 29, 6, 15.4, '#c4d6da'), B(1.4, 9, 2, q * 29 + 9, 28, 16.6, '#7a868e')])] : [C(5, 4, 95, -26, 0, 0, '#a5733f', 10), C(5, 4, 95, 26, 0, 0, '#a5733f', 10), B(80, 6, 46, 0, 95, 0, '#b98450')]) : i % 2 ? [B(80, 86, 24, 0, 0, 0, '#e8d3a8'), ...[8, 34, 60].flatMap(y => [B(74, 22, 1, 0, y, 12, '#5a4632'), ...Array.from({ length: 7 }, (_, q) => B(6, 13 + q * 7 % 7, 6, -31 + q * 10, y, 13, RAIN[(q + y) % 6]))])] : [B(110, 14, 52, 0, 12, 0, '#f2f2f6'), B(112, 9, 54, 0, 26, 0, '#6f9de0'), B(6, 44, 54, -56, 0, 0, '#c98a4e'), B(6, 30, 54, 56, 0, 0, '#c98a4e'), S(13, -40, 40, 0, '#ffffff', 1, .5, 1.5)]), mat);
      a.position.set(p.x, p.y - 3, p.z); a.rotation.y = -p.h + (s > 0 ? -Math.PI / 2 : Math.PI / 2); g.add(a); } }
  world.scene.add(g);
  // Etwas Leben: Aufziehautos bzw. Ameisen ziehen neben der Bahn mit
  const mv = Array.from({ length: low ? 2 : 5 }, (_, i) => { const m = new THREE.Mesh(merge(V.theme.toy === 'garden' ? [S(.45, 0, .7, -.8, '#5a1f12', 1, .9, 1.3), S(.3, 0, .7, 0, '#6a2a18'), S(.38, 0, .8, .65, '#5a1f12'), ...[-1, 1].flatMap(s => [-.4, 0, .4].map(z => B(.06, .75, .06, s * .5, 0, z, '#3a140c'))), S(.9, 0, 1.8, -.1, '#8fd16a', 1.2, .15, 1.5)] : [B(1.7, .8, 3.2, 0, .5, 0, RAIN[i]), B(1.4, .7, 1.5, 0, 1.3, -.1, '#dff1ff'), ...[-1, 1].flatMap(s => [-1, 1].map(z => X(.45, .45, .3, s * .9, .45, z, '#22262c', 12))), C(.08, .08, .6, 0, 1, -1.8, '#ffcf4a', 6), B(.9, .5, .1, 0, 1.5, -1.8, '#ffcf4a')]), mat); m.castShadow = true; world.scene.add(m); return { m, d: R.total * (i + .3) / 5, off: (i % 2 ? 1 : -1) * (W + 3.4), v: 2 + i * .8 }; });
  let t = 0, was = null; return { update(st, dt) { t += dt; const cur = Math.floor((st.dist - (R.off || 0)) / SEG); if (cur !== was) { was = cur; for (const s in segs) { const on = s - cur >= -1 && s - cur <= (low ? 1 : 2); for (const im of segs[s]) im.visible = on; } } mv.forEach((q, i) => { q.d = (q.d + q.v * dt) % R.total; const p = spot(R, q.d, q.off); q.m.position.set(p.x, p.y + Math.abs(Math.sin(t * 9 + i)) * .08, p.z); q.m.rotation.y = -p.h + Math.PI; }); } };
}
