// Bausteine für kleine Szenen am Straßenrand (Ereignisse, Dorf, Safari, Spielzeugwelt): eingefärbte Grundkörper, Figuren, Platzierung.
import * as THREE from 'three';
import { colored, merge } from './world.js';

export { merge };
export const B = (w, h, d, x, y, z, c, ry = 0) => colored(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0).rotateY(ry).translate(x, y, z), c);
export const S = (r, x, y, z, c, sx = 1, sy = 1, sz = 1, n = 12) => colored(new THREE.SphereGeometry(r, n, Math.round(n * .7)).scale(sx, sy, sz).translate(x, y, z), c);
export const C = (a, b, h, x, y, z, c, n = 12) => colored(new THREE.CylinderGeometry(a, b, h, n).translate(x, y + h / 2, z), c);
export const K = (r, h, x, y, z, c, n = 10, ry = 0) => colored(new THREE.ConeGeometry(r, h, n).rotateY(ry).translate(x, y + h / 2, z), c);
export const L = (a, b, len, x, y, z, c, n = 12) => colored(new THREE.CylinderGeometry(a, b, len, n).rotateX(Math.PI / 2).translate(x, y, z), c); // liegend, längs z
export const X = (a, b, len, x, y, z, c, n = 12) => colored(new THREE.CylinderGeometry(a, b, len, n).rotateZ(Math.PI / 2).translate(x, y, z), c); // liegend, quer
export const T = (r, t, x, y, z, c, arc = 6.2832, rx = 0) => colored(new THREE.TorusGeometry(r, t, 8, 24, arc).rotateX(rx).translate(x, y, z), c);
export const prism = (w, h, d, x, y, z, c) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); return colored(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(x, y, z - d / 2), c); }; // Satteldach, First längs z
// Figur, etwa 1,75 m, schaut nach −z; arms: 0 hängend, 1 hoch
export function person(o = {}) {
  const { c = '#3fa7f5', p = '#2c3440', skin = '#e3b18c', hair = '#4a3020', arms = 0, dress, hat } = o, a = [];
  if (dress) a.push(K(.42, 1.1, 0, .05, 0, c, 10)); else a.push(B(.15, .8, .17, -.1, 0, 0, p), B(.15, .8, .17, .1, 0, 0, p));
  a.push(B(.42, .6, .24, 0, .78, 0, c), S(.17, 0, 1.58, 0, skin), S(.18, 0, 1.63, .03, hair, 1, .9, 1));
  for (const s of [-1, 1]) a.push(arms ? B(.11, .62, .12, s * .3, 1.28, 0, c) : B(.11, .6, .12, s * .28, .76, 0, c));
  if (hat) a.push(C(.17, .19, .3, 0, 1.7, 0, hat)); return merge(a);
}
let MAT; export const vc = world => world.vcMat || (MAT ||= new THREE.MeshLambertMaterial({ vertexColors: true }));
export function mesh(world, geo, shadow = true) { const m = new THREE.Mesh(Array.isArray(geo) ? merge(geo) : geo, vc(world)); m.castShadow = shadow; m.receiveShadow = shadow; return m; }
export const wrap = (R, d) => R.loop ? ((d % R.total) + R.total) % R.total : Math.max(0, Math.min(R.total, d));
// Punkt neben der Strecke; road = auf Fahrbahnhöhe statt auf dem Gelände
export function spot(R, d, lat, road) { d = wrap(R, d); const h = R.headAt(d), x = R.xAt(d) + Math.cos(h) * lat, z = R.zAt(d) + Math.sin(h) * lat; return { x, y: road ? R.eleAt(d) + .1 : R.heightAt(x, z), z, h }; }
// Seite mit trockenem, einigermaßen ebenem Platz (Radius r) suchen; null = nichts frei
export function freeSide(R, d, off, r = 6) {
  if (R.tunnelAt(wrap(R, d), 40) || R.townAt(wrap(R, d))) return null;
  for (const s of Math.random() < .5 ? [1, -1] : [-1, 1]) { const p = spot(R, d, s * off), e = R.eleAt(wrap(R, d)); let ok = Math.abs(p.y - e) < 4.5; const ys = []; for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const y = R.heightAt(p.x + a, p.z + b); ys.push(y); if (R.water != null && y < R.water + .6) ok = false; } if (Math.max(...ys) - Math.min(...ys) > r * .75) ok = false; const n = R.nearest(p.x, p.z); if (n && n.dist < Math.abs(off) * .75) ok = false; if (ok) return s; }
  return null;
}
export const free = (root, scene, keep) => { scene.remove(root); root.traverse(o => { o.geometry?.dispose?.(); if (o.material && o.material !== keep) { o.material.map?.dispose?.(); o.material.dispose?.(); } }); };
