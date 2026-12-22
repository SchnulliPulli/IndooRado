// Modellierte Figuren für den Straßenrand: Menschen und Tiere aus runden, verjüngten Formen statt Klötzen.
// Alles sind eingefärbte Grundkörper (world.js: colored), die der Aufrufer zu einem Netz zusammenfasst.
import * as THREE from 'three';
import { colored } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion();
export const ball = (r, x, y, z, c, sx = 1, sy = 1, sz = 1, n = 12) => colored(new THREE.SphereGeometry(r, n, Math.max(5, Math.round(n * .7))).scale(sx, sy, sz).translate(x, y, z), c);
// Glied von a nach b, am Anfang r1, am Ende r2 dick, mit runder Kappe am Ende
export function limb(a, b, r1, r2, c, n = 8, cap = true) {
  const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), g = new THREE.CylinderGeometry(r2, r1, l, n, 1, true).translate(0, l / 2, 0).applyQuaternion(Q.setFromUnitVectors(UP, d.normalize())).translate(...a), o = [colored(g, c)]; if (cap) o.push(ball(r2 * 1.02, ...b, c, 1, 1, 1, Math.max(6, n - 1))); return o;
}
const dark = (c, k = .7) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();

// Mensch, etwa 1,78 m, Füße auf y = 0, schaut nach −z (dir 1: nach +z). arms: down | up | wave | front; sit: sitzend (Knie angewinkelt)
export function human({ shirt = '#3fa7f5', pants = '#2c3440', skin = '#e3b18c', hair = '#4a3020', shoes = '#24262b', arms = 'down', sit = false, dress = false, x = 0, y = 0, z = 0, dir = -1, bald = false } = {}) {
  const P = [], hy = sit ? .5 : .9, add = (...g) => P.push(...g.flat());
  for (const s of [-1, 1]) {
    if (dress && !sit) add(limb([s * .08, .5, 0], [s * .08, .09, .01], .05, .04, skin, 7, false));
    else if (sit) add(limb([s * .1, .5, -.02], [s * .11, .48, -.42], .085, .065, pants), limb([s * .11, .48, -.42], [s * .11, .08, -.4], .065, .05, pants, 8, false));
    else add(limb([s * .095, .88, 0], [s * .1, .48, -.015], .088, .066, pants), limb([s * .1, .48, -.015], [s * .1, .07, .015], .064, .048, pants, 8, false));
    const fz = sit ? -.46 : -.045; add(ball(.062, s * .1, .05, fz, shoes, .85, .75, 1.85, 9));
  }
  if (dress && !sit) add(colored(new THREE.CylinderGeometry(.16, .36, .72, 12, 1, true).scale(1, 1, .85).translate(0, .72, 0), shirt)); else add(ball(.162, 0, hy + .02, 0, pants, 1.02, .72, .74, 10));
  add(colored(new THREE.CylinderGeometry(.205, .155, .44, 12, 1, true).scale(1, 1, .66).translate(0, hy + .27, 0), shirt), ball(.21, 0, hy + .48, 0, shirt, 1, .42, .66, 10), limb([0, hy + .5, 0], [0, hy + .66, -.01], .06, .05, skin, 8, false));
  for (const s of [-1, 1]) {
    const S0 = [s * .215, hy + .48, 0], [E0, H0] = arms === 'up' ? [[s * .31, hy + .72, -.02], [s * .27, hy + 1, -.04]] : arms === 'wave' && s > 0 ? [[s * .4, hy + .56, -.03], [s * .43, hy + .84, -.06]] : arms === 'front' ? [[s * .235, hy + .34, -.2], [s * .17, hy + .42, -.45]] : sit ? [[s * .25, hy + .25, -.05], [s * .15, hy + .08, -.26]] : [[s * .265, hy + .23, .015], [s * .27, hy - .01, -.05]];
    add(ball(.066, ...S0, shirt, 1, 1, 1, 9), limb(S0, E0, .058, .046, shirt), limb(E0, H0, .04, .032, skin, 7, false), ball(.042, ...H0, skin, .85, 1.15, 1, 8));
  }
  // Kopf: Schädel, Kinn, Nase, Ohren, Augen, Haare
  const ky = hy + .78; add(ball(.118, 0, ky, 0, skin, .9, 1.12, 1, 12), ball(.075, 0, ky - .07, -.03, skin, .95, .8, .95, 10), ball(.018, 0, ky - .015, -.122, skin, .8, 1.2, 1, 6));
  for (const s of [-1, 1]) add(ball(.024, s * .106, ky - .01, .005, skin, .5, 1, .8, 6), ball(.013, s * .04, ky + .018, -.108, '#1a1512', 1, 1.15, .6, 6));
  if (!bald) add(colored(new THREE.SphereGeometry(.13, 14, 8, 0, Math.PI * 2, 0, 1.62).rotateX(.42).scale(.93, 1.08, 1.02).translate(0, ky + .012, .012), hair)); if (dress && !bald) add(ball(.1, 0, ky - .09, .075, hair, .95, 1.5, .5, 10));
  if (dir > 0) for (const g of P) g.rotateY(Math.PI); if (x || y || z) for (const g of P) g.translate(x, y, z); return P;
}

