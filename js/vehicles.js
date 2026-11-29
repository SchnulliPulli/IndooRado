// Fahrzeugmodelle für Verkehr, Gegenverkehr und parkende Autos: Limousine, Kleinwagen, SUV, Transporter und Sattelzug.
// Jedes Modell besteht aus zwei Geometrien mit Vertex-Farben: „body“ (weiß, wird je Fahrzeug eingefärbt) und „parts“
// (Scheiben, Lichter, Räder, Stoßstangen, Kennzeichen … in festen Farben). Vorne ist −z, Boden bei y = 0.
import * as THREE from 'three';

const cache = new Map();
function col(g, c) {
  g = g.index ? g.toNonIndexed() : g;
  const n = g.attributes.position.count, a = new Float32Array(n * 3), cc = new THREE.Color(c);
  for (let i = 0; i < n; i++) a.set([cc.r, cc.g, cc.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
function mg(gs) {
  let n = 0; for (const g of gs) n += g.attributes.position.count;
  const p = new Float32Array(n * 3), no = new Float32Array(n * 3), c = new Float32Array(n * 3); let o = 0;
  for (const g of gs) { p.set(g.attributes.position.array, o * 3); no.set(g.attributes.normal.array, o * 3); c.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(p, 3)); m.setAttribute('normal', new THREE.BufferAttribute(no, 3)); m.setAttribute('color', new THREE.BufferAttribute(c, 3)); return m;
}
const B = (w, h, l, x, y, z, c, rx = 0) => col(new THREE.BoxGeometry(w, h, l).rotateX(rx).translate(x, y, z), c);
const GLASS = '#1c2a36', DARK = '#25282d', BLACK = '#121314', CHROME = '#c9ced3', HEAD = '#f4f1e2', TAIL = '#c8141e', AMBER = '#f39a1e', PLATE = '#f2f2ee';

function wheel(parts, x, y, z, r, w) {
  parts.push(col(new THREE.CylinderGeometry(r, r, w, 18).rotateZ(Math.PI / 2).translate(x, y, z), BLACK));
  parts.push(col(new THREE.CylinderGeometry(r * .62, r * .62, w + .02, 12).rotateZ(Math.PI / 2).translate(x, y, z), '#9aa0a6'));
  parts.push(col(new THREE.CylinderGeometry(r * .2, r * .2, w + .04, 8).rotateZ(Math.PI / 2).translate(x, y, z), '#5a5f65'));
}

// Pkw: kind = sedan | hatch | suv | van
function car(kind) {
  const D = { sedan: { L: 4.5, W: 1.8, H: .62, cab: 2.2, ch: .56, cz: .15, wr: .33 }, hatch: { L: 3.9, W: 1.74, H: .64, cab: 2.0, ch: .6, cz: .45, wr: .31 }, suv: { L: 4.7, W: 1.9, H: .82, cab: 2.7, ch: .66, cz: .35, wr: .38 }, van: { L: 5.2, W: 1.95, H: 1.0, cab: 3.9, ch: .95, cz: .55, wr: .36 } }[kind];
  const { L, W, H, cab, ch, cz, wr } = D, y0 = wr + .08, top = y0 + H, hl = L / 2, body = [], parts = [];
  // Karosserie: Unterteil, Motorhaube leicht schräg, Kabine, Heck
  body.push(B(W, H, L, 0, y0 + H / 2, 0, '#fff'));
  body.push(B(W - .06, .12, hl - cab / 2 + cz - .1, 0, top + .02, -(hl + (cab / 2 - cz)) / 2 - .05, '#fff', .06)); // Haube
  body.push(B(W - .14, ch, cab, 0, top + ch / 2, cz, '#fff'));
  body.push(B(W - .2, .05, cab - .3, 0, top + ch + .02, cz, '#fff')); // Dach
  // Scheiben: seitlich etwas breiter als die Kabine, vorn und hinten schräg
  parts.push(B(W - .1, ch * .72, cab - .35, 0, top + ch * .52, cz, GLASS));
  const fz = cz - cab / 2, rz = cz + cab / 2;
  parts.push(B(W - .2, ch * .95, .06, 0, top + ch * .48, fz - .05, GLASS, kind === 'van' ? .25 : .55)); // Frontscheibe, oben nach hinten geneigt
  parts.push(B(W - .2, ch * .85, .06, 0, top + ch * .46, rz + .03, GLASS, kind === 'van' || kind === 'hatch' ? -.15 : -.5));
  // Säule zwischen den Seitenfenstern, Türfugen, Griffe
  for (const s of [-1, 1]) {
    parts.push(B(.02, ch * .74, .1, s * (W / 2 - .04), top + ch * .52, cz - (kind === 'van' ? .6 : .1), DARK));
    for (const dz of kind === 'hatch' ? [-.05] : [-.55, .55]) { parts.push(B(.012, H * .85, .02, s * (W / 2 + .003), y0 + H * .5, dz, DARK)); parts.push(B(.03, .04, .18, s * (W / 2 + .01), y0 + H * .78, dz - .3, CHROME)); }
    parts.push(B(.1, .1, .2, s * (W / 2 + .05), top + .12, fz + .25, DARK)); // Spiegel
    parts.push(B(.04, .08, .5, s * (W / 2 + .005), y0 + .08, 0, DARK)); // Schweller
    for (const z of [-(hl - .85), hl - .85]) parts.push(B(.06, .3, .95, s * (W / 2 - .01), y0 + .05, z, BLACK)); // Radläufe
  }
  // Front: Stoßstange, Grill, Scheinwerfer, Kennzeichen; Heck: Stoßstange, Rückleuchten, Kennzeichen
  parts.push(B(W + .04, .22, .22, 0, y0 + .02, -hl - .02, DARK), B(W + .04, .22, .22, 0, y0 + .02, hl + .02, DARK));
  parts.push(B(W * .5, .2, .04, 0, y0 + H * .55, -hl - .01, BLACK));
  parts.push(B(.52, .06, .02, 0, y0 + .22, -hl - .14, PLATE), B(.52, .12, .02, 0, y0 + .26, hl + .14, PLATE));
  for (const s of [-1, 1]) {
    parts.push(B(.36, .13, .04, s * (W / 2 - .26), y0 + H * .62, -hl - .01, HEAD));
    parts.push(B(.08, .06, .04, s * (W / 2 - .06), y0 + H * .62, -hl - .01, AMBER));
    parts.push(B(.34, .14, .04, s * (W / 2 - .24), y0 + H * .66, hl + .01, TAIL));
  }
  if (kind === 'suv') for (const s of [-1, 1]) parts.push(B(.05, .05, cab - .4, s * (W / 2 - .2), top + ch + .08, cz, '#30343a')); // Dachreling
  for (const z of [-(hl - .85), hl - .85]) for (const s of [-1, 1]) wheel(parts, s * (W / 2 - .12), wr, z, wr, .24);
  return { body: mg(body), parts: mg(parts), len: L };
}

// Sattelzug: Zugmaschine (eingefärbt) und Auflieger (hell, mit Rippen), viele Räder, Lampen, Spiegel, Tanks, Schmutzfänger
function truck() {
  const body = [], parts = [], W = 2.5;
  body.push(B(W, 2.5, 2.3, 0, 2.05, -5.0, '#fff'), B(W - .1, .5, 1.2, 0, 3.5, -4.7, '#fff'), B(W, .5, 1.4, 0, .95, -5.3, '#fff'));
  parts.push(B(W - .2, 1.0, .06, 0, 2.6, -6.17, GLASS), B(.06, .8, 1.2, -W / 2 - .01, 2.7, -5.0, GLASS), B(.06, .8, 1.2, W / 2 + .01, 2.7, -5.0, GLASS));
  parts.push(B(W - .5, .9, .05, 0, 1.45, -6.17, BLACK)); // Grill
  for (let k = 0; k < 4; k++) parts.push(B(W - .6, .04, .06, 0, 1.15 + k * .2, -6.19, CHROME));
  parts.push(B(W + .05, .35, .3, 0, .8, -6.15, DARK)); // Stoßstange
  for (const s of [-1, 1]) {
    parts.push(B(.36, .16, .05, s * (W / 2 - .3), .95, -6.31, HEAD), B(.12, .1, .05, s * (W / 2 - .05), 1.05, -6.31, AMBER));
    parts.push(B(.06, .55, .22, s * (W / 2 + .3), 2.8, -5.8, DARK), B(.3, .05, .05, s * (W / 2 + .15), 2.95, -5.8, DARK)); // Spiegel
    parts.push(col(new THREE.CylinderGeometry(.32, .32, 1.2, 14).rotateX(Math.PI / 2).translate(s * (W / 2 - .2), .75, -3.5), CHROME)); // Tank
    parts.push(B(.06, .6, .02, s * (W / 2 - .25), .45, 4.9, BLACK)); // Schmutzfänger
    for (let z = -2.4; z <= 4.4; z += 1.7) parts.push(B(.04, .1, .1, s * (W / 2 + .03), .95, z, AMBER)); // Seitenmarkierung
    parts.push(B(.3, .18, .05, s * (W / 2 - .3), .8, 5.06, TAIL));
  }
  parts.push(B(W, .35, 2.4, 0, .9, -3.2, DARK)); // Rahmen hinter dem Fahrerhaus
  parts.push(B(W, 3.0, 8.8, 0, 2.55, .65, '#eef0f2')); // Auflieger
  for (let z = -3.6; z <= 4.9; z += .85) for (const s of [-1, 1]) parts.push(B(.04, 2.9, .07, s * (W / 2 + .02), 2.55, z, '#c9cdd2'));
  parts.push(B(W - .1, 2.8, .04, 0, 2.55, 5.07, '#dde0e4'), B(.03, 2.7, .05, 0, 2.55, 5.1, '#9aa0a6'));
  parts.push(B(W - .2, .12, .1, 0, .55, 5.05, '#9aa0a6')); // Unterfahrschutz
  parts.push(B(W, .3, 8.8, 0, .95, .65, DARK));
  for (const z of [-5.4, -2.0, 2.6, 3.7, 4.6]) for (const s of [-1, 1]) wheel(parts, s * (W / 2 - .2), .5, z, .5, .36);
  return { body: mg(body), parts: mg(parts), len: 11.5 };
}

export const CAR_KINDS = ['sedan', 'sedan', 'hatch', 'hatch', 'suv', 'van'];
export function vehicleGeos(kind = 'sedan') {
  if (!cache.has(kind)) cache.set(kind, kind === 'truck' ? truck() : car(kind));
  return cache.get(kind);
}
