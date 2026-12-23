// Ortsbild passend zur Strecke und witzige Szenen am Wegesrand.
// Historische Welten bekommen eigene Häuser statt moderner Kästen: Rom (Domus, Insulae, Tabernae, Säulenhalle),
// Ägypten (Lehmziegelhäuser mit Dachterrasse, Taubentürme, Dattelpalmen), Dschungel (Pfahlhütten mit Palmdach,
// Einbäume, Feuerstelle), Piraten (bunte Holzhäuser mit Veranda, Hütten). Dazu je Landschaft ein paar versteckte,
// witzige Szenen (Schneemann mit Helm, winkender Yeti, Kuh auf der Bank, Ufo, joggende Mumie, Wikinger im Badezuber …).
// Gebaut wird auf allen Grafikstufen, nur aus einfachen, zusammengefassten Formen. Vorne ist lokal +z (zur Straße).
import { human } from './figures.js';
import * as THREE from 'three';
import { settle } from './worldground.js';
import { animalGeo } from './worldplus.js';

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function buildStyle(w, R, H) {
  const th = R.theme, key = R.themeKey || '', r = rng(4711 + Math.round(R.total)), upd = [], { colored, merge, labelTex } = H, vc = w.vcMat, scene = w.scene;
  const W = R.roadW || 3.3, EDGE = W + (W < 3 ? .6 : 1.7);
  const at = (d, off) => { const h = R.headAt(d), x = R.xAt(d) + Math.cos(h) * off, z = R.zAt(d) + Math.sin(h) * off; return V3(x, R.heightAt(x, z), z); };
  const free = (x, z, m) => { const n = R.nearest(x, z); return !n || n.dist > m; };
  const wet = p => R.water != null && !th.underwater && p.y < R.water + .6; // unter Wasser (Tiefsee) ist alles „nass“
  const B = (w_, h, d, x, y, z, c) => colored(new THREE.BoxGeometry(w_, h, d).translate(x, y, z), c);
  const Cy = (rt, rb, h, x, y, z, c, seg = 10) => colored(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), c);
  const Sp = (rad, x, y, z, c, sx = 1, sy = 1, sz = 1) => colored(new THREE.SphereGeometry(rad, 10, 8).scale(sx, sy, sz).translate(x, y, z), c);
  const Cone = (rad, h, x, y, z, c, seg = 10) => colored(new THREE.ConeGeometry(rad, h, seg).translate(x, y, z), c);
  // Gruppe an der Strecke, Vorderseite (+z) zur Straße
  // Wandernde Figur o in der Gruppe g folgt dem Gelände (tilt: neigt sich entlang ihrer x-Achse)
  const walk = (g, o, dy = 0, tilt) => { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y), H = (x, z) => R.heightAt(g.position.x + x * c + z * s, g.position.z - x * s + z * c), { x, z } = o.position; o.position.y = H(x, z) - g.position.y + dy; if (tilt) o.rotation.z = Math.atan2(H(x + 1.2, z) - H(x - 1.2, z), 2.4); };
  const place = (d, off, parts, { face = true, extra } = {}) => {
    const p = at(d, off), g = new THREE.Group(); g.position.copy(p); g.rotation.y = -R.headAt(d) + (face ? (off > 0 ? -Math.PI / 2 : Math.PI / 2) : 0); // lokal +z zeigt zur Straße
    if (parts?.length) { const m = new THREE.Mesh(merge(parts), vc); m.castShadow = m.receiveShadow = true; g.add(m); settle(R, g, m.geometry); }
    extra?.(g); scene.add(g); return g;
  };
  // Figur (Mensch): Beine, Körper, Kopf, Arme; Haltung „stand“ oder „sit“
  const person = ({ shirt = '#c8102e', pants = '#2b3a55', skin = '#e0ac85', hat, x = 0, y = 0, z = 0, sit = false, arms = 'down' } = {}) => {
    const hy = sit ? .5 : .9, P = human({ shirt, pants, skin, sit, arms, x, y, z, dir: 1, bald: !!hat, hair: ['#4a3020', '#1f1a17', '#8a5a2e', '#c9a25a', '#7a7a7c'][(shirt.charCodeAt(3) + pants.charCodeAt(2)) % 5] });
    if (hat) P.push(...hat(x, y + hy + .9, z));
    return P;
  };
  const sign = (text, wd = 3, ht = 1, bg = '#f4efe2', fg = '#2a2420') => { const clear = /rgba\(0, ?0, ?0, ?0\)/.test(bg), m = new THREE.Mesh(new THREE.PlaneGeometry(wd, ht), new THREE.MeshLambertMaterial({ map: labelTex(text, { w: 512, h: Math.round(512 * ht / wd), size: Math.min(64, Math.round(512 * ht / wd * .5)), bg, fg }), side: THREE.DoubleSide, transparent: clear, depthWrite: !clear })); return m; };
  const signPost = (g, text, x, z, wd = 3, ht = 1, y = 1.8, bg, fg) => { const s = sign(text, wd, ht, bg, fg); s.position.set(x, y, z + .06); g.add(s); g.add(new THREE.Mesh(merge([B(.12, y, .12, x - wd * .4, y / 2, z, '#6b4a2e'), B(.12, y, .12, x + wd * .4, y / 2, z, '#6b4a2e')]), vc)); };
  const spots = (n, minOff, maxOff, pad = 12) => { const out = []; for (let i = 0; i < n * 3 && out.length < n; i++) { const d = r() * R.total, s = r() < .5 ? -1 : 1, off = s * (EDGE + minOff + r() * (maxOff - minOff)), p = at(d, off); if (!free(p.x, p.z, EDGE + pad) || wet(p) || R.tunnelAt(d, 30)) continue; out.push([d, off]); } return out; };
  const geo = {}; const G = k => geo[k] ||= animalGeo(k, colored, merge);

  /* ================= Historische Häuser ================= */
  const townLoop = (fn, step = 16, minOff = 9) => { for (const t of R.towns) for (let d = t.from + 8; d < t.to - 8; d += step + r() * 6) for (const sd of [-1, 1]) { if (r() < .18) continue; const off = sd * (EDGE + minOff + r() * 5), p = at(d, off); if (!free(p.x, p.z, EDGE + minOff - 3) || wet(p)) continue; fn(d, off, t); } };
  const scatter = (fn, every = 1400) => { for (const [d, off] of spots(Math.max(2, Math.round(R.total / every)), 14, 45, 10)) if (!R.towns.some(t => d > t.from - 80 && d < t.to + 80)) fn(d, off); };

  // Hilfen für Dächer: flaches Walmdach (4 Seiten) und Pultdach-Reihen aus Hohlziegeln (Imbrices)
  const hipRoof = (wd, dp, rise, y, c) => colored(new THREE.CylinderGeometry(.01, 1, 1, 4, 1).rotateY(Math.PI / 4).scale(wd * .74, rise, dp * .74).translate(0, y + rise / 2, 0), c);
  const imbrices = (wd, dp, rise, y, c, n = 9) => { const out = [], ang = Math.atan2(rise, dp / 2); for (let k = 0; k < n; k++) { const x = -wd * .42 + k * wd * .84 / (n - 1); for (const s of [-1, 1]) out.push(colored(new THREE.CylinderGeometry(.07, .07, Math.hypot(rise, dp / 2) * .92, 5).rotateX(Math.PI / 2 + s * ang).translate(x, y + rise / 2 + .05, s * dp / 4), c)); } return out; };

  if (th.rome) {
    // Pompeji/Ostia: Domus mit fast fensterloser Straßenfront (unten roter Sockelstreifen, oben heller Putz), hoher Eingang
    // (Fauces) mit Steinpilastern und Doppeltür, links und rechts Läden (Tabernae) mit gemauertem Tresen und eingelassenen
    // Krügen (Thermopolium), flaches Ziegeldach mit Hohlziegel-Reihen und Dachöffnung (Compluvium), teils Obergeschoss mit
    // Holzbalkon (Maenianum). Insulae: Ziegelfassade (Opus latericium) mit Gesimsen, Bogenläden, Fensterreihen, Balkone.
    const plaster = ['#efe6d2', '#e9dcc0', '#f2ead8', '#e3cfa5'], dado = ['#9b3a2a', '#a8442f', '#8a5a2a', '#b5562c'], tile = '#b5562c', tufa = '#d6ccb4', brick = ['#b0583a', '#a24e32', '#b8643f'], wood = '#6b4a2e';
    const domus = () => {
      const c = plaster[r() * plaster.length | 0], wd = 13 + r() * 5, dp = 11 + r() * 4, H = 4.6, P = [];
      P.push(B(wd, H, dp, 0, H / 2, 0, c), B(wd + .06, 1.3, dp + .06, 0, .65, 0, dado[r() * dado.length | 0]), B(wd + .3, .3, dp + .3, 0, .15, 0, tufa));
      for (const x of [-wd / 2, wd / 2]) P.push(B(.5, H, .5, x, H / 2, dp / 2, tufa)); // Eckpfeiler aus Tuff
      // Eingang: hohe, schmale Tür mit Pilastern und Gebälk
      P.push(B(1.6, 3.4, .12, 0, 1.7, dp / 2 + .04, wood), B(.04, 3.2, .14, 0, 1.6, dp / 2 + .06, '#3a2a1a'));
      for (const x of [-1.05, 1.05]) P.push(B(.35, 3.6, .3, x, 1.8, dp / 2 + .1, tufa), B(.5, .25, .4, x, 3.7, dp / 2 + .12, tufa));
      P.push(B(2.6, .35, .4, 0, 3.95, dp / 2 + .12, tufa));
      // Tabernae links und rechts: breite Öffnung, Holzläden halb offen, gemauerter Tresen mit Krügen
      for (const s_ of [-1, 1]) { const x = s_ * (wd * .3); P.push(B(2.8, 2.7, .1, x, 1.35, dp / 2 + .03, '#2a2420'), B(2.8, .25, .3, x, 2.85, dp / 2 + .1, tufa));
        if (r() < .6) { P.push(B(2.4, 1, .6, x, .5, dp / 2 + .4, '#c9b08a'), B(2.42, .1, .62, x, 1.02, dp / 2 + .4, '#e8e0cc')); for (const dx of [-.7, 0, .7]) P.push(Cy(.22, .18, .12, x + dx, 1.08, dp / 2 + .4, '#8a5a3a', 8)); }
        else P.push(B(1.2, 2.5, .08, x - .7, 1.25, dp / 2 + .1, wood)); }
      for (const x of [-wd * .42, wd * .42]) P.push(B(.25, .7, .1, x, 3.6, dp / 2 + .03, '#2a2420')); // kleine, hohe Fensterschlitze
      // Dach mit Compluvium und Hohlziegeln
      const rise = 1.5; P.push(hipRoof(wd + .8, dp + .8, rise, H, tile), ...imbrices(wd + .4, dp + .4, rise * .9, H, '#a04a28', 10), B(wd * .22, .12, dp * .2, 0, H + rise * .82, 0, '#3a2a20'));
      // teils ein Obergeschoss (Cenaculum) zur Straße mit Holzbalkon
      if (r() < .45) { const ow = wd * .45; P.push(B(ow, 2.8, dp * .35, wd * .2, H + 1.4, dp * .3, c), hipRoof(ow + .5, dp * .35 + .5, .9, H + 2.8, tile)); P.push(B(ow, .12, 1.1, wd * .2, H + .1, dp * .3 + dp * .175 + .55, wood)); for (let k = 0; k < 5; k++) P.push(B(.06, .9, .06, wd * .2 - ow / 2 + .2 + k * (ow - .4) / 4, H + .55, dp * .3 + dp * .175 + 1.05, wood)); P.push(B(ow, .06, .06, wd * .2, H + 1, dp * .3 + dp * .175 + 1.05, wood)); for (const x of [-ow * .25, ow * .25]) P.push(B(.6, .9, .08, wd * .2 + x, H + 1.6, dp * .3 + dp * .175 + .03, '#2a2420')); }
      return P; };
    const insula = () => {
      const bc = brick[r() * brick.length | 0], wd = 14 + r() * 4, dp = 11, fl = 3 + (r() * 2 | 0), H = fl * 3.2, P = [B(wd, H, dp, 0, H / 2, 0, bc)];
      for (let f = 1; f <= fl; f++) P.push(B(wd + .12, .18, dp + .12, 0, f * 3.2, 0, '#d9b48a')); // Gesimse aus hellem Ziegel
      for (let y = .6; y < H; y += .55) P.push(B(wd + .02, .03, .02, 0, y, dp / 2 + .005, '#8a3e28')); // Ziegellagen
      // Bogenläden im Erdgeschoss
      const n = Math.max(3, Math.round(wd / 3.6)); for (let k = 0; k < n; k++) { const x = -wd / 2 + (k + .5) * wd / n; P.push(B(2.4, 2.2, .1, x, 1.1, dp / 2 + .03, '#2a2420'), colored(new THREE.CylinderGeometry(1.2, 1.2, .1, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(x, 2.2, dp / 2 + .03), '#2a2420'), colored(new THREE.TorusGeometry(1.32, .14, 4, 12, Math.PI).translate(x, 2.2, dp / 2 + .08), '#c9805a')); if (r() < .4) P.push(Sp(.28, x + .8, .45, dp / 2 + .5, '#b86a3a', 1, 1.6, 1)); }
      // Fensterreihen mit Läden, Holzbalkon auf Ziegelkonsolen im ersten Stock
      for (let f = 1; f < fl; f++) for (let k = 0; k < n; k++) { const x = -wd / 2 + (k + .5) * wd / n; P.push(B(.9, 1.2, .08, x, f * 3.2 + 1.4, dp / 2 + .03, '#2a2420'), B(1.05, .14, .12, x, f * 3.2 + 2.08, dp / 2 + .06, '#d9b48a')); }
      P.push(B(wd * .8, .14, 1.2, 0, 3.4, dp / 2 + .6, wood)); for (let k = 0; k < 6; k++) P.push(B(.25, .35, 1.1, -wd * .38 + k * wd * .76 / 5, 3.2, dp / 2 + .55, '#c9805a')); for (let k = 0; k <= 10; k++) P.push(B(.06, 1, .06, -wd * .4 + k * wd * .08, 3.95, dp / 2 + 1.15, wood)); P.push(B(wd * .8, .07, .08, 0, 4.45, dp / 2 + 1.15, wood));
      P.push(hipRoof(wd + .8, dp + .8, 1.4, H, tile), ...imbrices(wd + .4, dp + .4, 1.25, H, '#a04a28', 11));
      return P; };
    const villa = () => { const P = [...domus().map(g => g.clone())], w2 = 22; // Landgut: Hof mit Säulengang, Mauer, Zypressen
      P.push(B(w2, 1.8, .4, 0, .9, 9, '#e9dcc0'), B(w2, .4, .5, 0, 1.9, 9, tufa)); for (let k = 0; k < 7; k++) P.push(Cy(.17, .2, 2.8, -9 + k * 3, 1.4, -8.6, '#efe9dc', 10)); P.push(B(20, .3, 2.2, 0, 2.95, -9.3, tile));
      for (const x of [-9, -6, 6, 9]) P.push(colored(new THREE.ConeGeometry(.8, 8, 8).translate(x, 4, 11.5), '#2f5a2a'), Cy(.12, .15, .8, x, .4, 11.5, '#5a4030', 6));
      return P; };
    townLoop((d, off, t) => place(d, off, (t.to - t.from > 600 && Math.abs(d - (t.from + t.to) / 2) < (t.to - t.from) * .3 ? r() < .6 : r() < .25) ? insula() : domus()), 19, 10);
    // Brunnen mit Löwenkopf und Trittsteine wie in Pompeji
    for (const t of R.towns) { const d = (t.from + t.to) / 2 + 18; place(d, EDGE + 3, [B(2.4, .9, 1.4, 0, .45, 0, '#cfc6b4'), B(2.2, .08, 1.2, 0, .88, 0, '#4f8fb0'), B(.5, 1.8, .4, 0, 1.3, -.55, '#cfc6b4'), Sp(.18, 0, 1.6, -.32, '#b89a5a')]); }
    scatter((d, off) => place(d, off, villa()), 1500);
  }

  if (th.egypt) {
    // Altägyptische Lehmziegelhäuser: verputzt bzw. weiß gekalkt, flaches Dach mit Brüstung und Dachterrasse, Treppe außen
    // aufs Dach, Windfang (Malqaf), kleine hohe Fenster mit Holzgitter, bemalter Türsturz, vorstehende Palmstamm-Balken,
    // Hofmauer mit bienenkorbförmigen Getreidespeichern, Dattelpalmen.
    const mud = ['#c9a676', '#d4b386', '#bf9a6a', '#dcc09a', '#ece4d2'], blue = '#2f5fa8';
    const house = () => { const c = mud[r() * mud.length | 0], wd = 7 + r() * 4, dp = 6 + r() * 3, fl = r() < .4 ? 2 : 1, H = fl * 3, P = [B(wd, H, dp, 0, H / 2, 0, c)];
      P.push(B(wd + .2, .6, .25, 0, H + .3, dp / 2, c), B(wd + .2, .6, .25, 0, H + .3, -dp / 2, c), B(.25, .6, dp, -wd / 2, H + .3, 0, c), B(.25, .6, dp, wd / 2, H + .3, 0, c)); // Brüstung
      for (let k = 0; k < Math.round(wd / 1.2); k++) P.push(colored(new THREE.CylinderGeometry(.1, .1, .5, 6).rotateX(Math.PI / 2).translate(-wd / 2 + .5 + k * 1.2, H - .25, dp / 2 + .2), '#7a5a3a')); // Balkenköpfe
      P.push(B(1.1, 2.1, .1, -wd * .2, 1.05, dp / 2 + .03, '#3a2c22'), B(1.7, .35, .12, -wd * .2, 2.3, dp / 2 + .05, blue), B(1.7, .1, .13, -wd * .2, 2.12, dp / 2 + .05, '#c8102e')); // Tür mit bemaltem Sturz
      for (const x of [wd * .15, wd * .35]) { P.push(B(.7, .45, .08, x, H - .8, dp / 2 + .03, '#2a2420')); for (let k = 0; k < 3; k++) P.push(B(.04, .45, .1, x - .2 + k * .2, H - .8, dp / 2 + .05, '#7a5a3a')); } // hohe Gitterfenster
      // Außentreppe aufs Dach
      for (let k = 0; k < Math.round(H / .3); k++) P.push(B(1, .3, .35, wd / 2 + .55, .15 + k * .3, -dp / 2 + .4 + k * .3, c));
      // Windfang auf dem Dach
      if (r() < .7) P.push(B(1.4, 1.8, 1.2, -wd * .25, H + .9, -dp * .25, c), B(1.2, 1.2, .1, -wd * .25, H + 1.2, -dp * .25 + .62, '#2a2420'), colored(new THREE.BoxGeometry(1.5, .1, 1.6).rotateX(-.5).translate(-wd * .25, H + 1.95, -dp * .25 + .1), c));
      // Sonnendach aus Palmwedeln auf der Terrasse
      if (r() < .5) { P.push(B(2.6, .12, 2, wd * .2, H + 2, dp * .1, '#a88a4a')); for (const [x, z] of [[-1.2, -.9], [1.2, -.9], [-1.2, .9], [1.2, .9]]) P.push(B(.1, 2, .1, wd * .2 + x, H + 1, dp * .1 + z, '#6b4a2e')); }
      // Hof mit Mauer und Getreidespeichern
      if (r() < .6) { P.push(B(.3, 1.6, 5, -wd / 2 - 4.5, .8, dp / 2 - 2.5, c), B(4.6, 1.6, .3, -wd / 2 - 2.3, .8, dp / 2, c)); for (const [x, z] of [[-wd / 2 - 3.2, -1], [-wd / 2 - 1.6, -1.6]]) P.push(Cy(.7, .9, 1.8, x, .9, z, c, 10), colored(new THREE.SphereGeometry(.7, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.4, 1).translate(x, 1.8, z), c)); }
      if (r() < .5) P.push(Sp(.35, wd * .35, .35, dp / 2 + .6, '#b86a3a', 1, 1.3, 1));
      return P; };
    const palm = () => [Cy(.16, .24, 8, 0, 4, 0, '#7a6448', 6), ...[0, 1, 2, 3, 4, 5].map(i => colored(new THREE.ConeGeometry(.5, 3.6, 4).scale(1, 1, .15).translate(0, 1.8, 0).rotateX(1.3).rotateY(i * 1.05).translate(0, 8, 0), '#4f7a3a')), Sp(.3, 0, 7.6, .25, '#8a4a20')];
    townLoop((d, off) => place(d, off, house()), 12, 9);
    scatter((d, off) => place(d, off, [...house(), ...palm().map(g => g.clone().translate(7, 0, -3)), ...palm().map(g => g.clone().translate(-7, 0, 2))]), 1100);
  }

  if (th.jungle) {
    const hut = () => { const P = [], wd = 4 + r() * 1.5; for (const x of [-wd / 2 + .2, wd / 2 - .2]) for (const z of [-1.6, 1.6]) P.push(Cy(.12, .14, 2.2, x, 1.1, z, '#6b4a2e', 6)); // Pfähle
      P.push(B(wd, .2, 3.6, 0, 2.2, 0, '#8a6a48'), B(wd - .2, 2, 3.4, 0, 3.3, 0, '#b08a5a'), colored(new THREE.ConeGeometry(wd * .85, 2.6, 4).rotateY(Math.PI / 4).scale(1, 1, .8).translate(0, 5.5, 0), '#a88a4a'));
      P.push(B(.9, 1.5, .1, 0, 3, 1.72, '#3a2a1a')); for (let k = 0; k < 5; k++) P.push(B(1, .08, .25, 0, .3 + k * .42, 2.2 + k * .12, '#6b4a2e')); // Tür, Leiter
      return P; };
    townLoop((d, off) => place(d, off, hut()), 14, 8);
    for (const t of R.towns) { const d = (t.from + t.to) / 2; place(d, -(EDGE + 6), [Cy(1.2, 1.2, .25, 0, .12, 0, '#6a6460', 12), ...[0, 1, 2].map(i => colored(new THREE.BoxGeometry(.14, .14, 1.4).rotateY(i).translate(0, .3, 0), '#5a3a22')), Cone(.5, .9, 0, .7, 0, '#ff8a1a', 6), ...[0, 1, 2, 3].map(i => { const a = i * 1.57; return B(.8, .35, .35, Math.cos(a) * 2.2, .18, Math.sin(a) * 2.2, '#6b4a2e'); }), colored(new THREE.CylinderGeometry(.35, .35, 4.5, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(4.5, .02, 1), '#6b4a2e')]); }
    scatter((d, off) => place(d, off, hut()), 1800);
  }

  if (th.pirate) {
    const cols = ['#e8743b', '#5fb3c8', '#f2c94c', '#7bd389', '#ff8fb8', '#f6f2e8'];
    const house = () => { const c = cols[r() * cols.length | 0], wd = 7 + r() * 3, dp = 6 + r() * 2, P = [B(wd, 4, dp, 0, 2.6, 0, c), colored(new THREE.CylinderGeometry(.01, wd * .78, 2.4, 4).rotateY(Math.PI / 4).scale(1, 1, dp / wd).translate(0, 5.8, 0), '#6b4a38')];
      for (const x of [-wd / 2 + .3, wd / 2 - .3]) for (const z of [-dp / 2 + .3, dp / 2 - .3]) P.push(B(.25, .8, .25, x, .4, z, '#5a4030')); // auf Stelzen
      P.push(B(wd, .15, 1.8, 0, .85, dp / 2 + .9, '#8a6a48'), B(wd, .12, 1.8, 0, 4.4, dp / 2 + .9, '#6b4a38')); for (const x of [-wd / 2 + .2, 0, wd / 2 - .2]) P.push(B(.15, 3.5, .15, x, 2.6, dp / 2 + 1.7, '#f6f2e8')); // Veranda
      P.push(B(1.2, 2.2, .1, 0, 2, dp / 2 + .02, '#3a2c22')); for (const x of [-wd * .3, wd * .3]) P.push(B(1, 1.1, .1, x, 2.8, dp / 2 + .02, '#2f4f63'), B(.35, 1.2, .08, x - .7, 2.8, dp / 2 + .05, '#2e6b4a'), B(.35, 1.2, .08, x + .7, 2.8, dp / 2 + .05, '#2e6b4a')); // Fenster mit Läden
      return P; };
    townLoop((d, off) => place(d, off, house()), 15, 9);
    scatter((d, off) => place(d, off, [B(4, 2.6, 3, 0, 1.3, 0, '#8a6a48'), colored(new THREE.CylinderGeometry(.01, 3.2, 1.4, 4).rotateY(Math.PI / 4).translate(0, 3.3, 0), '#a88a4a'), B(1, 1.8, .1, 0, .9, 1.52, '#3a2c22')]), 1600);
  }

  /* ================= Wahrzeichen und Details je Landschaft =================
     Typisches aus der Gegend, verteilt über die Strecke (große Dinge weiter weg, kleine nah am Weg), teils bewegt. */
  {
    // add(fn, minAbstand, maxAbstand, Häufigkeit) – fn liefert [Teile, Zusatz]; Kurzform: fn liefert [Teile, min, max, Häufigkeit, Zusatz]
    const LM = [], add = (fn, minO, maxO, w8 = 1) => { if (minO == null) { const res = fn(); return LM.push({ fn: () => [res[0], res[4]], minO: res[1], maxO: res[2], w8: res[3] ?? 1 }); } LM.push({ fn, minO, maxO, w8 }); };
    const wood = '#7a5232', dark = '#3a2a1a', white = '#f4f2ec', red = '#b3261e';
    const cross = (h = 2.2, c = wood) => [B(.14, h, .14, 0, h / 2, 0, c), B(.9, .14, .14, 0, h * .72, 0, c)];
    const gable = (wd, dp, rh, y, c) => [-1, 1].map(s => colored(new THREE.BoxGeometry(wd, .2, Math.hypot(rh, dp / 2) + .3).rotateX(s * Math.atan2(rh, dp / 2)).translate(0, y + rh / 2, s * dp / 4), c));
    const fenceRow = (len, c = wood, h = 1) => { const P = []; for (let x = -len / 2; x <= len / 2; x += 2) P.push(B(.1, h, .1, x, h / 2, 0, c)); P.push(B(len, .08, .06, 0, h * .8, 0, c), B(len, .08, .06, 0, h * .45, 0, c)); return P; };
    const T = (...l) => l.includes(key);
    // ---- Alpen: Kapelle mit Zwiebelturm, Almhütte mit Steinen auf dem Dach, Heustadel, Gipfelkreuz, Marterl, Holzbrunnen, Seilbahn, Gleitschirme
    if (T('alpine', 'ridge')) {
      add(() => [[B(5, 5, 8, 0, 2.5, 0, white), ...gable(5.6, 8.6, 2.6, 5, '#5a4636'), B(2.4, 7, 2.4, 0, 3.5, -4.6, white), Sp(1.4, 0, 8.3, -4.6, '#4a7a4a', 1, 1.2, 1), Cone(.5, 1.6, 0, 9.8, -4.6, '#4a7a4a'), ...cross(1.4, '#c9a13a').map(g => g.translate(0, 10.4, -4.6)), B(1.2, 2.2, .1, 0, 1.1, 4.03, dark), Sp(.45, 0, 2.6, 4.04, '#2f5fa8', 1, 1, .1)]], 25, 55);
      add(() => [[B(7, 2.6, 6, 0, 1.3, 0, '#9a948a'), B(7, 1.8, 6, 0, 3.5, 0, '#8a5a34'), ...gable(8.4, 7.6, 1.4, 4.4, '#6b5a4a'), ...[-2.5, -.8, .8, 2.5].flatMap(x => [Sp(.35, x, 5.2, -1.3, '#8a847a'), Sp(.35, x, 5.2, 1.3, '#8a847a')]), B(1, 2, .1, 1.5, 1, 3.03, dark), ...[-2, 2].map(x => B(.8, .8, .1, x - .8 * Math.sign(x), 3.6, 3.03, '#33404a')), B(.8, .3, .25, -2.2, 3.1, 3.2, '#d8322f'), Cy(.06, .06, 1.4, -4, .7, 2, wood), B(2.2, .4, .5, -4.5, .5, 2.5, wood)]], 18, 45);
      add(() => [[B(5, 3.2, 4, 0, 1.6, 0, '#7a5a3a'), ...gable(5.6, 4.6, 1.3, 3.2, '#5a4636'), ...[0, 1, 2, 3, 4].map(i => B(5.05, .08, 4.05, 0, .4 + i * .6, 0, '#5a4026'))]], 15, 60, 1.5);
      add(() => [[...cross(3.5, '#7a5232').map(g => g.scale(1.6, 1.4, 1.6)), colored(new THREE.DodecahedronGeometry(2.2, 0).scale(1.5, .6, 1.2).translate(0, .4, 0), '#8f8a80')], 40, 90]);
      add(() => [[B(.8, 1.2, .6, 0, .6, 0, '#cfc6b4'), B(1, 1.3, .7, 0, 1.85, 0, white), B(.5, .5, .1, 0, 1.9, .36, '#2f5fa8'), colored(new THREE.ConeGeometry(.8, .7, 4).rotateY(Math.PI / 4).translate(0, 2.85, 0), '#5a4636')]], 7, 10, 1.4); // Marterl
      add(() => [[B(2.6, .7, .9, 0, .35, 0, wood), B(2.5, .06, .8, 0, .68, 0, '#5f9ab0'), B(.2, 1.6, .2, -1.1, .8, -.3, wood), colored(new THREE.CylinderGeometry(.05, .05, .7, 5).rotateZ(Math.PI / 2).translate(-.8, 1.4, -.3), '#5a4026'), ...fenceRow(10, wood).map(g => g.translate(0, 0, -2))]], 7, 11); // Holzbrunnen und Zaun
      // Seilbahn mit fahrender Gondel und Gleitschirmflieger am Himmel
      add(() => [[...[-30, 30].flatMap(x => [B(.6, 14, .6, x, 7, 0, '#9aa0a6'), B(3, .4, .4, x, 14, 0, '#9aa0a6')])], 30, 50, .8, g => { const cab = new THREE.Mesh(merge([B(1.8, 1.6, 1.4, 0, 0, 0, '#c8102e'), B(1.6, .7, 1.45, 0, .15, 0, '#2a3a4a'), B(.1, 1.6, .1, 0, 1.6, 0, '#5a5f65')]), vc); g.add(cab); const rope = new THREE.Mesh(new THREE.BoxGeometry(60, .05, .05), new THREE.MeshLambertMaterial({ color: 0x2a2a2a })); rope.position.y = 13.9; g.add(rope); upd.push(t => { const u = (Math.sin(t * .12) + 1) / 2; cab.position.set(-28 + 56 * u, 11.4 - Math.sin(u * Math.PI) * 1.2, 0); }); }]);
      add(() => [[], 25, 40, .6, g => { for (let i = 0; i < 2; i++) { const pg = new THREE.Group(); pg.add(new THREE.Mesh(merge([colored(new THREE.CylinderGeometry(4, 4, .3, 16, 1, false, -1.2, 2.4).rotateZ(Math.PI / 2).translate(0, 4, 0), i ? '#ff6a3d' : '#3fa7f5'), ...person({ shirt: '#1b1e22', y: -1.2 })]), vc)); g.add(pg); upd.push(t => { const a = t * .15 + i * 3; pg.position.set(Math.cos(a) * 40, 45 + i * 12 + Math.sin(t * .4) * 3, Math.sin(a) * 40); pg.rotation.y = -a; }); } }]);
    }
    // ---- Winter: Skilift mit Sesseln, Iglu, Schlittschuhläufer auf dem Eis, Christbaum, Holzsauna
    if (T('winter')) {
      add(() => [[...[-25, 0, 25].map(x => B(.5, 10, .5, x, 5, 0, '#6b7077'))], 25, 45, 1, g => { const rope = new THREE.Mesh(new THREE.BoxGeometry(52, .05, .05), new THREE.MeshLambertMaterial({ color: 0x2a2a2a })); rope.position.y = 9.8; g.add(rope); const ch = []; for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(merge([B(1.2, .1, .6, 0, 0, 0, '#2f5fa8'), B(1.2, .6, .1, 0, .3, -.3, '#2f5fa8'), B(.06, 1.6, .06, 0, .9, 0, '#5a5f65'), ...person({ shirt: ['#d8322f', '#2e9b4e', '#f5c542'][i % 3], sit: true, y: -.35, z: -.2 })]), vc); g.add(c); ch.push(c); } upd.push(t => ch.forEach((c, i) => { const u = ((t * .03 + i / 6) % 1); c.position.set(-26 + 52 * u, 8.2, 0); })); }]);
      add(() => [[colored(new THREE.SphereGeometry(2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#eef3f7'), colored(new THREE.CylinderGeometry(.8, .8, 1.6, 10, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, .8, 1.9), '#e4ebf0'), B(1, 1, .1, 0, .5, 2.3, '#1b2430')]], 10, 25);
      add(() => [[colored(new THREE.CircleGeometry(9, 24).rotateX(-Math.PI / 2).translate(0, .06, 0), '#bfe0f0')], 18, 30, 1, g => { for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(merge(person({ shirt: ['#d8322f', '#2f5fa8', '#ff8fb8'][i], arms: 'wave' })), vc); g.add(s); upd.push(t => { const a = t * .6 + i * 2.1; s.position.set(Math.cos(a) * (4 + i), .06, Math.sin(a) * (4 + i)); s.rotation.y = -a; s.rotation.z = Math.sin(t * 3 + i) * .12; }); } }]);
      add(() => [[...[0, 1, 2, 3].map(i => Cone(2.2 - i * .45, 2.2, 0, 1.6 + i * 1.5, 0, '#2f5a2a')), ...[...Array(14)].map((_, i) => Sp(.13, Math.cos(i * 2.4) * (1.9 - i * .11), 1.2 + i * .42, Math.sin(i * 2.4) * (1.9 - i * .11), ['#d8322f', '#f5c542', '#3fa7f5'][i % 3])), Cone(.3, .6, 0, 7.8, 0, '#f5c542', 5), B(.4, 1, .4, 0, .5, 0, wood)]], 8, 14);
      add(() => [[B(4, 2.6, 3, 0, 1.3, 0, '#8a5a34'), ...gable(4.4, 3.4, 1, 2.6, '#e9eef3'), Cy(.15, .15, 1.5, 1.2, 3.8, -.5, '#3a3a3a', 6), B(.9, 1.8, .1, -.8, .9, 1.53, dark)]], 15, 35);
    }
    // ---- Wald (Hochwald, Herbstwald): Hochsitz, Holzpolter, Waldhütte, Hexenring aus Pilzen, Wegweiser, Holzbrücke
    if (T('forest', 'autumn')) {
      add(() => [[...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => colored(new THREE.CylinderGeometry(.08, .1, 5, 5).rotateZ(x * .08).rotateX(z * .08).translate(x * .9, 2.5, z * .9), wood)), B(2.2, .12, 2.2, 0, 4.8, 0, wood), B(2.2, 1, .08, 0, 5.3, -1.1, wood), B(.08, 1, 2.2, -1.1, 5.3, 0, wood), B(.08, 1, 2.2, 1.1, 5.3, 0, wood), ...gable(2.6, 2.6, .6, 6.2, '#4a3a2a'), ...[0, 1, 2, 3, 4, 5, 6].map(i => B(.8, .06, .06, 0, .6 + i * .65, 1.2 + i * .05, wood))]], 12, 30, 1.3);
      add(() => { const P = []; for (let row = 0; row < 3; row++) for (let i = 0; i < 6 - row; i++) P.push(colored(new THREE.CylinderGeometry(.3, .3, 5, 10).rotateZ(Math.PI / 2).translate(0, .3 + row * .52, -1.5 + i * .6 + row * .3), i % 2 ? '#a67c4a' : '#8a6438'), colored(new THREE.CircleGeometry(.28, 10).rotateY(Math.PI / 2).translate(2.51, .3 + row * .52, -1.5 + i * .6 + row * .3), '#e0c08a')); return [P]; }, 7, 12, 1.4);
      add(() => [[B(5, 2.6, 4, 0, 1.3, 0, '#6b4a2e'), ...gable(5.6, 4.6, 1.4, 2.6, '#3f4a3a'), B(1, 1.9, .1, 0, .95, 2.03, dark), B(.7, .7, .1, 1.6, 1.6, 2.03, '#e8c060'), B(2.4, .1, .8, -1, .5, 2.6, wood), Cy(.15, .15, 1.4, 1.7, 3.6, -.6, '#5a5550', 6)]], 15, 35);
      add(() => [[...[...Array(10)].flatMap((_, i) => { const a = i / 10 * Math.PI * 2; return [Cy(.06, .07, .3, Math.cos(a) * 1.6, .15, Math.sin(a) * 1.6, '#f2ece0', 6), Sp(.18, Math.cos(a) * 1.6, .32, Math.sin(a) * 1.6, i % 3 ? '#c8102e' : '#a0522d', 1, .5, 1)]; }), ...[...Array(10)].map((_, i) => Sp(.04, Math.cos(i) * 1.6, .4, Math.sin(i) * 1.6, white))]], 6, 9);
      add(() => [[B(.14, 2.4, .14, 0, 1.2, 0, wood), ...[['Waldsee 2 km', 0], ['Gipfel 5 km', 1], ['Hütte 1 km', 2]].map(([, i]) => colored(new THREE.ConeGeometry(.2, .2, 3).rotateZ(-Math.PI / 2).scale(1, 1, .3).translate(.75 * (i % 2 ? -1 : 1), 1.8 - i * .3, 0), wood)), ...[0, 1, 2].map(i => B(1.2, .22, .06, (i % 2 ? -1 : 1) * .55, 1.8 - i * .3, 0, '#f5c542'))]], 6, 8);
    }
    // ---- Wiesen, Hügelland, Feldweg: Maibaum, Strohballen-Pyramide, Bienenstöcke, Heißluftballon, Traktor auf dem Feld, Wegkreuz, Picknick
    if (T('meadow', 'farm', 'plains')) {
      add(() => [[Cy(.18, .26, 22, 0, 11, 0, '#f2ece0', 8), ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => Cy(.2, .26, .5, 0, 1 + i * 2.2, 0, '#2f5fa8', 8)), ...[0, 1, 2].map(i => B(2.6 - i * .4, .5, .1, 0, 8 + i * 3.5, 0, ['#d8322f', '#2e9b4e', '#f5c542'][i])), colored(new THREE.TorusGeometry(1.6, .25, 6, 16).rotateX(Math.PI / 2).translate(0, 19, 0), '#2f6a2a')]], 12, 25, .8);
      add(() => { const P = []; for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) P.push(colored(new THREE.CylinderGeometry(.75, .75, 1.2, 14).rotateZ(Math.PI / 2).translate(-2.2 + i * 1.5 + row * .75, .75 + row * 1.35, 0), '#d9b85a')); return [P, g => { const k = new THREE.Mesh(merge(person({ shirt: '#2f5fa8', pants: '#3a4a6a', hat: (x, y, z) => [Cy(.32, .32, .04, x, y, z, '#e8c86a', 12), Cy(.16, .17, .2, x, y + .1, z, '#e8c86a', 10)] })), vc); k.position.set(0, 4.05, 0); g.add(k); }]; }, 10, 22);
      add(() => [[...[0, 1, 2, 3].map(i => [B(.7, .9, .6, -2.4 + i * 1.6, .55, 0, ['#f5c542', '#f2ece0', '#3fa7f5', '#e8507a'][i]), B(.8, .1, .7, -2.4 + i * 1.6, 1.05, 0, '#6b5a4a'), B(.6, .1, .05, -2.4 + i * 1.6, .25, .31, dark)]).flat(), B(6.5, .1, .8, 0, .05, 0, wood)]], 8, 14);
      add(() => [[], 60, 120, .9, g => { const bl = new THREE.Group(); bl.add(new THREE.Mesh(merge([...[0, 1, 2, 3, 4, 5, 6, 7].map(i => colored(new THREE.SphereGeometry(6, 16, 12, i * Math.PI / 4, Math.PI / 4).scale(1, 1.15, 1).translate(0, 9, 0), ['#d8322f', '#f5c542', '#2f5fa8', '#f2ece0'][i % 4])), B(1.8, 1.2, 1.8, 0, 0, 0, '#8a6a42'), ...[[-.8, -.8], [.8, -.8], [-.8, .8], [.8, .8]].map(([x, z]) => B(.04, 3.4, .04, x * .8, 1.8, z * .8, '#3a3a3a')), Cone(.4, .8, 0, 2.2, 0, '#ff8a1a')]), vc)); g.add(bl); upd.push(t => { bl.position.set(Math.sin(t * .02) * 60, 40 + Math.sin(t * .1) * 4, Math.cos(t * .017) * 40); }); }]);
      add(() => [[], 20, 45, 1, g => { const tr = new THREE.Group(); tr.add(new THREE.Mesh(merge([B(1.6, 1.2, 2.4, 0, 1.2, 0, '#2e7d32'), B(1.4, 1.4, 1.2, 0, 2.4, .5, '#2e7d32'), B(1.3, 1, 1.1, 0, 2.5, .5, '#9fd0f0'), ...[-1, 1].map(x => colored(new THREE.CylinderGeometry(.9, .9, .5, 14).rotateZ(Math.PI / 2).translate(x * .95, .9, .7), '#1b1b1d')), ...[-1, 1].map(x => colored(new THREE.CylinderGeometry(.5, .5, .35, 12).rotateZ(Math.PI / 2).translate(x * .85, .5, -.9), '#1b1b1d')), Cy(.07, .07, 1, .4, 2.6, -1, '#3a3a3a', 6), ...person({ shirt: '#c8102e', sit: true, y: 1.6, z: .4 })]), vc)); g.add(tr); upd.push(t => { const u = Math.sin(t * .05); tr.position.set(u * 20, 0, 0); tr.rotation.y = Math.cos(t * .05) > 0 ? -Math.PI / 2 : Math.PI / 2; }); }]);
      add(() => [[...cross(2.4, '#6b4a2e'), B(.5, .5, .1, 0, 1.8, .1, '#c9a13a'), Cone(.5, .4, 0, 2.6, 0, '#5a4636', 4), B(1.4, .3, 1, 0, .15, 0, '#9a948a'), ...[0, 1, 2].map(i => Sp(.1, -.4 + i * .4, .4, .4, ['#d8322f', '#f5c542', '#ffffff'][i]))]], 6, 9);
      add(() => [[B(2, .02, 1.6, 0, .02, 0, '#d8322f'), ...[0, 1, 2, 3].map(i => B(2.02, .021, .2, 0, .03, -.6 + i * .4, '#f4f4f0')), B(.6, .35, .4, .5, .2, .3, '#8a5a32'), Cy(.06, .06, .3, -.4, .17, .2, '#5f9a46', 6), ...person({ shirt: '#f5c542', sit: true, x: -.3, z: -.6 })]], 7, 12);
    }
    // ---- Seen: Bootshaus, Badesteg mit Leiter, Ruderboot, Schwäne, Angler
    if (T('lake')) {
      add(() => [[B(6, 3, 5, 0, 1.5, 0, '#a8322a'), ...gable(6.6, 5.6, 1.6, 3, '#3a3f45'), B(4, 2.6, .1, 0, 1.3, 2.53, dark), B(6, .2, 6, 0, -.2, 5, wood)]], 18, 35);
      add(() => [[B(1.6, .15, 10, 0, .4, 3, wood), ...[0, 1, 2, 3].flatMap(i => [-1, 1].map(s => B(.15, 1.4, .15, s * .7, -.2, -1 + i * 2.6, wood))), ...person({ shirt: '#2e9b4e', sit: true, y: .5, z: 7 }), colored(new THREE.CylinderGeometry(.015, .015, 3, 4).rotateX(1).translate(0, 1.6, 9), '#2a2a2a')]], 10, 20);
      add(() => [[colored(new THREE.CylinderGeometry(.9, .6, .5, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 1, 2.2).translate(0, .25, 0), '#8a5a32'), ...[-1, 1].map(s => B(.05, .05, 2.4, s * .6, .35, 0, wood))]], 9, 14);
      add(() => [[...[0, 1].flatMap(i => [Sp(.35, i * 1.2, .3, 0, white, 1, .7, 1.4), colored(new THREE.CylinderGeometry(.06, .08, .6, 6).rotateX(-.3).translate(i * 1.2, .7, -.35), white), Sp(.1, i * 1.2, 1, -.48, white), Cone(.05, .14, i * 1.2, .98, -.6, '#ff8a1a').rotateX(0)])]], 12, 18);
    }
    // ---- Küste und Rio: Leuchtturm, Strandkörbe, Rettungsschwimmer-Turm, Sonnenschirme, Volleyballnetz, Fischerboote
    if (T('coast', 'tropical')) {
      add(() => [[Cy(2.2, 2.8, 2, 0, 1, 0, '#9a948a', 16), ...[0, 1, 2, 3, 4].map(i => Cy(1.9 - i * .18, 2.05 - i * .18, 3.2, 0, 2 + 1.6 + i * 3.2, 0, i % 2 ? '#c8102e' : white, 16)), Cy(1.3, 1.3, 1.8, 0, 19.2, 0, '#2a3a4a', 12), Cone(1.6, 1.6, 0, 20.9, 0, '#c8102e', 12), colored(new THREE.TorusGeometry(1.5, .08, 4, 20).rotateX(Math.PI / 2).translate(0, 18.3, 0), '#2a2a2a')], 25, 60, 1, g => { const beam = new THREE.Mesh(new THREE.ConeGeometry(3, 30, 12, 1, true).rotateZ(Math.PI / 2).translate(15, 19.2, 0), new THREE.MeshBasicMaterial({ color: 0xfff4c0, transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide })); const pv = new THREE.Group(); pv.add(beam); g.add(pv); upd.push(t => { pv.rotation.y = t * .8; }); }]);
      if (key === 'coast') add(() => [[...[0, 1, 2, 3].flatMap(i => { const x = -4.5 + i * 3, c = ['#2f5fa8', '#e8322f', '#2e9b4e', '#f5c542'][i]; return [B(1.6, .5, 1, x, .25, 0, '#e8dcc0'), colored(new THREE.CylinderGeometry(.85, .85, 1.6, 12, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).translate(x, 1.1, -.2), '#efe6d2'), ...[0, 1, 2, 3, 4].map(k => B(1.62, .12, 1.05, x, .4 + k * .25, -.35, k % 2 ? c : white))]; })]], 8, 14);
      add(() => [[...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => B(.15, 3, .15, x * .9, 1.5, z * .9, '#f4f2ec')), B(2.4, .15, 2.4, 0, 3, 0, '#f4f2ec'), B(2.2, 1.4, 2.2, 0, 3.8, 0, '#d8322f'), B(2, .9, .1, 0, 4, 1.11, '#2a3a4a'), ...gable(2.8, 2.8, .5, 4.5, '#f4f2ec'), ...[0, 1, 2, 3].map(i => B(.9, .08, .3, 0, .4 + i * .7, 1.5 + i * .2, '#f4f2ec')), B(.9, .5, .08, 0, 5.4, 0, '#f5c542')]], 10, 18);
      add(() => [[...[0, 1, 2].flatMap(i => [Cy(.04, .04, 2.4, -3 + i * 3, 1.2, 0, white, 6), colored(new THREE.ConeGeometry(1.3, .5, 12).translate(-3 + i * 3, 2.5, 0), ['#e8322f', '#f5c542', '#2f8fe0'][i]), B(1.8, .1, .8, -3 + i * 3 + .6, .15, .9, ['#3fa7f5', '#ff8fb8', '#7bd389'][i])])]], 7, 12);
      add(() => [[B(.1, 2.6, .1, -4, 1.3, 0, white), B(.1, 2.6, .1, 4, 1.3, 0, white), B(8, .8, .02, 0, 2.2, 0, '#e8e8e8'), Sp(.12, 1, 3, 0, '#f5c542')], 8, 14, 1, g => { const pl = []; for (let i = 0; i < 2; i++) { const p_ = new THREE.Mesh(merge(person({ shirt: ['#2f8fe0', '#e8322f'][i], arms: 'up' })), vc); p_.position.set(0, 0, i ? 2.5 : -2.5); g.add(p_); pl.push(p_); } upd.push(t => pl.forEach((p_, i) => { p_.position.y = Math.max(0, Math.sin(t * 3 + i * Math.PI)) * .5; })); }]);
    }
    if (T('tropical')) { // Rio: Christus-Statue auf dem Berg, Zuckerhut mit Seilbahn, bunte Favela am Hang, Calçadão-Wellenpflaster
      add(() => [[colored(new THREE.ConeGeometry(30, 70, 9).translate(0, 35, 0), '#5f7a3a'), B(6, 6, 6, 0, 72, 0, '#c9c2b4'), Cy(1.6, 2.2, 16, 0, 83, 0, '#e8e4da', 10), Sp(1.5, 0, 92.5, 0, '#e8e4da'), B(22, 2.2, 2, 0, 88, 0, '#e8e4da')]], 120, 200, .8);
      add(() => { const P = [colored(new THREE.ConeGeometry(14, 30, 10).translate(0, 15, 0), '#4f6a3a')]; for (let i = 0; i < 40; i++) { const a = r() * 6.28, h = r() * 22, rr = 13 * (1 - h / 30) + 1.5; P.push(B(3, 2.4, 3, Math.cos(a) * rr, h + 1.2, Math.sin(a) * rr, ['#f2c94c', '#e8743b', '#5fb3c8', '#ff8fb8', '#7bd389', '#ffffff', '#d8322f'][i % 7])); } return [P]; }, 60, 110);
      add(() => [[...[...Array(12)].map((_, i) => colored(new THREE.TorusGeometry(1.2, .14, 4, 12, Math.PI).rotateX(-Math.PI / 2).translate(-14 + i * 2.4, .03, 0), '#1b1b1d')), B(30, .02, 3, 0, .01, 0, '#f2ece0')]], 4, 5, 1.2);
    }
    // ---- Toskana: Zypressenallee, Casale mit Turm, Weinberg-Reihen, Olivenbäume, Bergstädtchen mit Geschlechtertürmen, Vespa, Weinfässer
    if (T('tuscany')) {
      add(() => [[B(12, 6, 9, 0, 3, 0, '#d9b88a'), ...gable(12.8, 9.8, 2, 6, '#b5562c'), B(4, 10, 4, 5, 5, -1, '#c9a676'), colored(new THREE.ConeGeometry(3.2, 1.6, 4).rotateY(Math.PI / 4).translate(5, 10.8, -1), '#b5562c'), ...[-3, 0].map(x => B(.9, 1.4, .1, x, 4, 4.53, '#3a4a3a')), B(1.4, 2.4, .1, -4, 1.2, 4.53, dark), colored(new THREE.TorusGeometry(1.2, .25, 4, 10, Math.PI).translate(-4, 2.4, 4.6), '#c9b08a')]], 25, 55);
      add(() => { const P = []; for (let row = 0; row < 7; row++) for (let i = 0; i < 9; i++) P.push(B(.08, 1.4, .08, -12 + i * 3, .7, -row * 2.2, wood), Sp(.5, -12 + i * 3, 1.1, -row * 2.2, '#4f7a2a', 1.6, .8, .6)); return [P]; }, 14, 25, 1.4);
      add(() => [[...[0, 1, 2, 3, 4, 5].flatMap(i => { const x = -10 + i * 4 + (r() - .5); return [colored(new THREE.CylinderGeometry(.18, .3, 2, 6).rotateZ(.2).translate(x, 1, 0), '#7a6a52'), Sp(1.6, x + .3, 2.6, 0, '#8a9a6a', 1, .7, 1)]; })]], 10, 25);
      add(() => { const P = [colored(new THREE.ConeGeometry(55, 26, 12).translate(0, 13, 0), '#9aa65a')]; for (let i = 0; i < 26; i++) { const a = r() * 6.28, rr = r() * 12; P.push(B(4, 3 + r() * 3, 4, Math.cos(a) * rr, 26 + 1.5, Math.sin(a) * rr, '#d9b88a')); } for (let i = 0; i < 5; i++) { const a = r() * 6.28, rr = r() * 8; P.push(B(2.4, 16 + r() * 8, 2.4, Math.cos(a) * rr, 26 + 9, Math.sin(a) * rr, '#c9a676')); } P.push(B(30, .6, 30, 0, 26, 0, '#b5562c')); return [P]; }, 140, 220, .9);
      add(() => [[colored(new THREE.CylinderGeometry(.3, .3, .1, 12).rotateZ(Math.PI / 2).translate(-.6, .3, 0), '#1b1b1d'), colored(new THREE.CylinderGeometry(.3, .3, .1, 12).rotateZ(Math.PI / 2).translate(.6, .3, 0), '#1b1b1d'), Sp(.5, .2, .55, 0, '#7bc8c0', 1.4, .7, .7), B(.08, .8, .08, -.65, .9, 0, '#c9ced3'), B(.6, .05, .05, -.65, 1.3, 0, '#1b1b1d'), B(.5, .12, .3, .3, .85, 0, '#5a3a22'), ...[0, 1].map(i => colored(new THREE.CylinderGeometry(.45, .45, 1, 12).rotateZ(Math.PI / 2).translate(2.2, .45 + i * .85, 0), '#7a4a2a'))]], 6, 9);
      // Zypressenallee: Reihen beidseits der Straße
      for (let k = 0; k < Math.max(2, R.total / 5000); k++) { const d0 = R.total * (k + .3) / Math.max(2, R.total / 5000); if (R.towns.some(t => d0 > t.from - 80 && d0 < t.to + 220)) continue; for (let d = d0; d < d0 + 180; d += 9) for (const sd of [-1, 1]) { const p = at(d, sd * (EDGE + 2.5)); if (!free(p.x, p.z, EDGE + 1.5)) continue; place(d, sd * (EDGE + 2.5), [colored(new THREE.ConeGeometry(.9, 9, 8).scale(1, 1, 1).translate(0, 5, 0), '#2f5a2a'), Cy(.12, .15, .9, 0, .45, 0, '#5a4030', 6)]); } }
    }
    // ---- Provence: Mas mit blauen Läden, Lavendel-Destille, alter Brunnen, Sonnenblumen, Boulespieler
    if (T('lavender')) {
      add(() => [[B(10, 5, 7, 0, 2.5, 0, '#e8d6b0'), ...gable(10.6, 7.6, 1.4, 5, '#c2643a'), ...[-3, 0, 3].flatMap(x => [B(.9, 1.3, .1, x, 3.5, 3.53, '#2a3240'), B(.4, 1.3, .06, x - .65, 3.5, 3.56, '#5a8fb8'), B(.4, 1.3, .06, x + .65, 3.5, 3.56, '#5a8fb8')]), B(1.2, 2.2, .1, -3.8, 1.1, 3.53, '#5a8fb8')]], 20, 45);
      add(() => [[Cy(1, 1.1, .9, 0, .45, 0, '#cfc6b4', 14), B(.12, 2.4, .12, -.8, 1.2, 0, '#5a5f65'), B(.12, 2.4, .12, .8, 1.2, 0, '#5a5f65'), colored(new THREE.TorusGeometry(.8, .05, 4, 12, Math.PI).translate(0, 2.4, 0), '#5a5f65'), Cy(.18, .2, .3, 0, 1.9, 0, '#7a5a3a', 8)]], 7, 11);
      add(() => { const P = []; for (let i = 0; i < 40; i++) { const x = -9 + (i % 10) * 2, z = -Math.floor(i / 10) * 1.8; P.push(Cy(.03, .03, 1.8, x, .9, z, '#4f7a2a', 4), Cy(.35, .35, .08, x, 1.85, z + .05, '#f5c542', 10), Cy(.15, .15, .1, x, 1.88, z + .08, '#5a3a22', 8)); } return [P]; }, 10, 20);
      add(() => [[B(8, .02, 3, 0, .01, 0, '#d9c89a'), ...[0, 1, 2].map(i => Sp(.06, -1 + i * .7, .06, .2 * i, '#9aa0a6')), Sp(.03, 1.5, .03, 0, '#f5c542'), ...person({ shirt: white, pants: '#2a3240', x: -3, hat: (x, y, z) => [Cy(.18, .2, .12, x, y, z, '#2a3240', 10)] }), ...person({ shirt: '#5a8fb8', x: -2.2, z: .6 })]], 7, 11);
    }
    // ---- Kirschblüten (Japan): Torii, fünfstöckige Pagode, Steinlaternen, rote Bogenbrücke, Teich mit Kois
    if (T('sakura')) {
      add(() => [[...[-2.2, 2.2].map(x => Cy(.3, .35, 6, x, 3, 0, '#c8102e', 10)), B(6.6, .45, .55, 0, 6.2, 0, '#1b1b1d'), B(5.6, .3, .35, 0, 5.2, 0, '#c8102e'), B(.3, 1, .25, 0, 5.7, 0, '#c8102e')]], 6, 9, 1.4);
      add(() => { const P = []; for (let i = 0; i < 5; i++) { const w_ = 6 - i * .8, y = i * 3.2; P.push(B(w_ * .7, 2.4, w_ * .7, 0, y + 1.2, 0, i ? '#f2ece0' : '#c8102e'), colored(new THREE.ConeGeometry(w_ * .95, 1, 4).rotateY(Math.PI / 4).translate(0, y + 2.9, 0), '#3a3f45')); } P.push(Cy(.12, .12, 4, 0, 18, 0, '#c9a13a', 6)); return [P]; }, 25, 50);
      add(() => [[...[-1.5, 1.5].flatMap(x => [B(.5, .3, .5, x, .15, 0, '#9a948a'), B(.25, .8, .25, x, .7, 0, '#9a948a'), B(.6, .5, .6, x, 1.35, 0, '#a8a296'), B(.3, .25, .05, x, 1.35, .31, '#f5d36a'), colored(new THREE.ConeGeometry(.6, .4, 4).rotateY(Math.PI / 4).translate(x, 1.8, 0), '#8a847a')])]], 6, 8, 1.3);
      add(() => [[colored(new THREE.CircleGeometry(5, 20).rotateX(-Math.PI / 2).translate(0, .05, 0), '#3f7fa0'), colored(new THREE.TorusGeometry(4, .35, 6, 16, Math.PI).scale(1, .45, 1).translate(0, 0, 0).rotateY(Math.PI / 2), '#c8102e'), ...[0, 1, 2, 3].map(i => Sp(.18, Math.cos(i * 1.6) * 3, .1, Math.sin(i * 1.6) * 3, i % 2 ? '#ff8a1a' : white, 1, .3, 1.8))]], 12, 22);
    }
    // ---- Herbst: Kürbisfeld mit Verkaufsstand, Apfelbaum mit Leiter, Laubhaufen, Erntewagen
    if (T('autumn')) {
      add(() => { const P = [B(3, 1, 1.2, 0, .5, 0, wood), B(3.2, .1, 1.4, 0, 2.2, 0, '#c8102e'), ...[-1.4, 1.4].map(x => B(.1, 2.2, .1, x, 1.1, .6, wood))]; for (let i = 0; i < 18; i++) P.push(Sp(.3 + r() * .2, -4 + r() * 8, .25, 1.5 + r() * 4, ['#e8743b', '#f28c1a', '#d9622b'][i % 3], 1.1, .8, 1.1)); return [P, g => signPost(g, 'KÜRBISSE · 3 €', 0, .9, 1.8, .5, 2.6)]; }, 7, 12);
      add(() => [[Cy(.25, .35, 3, 0, 1.5, 0, '#5a4030', 7), Sp(2.4, 0, 4, 0, '#c98a2e', 1, .8, 1), ...[...Array(12)].map((_, i) => Sp(.12, Math.cos(i) * 2, 3.4 + Math.sin(i * 3) * .8, Math.sin(i) * 2, '#c8102e')), colored(new THREE.BoxGeometry(.6, 4, .1).rotateX(-.35).translate(1.2, 1.9, .7), wood), Cy(.3, .25, .4, -1, .2, 1, '#8a6a42', 10)]], 9, 16);
      add(() => [[...[0, 1, 2].map(i => Sp(1 - i * .2, -3 + i * 3, .3, 0, ['#d9622b', '#e8a33a', '#b5652b'][i], 1.3, .45, 1.1)), B(.05, 1.4, .05, 1.5, .7, .8, '#7a5a3a'), B(.6, .05, .4, 1.5, 0, .9, '#c9a13a')]], 6, 9);
      add(() => [[B(3, .9, 2, 0, 1, 0, '#8a5a32'), ...[-1, 1].flatMap(x => [colored(new THREE.CylinderGeometry(.6, .6, .15, 12).rotateZ(Math.PI / 2).translate(x * 1.1, .6, -.6), wood), colored(new THREE.CylinderGeometry(.6, .6, .15, 12).rotateZ(Math.PI / 2).translate(x * 1.1, .6, .6), wood)]), ...[...Array(10)].map(() => Sp(.25, -1 + r() * 2, 1.6 + r() * .4, -.6 + r() * 1.2, '#e8743b'))]], 10, 18);
    }
    // ---- Fjord: Stabkirche, Rorbuer auf Stelzen, Stockfisch-Gestelle, Troll am Wegesrand, Grasdach-Häuser
    if (T('fjord')) {
      add(() => { const P = [B(6, 4, 8, 0, 2, 0, '#3a2a1a')]; for (let i = 0; i < 3; i++) P.push(colored(new THREE.ConeGeometry(4.6 - i * 1.3, 2.8, 4).rotateY(Math.PI / 4).scale(1, 1, 1.2).translate(0, 4.4 + i * 2.6, 0), '#2a1d12')); P.push(Cone(.9, 3, 0, 12.6, 0, '#2a1d12'), ...[-1, 1].map(s => colored(new THREE.ConeGeometry(.15, 1.2, 5).rotateZ(-s * .8).translate(s * 2.2, 7.6, 3.2), '#c9a13a'))); return [P]; }, 25, 50);
      add(() => [[...[-4, 0, 4].flatMap(x => [B(3.4, 2.6, 4, x, 2.3, 0, '#a8322a'), ...gable(3.8, 4.4, 1.2, 3.6, '#3a3f45'), B(.9, 1.6, .1, x, 1.8, 2.03, '#f4f2ec'), ...[[-1.3, -1.6], [1.3, -1.6], [-1.3, 1.6], [1.3, 1.6]].map(([dx, dz]) => B(.2, 1.2, .2, x + dx, .6, dz, wood))])]], 20, 40);
      add(() => { const P = []; for (const x of [-3, 0, 3]) P.push(B(.15, 3, .15, x, 1.5, 0, wood)); P.push(B(6.4, .12, .12, 0, 3, 0, wood), B(6.4, .12, .12, 0, 2.2, 0, wood)); for (let i = 0; i < 16; i++) P.push(B(.15, .9, .05, -3 + i * .4, 2.55 - (i % 2) * .8, .06, '#c9b89a')); return [P]; }, 8, 14);
      add(() => [[Sp(1, 0, 1.4, 0, '#6a7a5a', .9, 1.1, .8), Sp(.6, 0, 2.6, .1, '#6a7a5a'), Sp(.32, 0, 2.5, .6, '#7a8a6a', 1, 1, 1.4), ...[-1, 1].map(s => Sp(.18, s * .45, 2.9, .2, '#6a7a5a', .6, 1.4, .6)), Sp(.1, -.2, 2.75, .62, '#1b1b1d'), Sp(.1, .2, 2.75, .62, '#1b1b1d'), Sp(.45, 0, 3.3, 0, '#c9c2b4', 1, .5, 1), B(.3, .9, .3, -.4, .45, 0, '#6a7a5a'), B(.3, .9, .3, .4, .45, 0, '#6a7a5a')], 7, 11, 1, g => signPost(g, 'TROLLSTIGEN', 1.8, -.3, 1.6, .5, 1.4)]);
    }
    // ---- Himalaya: Gebetsfahnen über der Straße, Stupa (Chörten) mit Augen, Mani-Mauer, Gebetsmühlen, Kloster
    if (T('himalaya')) {
      add(() => [[B(4, 1.2, 4, 0, .6, 0, white), B(3, .8, 3, 0, 1.6, 0, white), Sp(1.6, 0, 3, 0, white, 1, .9, 1), B(1.2, 1, 1.2, 0, 4.6, 0, '#c9a13a'), ...[0, 1, 2, 3, 4, 5, 6].map(i => Cy(.5 - i * .06, .55 - i * .06, .3, 0, 5.3 + i * .35, 0, '#c9a13a', 10)), B(.5, .2, .05, -.3, 4.7, .62, '#2f5fa8'), B(.5, .2, .05, .3, 4.7, .62, '#2f5fa8')]], 9, 16);
      add(() => [[B(9, 1.2, 1.2, 0, .6, 0, '#8a847a'), ...[...Array(10)].map((_, i) => B(.7, .5, .06, -4 + i * .9, .7, .62, ['#5a6a7a', '#7a6a5a', '#6a7a6a'][i % 3])), ...[0, 1, 2, 3, 4, 5].flatMap(i => [Cy(.22, .22, .5, -3.5 + i * 1.4, 1.5, .9, ['#c8102e', '#c9a13a'][i % 2], 10), B(.05, 1, .05, -3.5 + i * 1.4, 1.2, .9, '#5a4026')])]], 6, 9);
      add(() => [[B(14, 7, 8, 0, 3.5, 0, white), B(14.4, 1, 8.4, 0, 7.3, 0, '#7a2a22'), B(6, 3, 5, 0, 9.3, 0, '#a8322a'), B(6.4, .4, 5.4, 0, 10.9, 0, '#c9a13a'), ...[-5, -2.5, 0, 2.5, 5].map(x => B(.9, 1.3, .1, x, 5, 4.03, '#2a2420')), B(2, 3, .1, 0, 1.5, 4.03, '#7a2a22')]], 40, 80);
      // Gebetsfahnen quer über die Straße
      for (let k = 0; k < Math.max(3, R.total / 2500); k++) { const d = R.total * (k + .5) / Math.max(3, R.total / 2500); if (R.tunnelAt(d, 20)) continue; const h = R.headAt(d), g = new THREE.Group(), p = at(d, 0); g.position.set(p.x, R.eleAt(d), p.z); g.rotation.y = -h; const P = [], half = EDGE + 2; for (const s of [-1, 1]) P.push(B(.12, 6, .12, s * half, 3, 0, wood)); const n = 16; for (let i = 0; i < n; i++) { const x = -half + (i + .5) * 2 * half / n, y = 5.8 - Math.sin((i + .5) / n * Math.PI) * 1.2; P.push(B(2 * half / n * .8, .5, .02, x, y - .3, 0, ['#2f5fa8', '#f4f4f0', '#c8102e', '#2e9b4e', '#f5c542'][i % 5])); } P.push(B(2 * half, .03, .03, 0, 5.4, 0, '#5a4026')); const m = new THREE.Mesh(merge(P), vc); g.add(m); scene.add(g); upd.push(t => { m.rotation.x = Math.sin(t * 1.7 + k) * .04; }); }
    }
    // ---- Canyon-Wüste: Tafelberge, Saguaro-Kakteen, Felsbogen, Geisterstadt-Saloon, Windrad-Pumpe, rollende Steppenläufer, Kuhschädel
    if (T('desert')) {
      add(() => [[colored(new THREE.CylinderGeometry(28, 34, 40, 9).translate(0, 20, 0), '#b8643a'), ...[0, 1, 2].map(i => colored(new THREE.CylinderGeometry(28.3 - i * 1.5, 30, 1.2, 9).translate(0, 8 + i * 11, 0), '#9a4f2c'))]], 120, 220);
      add(() => [[Cy(.45, .5, 6, 0, 3, 0, '#4f7a3a', 8), Cy(.3, .3, 2.2, -1.2, 3.8, 0, '#4f7a3a', 8), Cy(.3, .3, 1.8, 1.2, 4.6, 0, '#4f7a3a', 8), colored(new THREE.CylinderGeometry(.3, .3, 1, 8).rotateZ(Math.PI / 2).translate(-.7, 2.8, 0), '#4f7a3a'), colored(new THREE.CylinderGeometry(.3, .3, 1, 8).rotateZ(Math.PI / 2).translate(.7, 3.6, 0), '#4f7a3a')]], 7, 30, 1.6);
      add(() => [[colored(new THREE.TorusGeometry(12, 3.5, 6, 14, Math.PI).translate(0, 0, 0), '#c06a3a'), B(9, 3, 7, -13, 1.5, 0, '#b0603a'), B(9, 3, 7, 13, 1.5, 0, '#b0603a')]], 60, 110);
      add(() => [[B(8, 4.5, 6, 0, 2.25, 0, '#8a6a4a'), B(8.4, 2, .2, 0, 5.5, 3, '#7a5a3a'), B(8.4, .2, 2, 0, 3.3, 4, '#6b4a2e'), ...[-3.6, 0, 3.6].map(x => B(.15, 3.3, .15, x, 1.65, 4.9, '#6b4a2e')), B(1.6, 2, .1, 0, 1, 3.03, dark), B(.7, .9, .08, -.4, 1.2, 3.08, '#6b4a2e'), B(.7, .9, .08, .4, 1.2, 3.08, '#6b4a2e'), ...[-2.6, 2.6].map(x => B(1, 1, .1, x, 2.6, 3.03, '#2a3240'))], 15, 30, 1, g => { const s = sign('SALOON', 4, .9, '#6b4a2e', '#f5d36a'); s.position.set(0, 5.5, 3.13); g.add(s); }]);
      add(() => [[...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => colored(new THREE.CylinderGeometry(.06, .06, 9, 4).rotateZ(-x * .06).rotateX(z * .06).translate(x * .6, 4.5, z * .6), '#6a6a6a')), Cy(1, 1, 1.4, 2.5, .7, 1, '#8a7a5a', 12)], 15, 30, 1, g => { const rot = new THREE.Mesh(merge([...[...Array(14)].map((_, i) => colored(new THREE.BoxGeometry(.4, 1.6, .03).translate(0, 1, 0).rotateZ(i / 14 * Math.PI * 2), '#9a9a9a')), B(.2, .2, 2.2, 0, 0, -1.1, '#7a7a7a'), B(.05, 1.2, 1.4, 0, 0, -2.4, '#9a9a9a')]), vc); rot.position.set(0, 9, .3); g.add(rot); upd.push(t => { rot.rotation.z = t * 2.5; }); }]);
      add(() => [[B(.8, .5, .6, 0, .25, 0, '#efe8d8'), ...[-1, 1].map(s => colored(new THREE.ConeGeometry(.08, .7, 5).rotateZ(-s * 1.2).translate(s * .55, .55, 0), '#efe8d8')), B(.15, .15, .05, -.15, .32, .31, '#1b1b1d'), B(.15, .15, .05, .15, .32, .31, '#1b1b1d')]], 5, 8);
      add(() => [[], 6, 10, 1.2, g => { for (let i = 0; i < 2; i++) { const tw = new THREE.Mesh(colored(new THREE.IcosahedronGeometry(.55, 1), '#a88a5a'), new THREE.MeshLambertMaterial({ vertexColors: true, wireframe: true })); g.add(tw); upd.push(t => { const u = ((t * .05 + i * .5) % 1); tw.position.set(-20 + 40 * u, .55 + Math.abs(Math.sin(t * 4 + i)) * .5, i * 3 - 1.5); tw.rotation.z = -t * 3; }); } }]);
    }
    // ---- Savanne: Schirmakazien, Baobab, Termitenhügel, Massai-Boma mit Dornenzaun, Wasserloch, Safari-Jeep
    if (T('savanna')) {
      add(() => [[Cy(.3, .45, 6, 0, 3, 0, '#6a5a42', 7), colored(new THREE.CylinderGeometry(5, 4, 1.4, 12).translate(0, 6.6, 0), '#6f8a3a'), colored(new THREE.CylinderGeometry(3.4, 3, 1, 10).translate(1, 7.4, .5), '#7a9a42')]], 12, 60, 1.6);
      add(() => [[Cy(2.6, 3.2, 9, 0, 4.5, 0, '#8a7a6a', 12), ...[0, 1, 2, 3, 4, 5].map(i => colored(new THREE.CylinderGeometry(.25, .45, 3, 6).rotateZ(.9).rotateY(i * 1.05).translate(Math.cos(i * 1.05) * 2, 9.8, -Math.sin(i * 1.05) * 2), '#7a6a5a'))]], 25, 60);
      add(() => [[Cone(1.2, 4, 0, 2, 0, '#b06a3a', 7), Cone(.6, 2.2, .8, 1.1, .5, '#a05a30', 6), Cone(.5, 1.6, -.7, .8, -.4, '#a05a30', 6)]], 8, 25, 1.3);
      add(() => { const P = [colored(new THREE.TorusGeometry(14, .8, 4, 28).rotateX(Math.PI / 2).translate(0, .5, 0), '#6a5a3a')]; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, x = Math.cos(a) * 8, z = Math.sin(a) * 8; P.push(Cy(1.8, 1.8, 2, x, 1, z, '#a8835a', 12), colored(new THREE.ConeGeometry(2.3, 2, 12).translate(x, 3, z), '#c9a85a')); } return [P]; }, 30, 60);
      add(() => [[colored(new THREE.CircleGeometry(8, 20).rotateX(-Math.PI / 2).translate(0, .06, 0), '#5f8aa0')], 20, 40, 1, g => { for (const [k, x, z, ry] of [['zebra', -6, 6, .5], ['zebra', -4.5, 7, .2], ['elephant', 7, -3, 2.5], ['gazelle', 5, 7, -.6]]) { const m = new THREE.Mesh(G(k), vc); m.position.set(x, 0, z); m.rotation.set(k === 'elephant' ? 0 : .3, ry, 0); g.add(m); } }]);
      add(() => [[], 20, 35, 1, g => { const j = new THREE.Group(); j.add(new THREE.Mesh(merge([B(2, 1.2, 4.2, 0, 1.1, 0, '#c9b07a'), B(1.9, .9, 2.4, 0, 2.15, .5, '#c9b07a'), B(1.85, .7, 2.3, 0, 2.2, .5, '#2a3a4a'), B(2.1, .1, 2.5, 0, 2.7, .5, '#8a7a5a'), ...[-1, 1].flatMap(x => [colored(new THREE.CylinderGeometry(.45, .45, .35, 12).rotateZ(Math.PI / 2).translate(x, .45, 1.3), '#1b1b1d'), colored(new THREE.CylinderGeometry(.45, .45, .35, 12).rotateZ(Math.PI / 2).translate(x, .45, -1.3), '#1b1b1d')]), Cy(.45, .45, .3, 0, 1.4, 2.25, '#1b1b1d', 12), ...person({ shirt: '#8a9a6a', sit: true, y: 1.6, z: .2, hat: (x, y, z) => [Cy(.3, .3, .04, x, y, z, '#c9b07a', 12), Cy(.16, .17, .18, x, y + .1, z, '#c9b07a', 10)] })]), vc)); g.add(j); upd.push(t => { const u = Math.sin(t * .04); j.position.set(u * 25, Math.abs(Math.sin(t * 5)) * .05, 0); j.rotation.y = Math.cos(t * .04) > 0 ? -Math.PI / 2 : Math.PI / 2; }); }]);
    }
    // ---- Wikinger und Piraten: Runenstein, Schiffswerft; Galgen-Schild, Kanonenstellung
    if (T('viking')) {
      add(() => [[colored(new THREE.BoxGeometry(1.6, 3.2, .5).translate(0, 1.6, 0), '#8f8a80'), ...[0, 1, 2, 3, 4].map(i => B(1.2, .06, .02, 0, .8 + i * .45, .26, '#a8322a')), colored(new THREE.TorusGeometry(.45, .05, 4, 12).translate(0, 2.6, .26), '#a8322a')]], 6, 10, 1.3);
      add(() => [[...[-5, 5].map(x => B(.3, 6, .3, x, 3, 0, wood)), B(10.6, .3, .3, 0, 6, 0, wood), colored(new THREE.CylinderGeometry(1.4, .4, 12, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI).scale(1, .9, 1).translate(0, 1.4, 0), '#7a5a3a'), colored(new THREE.ConeGeometry(.4, 2.6, 6).rotateZ(-.4).translate(6.4, 2.4, 0), '#7a5a3a'), ...[...Array(8)].map((_, i) => B(.08, 1.6, 2.6, -4.5 + i * 1.3, 1.6, 0, '#5a4026'))]], 15, 30);
    }
    if (T('pirate')) {
      add(() => [[B(3, .8, 3, 0, .4, 0, '#8a7a5a'), colored(new THREE.CylinderGeometry(.25, .3, 2.2, 10).rotateZ(Math.PI / 2 - .25).translate(.4, 1.3, 0), '#2a2a2a'), ...[-1, 1].map(s => colored(new THREE.CylinderGeometry(.5, .5, .12, 12).rotateX(Math.PI / 2).translate(-.3, .7, s * .7), '#6b4a2e')), ...[0, 1, 2].map(i => Sp(.18, 1.2, .2, -.8 + i * .4, '#1b1b1d'))]], 7, 12);
      add(() => [[Cy(.12, .12, 5, 0, 2.5, 0, wood, 6)], 8, 12, 1, g => { const f = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshLambertMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 40; const x = c.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, 64, 40); x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 16, 8, 0, 7); x.fill(); x.fillRect(27, 20, 10, 6); x.fillStyle = '#111'; x.fillRect(28, 13, 3, 3); x.fillRect(33, 13, 3, 3); x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(18, 28); x.lineTo(46, 38); x.moveTo(46, 28); x.lineTo(18, 38); x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(), side: THREE.DoubleSide })); f.position.set(.85, 4.4, 0); g.add(f); upd.push(t => { f.rotation.y = Math.sin(t * 2) * .25; }); }]);
    }
    // ================= Fantasie-Welten =================
    const glow = c => new THREE.MeshBasicMaterial({ color: c });
    const alien = (c = '#7bd389') => [B(.34, .5, .24, 0, .55, 0, c), Sp(.3, 0, 1.05, 0, c, 1, 1.15, 1), Sp(.1, -.12, 1.1, .24, '#111', 1, 1.4, .5), Sp(.1, .12, 1.1, .24, '#111', 1, 1.4, .5), ...[-1, 1].flatMap(s => [B(.08, .5, .08, s * .1, .15, 0, c), colored(new THREE.CylinderGeometry(.015, .015, .35, 4).rotateZ(-s * .4).translate(s * .14, 1.45, 0), c), Sp(.05, s * .21, 1.6, 0, '#f5c542')])];
    const astro = () => [B(.5, .7, .35, 0, 1.05, 0, '#f4f4f0'), B(.4, .5, .25, 0, 1.15, -.28, '#d9dde0'), Sp(.26, 0, 1.6, 0, '#f4f4f0'), Sp(.2, 0, 1.6, .1, '#c9a13a', 1, .8, .7), ...[-1, 1].flatMap(s => [B(.16, .7, .16, s * .13, .35, 0, '#f4f4f0'), B(.13, .55, .13, s * .33, 1.05, 0, '#f4f4f0')])];
    if (T('moon')) {
      // Mondlandefähre, Flagge, Rover, Mondbasis mit Kuppeln, kleine grüne Aliens am gelandeten Ufo, Schild „ALIENS KREUZEN“, Käse-Krater
      add(() => [[B(3, 1.6, 3, 0, 2.2, 0, '#c9a13a'), B(3.05, .3, 3.05, 0, 1.4, 0, '#8a8f96'), colored(new THREE.CylinderGeometry(1.3, 1.6, 2, 8).translate(0, 4, 0), '#d9dde0'), B(.8, .8, .1, 0, 4, 1.3, '#1b2430'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([x, z]) => [colored(new THREE.CylinderGeometry(.06, .06, 2.4, 5).rotateZ(-x * .5).rotateX(z * .5).translate(x * 1.9, 1, z * 1.9), '#c9ced3'), Cy(.4, .4, .08, x * 2.4, .04, z * 2.4, '#c9ced3', 10)]), Cy(.03, .03, 2.6, 4, 1.3, 1.5, '#e8e8e8', 5)], 18, 40, 1, g => { const f = sign('🌍', 1.2, .8, '#2f5fa8', '#ffffff'); f.position.set(4.6, 2.2, 1.5); g.add(f); const as = new THREE.Mesh(merge(astro()), vc); as.position.set(-3, 0, 2); g.add(as); upd.push(t => { as.position.x = -3 + Math.sin(t * .35) * 3; walk(g, as, Math.abs(Math.sin(t * 1.4)) * 1.2); }); }]);
      add(() => [[...[0, 1, 2].flatMap(i => [colored(new THREE.SphereGeometry(4 - i, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(-6 + i * 7, 0, 0), '#e8ecf0'), ...[0, 1, 2].map(k => colored(new THREE.TorusGeometry(4 - i - .02, .06, 4, 24, Math.PI).rotateY(k * 1.05).translate(-6 + i * 7, 0, 0), '#9aa0a6'))]), B(4, 1.6, 2, -2.5, .8, 0, '#d9dde0'), B(3, 1.4, 1.6, 4, .7, 0, '#d9dde0'), Cy(.05, .05, 5, 8, 2.5, 0, '#9aa0a6', 5), colored(new THREE.SphereGeometry(1.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.5).rotateX(-.8).translate(8, 5.2, 0), '#e8ecf0')], 25, 50, 1, g => { for (const [x, y] of [[-6, 2.5], [1, 2], [7, 1.5]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(.15, 6, 4), glow(0x6fd8ff)); l.position.set(x, y, 2.5); g.add(l); upd.push(t => { l.visible = Math.sin(t * 2 + x) > -.3; }); } }]);
      add(() => [[], 12, 25, 1, g => { const ufo = new THREE.Group(); ufo.add(new THREE.Mesh(merge([Sp(3, 0, 1.2, 0, '#aab2ba', 1, .25, 1), Sp(1.3, 0, 1.8, 0, '#8fe0ff', 1, .8, 1), ...[0, 1, 2].map(i => colored(new THREE.CylinderGeometry(.06, .06, 1.2, 4).rotateZ(.5).rotateY(i * 2.1).translate(Math.cos(i * 2.1) * 2, .5, Math.sin(i * 2.1) * 2), '#7a8288'))]), vc)); for (let i = 0; i < 8; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(.15, 6, 4), glow(i % 2 ? 0xff3b6b : 0x6fff8a)); l.position.set(Math.cos(i * .785) * 2.9, 1.15, Math.sin(i * .785) * 2.9); ufo.add(l); } g.add(ufo); upd.push(t => { ufo.rotation.y = t * .6; }); for (let i = 0; i < 3; i++) { const a = new THREE.Mesh(merge(alien(['#7bd389', '#9be37a', '#6fc8a0'][i])), vc); a.position.set(-1.5 + i * 1.5, 0, 3.2); g.add(a); upd.push(t => { a.position.y = Math.abs(Math.sin(t * 3 + i)) * .3; a.rotation.y = Math.sin(t + i) * .5; }); } }]);
      add(() => [[B(1.6, .7, 2.4, 0, .6, 0, '#d9dde0'), ...[-1, 1].flatMap(x => [-1, 1].map(z => colored(new THREE.CylinderGeometry(.35, .35, .2, 10).rotateZ(Math.PI / 2).translate(x * .9, .35, z * .8), '#5a5f65'))), colored(new THREE.CircleGeometry(.5, 12).translate(0, 1.6, -.6), '#c9ced3'), Cy(.03, .03, .8, 0, 1.2, -.6, '#9aa0a6', 4), ...astro().map(q => q.clone().scale(.8, .8, .8).translate(0, .5, .2))], 8, 14, 1, g => { const m = g.children[0]; upd.push(t => { g.position.x += 0; m.position.z = Math.sin(t * .3) * 8; m.rotation.y = Math.cos(t * .3) > 0 ? 0 : Math.PI; }); }]);
      add(() => [[B(.12, 2, .12, 0, 1, 0, '#9aa0a6')], 6, 8, 1.3, g => { const s = sign('👽 ALIENS KREUZEN', 1.8, .9, '#f5c542', '#1b1b1d'); s.position.set(0, 2.2, .07); g.add(s); }]);
      add(() => [[colored(new THREE.CylinderGeometry(1.6, 1.6, 1.1, 3, 1, false, 0, Math.PI / 2.2).translate(0, .55, 0), '#f5d36a'), ...[0, 1, 2, 3].map(i => Sp(.16, -.2 + i * .25, .6, .5 + (i % 2) * .2, '#e8b93a', 1, 1, .4))], 7, 12, 1, g => signPost(g, 'DOCH AUS KÄSE?', 2.2, -.3, 1.8, .5, 1.3)]);
    }
    if (T('space')) {
      // Raumstation mit drehenden Solarflügeln, Satelliten, Asteroiden, Astronaut an der Leine, startende Rakete, Alien-Raumschiff
      add(() => [[], 40, 80, 1, g => { const st = new THREE.Group(); st.add(new THREE.Mesh(merge([colored(new THREE.CylinderGeometry(1.4, 1.4, 14, 12).rotateZ(Math.PI / 2), '#d9dde0'), colored(new THREE.CylinderGeometry(1.2, 1.2, 8, 12).rotateX(Math.PI / 2), '#c9ced3'), ...[-8, 8].flatMap(x => [-1, 1].map(s => B(1.2, .1, 9, x, 0, s * 6, '#2f4f9a')))]), vc)); st.position.y = 28; g.add(st); upd.push(t => { st.rotation.x = t * .1; st.rotation.y = Math.sin(t * .05) * .3; }); }]);
      add(() => [[], 15, 40, 1.4, g => { const a = new THREE.Mesh(colored(new THREE.DodecahedronGeometry(2 + r() * 3, 0).scale(1, .7, .9), '#6a6270'), vc); a.position.y = 8 + r() * 14; g.add(a); const sp = .2 + r() * .4; upd.push(t => { a.rotation.x = t * sp; a.rotation.z = t * sp * .7; a.position.y += Math.sin(t * .5) * .005; }); }]);
      add(() => [[], 10, 25, 1, g => { const as = new THREE.Mesh(merge(astro()), vc), rope = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1, 4).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: 0xf4f4f0 })); g.add(as, rope); upd.push(t => { as.position.set(Math.sin(t * .3) * 4, 7 + Math.sin(t * .4) * 2, Math.cos(t * .25) * 3); as.rotation.set(t * .2, t * .3, t * .1); const dv = as.position.clone(); rope.scale.set(1, dv.length(), 1); rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.normalize()); }); }]);
      add(() => [[B(6, .4, 6, 0, .2, 0, '#5a5f65'), ...[-2, 2].map(x => B(.4, 10, .4, x, 5, -2.2, '#c8102e'))], 40, 70, 1, g => { const rk = new THREE.Group(); rk.add(new THREE.Mesh(merge([Cy(1, 1, 12, 0, 6, 0, '#f4f4f0', 12), Cone(1, 3, 0, 13.5, 0, '#c8102e', 12), ...[0, 1, 2].map(i => colored(new THREE.BoxGeometry(.1, 2.4, 1.4).translate(0, 1.2, 1.4).rotateY(i * 2.09), '#c8102e')), ...[0, 1, 2, 3].map(i => B(2.05, .3, 2.05, 0, 3 + i * 2.5, 0, '#2f5fa8'))]), vc)); const fl = new THREE.Mesh(new THREE.ConeGeometry(.9, 4, 10).rotateX(Math.PI).translate(0, -1.8, 0), glow(0xffa030)); rk.add(fl); g.add(rk); upd.push(t => { const c = (t % 40) / 40, up = c > .7 ? (c - .7) / .3 : 0; rk.position.y = .4 + up * up * 260; fl.visible = c > .62; fl.scale.y = .8 + Math.random() * .5; }); }]);
      add(() => [[], 60, 120, .8, g => { const s = new THREE.Group(); s.add(new THREE.Mesh(merge([Sp(5, 0, 0, 0, '#5a3a8a', 1.6, .35, 1), Sp(2.2, 0, 1.2, 0, '#9be37a', 1, .7, 1), ...[-1, 1].map(x => B(2, .3, 6, x * 7, 0, 0, '#4a2a7a'))]), vc)); for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(.4, 6, 4), glow(0x9bff6a)); l.position.set(Math.cos(i) * 7, -.6, Math.sin(i) * 4); s.add(l); } g.add(s); upd.push(t => { s.position.set(Math.sin(t * .06) * 120, 45 + Math.sin(t * .3) * 4, Math.cos(t * .05) * 40); s.rotation.y = t * .3; }); }]);
    }
    if (T('deepsea')) {
      // Gelbes U-Boot, Schiffswrack mit offener Schatztruhe und Luftblasen, Taucher, Anglerfisch mit Leuchtköder, Quallen, versunkener Steinkopf
      add(() => [[], 15, 35, 1, g => { const u = new THREE.Group(); u.add(new THREE.Mesh(merge([Sp(1.6, 0, 0, 0, '#f5c542', 2.6, 1, 1), B(1.4, 1.2, 1.6, 0, 1.3, 0, '#f5c542'), Cy(.08, .08, 1.2, .3, 2.4, 0, '#9aa0a6', 5), ...[-2, 0, 2].map(x => colored(new THREE.CircleGeometry(.35, 12).translate(x, .1, 1.62), '#8fe0ff')), colored(new THREE.ConeGeometry(.7, .6, 4).rotateZ(Math.PI / 2).translate(-4.4, 0, 0), '#e0a020')]), vc)); const l = new THREE.SpotLight(0xfff0c0, 0, 30, .5); u.add(l); l.position.set(4, 0, 0); g.add(u); upd.push(t => { u.position.set(Math.sin(t * .08) * 18, 6 + Math.sin(t * .5) * .8, 0); u.rotation.y = Math.cos(t * .08) > 0 ? 0 : Math.PI; }); }]);
      add(() => [[colored(new THREE.CylinderGeometry(3, 1.2, 16, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI * .9).translate(0, 1.5, 0), '#5a4636'), colored(new THREE.CylinderGeometry(.2, .25, 8, 6).rotateZ(.6).translate(2, 4, 0), '#4a3a2a'), B(1.2, .7, .8, 4, .35, 3, '#6b4a2e'), colored(new THREE.CylinderGeometry(.4, .4, 1.2, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-.9).translate(4, .9, 2.7), '#6b4a2e'), ...[0, 1, 2, 3, 4].map(i => Sp(.12, 3.7 + i * .15, .75, 3, '#f5c542'))], 18, 35, 1, g => { const bub = []; for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.12, 6, 4), new THREE.MeshLambertMaterial({ color: 0xcff4ff, transparent: true, opacity: .6 })); g.add(b); bub.push(b); } upd.push(t => bub.forEach((b, i) => { const u = (t * .3 + i / 8) % 1; b.position.set(4 + Math.sin(t * 2 + i) * .2, 1 + u * 10, 3); })); }]);
      add(() => [[Sp(1.1, 0, 2, 0, '#2a2d3a', 1.2, 1, 1), ...[0, 1, 2, 3, 4, 5].map(i => Cone(.08, .4, -.6 + i * .24, 1.55, .9, '#f4f2ec', 4)), Sp(.12, -.4, 2.5, .9, '#f5c542'), colored(new THREE.CylinderGeometry(.03, .03, 1.4, 4).rotateZ(-.8).translate(.4, 3.4, .3), '#2a2d3a')], 8, 15, 1, g => { const l = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), glow(0xb0ffef)); l.position.set(1, 3.9, .3); g.add(l); upd.push(t => { l.scale.setScalar(1 + Math.sin(t * 4) * .3); g.children[0] && (g.children[0].position.y = Math.sin(t) * .2); }); }]);
      add(() => [[], 6, 18, 1.3, g => { for (let i = 0; i < 3; i++) { const j = new THREE.Group(); j.add(new THREE.Mesh(colored(new THREE.SphereGeometry(.7, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), ['#ff8fd0', '#b48cff', '#7fe8ff'][i]), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .7, emissive: 0x331144 }))); for (let k = 0; k < 6; k++) { const tn = new THREE.Mesh(new THREE.CylinderGeometry(.02, .01, 1.6, 3).translate(0, -.8, 0), new THREE.MeshBasicMaterial({ color: 0xffc0f0 })); tn.position.set(Math.cos(k) * .4, 0, Math.sin(k) * .4); j.add(tn); } g.add(j); upd.push(t => { j.position.set(i * 2.5 - 2.5, 4 + i + Math.sin(t * .8 + i) * 1.2, Math.cos(t * .3 + i)); j.scale.y = 1 + Math.sin(t * 2.4 + i) * .15; }); } }]);
      add(() => [[...astro().map(q => q.clone()), Sp(.27, 0, 1.6, 0, '#8fe0ff', 1, 1, 1), B(.5, .6, .3, 0, 1.3, -.35, '#f5c542')], 7, 12, 1, g => { const m = g.children[0]; upd.push(t => { m.position.set(Math.sin(t * .4) * 3, 1 + Math.sin(t * .9) * .5, 0); m.rotation.z = Math.sin(t) * .3; }); }]);
      add(() => [[B(3, 3.6, 3, 0, 1.8, 0, '#7a8a82'), B(3.2, .8, 1, 0, 3, 1.4, '#6a7a72'), B(.6, 1.2, .6, 0, 2.1, 1.7, '#6a7a72'), B(2, .3, .2, 0, 1, 1.55, '#5a6a62'), ...[0, 1, 2, 3].map(i => Sp(.4, -1.2 + i * .8, 3.7, 0, '#5a8a5a', 1, .6, 1))]], 10, 20);
    }
    if (T('dino')) {
      // Dino-Nest mit wackelndem Ei, Brontosaurus frisst am Baum, Höhle mit Lagerfeuer und Höhlenmensch mit Steinrad, Schild „BITTE NICHT FÜTTERN“
      add(() => [[colored(new THREE.TorusGeometry(1.3, .45, 6, 14).rotateX(Math.PI / 2).translate(0, .3, 0), '#8a6a3a'), Sp(.4, -.5, .5, -.3, '#e8e0c8', .8, 1.1, .8), Sp(.4, .5, .5, -.2, '#d9e8c8', .8, 1.1, .8)], 6, 10, 1, g => { const e = new THREE.Mesh(colored(new THREE.SphereGeometry(.42, 10, 8).scale(.8, 1.1, .8), '#f2e6b0'), vc); e.position.set(0, .55, .4); g.add(e); upd.push(t => { e.rotation.z = Math.sin(t * 12) * .15 * (Math.sin(t * .7) > .3 ? 1 : 0); }); }]);
      add(() => [[Cy(.6, .9, 10, 3, 5, -2, '#6a5a3a', 8), Sp(3.5, 3, 11, -2, '#3f7a3a', 1, .7, 1), Sp(3, 0, 3.2, 0, '#7a8a5a', 1.6, .9, .9), ...[-1, 1].flatMap(x => [-1, 1].map(z => Cy(.5, .6, 3.2, x * 2.6, 1.6, z * 1, '#6a7a4a', 8))), colored(new THREE.CylinderGeometry(.35, .8, 8, 8).rotateZ(-.5).translate(2.4, 7, 0), '#7a8a5a'), Sp(.6, 4.4, 10.4, 0, '#7a8a5a', 1.3, .8, .8), colored(new THREE.ConeGeometry(.6, 6, 8).rotateZ(Math.PI / 2 - .2).translate(-6.5, 2.8, 0), '#7a8a5a')]], 20, 40);
      add(() => [[colored(new THREE.SphereGeometry(6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.4, .9, 1), '#8a7a6a'), colored(new THREE.CircleGeometry(2, 12, 0, Math.PI).translate(0, 0, 5.4), '#1b1410'), ...[0, 1, 2].map(i => colored(new THREE.CylinderGeometry(.1, .1, 1, 4).rotateZ(Math.PI / 2).rotateY(i).translate(0, .15, 7), '#5a3a22')), colored(new THREE.TorusGeometry(.8, .25, 6, 12).translate(2.4, .8, 7.5), '#9a948a'), B(.4, .4, .3, 2.4, .8, 7.5, '#6a5a4a'), ...person({ shirt: '#a0703a', pants: '#a0703a', skin: '#c99a6a', x: 1.2, z: 7, hat: (x, y, z) => [Sp(.18, x, y - .05, z, '#3a2a1a', 1.1, .7, 1.1)] })], 15, 30, 1, g => { const f = new THREE.Mesh(new THREE.ConeGeometry(.4, 1, 6), glow(0xff8a2a)); f.position.set(0, .7, 7); g.add(f); upd.push(t => { f.scale.set(1 + Math.sin(t * 13) * .15, 1 + Math.sin(t * 9) * .25, 1); }); signPost(g, 'BITTE NICHT FÜTTERN', -4, 6, 2.6, .6, 1.6); }]);
    }
    if (T('candy')) {
      // Lebkuchenhaus, Zuckerstangen, Lollibäume, Schokobrunnen, Riesen-Donut, Cupcakes, Gummibärchen-Parade
      add(() => [[B(6, 4, 5, 0, 2, 0, '#b8743a'), ...gable(6.6, 5.6, 2.2, 4, '#f6f2ec'), ...[...Array(10)].map((_, i) => Sp(.25, -2.6 + i * .58, 4.2, 2.6, ['#e8322f', '#2e9b4e', '#f5c542', '#3fa7f5'][i % 4])), B(1.4, 2.2, .1, 0, 1.1, 2.53, '#7a4a2a'), ...[-2, 2].map(x => B(1, 1, .1, x, 2.6, 2.53, '#f5d36a')), ...[-2, 2].flatMap(x => [0, 1, 2, 3].map(k => B(1.05, .08, .12, x, 2.15 + k * .3, 2.58, '#f6f2ec')))]], 15, 30);
      add(() => [[...[0, 1, 2, 3, 4, 5].flatMap(i => { const x = -6 + i * 2.4; return [Cy(.18, .18, 4, x, 2, 0, '#f6f2ec', 8), ...[0, 1, 2, 3, 4, 5, 6].map(k => colored(new THREE.TorusGeometry(.19, .05, 4, 8).rotateX(Math.PI / 2).translate(x, .4 + k * .55, 0), '#e8322f')), colored(new THREE.TorusGeometry(.6, .18, 6, 10, Math.PI).translate(x + .6, 4, 0), i % 2 ? '#e8322f' : '#f6f2ec')]; })]], 5, 8);
      add(() => [[...[0, 1, 2].flatMap(i => [Cy(.08, .08, 4, -4 + i * 4, 2, 0, '#f6f2ec', 6), colored(new THREE.CylinderGeometry(1.4, 1.4, .35, 20).rotateX(Math.PI / 2).translate(-4 + i * 4, 4.8, 0), ['#ff6fbf', '#4fe0b0', '#ffcf3a'][i]), colored(new THREE.TorusGeometry(.9, .12, 4, 16).translate(-4 + i * 4, 4.8, .2), '#ffffff')])]], 8, 20, 1.3);
      add(() => [[Cy(2.6, 3, .8, 0, .4, 0, '#c9a87a', 16), Cy(2.3, 2.3, .1, 0, .82, 0, '#5a2e14', 16), Cy(.3, .4, 3, 0, 2, 0, '#c9a87a', 10), Cy(1.2, 1.2, .4, 0, 3.3, 0, '#5a2e14', 12), Cy(.6, .6, .3, 0, 4, 0, '#5a2e14', 10)], 10, 20, 1, g => { const fl = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 2.2, 2.4, 16, 1, true), new THREE.MeshLambertMaterial({ color: 0x5a2e14, transparent: true, opacity: .85, side: THREE.DoubleSide })); fl.position.y = 2.1; g.add(fl); upd.push(t => { fl.rotation.y = t * 2; }); }]);
      add(() => [[colored(new THREE.TorusGeometry(3, 1.4, 12, 24).translate(0, 4.4, 0), '#d9a060'), colored(new THREE.TorusGeometry(3, 1.45, 12, 24, Math.PI).translate(0, 4.5, .1), '#ff8fd0'), ...[...Array(14)].map((_, i) => B(.35, .1, .1, Math.cos(i * .45) * 3, 4.4 + Math.sin(i * .45) * 3 + .2, 1.35, ['#ffffff', '#3fa7f5', '#f5c542'][i % 3]))]], 15, 30);
      add(() => [[], 6, 10, 1, g => { const bears = []; for (let i = 0; i < 5; i++) { const c = ['#e8322f', '#2e9b4e', '#f5c542', '#ff8a1a', '#ffffff'][i], m = new THREE.Mesh(merge([Sp(.3, 0, .45, 0, c, 1, 1.2, .8), Sp(.22, 0, .95, 0, c), Sp(.08, -.15, 1.12, 0, c), Sp(.08, .15, 1.12, 0, c), ...[-1, 1].map(s => Sp(.1, s * .2, .12, 0, c))]), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .8 })); g.add(m); bears.push(m); } upd.push(t => bears.forEach((m, i) => { const u = ((t * .08 + i * .1) % 1); m.position.set(-12 + 24 * u, Math.abs(Math.sin(t * 6 + i)) * .2, 0); m.rotation.y = Math.PI / 2; })); }]);
    }
    if (T('clouds')) {
      // Schwebende Inseln mit Wasserfall, Luftschiff, Wolkenschloss, Himmelswal, Drachen (Spielzeug) an der Schnur
      add(() => [[], 30, 70, 1.3, g => { const is = new THREE.Group(); is.add(new THREE.Mesh(merge([colored(new THREE.ConeGeometry(5, 7, 8).rotateX(Math.PI).translate(0, -3.5, 0), '#8a6a4a'), Cy(5, 5, .8, 0, .4, 0, '#6fb84a', 8), Cone(1.2, 4, 1.5, 2.8, 0, '#2f6a2a', 8), Cone(1, 3.4, -1.8, 2.5, 1, '#3f7a3a', 8), B(1.6, 1.4, 1.6, -1, 1.5, -1.8, '#f6f2ec'), colored(new THREE.ConeGeometry(1.3, 1, 4).rotateY(Math.PI / 4).translate(-1, 2.7, -1.8), '#c8102e')]), vc)); const wf = new THREE.Mesh(new THREE.PlaneGeometry(1, 14), new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: .55, side: THREE.DoubleSide })); wf.position.set(4.9, -6, 0); wf.rotation.y = Math.PI / 2; is.add(wf); is.position.y = 18 + r() * 14; g.add(is); const ph = r() * 6; upd.push(t => { is.position.y += Math.sin(t * .5 + ph) * .01; is.rotation.y = Math.sin(t * .1 + ph) * .2; }); }]);
      add(() => [[], 50, 100, 1, g => { const z = new THREE.Group(); z.add(new THREE.Mesh(merge([Sp(4, 0, 0, 0, '#c9ced3', 3, 1, 1), B(4, 1.2, 1.4, 0, -4.4, 0, '#8a6a42'), ...[0, 1, 2, 3].map(i => colored(new THREE.BoxGeometry(.1, 2.4, 2.4).rotateX(Math.PI / 4).translate(11, 0, 0).rotateX(i * Math.PI / 2), '#8a8f96'))]), vc)); g.add(z); upd.push(t => { z.position.set(Math.sin(t * .03) * 80, 30 + Math.sin(t * .2) * 3, 0); z.rotation.y = Math.cos(t * .03) > 0 ? 0 : Math.PI; }); }]);
      add(() => [[Cy(8, 8, 3, 0, -1, 0, '#ffffff', 16), ...[-5, 5].flatMap(x => [Cy(1.5, 1.5, 12, x, 6, 0, '#f6f8fa', 12), Cone(1.8, 4, x, 14, 0, '#ff8fd0', 12)]), B(8, 7, 5, 0, 3.5, 0, '#f6f8fa'), ...[-3, -1, 1, 3].map(x => B(1, 1, 5.2, x, 7.5, 0, '#f6f8fa')), Cy(2, 2, 8, 0, 9, -1, '#f6f8fa', 12), Cone(2.4, 5, 0, 15.5, -1, '#b48cff', 12), B(2, 3, .1, 0, 1.5, 2.53, '#f5c542')]], 60, 110);
      add(() => [[], 70, 130, .8, g => { const wh = new THREE.Group(); wh.add(new THREE.Mesh(merge([Sp(6, 0, 0, 0, '#5f8fc0', 2.4, 1, 1), Sp(5, 2, -1.5, 0, '#e8eef4', 2, .5, .9), colored(new THREE.ConeGeometry(3, 5, 4).scale(1, 1, .2).rotateZ(Math.PI / 2).translate(-17, 0, 0), '#5f8fc0'), ...[-1, 1].map(s => colored(new THREE.ConeGeometry(1.5, 6, 4).scale(1, 1, .2).rotateX(s * 1.2).translate(4, -2, s * 5), '#5f8fc0')), Sp(.4, 10, .8, 5.4, '#1b1b1d'), Sp(.4, 10, .8, -5.4, '#1b1b1d')]), vc)); g.add(wh); upd.push(t => { wh.position.set(Math.sin(t * .025) * 140, 55 + Math.sin(t * .3) * 6, Math.cos(t * .02) * 30); wh.rotation.y = Math.cos(t * .025) > 0 ? 0 : Math.PI; wh.rotation.z = Math.sin(t * .5) * .08; }); }]);
    }
    if (T('lava')) {
      // Lavafontänen, Dampfschlote, Obsidiansäulen, Warnschild, jemand röstet Marshmallows, Feuersalamander
      add(() => [[Cone(3, 3, 0, 1.5, 0, '#2b2422', 10), colored(new THREE.CircleGeometry(1.2, 12).rotateX(-Math.PI / 2).translate(0, 3.02, 0), '#ff6a1a')], 15, 40, 1, g => { const drops = []; for (let i = 0; i < 10; i++) { const d_ = new THREE.Mesh(new THREE.SphereGeometry(.25, 6, 4), glow(i % 2 ? 0xff8a1a : 0xffd23f)); g.add(d_); drops.push([d_, r() * 6, .7 + r() * .6]); } upd.push(t => drops.forEach(([d_, ph, sp]) => { const u = ((t * sp + ph) % 2) / 2; d_.position.set(Math.cos(ph * 3) * u * 3, 3 + 9 * u - 12 * u * u, Math.sin(ph * 3) * u * 3); })); }]);
      add(() => [[...[0, 1, 2, 3, 4].map(i => colored(new THREE.CylinderGeometry(.5 + (i % 2) * .2, .7, 3 + i * 1.3, 6).translate(-3 + i * 1.5, (3 + i * 1.3) / 2, (i % 2) * .8), '#15121a'))]], 10, 30, 1.2);
      add(() => [[Cy(.8, 1.2, 1.2, 0, .6, 0, '#3a2e2a', 8)], 8, 20, 1, g => { const pf = []; for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.7, 8, 6), new THREE.MeshLambertMaterial({ color: 0xe8e8e8, transparent: true, opacity: .4, depthWrite: false })); g.add(s); pf.push(s); } upd.push(t => pf.forEach((s, i) => { const u = (t * .4 + i / 5) % 1; s.position.set(Math.sin(t + i) * .3, 1.2 + u * 7, 0); s.scale.setScalar(.6 + u * 2); s.material.opacity = .45 * (1 - u); })); }]);
      add(() => [[...person({ shirt: '#f5c542', sit: true, z: -.4 }), B(1, .3, .6, 0, .15, -.4, '#3a2e2a'), colored(new THREE.CylinderGeometry(.015, .015, 1.6, 4).rotateX(1.1).translate(0, .9, .4), '#8a6a42'), Sp(.08, 0, .55, 1.1, '#f6f2ec', 1, 1.3, 1), colored(new THREE.CircleGeometry(.7, 10).rotateX(-Math.PI / 2).translate(0, .03, 1.4), '#ff6a1a')], 6, 10, 1, g => signPost(g, 'ACHTUNG HEISS!', 2.2, -.4, 1.6, .5, 1.4, '#ff6a1a', '#1b1b1d')]);
      add(() => [[], 6, 12, 1, g => { const sal = new THREE.Mesh(merge([Sp(.2, 0, .12, 0, '#1b1b1d', 1, .6, 2.4), Sp(.14, 0, .14, -.5, '#1b1b1d'), colored(new THREE.ConeGeometry(.1, .6, 5).rotateX(Math.PI / 2).translate(0, .1, .75), '#1b1b1d'), ...[0, 1, 2, 3].map(i => Sp(.06, (i % 2 ? .1 : -.1), .22, -.3 + i * .2, '#ff8a1a'))]), vc); g.add(sal); upd.push(t => { sal.position.x = Math.sin(t * .5) * 3; walk(g, sal); sal.rotation.y = Math.cos(t * .5) > 0 ? -Math.PI / 2 : Math.PI / 2; }); }]);
    }
    if (T('mushroom')) {
      // Pilzhäuschen mit Tür und Fenstern, Riesen-Schnecke, Frosch auf dem Pilz, Feenringe mit leuchtenden Feen
      add(() => [[Cy(1.6, 1.9, 3.4, 0, 1.7, 0, '#f2ece0', 14), colored(new THREE.SphereGeometry(3.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .7, 1).translate(0, 3.3, 0), ['#c8102e', '#8a4fc0', '#2f8fe0'][r() * 3 | 0]), ...[...Array(7)].map((_, i) => Sp(.35, Math.cos(i) * 2, 4.6 - (i % 3) * .3, Math.sin(i) * 2, '#f6f2ec', 1, .4, 1)), B(.9, 1.6, .1, 0, .8, 1.78, '#6b4a2e'), Sp(.07, .3, .8, 1.85, '#f5c542'), colored(new THREE.CircleGeometry(.35, 12).translate(-.9, 2.2, 1.7).rotateY(-.4), '#f5d36a'), Cy(.2, .2, 1.4, 1, 5, -.6, '#8a7a6a', 6)], 8, 22, 1.3, g => { const l = new THREE.PointLight(0xffd480, 0, 6); l.position.set(0, 1.4, 2.4); g.add(l); }]);
      add(() => [[], 7, 12, 1, g => { const sn = new THREE.Mesh(merge([Sp(.5, 0, .25, 0, '#c9b08a', 2.6, .4, .8), colored(new THREE.TorusGeometry(.55, .3, 8, 16).translate(-.2, 1, 0), '#a0603a'), ...[-1, 1].map(s => colored(new THREE.CylinderGeometry(.04, .04, .5, 4).rotateZ(s * .3).translate(1.3 + s * .1, .7, 0), '#c9b08a')), ...[-1, 1].map(s => Sp(.07, 1.3 + s * .18, .95, 0, '#1b1b1d'))]), vc); g.add(sn); upd.push(t => { sn.position.x = -6 + ((t * .15) % 12); walk(g, sn, 0, true); sn.scale.x = 1 + Math.sin(t * 2) * .05; }); }]);
      add(() => [[Cy(.4, .5, 2, 0, 1, 0, '#f2ece0', 10), colored(new THREE.SphereGeometry(1.4, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .6, 1).translate(0, 2, 0), '#c8102e')], 6, 10, 1, g => { const fr = new THREE.Mesh(merge([Sp(.4, 0, 0, 0, '#4fb84a', 1, .7, 1.1), ...[-1, 1].flatMap(s => [Sp(.13, s * .2, .25, -.25, '#4fb84a'), Sp(.07, s * .2, .3, -.33, '#1b1b1d')])]), vc); fr.position.y = 2.95; g.add(fr); upd.push(t => { fr.position.y = 2.95 + Math.max(0, Math.sin(t * 1.5)) * .6; }); }]);
      add(() => [[...[...Array(12)].flatMap((_, i) => { const a = i / 12 * Math.PI * 2; return [Cy(.05, .06, .25, Math.cos(a) * 2, .12, Math.sin(a) * 2, '#f2ece0', 5), Sp(.15, Math.cos(a) * 2, .27, Math.sin(a) * 2, '#f5d36a', 1, .5, 1)]; })], 6, 10, 1, g => { for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(.1, 6, 4), glow([0x9bffef, 0xffb0f0, 0xfff07a, 0xb0c0ff][i])); g.add(f); upd.push(t => { f.position.set(Math.cos(t * .8 + i * 1.6) * 1.6, 1 + Math.sin(t * 2 + i) * .4, Math.sin(t * .8 + i * 1.6) * 1.6); }); } }]);
    }
    // Verteilen: reihum über die ganze Strecke, große Dinge weiter weg, nie in Orten oder Tunneln
    if (LM.length) {
      const n = Math.min(26, Math.max(LM.length, Math.round(R.total / 650)));
      for (let i = 0; i < n; i++) {
        const L = LM[i % LM.length]; if (L.w8 < 1 && r() > L.w8) continue;
        for (let tries = 0; tries < 10; tries++) {
          const d = R.total * ((i + .2 + r() * .6) / n), sd = r() < .5 ? -1 : 1, off = sd * (EDGE + L.minO + r() * (L.maxO - L.minO)), p = at(d, off);
          if (R.towns.some(t => d > t.from - 60 && d < t.to + 60) || R.tunnelAt(d, 30) || !free(p.x, p.z, EDGE + Math.min(L.minO, 6)) || wet(p)) continue;
          const [parts, extra] = L.fn(); place(d, off, parts, { extra }).userData.lm = true; (R.mapMarks ||= []).push({ x: p.x, z: p.z, k: L.minO >= 25 ? 'big' : 'lm' }); break; // für die Karte
        }
      }
    }
  }

  /* ================= Witzige Szenen ================= */
  const has = (...l) => l.includes(key);
  const scenes = [];
  const helmet = (c = '#ff6a3d') => (x, y, z) => [Sp(.17, x, y - .05, z, c, 1, .7, 1.25)];
  const bike = (x, y, z, c = '#2a2d31', rot = 0) => { const g = [...[-.55, .55].map(wx => colored(new THREE.CylinderGeometry(.33, .33, .04, 16).rotateX(Math.PI / 2).translate(wx, .35, 0), '#151618')), B(1.1, .05, .05, 0, .55, 0, c), B(.05, .4, .05, .1, .7, 0, c), B(.05, .5, .05, .55, .65, 0, c), B(.3, .05, .12, .1, .92, 0, '#1b1e22'), B(.05, .05, .5, .55, .92, 0, '#1b1e22')];
    return g.map(q => { q.rotateY(rot); q.translate(x, y, z); return q; }); };
  // Schneemann mit Fahrradhelm neben seinem Rad
  if (has('alpine', 'fjord')) scenes.push(() => [[...person({ shirt: '#f4f4f0', pants: '#5a3a22', x: 0, z: -.3, hat: (x, y, z) => [Cy(.22, .22, .06, x, y - .05, z, '#2e5a2a', 12), Cy(.13, .15, .22, x, y + .07, z, '#2e5a2a', 10)] }), B(.44, .3, .27, 0, 1.5, -.3, '#c8102e'), colored(new THREE.CylinderGeometry(.03, .12, 3.4, 8).rotateX(Math.PI / 2 - .25).translate(0, 1.1, 1.3), '#8a5a34'), colored(new THREE.CylinderGeometry(.2, .05, .45, 10).rotateX(-.4).translate(0, .35, 2.95), '#8a5a34')], 'Alphornbläser', g => signPost(g, 'TRÖÖÖT!', 1.8, -.6, 1.4, .5, 1.6)]);
  if (has('winter')) scenes.push(() => [[Sp(.75, 0, .7, 0, '#f6f8fa'), Sp(.55, 0, 1.75, 0, '#f6f8fa'), Sp(.38, 0, 2.55, 0, '#f6f8fa'), colored(new THREE.ConeGeometry(.07, .4, 8).rotateX(Math.PI / 2).translate(0, 2.55, .5), '#ff7a1a'), ...helmet()(0, 3.0, 0), Sp(.05, -.12, 2.65, .34, '#1b1b1d'), Sp(.05, .12, 2.65, .34, '#1b1b1d'), B(.9, .12, .12, 0, 2.2, .3, '#c8102e'), B(.12, .5, .1, .25, 1.95, .5, '#c8102e'), ...bike(1.6, 0, 0, '#3fa7f5', Math.PI / 2)], 'Schneemann']);
  // Yeti winkt hinter einem Felsen hervor
  if (has('alpine', 'himalaya', 'winter')) scenes.push(() => { const parts = [colored(new THREE.DodecahedronGeometry(2.2, 0).scale(1.4, .9, 1).translate(0, 1.2, 1.2), '#8a8f94'), Sp(1, 0, 2.6, 0, '#eef1f4', .8, 1.1, .7), Sp(.5, 0, 3.8, .1, '#eef1f4'), B(.5, .2, .1, 0, 3.75, .55, '#5a6a7a'), Sp(.06, -.15, 3.95, .55, '#1b1b1d'), Sp(.06, .15, 3.95, .55, '#1b1b1d')];
    return [parts, 'Yeti', g => { const arm = new THREE.Mesh(merge([B(.3, 1.3, .3, 0, .65, 0, '#eef1f4'), Sp(.22, 0, 1.35, 0, '#eef1f4')]), vc); arm.position.set(.75, 3.1, .1); g.add(arm); upd.push(t => { arm.rotation.z = -.6 + Math.sin(t * 5) * .5; }); }]; });
  // Kuh macht Pause auf der Parkbank
  if (has('alpine', 'meadow', 'farm', 'plains', 'lake', 'tuscany')) scenes.push(() => [[B(2.6, .12, .7, 0, .55, 0, '#8a5a32'), B(2.6, .7, .1, 0, .95, -.35, '#8a5a32'), ...[-1.1, 1.1].map(x => B(.1, .55, .6, x, .28, 0, '#3a3a3a'))], 'Kuh auf der Bank', g => { const c = new THREE.Mesh(G('cow'), vc); c.rotation.x = -.55; c.position.set(0, .2, .55); c.scale.setScalar(.75); g.add(c); signPost(g, 'KUH-PAUSE', 2.8, -.3, 1.8, .55, 1.4); }]);
  // Vogelscheuche im Radtrikot mit Helm, Krähen auf den Armen
  if (has('farm', 'meadow', 'plains', 'autumn', 'lavender', 'tuscany')) scenes.push(() => [[B(.12, 2.4, .12, 0, 1.2, 0, '#6b4a2e'), B(2.4, .1, .1, 0, 1.9, 0, '#6b4a2e'), B(.6, .8, .3, 0, 1.75, 0, '#f5c542'), B(.62, .15, .32, 0, 1.75, 0, '#2f5fa8'), B(2.2, .25, .28, 0, 1.92, 0, '#f5c542'), Sp(.25, 0, 2.45, 0, '#d9b48a'), ...helmet('#3fa7f5')(0, 2.75, 0), B(.6, .12, .12, 0, 1.3, 0, '#a88a4a'), ...[-1, 1].map(s => Sp(.12, s * 1, 2.15, 0, '#1b1b1d', 1, .8, 1.4))], 'Vogelscheuche']);
  // Sofa mitten in der Wiese: jemand schaut den Radlern zu und jubelt
  if (has('meadow', 'plains', 'farm', 'lake', 'autumn', 'forest', 'coast')) scenes.push(() => [[B(2.6, .5, 1, 0, .45, 0, '#7a2a3a'), B(2.6, .9, .3, 0, .9, -.4, '#7a2a3a'), B(.3, .6, 1, -1.3, .7, 0, '#6a2232'), B(.3, .6, 1, 1.3, .7, 0, '#6a2232'), ...person({ shirt: '#2e9b4e', sit: true, x: -.5, y: .3, z: -.1 }), B(.4, .3, .3, -.2, .8, .3, '#e8322f'), Sp(.06, -.2, .98, .3, '#f8f4e0'), B(.5, .5, .5, 1.8, .25, .5, '#8a6a48'), B(.5, .35, .05, 1.8, .7, .5, '#1b1e22')], 'Sofa-Fan', g => { const arm = new THREE.Mesh(B(.1, .55, .1, 0, .27, 0, '#2e9b4e'), vc); arm.position.set(-.2, 1.25, -.1); g.add(arm); upd.push(t => { arm.rotation.z = Math.sin(t * 7) * .6; }); }]);
  // Gartenzwerge beim Radrennen
  if (has('forest', 'meadow', 'autumn', 'sakura')) scenes.push(() => { const P = []; for (let i = 0; i < 4; i++) { const x = -2.4 + i * 1.6, c = ['#c8102e', '#2f5fa8', '#2e9b4e', '#f5c542'][i]; P.push(...bike(0, 0, 0, '#2a2d31', 0).map(q => q.scale(.45, .45, .45).translate(x, 0, 0)), B(.22, .3, .18, x, .55, 0, c), Sp(.12, x, .8, 0, '#f1c9a5'), Cone(.13, .3, x, 1.0, 0, '#c8102e'), Cone(.1, .18, x, .72, .08, '#f4f4f0')); } return [P, 'Zwergen-Rennen', g => signPost(g, 'TOUR DE ZWERG', 0, -1.4, 2.6, .6, 1.3)]; });
  // Ufo zieht eine Kuh hoch
  if (has('plains', 'desert', 'meadow', 'savanna', 'farm')) scenes.push(() => [[], 'Ufo', g => { const ufo = new THREE.Group(); ufo.add(new THREE.Mesh(merge([Sp(3, 0, 0, 0, '#aab2ba', 1, .25, 1), Sp(1.3, 0, .55, 0, '#8fe0ff', 1, .8, 1)]), vc)); const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 2.4, 9, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xcfffb0, transparent: true, opacity: .25, side: THREE.DoubleSide, depthWrite: false })); beam.position.y = -4.6; ufo.add(beam); ufo.position.y = 11; g.add(ufo); const cow = new THREE.Mesh(G('cow'), vc); g.add(cow); upd.push(t => { ufo.rotation.y = t * .8; ufo.position.y = 11 + Math.sin(t) * .3; cow.position.y = 1.5 + Math.sin(t * .7) * 1.2; cow.rotation.z = Math.sin(t * .9) * .4; }); }]);
  // Rom: zwei Legionäre mit Transparent „AVE CYCLISTA!“
  if (key === 'rome') scenes.push(() => { const leg = x => [...person({ shirt: '#b3261e', pants: '#d9b48a', x, arms: 'up', hat: (x2, y2, z2) => [Sp(.2, x2, y2 - .05, z2, '#c9a13a', 1, .8, 1.1), B(.06, .3, .4, x2, y2 + .15, z2, '#b3261e')] }), B(.5, .5, .3, x, 1.3, .02, '#c9a13a')]; return [[...leg(-1.4), ...leg(1.4)], 'Legionäre', g => { const s = sign('AVE CYCLISTA!', 3.2, .8, '#f2ead8', '#b3261e'); s.position.set(0, 2.45, .2); g.add(s); }]; });
  // Rom: Pizza-Stand (ein paar Jahrhunderte zu früh)
  if (key === 'rome') scenes.push(() => [[B(3, 1.1, 1.4, 0, .55, 0, '#8a5a32'), B(3.3, .1, 1.7, 0, 2.4, 0, '#b3261e'), ...[-1.4, 1.4].map(x => B(.1, 2.4, .1, x, 1.2, .6, '#6b4a2e')), Cy(.4, .4, .04, -.6, 1.13, .1, '#e8b24a', 14), Cy(.4, .4, .04, .5, 1.13, .1, '#e8b24a', 14), ...person({ shirt: '#f4f4f0', pants: '#f4f4f0', x: 0, z: -.9, hat: (x2, y2, z2) => [Cy(.18, .16, .3, x2, y2 + .1, z2, '#f4f4f0')] })], 'Pizza', g => { const s = sign('PIZZA · ANNO 79', 2.6, .6, '#f2ead8', '#2e7d4f'); s.position.set(0, 2.8, .2); g.add(s); }]);
  // Ägypten: joggende Mumie (läuft neben der Straße hin und her)
  if (key === 'egypt') scenes.push(() => [[], 'Mumie', g => { const m = new THREE.Group(), P = person({ shirt: '#e8e0c8', pants: '#e8e0c8', skin: '#e8e0c8', arms: 'front' }); for (let k = 0; k < 6; k++) P.push(B(.46, .04, .3, 0, .3 + k * .28, .01, '#cfc6a8')); m.add(new THREE.Mesh(merge(P), vc)); g.add(m); upd.push(t => { m.position.x = Math.sin(t * .25) * 14; m.rotation.y = Math.cos(t * .25) > 0 ? Math.PI / 2 : -Math.PI / 2; walk(g, m, Math.abs(Math.sin(t * 6)) * .12); }); signPost(g, 'MUMIEN-MARATHON', 0, -3, 3, .7, 1.6); }]);
  // Ägypten: Kamel-Parkplatz
  if (key === 'egypt') scenes.push(() => [[B(6, .03, 3, 0, .02, 0, '#e8dcc0'), ...[-1, 1, 3].map(x => B(.08, .02, 3, x - 1, .05, 0, '#f6f6f2'))], 'Kamel-Parkplatz', g => { for (const x of [-2, 0]) { const c = new THREE.Mesh(G('camel'), vc); c.position.set(x, 0, 0); g.add(c); } signPost(g, 'P · NUR KAMELE', 3.6, -1, 2.2, .6, 1.8, '#2f5fa8', '#ffffff'); }]);
  // Mittelalter: schlafender Drache mit Schild „Bitte nicht wecken“
  if (key === 'medieval') scenes.push(() => { const gr = '#3f7a3a'; return [[Sp(2.2, 0, 1.6, 0, gr, 1.4, .8, 1), Sp(.9, 3.2, 1, .6, gr, 1.2, .8, .9), Cone(.18, .5, 3.4, 1.8, .4, '#e8e0c8'), Cone(.18, .5, 3.0, 1.8, .4, '#e8e0c8'), colored(new THREE.ConeGeometry(.7, 4.5, 6).rotateZ(Math.PI / 2).translate(-4.3, .9, -.4), gr), ...[-1, 1].map(s => colored(new THREE.ConeGeometry(1.6, .1, 3).scale(1.6, 1, 1).translate(0, 3, s * 1.2), '#2f6a2a')), ...[0, 1, 2, 3, 4].map(i => Cone(.25, .6, -2 + i, 3.1, 0, '#c8a23a', 4))], 'Drache', g => { signPost(g, 'BITTE NICHT WECKEN', 0, 3.2, 3, .6, 1.5); const zz = new THREE.Group(); for (let i = 0; i < 3; i++) { const s = sign('Z', .4 + i * .15, .4 + i * .15, 'rgba(0,0,0,0)', '#ffffff'); s.position.set(3.4 + i * .5, 2.4 + i * .6, .6); zz.add(s); } g.add(zz); upd.push(t => { zz.position.y = (t * .4) % 1; }); }]; });
  // Wikinger im Badezuber mit dampfendem Wasser
  if (key === 'viking') scenes.push(() => [[Cy(1.4, 1.3, 1.2, 0, .6, 0, '#7a5a3a', 14), Cy(1.32, 1.32, .05, 0, 1.12, 0, '#5f9ab0', 14), ...[0, 1, 2].map(i => colored(new THREE.TorusGeometry(1.37, .05, 6, 24).rotateX(Math.PI / 2).translate(0, .2 + i * .4, 0), '#3a3a3a')), Sp(.22, 0, 1.45, 0, '#e0ac85'), Sp(.24, 0, 1.6, 0, '#7a5a3a', 1, .5, 1), ...[-1, 1].map(s => colored(new THREE.ConeGeometry(.07, .35, 8).rotateZ(-s * .6).translate(s * .25, 1.75, 0), '#efe8d8')), Sp(.2, 0, 1.3, .15, '#c97a3a', 1, 1.2, .6), B(.08, .5, .08, .5, 1.4, .2, '#e0ac85'), Cy(.08, .08, .2, .55, 1.72, .2, '#c9a13a', 8)], 'Wikinger-Wellness']);
  // Dschungel: Faultier hängt am Schild „LANGSAM“, Affe auf Mini-Fahrrad fährt Kreise
  if (key === 'jungle') scenes.push(() => [[B(.12, 3, .12, 0, 1.5, 0, '#7a7f84')], 'Faultier', g => { const s = sign('LANGSAM!', 1.6, .8, '#f5c542', '#1b1b1d'); s.position.set(0, 2.8, .08); g.add(s); g.add(new THREE.Mesh(merge([Sp(.35, 0, 2.05, .25, '#8a7a62', .9, 1.2, .8), Sp(.18, 0, 2.5, .38, '#a8987e'), B(.08, .5, .08, -.15, 2.35, .2, '#8a7a62'), B(.08, .5, .08, .15, 2.35, .2, '#8a7a62')]), vc)); }]);
  if (key === 'jungle') scenes.push(() => [[], 'Affe auf dem Rad', g => { const m = new THREE.Group(); m.add(new THREE.Mesh(merge([...bike(0, 0, 0, '#e8322f', 0).map(q => q.scale(.5, .5, .5)), ...[0].map(() => colored(new THREE.SphereGeometry(.15, 8, 6).translate(0, .62, 0), '#6b4a30')), Sp(.12, .08, .85, 0, '#6b4a30'), Sp(.07, .15, .86, 0, '#d9b48a')]), vc)); g.add(m); upd.push(t => { const a = t * .9; m.position.set(Math.cos(a) * 2.5, 0, Math.sin(a) * 2.5); m.rotation.y = -a; }); }]);
  // Piraten: Sonnenbad auf der Schatztruhe mit Sonnenschirm und Papagei
  if (key === 'pirate') scenes.push(() => [[B(2, .12, .7, 0, .45, 0, '#f2f2ee').rotateX(-.25), ...[-.9, .9].map(x => B(.06, .45, .6, x, .22, 0, '#8a6a48')), ...person({ shirt: '#1b1b1d', pants: '#f2f2ee', sit: true, x: -.2, y: .2, hat: (x2, y2, z2) => [Cone(.32, .35, x2, y2 + .05, z2, '#1b1b1d', 3)] }), B(1.2, .7, .8, 1.8, .35, .4, '#6b4a2e'), B(1.25, .1, .85, 1.8, .7, .4, '#c9a13a'), Cy(.04, .04, 2.6, -1.4, 1.3, -.2, '#f2f2ee', 6), colored(new THREE.ConeGeometry(1.4, .6, 10).translate(-1.4, 2.6, -.2), '#e8322f'), Sp(.15, 1.6, 1.1, .4, '#2e9b4e', 1, 1.3, 1), Sp(.08, 1.6, 1.32, .5, '#e8322f')], 'Piraten-Urlaub']);
  // Savanne: Giraffe liest das Warnschild ganz oben
  if (key === 'savanna') scenes.push(() => [[], 'Giraffe am Schild', g => { const gi = new THREE.Mesh(G('giraffe'), vc); gi.position.set(0, 0, -1.6); g.add(gi); const s = sign('ACHTUNG: RADFAHRER', 2.6, .9, '#f5c542', '#1b1b1d'); s.position.set(0, 4.6, .1); g.add(s); g.add(new THREE.Mesh(B(.12, 4.6, .12, 0, 2.3, 0, '#7a7f84'), vc)); }]);
  // Küste, Tropen, See: riesige Quietscheente
  if (has('coast', 'tropical', 'lake', 'fjord')) scenes.push(() => [[Sp(1.6, 0, 1.2, 0, '#ffd23f', 1.3, .9, 1), Sp(.9, .2, 2.6, .9, '#ffd23f'), colored(new THREE.ConeGeometry(.35, .8, 8).rotateX(Math.PI / 2).translate(.2, 2.5, 2), '#ff8a1a'), Sp(.12, -.15, 2.85, 1.65, '#1b1b1d'), Sp(.12, .55, 2.85, 1.65, '#1b1b1d')], 'Riesenente']);
  // Wüste: Kaktus mit Sonnenbrille, Strohhut und Schild
  if (has('desert', 'egypt')) scenes.push(() => [[Cy(.4, .45, 3, 0, 1.5, 0, '#3f7a3a', 8), Cy(.25, .25, 1.2, -.7, 1.8, 0, '#3f7a3a', 8), Cy(.25, .25, 1, .7, 2.2, 0, '#3f7a3a', 8), B(.25, .25, .25, -.45, 1.4, 0, '#3f7a3a'), B(.25, .25, .25, .45, 1.8, 0, '#3f7a3a'), B(.6, .14, .06, 0, 2.6, .42, '#1b1b1d'), Cy(.7, .7, .05, 0, 3.05, 0, '#e8c86a', 14), Cy(.35, .4, .35, 0, 3.25, 0, '#e8c86a', 14)], 'Cooler Kaktus', g => signPost(g, 'FREE HUGS', 1.8, .2, 1.4, .5, 1.1)]);
  // Kirschblüten: Teezeremonie mit Katze
  if (key === 'sakura') scenes.push(() => [[B(2.4, .08, 2.4, 0, .04, 0, '#d9c890'), B(1, .3, .6, 0, .15, 0, '#3a2a20'), Cy(.08, .1, .15, -.2, .37, 0, '#efe8dc', 8), Cy(.08, .1, .15, .2, .37, 0, '#efe8dc', 8), ...person({ shirt: '#c8102e', pants: '#c8102e', sit: true, z: -.9 }), B(.3, .25, .4, .9, .12, .4, '#5a5a60'), Sp(.12, .9, .38, .6, '#5a5a60')], 'Teezeremonie']);
  // Herbst/Wald: Bär sammelt Pilze mit Körbchen
  if (has('autumn', 'forest', 'ridge')) scenes.push(() => [[Sp(1, 0, 1.2, 0, '#5a3a22', .7, 1, .55), Sp(.45, 0, 2.3, .1, '#5a3a22'), Sp(.2, 0, 2.2, .5, '#7a5a3a'), ...[-1, 1].map(s => Sp(.14, s * .32, 2.65, .05, '#5a3a22')), B(.3, .5, .3, -.5, .25, .1, '#5a3a22'), B(.3, .5, .3, .5, .25, .1, '#5a3a22'), Cy(.35, .3, .35, .7, .9, .5, '#a88a4a', 10), ...[0, 1, 2].map(i => Sp(.12, .6 + i * .1, 1.15, .5, '#c8102e', 1, .6, 1))], 'Bär mit Pilzkorb']);
  // Himalaya: Mönch auf dem Einrad mit Gebetsfahnen
  if (key === 'himalaya') scenes.push(() => [[...person({ shirt: '#c25a1a', pants: '#c25a1a', y: .9, arms: 'up' }), colored(new THREE.CylinderGeometry(.45, .45, .06, 16).rotateX(Math.PI / 2).translate(0, .45, 0), '#1b1b1d'), B(.05, .5, .05, 0, .7, 0, '#9aa0a6'), ...[0, 1, 2, 3, 4, 5].map(i => B(.5, .35, .02, -3 + i * .6, 3.2 - Math.abs(i - 2.5) * .15, -1, ['#2f5fa8', '#f4f4f0', '#c8102e', '#2e9b4e', '#f5c542', '#2f5fa8'][i]))], 'Einrad-Mönch']);

  // Szenen über die Strecke verteilen (nicht in Orten, nicht im Tunnel), höchstens 6 je Fahrt
  const list = scenes.slice(0, 6), n = list.length, shown = [];
  for (let i = 0; i < n; i++) {
    for (let tries = 0; tries < 12; tries++) {
      const d = R.total * ((i + .4 + r() * .35) / n) % R.total, side = (i + tries) % 2 ? 1 : -1, off = side * (EDGE + 4.5 + r() * 2.5), p = at(d, off);
      if (R.towns.some(t => d > t.from - 60 && d < t.to + 60) || R.tunnelAt(d, 40) || !free(p.x, p.z, EDGE + 4) || wet(p)) continue;
      const [parts, name, extra] = list[i](); const g = place(d, off, parts, { extra }); g.scale.setScalar(1.3); shown.push({ d, name }); break;
    }
  }
  // Dschungel: Affenhorde als Belohnung (nach einem geschafften harten Intervall oder Anstieg) – rennt ein Stück neben dem Fahrer her
  if (key === 'jungle') {
    const horde = []; let left = 0, total = 0;
    for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(G('monkeyRun'), vc); m.visible = false; m.castShadow = true; scene.add(m); horde.push({ m, lat: (i % 2 ? 1 : -1) * ((R.roadW || 3.3) + .8 + (i % 4) * .9), off: -6 + (i * 3.7) % 20, ph: Math.random() * 6, sp: .9 + Math.random() * .25 }); }
    w.monkeyParade = (dur = 14) => { left = total = dur; horde.forEach(h => { h.cur = -18 - Math.random() * 8; }); };
    upd.push((t, dt) => {
      if (left <= 0) { if (horde[0].m.visible) horde.forEach(h => { h.m.visible = false; }); return; }
      left -= dt; const st = w.lastSt; if (!st) return; const out = left < 2.5; // am Ende biegen sie in den Wald ab
      for (const h of horde) {
        h.cur += ((h.off) - h.cur) * Math.min(1, dt * .8 * h.sp); // erst von hinten aufholen, dann neben dem Fahrer bleiben
        const d = st.dist + h.cur, lat = h.lat + (out ? Math.sign(h.lat) * (2.5 - left) * 6 : 0), hop = Math.abs(Math.sin(t * 9 * h.sp + h.ph)) * .45;
        const hd = R.headAt(d), x = R.xAt(d) + Math.cos(hd) * lat, z = R.zAt(d) + Math.sin(hd) * lat;
        h.m.position.set(x, Math.max(R.heightAt(x, z), R.eleAt(d)) + hop, z); h.m.rotation.set(Math.sin(t * 9 * h.sp + h.ph) * .14, -hd + (out ? Math.sign(h.lat) * -.9 : 0), 0); h.m.visible = true;
      }
    });
  }
  const life = w.Q?.ultra ? buildCrossers(w, R, key, { colored, merge, G }) : null;
  w.crossers = life;
  if (life) upd.push((t, dt) => life.step(w.lastSt, dt));
  return { scenes: shown, update: (st, dt) => { w.lastSt = st; dt = Math.min(dt, .1); const t = performance.now() / 1000; for (const f of upd) f(t, dt); } };
}