const eye = (s, x, y, z, r) => [ball(r, s * x, y, z, '#17120f', .8, 1, 1, 8), ball(r * .36, s * x * 1.04, y + r * .42, z - r * .72, '#ffffff', 1, 1, 1, 5)];
const inBody = L => (L.forEach(g => { g.body = true; }), L);
// Rumpf aus einem Guss: Brust und Hinterteil rund, Taille leicht eingezogen, Bauch in der zweiten Farbe
function trunk(c, c2, w, b, l) {
  const g = new THREE.LatheGeometry([[.001, -.5], [.2, -.485], [.35, -.43], [.455, -.33], [.5, -.2], [.485, -.02], [.465, .1], [.485, .25], [.46, .35], [.36, .44], [.2, .487], [.001, .5]].map(([r, z]) => new THREE.Vector2(r, z)), 18).rotateX(Math.PI / 2).scale(w, b, l), q = colored(g, c), n = q.attributes.normal, a = q.attributes.color, B2 = new THREE.Color(c2);
  for (let i = 0; i < n.count; i++) if (n.getY(i) < -.42) a.setXYZ(i, B2.r, B2.g, B2.b); return q;
}
// Vierbeiner. Maße wie im Bauplan (worldsafari.js): h Beinlänge, l Rumpflänge, w Breite, b Höhe des Rumpfs, n Hals, hs Kopf, sn Schnauze, t Schwanz
export function quad(o) {
  const { c, c2 = c, h = .7, l = 1.3, w = .5, b = .5, n = .4, hs = .24, sn = .2, t = .4, lc = c } = o, y = h + b / 2, hy = y + b * .3 + n * .8, hz = -l / 2 - n * .5, hc = o.hc || c, sc = o.sc || c2, body = [], head = [], hoof = h >= .7 && !o.paw, foot = hoof ? '#2b2420' : dark(lc, .8);
  body.push(trunk(c, c2, w, b, l).translate(0, y, 0));
  body.push(...limb([0, y + b * .12, -l * .34], [0, hy - hs * .12, hz + hs * .35], w * .3, Math.max(hs * .62, w * .16), c, 12));
  for (const s of [-1, 1]) for (const f of [-1, 1]) { // Bein mit Schulter bzw. Oberschenkel, Knie und Pfote oder Huf
    const x = s * w * .29, z = f * l * .33, kz = z + (f > 0 ? .05 : -.02) * (h + .4), top = y - b * .08, kn = h * .52, th = Math.max(w * .17, .05);
    body.push(...limb([x, top, z], [x, kn, kz], th * (f > 0 ? 1.25 : 1.05), th * .62, h > .3 ? c : lc, 9), ...limb([x, kn, kz], [x, .06, z + .01], th * .58, th * .46, lc, 8, false));
    body.push(hoof ? colored(new THREE.CylinderGeometry(th * .52, th * .68, .1, 9).translate(x, .05, z), foot) : ball(th * .72, x, th * .42, z - th * .35, foot, 1, .62, 1.35, 9));
  }
  if (t) { // Schwanz: hängt in weichem Bogen, buschig (bush) in der Mitte dicker
    const N = 6, tc = o.tc || c, r0 = Math.min(.1, .045 + t * .045), bu = o.bush || 0, at = u => { const f = Math.min(1, Math.max(0, (y + b * .2 - .14) / (t * .9))); return [0, y + b * .2 - t * .9 * f * Math.pow(u, 1.25) + (t > .6 ? t * .3 * Math.max(0, u - .7) * f : 0), l * .46 + t * .72 * Math.sin(u * 1.45)]; }, rd = u => r0 * (1 - u * .35 + bu * 1.7 * Math.sin(Math.min(1, u * 1.08) * 3.0));
    for (let i = 0; i < N; i++) body.push(...limb(at(i / N), at((i + 1) / N), rd(i / N), rd((i + 1) / N), i > N - 3 && o.tip ? o.tip : tc, 9)); if (o.tuft) body.push(ball(r0 * 1.7, ...at(1), o.tuft, 1, 1.5, 1.1, 8));
  } else body.push(ball(.11, 0, y + .1, l / 2, o.tc || c2));
  const mz = hz - hs - sn * .3, mr = hs * .55, tip = mz - mr * (1 + sn) * .93;
  head.push(ball(hs, 0, hy, hz, hc, .94, .94, 1.06, 16), ...limb([0, hy - hs * .04, hz - hs * .45], [0, hy - hs * .18, mz], hs * .74, mr * .92, hc, 12, false), ball(mr, 0, hy - hs * .2, mz, sc, .96, .82, 1 + sn, 12), ball(mr * .34, 0, hy - hs * .05, tip, '#1c1614', 1.15, .8, .8, 8));
  for (const s of [-1, 1]) {
    head.push(...eye(s, hs * .6, hy + hs * .25, hz - hs * .7, .035 + hs * .1), ball(hs * .3, s * hs * .5, hy - hs * .12, hz - hs * .62, hc, 1, .9, 1, 8));
    if (o.ear === 'long') head.push(ball(.09, s * hs * .5, hy + hs * 1.7, hz + .02, c, .8, 2.6, .6), ball(.07, s * hs * .5, hy + hs * 1.7, hz - .025, '#e8b8a8', .7, 2.6, .4));
    else if (o.ear === 'round') head.push(ball(hs * .42, s * hs * .8, hy + hs * .75, hz, o.ec || c, 1, 1, .5), ball(hs * .27, s * hs * .8, hy + hs * .74, hz - hs * .13, dark(c, .62), 1, 1, .4, 8));
    else if (o.ear !== 'none') for (const [k, cc, dz] of [[1, o.ec || c, 0], [.62, '#d9a890', -.035]]) head.push(colored(new THREE.ConeGeometry(hs * .34 * k, hs * .95 * k, 7).scale(1, 1, .55).rotateZ(-s * .28).rotateX(-.12).translate(s * hs * .58, hy + hs * (.98 - (1 - k) * .3), hz + dz), cc));
  }
  for (const g of o.x ? o.x(y, hy, hz) : []) { g.computeBoundingBox(); const q = g.boundingBox.getCenter(V(0, 0, 0)); (!g.body && q.z < hz + hs * 1.2 && q.y > hy - hs * .9 ? head : body).push(g); }
  return { body, head, pivot: [0, hy, hz] };
}
export const horn = (c, k = .5) => (y, hy, hz) => [-1, 1].flatMap(s => { const a = [s * .09, hy + .15, hz], m = [s * (.12 + k * .22), hy + .15 + k * .5, hz + k * .12], e = [s * (.14 + k * .26), hy + .15 + k * 1.05, hz - k * .1]; return [...limb(a, m, .032, .024, c, 6), ...limb(m, e, .023, .009, c, 6), ...limb([(a[0] + m[0]) / 2, (a[1] + m[1]) / 2, hz + k * .06], [s * (.1 + k * .16), hy + .15 + k * .55, hz - k * .28], .02, .008, c, 5), ...limb(m, [s * (.12 + k * .52), hy + .15 + k * .85, hz + k * .1], .018, .008, c, 5)]; });
export const stripes = (c, n = 6, w = .52, b = .5) => y => inBody(Array.from({ length: n }, (_, i) => colored(new THREE.TorusGeometry(.5, .028, 5, 18, 4.2).rotateZ(-.52).scale(w * 1.02, b * 1.03 * (i % 2 ? .98 : 1), 1).translate(0, y + b * .01, -.5 + i / (n - 1)), c)));
export const spots = (c, w = .5) => y => inBody(Array.from({ length: 26 }, (_, i) => { const a = (i % 2 ? 1 : -1) * (.45 + (i * 7 % 5) * .24); return ball(.05 + (i % 3) * .012, Math.sin(a) * w * .5, y + Math.cos(a) * w * .47, -.46 + i / 25 * .92, c, .8, .7, 1.2, 6); }));
// Vogel: Rumpf, Hals, Kopf mit zweiteiligem Schnabel, gefaltete Flügel in Lagen, Schwanzfächer, Füße mit Zehen
export function bird(o) {
  const { c, c2 = c, h = .5, s = .3, n = .25, bk = '#ffb13b' } = o, wc = o.wc || c, hc = o.hc || c, lc = o.lc || bk, hy = h + s * 2.1 + n, hz = -s * 1.05, body = [], head = [];
  body.push(ball(s, 0, h + s, 0, c, .85, .9, 1.35, 16), ball(s * .84, 0, h + s * .84, -s * .22, c2, .84, .88, 1.15, 14), ...limb([0, h + s * 1.25, -s * .7], [0, hy - s * .1, hz + s * .08], s * .5, s * .33, o.nc || c, 12));
  for (const q of [-1, 1]) { [[1, .1, 1], [.82, .3, .82], [.62, .5, .66]].forEach(([k, dz, d], i) => body.push(ball(s * .72, q * s * (.8 + i * .035), h + s * (1.16 - i * .1), s * dz, dark(wc, d), .2, .68 * k, 1.45 * k, 10)));
    body.push(...limb([q * s * .35, h + s * .3, 0], [q * s * .35, .03, 0], s * .12, .022, lc, 6, false), ...[-.6, 0, .6].map(a => limb([q * s * .35, .025, 0], [q * s * .35 + Math.sin(a) * s * .38, .018, -Math.cos(a) * s * .42], .02, .012, lc, 5, false)[0])); }
  for (const a of [-.35, 0, .35]) body.push(ball(s * .4, Math.sin(a) * s * .5, h + s * 1.02, s * 1.45, dark(wc, a ? .8 : .95), .42, .14, 1.35, 8));
  head.push(ball(s * .52, 0, hy, hz, hc, .92, .95, 1, 14), colored(new THREE.ConeGeometry(s * .2, s * .9, 9).scale(1, 1, .8).rotateX(-Math.PI / 2).translate(0, hy - s * .03, hz - s * .8), bk), colored(new THREE.ConeGeometry(s * .15, s * .62, 8).scale(1, 1, .55).rotateX(-Math.PI / 2 - .12).translate(0, hy - s * .16, hz - s * .68), dark(bk, .72)));
  for (const q of [-1, 1]) head.push(...eye(q, s * .4, hy + s * .13, hz - s * .3, s * .1));
  for (const g of o.x ? o.x(h, s, n) : []) { g.computeBoundingBox(); const q = g.boundingBox.getCenter(V(0, 0, 0)); (q.z < hz + s * .4 && q.y > hy - s * .7 ? head : body).push(g); }
  return { body, head, pivot: [0, hy, hz] };
}
// Fell/Gefieder: Unterseiten etwas dunkler, feine Farbschwankung
export function fur(g) {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color; for (let i = 0; i < c.count; i++) { const s = Math.sin(p.getX(i) * 91.7 + p.getY(i) * 47.3 + p.getZ(i) * 63.1) * 43758.5, k = (.84 + .18 * (n.getY(i) * .5 + .5)) * (.97 + (s - Math.floor(s)) * .06); c.setXYZ(i, Math.min(1, c.getX(i) * k), Math.min(1, c.getY(i) * k), Math.min(1, c.getZ(i) * k)); } return g;
}