/* ================= Lebewesen, die durchs Bild ziehen (nur Ultra) =================
   Affen schwingen an Lianen über den Weg, Vögel, Papageien, Schmetterlinge und Libellen fliegen vorbei, Mäuse, Hasen,
   Murmeltiere, Eidechsen und Krabben flitzen über die Straße, Drachen kreisen über dem Mittelalter, Vogelschwärme in V-Form
   ziehen in der Ferne. Alles startet kurz vor dem Fahrer, damit man es auch sieht, und verschwindet danach wieder. */
function buildCrossers(w, R, key, { colored, merge, G }) {
  const scene = w.scene, vc = w.vcMat, B = (a, b, c, x, y, z, col) => colored(new THREE.BoxGeometry(a, b, c).translate(x, y, z), col), Sp = (r, x, y, z, col, sx = 1, sy = 1, sz = 1) => colored(new THREE.SphereGeometry(r, 8, 6).scale(sx, sy, sz).translate(x, y, z), col);
  const wingGeo = (len, wid, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -wid / 2, len, 0, 0, 0, 0, wid / 2], 3)); g.computeVertexNormals(); return colored(g, col); };
  const wingMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  // Flügelwesen: Körper + zwei Flügel (schlagen), Vorderseite −z
  const flyer = (body, len, wid, col) => { const g = new THREE.Group(); g.add(new THREE.Mesh(body, vc)); const wl = new THREE.Mesh(wingGeo(len, wid, col), wingMat), wr = new THREE.Mesh(wingGeo(-len, wid, col), wingMat); g.add(wl, wr); g.userData.wings = [wl, wr]; return g; };
  const KIND = {
    bird: () => flyer(merge([Sp(.12, 0, 0, 0, '#3a3530', .8, .8, 1.6), Sp(.07, 0, .04, -.2, '#3a3530')]), .45, .22, '#2e2a26'),
    gull: () => flyer(merge([Sp(.14, 0, 0, 0, '#f4f4f0', .8, .8, 1.7), Sp(.08, 0, .05, -.22, '#f4f4f0'), B(.03, .03, .1, 0, .04, -.32, '#f2a33a')]), .7, .25, '#e8eaec'),
    parrot: () => { const c = ['#e8322f', '#2f8fe0', '#f2c230', '#2e9b4e'][Math.random() * 4 | 0]; return flyer(merge([Sp(.13, 0, 0, 0, c, .8, .8, 1.8), Sp(.08, 0, .05, -.22, c), B(.04, .02, .35, 0, 0, .35, c)]), .45, .25, c); },
    eagle: () => flyer(merge([Sp(.3, 0, 0, 0, '#5a3a22', .8, .7, 1.8), Sp(.16, 0, .08, -.5, '#f4f0e8')]), 1.6, .6, '#4a2e18'),
    raven: () => flyer(merge([Sp(.15, 0, 0, 0, '#141414', .8, .8, 1.7), Sp(.09, 0, .05, -.25, '#141414')]), .55, .25, '#1b1b1d'),
    butterfly: () => { const c = ['#ff8a1a', '#2f8fe0', '#f2c230', '#e8507a', '#ffffff'][Math.random() * 5 | 0]; return flyer(B(.02, .02, .12, 0, 0, 0, '#1b1b1d'), .12, .14, c); },
    dragonfly: () => flyer(B(.02, .02, .22, 0, 0, 0, '#2f8fe0'), .16, .05, '#cfe8ff'),
    dragon: () => { const g = flyer(merge([Sp(1.4, 0, 0, 0, '#3f7a3a', .8, .7, 2.2), colored(new THREE.CylinderGeometry(.35, .55, 2.6, 8).rotateX(-1.1).translate(0, 1, -3.3), '#3f7a3a'), Sp(.6, 0, 1.6, -4.6, '#3f7a3a', .8, .7, 1.3), colored(new THREE.ConeGeometry(.5, 4.5, 6).rotateX(Math.PI / 2).translate(0, -.2, 4.6), '#3f7a3a'), ...[-1, 1].map(s => colored(new THREE.ConeGeometry(.12, .7, 5).translate(s * .3, 2.3, -4.4), '#e8e0c8'))]), 6, 3.5, '#2f6a2a'); g.scale.setScalar(1.4); return g; },
    mouse: () => new THREE.Mesh(merge([Sp(.08, 0, .07, 0, '#8a8580', .8, .7, 1.4), Sp(.045, 0, .09, -.11, '#8a8580'), colored(new THREE.CylinderGeometry(.008, .008, .18, 4).rotateX(Math.PI / 2).translate(0, .05, .19), '#c9a8a0')]), vc),
    rabbit: () => new THREE.Mesh(G('rabbit'), vc),
    marmot: () => new THREE.Mesh(merge([Sp(.22, 0, .2, 0, '#8a6a42', .9, .8, 1.3), Sp(.12, 0, .3, -.25, '#8a6a42'), Sp(.05, 0, .26, -.36, '#3a2a1a'), colored(new THREE.CylinderGeometry(.05, .03, .25, 5).rotateX(1.2).translate(0, .2, .32), '#6a4a2a')]), vc),
    lizard: () => new THREE.Mesh(merge([Sp(.06, 0, .04, 0, '#6a8a3a', .9, .5, 2.2), colored(new THREE.ConeGeometry(.04, .3, 5).rotateX(Math.PI / 2).translate(0, .03, .26), '#6a8a3a'), Sp(.045, 0, .05, -.16, '#6a8a3a')]), vc),
    crab: () => new THREE.Mesh(merge([Sp(.14, 0, .1, 0, '#e8502f', 1.3, .5, 1), ...[-1, 1].map(s => Sp(.06, s * .2, .12, -.12, '#e8502f')), ...[-1, 1].flatMap(s => [0, 1, 2].map(i => B(.18, .02, .02, s * .2, .05, -.05 + i * .07, '#c8402a')))]), vc),
    ptero: () => { const g = flyer(merge([Sp(.4, 0, 0, 0, '#8a5a3a', .7, .6, 2), colored(new THREE.ConeGeometry(.25, 1.6, 5).rotateX(-Math.PI / 2).translate(0, .15, -1.4), '#c9a06a'), colored(new THREE.ConeGeometry(.2, 1, 5).rotateX(Math.PI * .65).translate(0, .5, -.8), '#8a5a3a')]), 3.2, 1.4, '#a0704a'); g.scale.setScalar(1.5); return g; },
    ufo: () => { const g = new THREE.Group(); g.add(new THREE.Mesh(merge([Sp(2.2, 0, 0, 0, '#aab2ba', 1, .25, 1), Sp(.9, 0, .45, 0, '#8fe0ff', 1, .8, 1)]), vc)); const l = new THREE.Mesh(new THREE.TorusGeometry(2.1, .12, 4, 20).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9bff6a })); g.add(l); return g; },
    fish: () => { const c = ['#ff8a1a', '#3fa7f5', '#f5c542', '#e8507a', '#7bd389'][Math.random() * 5 | 0]; return flyer(merge([Sp(.2, 0, 0, 0, c, .5, .8, 1.4), Sp(.03, .08, .05, -.2, '#111')]), .01, .01, c); },
    fairy: () => { const g = new THREE.Group(), c = [0x9bffef, 0xffb0f0, 0xfff07a][Math.random() * 3 | 0]; g.add(new THREE.Mesh(new THREE.SphereGeometry(.09, 6, 4), new THREE.MeshBasicMaterial({ color: c }))); const wl = new THREE.Mesh(wingGeo(.25, .2, '#ffffff'), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .6, side: THREE.DoubleSide })), wr = new THREE.Mesh(wingGeo(-.25, .2, '#ffffff'), wl.material); g.add(wl, wr); g.userData.wings = [wl, wr]; return g; },
    gummy: () => { const c = ['#e8322f', '#2e9b4e', '#f5c542', '#ff8a1a'][Math.random() * 4 | 0]; return new THREE.Mesh(merge([Sp(.3, 0, .45, 0, c, 1, 1.2, .8), Sp(.22, 0, .95, 0, c), Sp(.08, -.15, 1.12, 0, c), Sp(.08, .15, 1.12, 0, c)]), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .85 })); },
    hopper: () => new THREE.Mesh(merge([B(.5, .7, .35, 0, 1.05, 0, '#f4f4f0'), B(.4, .5, .25, 0, 1.15, .28, '#d9dde0'), Sp(.26, 0, 1.6, 0, '#f4f4f0'), Sp(.2, 0, 1.6, -.1, '#c9a13a', 1, .8, .7), ...[-1, 1].map(s => B(.16, .7, .16, s * .13, .35, 0, '#f4f4f0'))]), vc),
    monkey: () => { const g = new THREE.Group(), m = new THREE.Mesh(G('monkey'), vc); m.rotation.x = Math.PI; m.position.y = .9; g.add(m); const li = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1, 5).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: 0x3f5a2a })); g.userData.liana = li; scene.add(li); return g; },
  };
  const T = (...l) => l.includes(key);
  // Welche Wesen wie oft (Sekunden zwischen zwei) und wie sie sich bewegen
  const plan = [];
  // seltener: Flieger und Hüpfer nur ab und zu, Kleintiere am Boden und Affen etwas öfter
  const add = (kind, every, mode, opt = {}) => { const slow = mode === 'vee' ? 3 : ['dragon', 'ufo', 'eagle', 'hopper', 'ptero'].includes(kind) ? 3 : mode === 'fly' ? 2.5 : 1.6; plan.push({ kind, every, mode, opt, slow, next: 8 + Math.random() * every * slow }); };
  if (T('jungle')) { add('monkey', 9, 'swing'); add('parrot', 6, 'fly', { h: [4, 12], n: [1, 3] }); add('butterfly', 5, 'flutter'); add('dragonfly', 8, 'flutter'); add('lizard', 12, 'run', { v: 4 }); }
  if (T('alpine', 'himalaya')) { add('marmot', 10, 'run', { v: 3.5 }); add('eagle', 18, 'fly', { h: [25, 45], v: 9 }); add('butterfly', 9, 'flutter'); }
  if (T('meadow', 'farm', 'plains', 'lake', 'autumn', 'tuscany', 'lavender', 'sakura', 'forest', 'ridge', 'rome', 'medieval')) { add('mouse', 40, 'run', { v: 4.5 }); add('rabbit', 16, 'run', { v: 6 }); add('bird', 7, 'fly', { h: [3, 9], n: [1, 4], v: 11 }); }
  if (T('meadow', 'farm', 'plains', 'lake', 'tuscany', 'lavender', 'sakura', 'autumn', 'rome')) add('butterfly', 6, 'flutter');
  if (T('lake', 'meadow', 'tropical')) add('dragonfly', 10, 'flutter');
  if (T('medieval')) { add('dragon', 30, 'fly', { h: [35, 60], v: 16, far: true }); add('raven', 14, 'fly', { h: [6, 14], n: [2, 4] }); }
  if (T('viking', 'fjord', 'winter')) add('raven', 10, 'fly', { h: [6, 16], n: [1, 3] });
  if (T('coast', 'tropical', 'pirate', 'fjord')) { add('gull', 7, 'fly', { h: [6, 16], n: [1, 3] }); add('crab', 12, 'run', { v: 1.6, side: true }); }
  if (T('egypt', 'desert', 'savanna')) { add('lizard', 9, 'run', { v: 4 }); add('eagle', 16, 'fly', { h: [20, 40], v: 9 }); }
  if (T('savanna', 'egypt')) add('bird', 9, 'fly', { h: [4, 10], n: [3, 6], v: 12 });
  if (T('dino')) { add('ptero', 9, 'fly', { h: [12, 30], n: [1, 3], v: 10 }); add('dragonfly', 8, 'flutter'); }
  if (T('moon')) { add('hopper', 10, 'run', { v: 2.5 }); add('ufo', 20, 'fly', { h: [18, 35], v: 14, far: true }); }
  if (T('space')) add('ufo', 14, 'fly', { h: [10, 30], v: 16 });
  if (T('deepsea')) { add('fish', 4, 'fly', { h: [2, 8], n: [5, 10], v: 6 }); add('fish', 9, 'flutter'); }
  if (T('mushroom')) { add('fairy', 4, 'flutter'); add('butterfly', 7, 'flutter'); }
  if (T('candy')) { add('gummy', 9, 'run', { v: 2.5 }); add('butterfly', 6, 'flutter'); }
  if (T('clouds')) add('bird', 8, 'fly', { h: [4, 14], n: [2, 5], v: 12 });
  const natural = !['space', 'moon', 'deepsea', 'candy', 'lava', 'mushroom', 'clouds', 'dino', 'toykitchen', 'toyroom'].includes(key);
  if (natural) add(T('coast', 'pirate', 'fjord', 'tropical') ? 'gull' : 'bird', 22, 'vee', { n: [7, 13] }); // Vogelzug in der Ferne
  if (!plan.length) return null;
  const pool = {}, act = [];
  const get = kind => { const p = pool[kind] ||= []; const f = p.find(o => !o.visible); if (f) return f; if (p.length >= 14) return null; const o = KIND[kind](); o.castShadow = false; scene.add(o); p.push(o); return o; };
  const wp = (d, lat, y) => { d = R.loop ? ((d % R.total) + R.total) % R.total : Math.max(0, Math.min(R.total, d)); const h = R.headAt(d); return new THREE.Vector3(R.xAt(d) + Math.cos(h) * lat, R.eleAt(d) + y, R.zAt(d) + Math.sin(h) * lat); };
  const face = (o, a, b) => { const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > 1e-6) o.rotation.y = Math.atan2(-dx, -dz); };
  const spawn = (P, d0) => {
    const o = P.opt, n = o.n ? o.n[0] + (Math.random() * (o.n[1] - o.n[0] + 1) | 0) : 1, dir = Math.random() < .5 ? 1 : -1;
    const base = d0 + (P.mode === 'vee' ? 170 + Math.random() * 150 : o.far ? 90 + Math.random() * 80 : 22 + Math.random() * 26);
    for (let i = 0; i < (P.mode === 'vee' ? n : n); i++) {
      const m = get(P.kind); if (!m) return; m.visible = true;
      const a = { m, P, t: 0, dir, d: base + (P.mode === 'vee' ? -Math.abs(i - n / 2) * 4 : (Math.random() - .5) * 5), off: P.mode === 'vee' ? Math.abs(i - n / 2) * 5 * dir * -1 : 0, h: o.h ? o.h[0] + Math.random() * (o.h[1] - o.h[0]) : 0, i, ph: Math.random() * 6 };
      a.dur = P.mode === 'swing' ? 2.6 : P.mode === 'run' ? (o.side ? 8 : 14 / (o.v || 4)) : P.mode === 'flutter' ? 7 : P.mode === 'vee' ? 45 : 60 / (o.v || 10);
      if (P.mode === 'vee') { a.h = 32 + Math.random() * 22; m.scale.setScalar(3.5); } else if (P.kind !== 'dragon') m.scale.setScalar(1);
      act.push(a);
    }
  };
  const step = (st, dt) => {
    if (!st) return; const d0 = st.dist;
    for (const P of plan) { P.next -= dt; if (P.next <= 0) { P.next = P.every * P.slow * (.6 + Math.random() * .8); spawn(P, d0); } }
    for (let k = act.length - 1; k >= 0; k--) {
      const a = act[k], m = a.m, u = (a.t += dt) / a.dur, P = a.P;
      if (u >= 1) { m.visible = false; if (m.userData.liana) m.userData.liana.visible = false; act.splice(k, 1); continue; }
      let pos, prev = m.position.clone();
      if (P.mode === 'swing') { const ang = (u * 2 - 1) * .95 * a.dir, R_ = 13, piv = wp(a.d, 0, 19); pos = wp(a.d, Math.sin(ang) * R_, 19 - Math.cos(ang) * R_ - .9); const li = m.userData.liana; li.visible = true; li.position.copy(pos).add(new THREE.Vector3(0, .9, 0)); const dv = piv.clone().sub(li.position); li.scale.set(1, dv.length(), 1); li.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.normalize()); m.rotation.y = -R.headAt(a.d) + (a.dir > 0 ? -Math.PI / 2 : Math.PI / 2); m.rotation.z = Math.sin(ang) * .5; }
      else if (P.mode === 'run') { const w_ = P.opt.side ? 3 : 9; pos = wp(a.d, (u * 2 - 1) * w_ * a.dir + (P.opt.side ? a.dir * ((R.roadW || 3.3) + 2) : 0), P.kind === 'hopper' ? Math.abs(Math.sin(a.t * 2.2)) * 1.4 : Math.abs(Math.sin(a.t * (P.kind === 'rabbit' ? 9 : 22))) * (P.kind === 'rabbit' ? .25 : P.kind === 'gummy' ? .2 : .03)); }
      else if (P.mode === 'flutter') { pos = wp(a.d + Math.sin(a.t * .7 + a.ph) * 3, (u * 2 - 1) * 7 * a.dir, 1.1 + Math.sin(a.t * 3 + a.ph) * .5 + Math.sin(a.t * 11) * .08); }
      else if (P.mode === 'vee') { pos = wp(a.d + a.off * .6, (u * 2 - 1) * 260 * a.dir + a.off * 1.6, a.h + Math.sin(a.t * .5) * 2); }
      else { const span = P.opt.far ? 160 : 45; pos = wp(a.d + Math.sin(a.t * .6 + a.ph) * 2 + (a.i || 0) * 2, (u * 2 - 1) * span * a.dir + (a.i || 0) * 1.5, a.h + Math.sin(a.t * 1.3 + a.ph) * (P.opt.far ? 4 : .6)); }
      m.position.copy(pos); if (P.mode !== 'swing') face(m, prev, pos);
      const W_ = m.userData.wings; if (W_) { const f = P.kind === 'butterfly' || P.kind === 'dragonfly' ? Math.sin(a.t * 30 + a.ph) * 1.1 : P.kind === 'dragon' || P.kind === 'eagle' ? Math.sin(a.t * 3 + a.ph) * .5 : Math.sin(a.t * 14 + a.ph) * .7; W_[0].rotation.z = f; W_[1].rotation.z = -f; }
    }
  };
  return { step, act };
}
