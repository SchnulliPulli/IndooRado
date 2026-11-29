// Ortsbild passend zur Strecke und witzige Szenen am Wegesrand.
// Historische Welten bekommen eigene Häuser statt moderner Kästen: Rom (Domus, Insulae, Tabernae, Säulenhalle),
// Ägypten (Lehmziegelhäuser mit Dachterrasse, Taubentürme, Dattelpalmen), Dschungel (Pfahlhütten mit Palmdach,
// Einbäume, Feuerstelle), Piraten (bunte Holzhäuser mit Veranda, Hütten). Dazu je Landschaft ein paar versteckte,
// witzige Szenen (Schneemann mit Helm, winkender Yeti, Kuh auf der Bank, Ufo, joggende Mumie, Wikinger im Badezuber …).
// Gebaut wird auf allen Grafikstufen, nur aus einfachen, zusammengefassten Formen. Vorne ist lokal +z (zur Straße).
import * as THREE from 'three';
import { animalGeo } from './worldplus.js';

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function buildStyle(w, R, H) {
  const th = R.theme, key = R.themeKey || '', r = rng(4711 + Math.round(R.total)), upd = [], { colored, merge, labelTex } = H, vc = w.vcMat, scene = w.scene;
  const W = R.roadW || 3.3, EDGE = W + (W < 3 ? .6 : 1.7);
  const at = (d, off) => { const h = R.headAt(d), x = R.xAt(d) + Math.cos(h) * off, z = R.zAt(d) + Math.sin(h) * off; return V3(x, R.heightAt(x, z), z); };
  const free = (x, z, m) => { const n = R.nearest(x, z); return !n || n.dist > m; };
  const wet = p => R.water != null && p.y < R.water + .6;
  const B = (w_, h, d, x, y, z, c) => colored(new THREE.BoxGeometry(w_, h, d).translate(x, y, z), c);
  const Cy = (rt, rb, h, x, y, z, c, seg = 10) => colored(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), c);
  const Sp = (rad, x, y, z, c, sx = 1, sy = 1, sz = 1) => colored(new THREE.SphereGeometry(rad, 10, 8).scale(sx, sy, sz).translate(x, y, z), c);
  const Cone = (rad, h, x, y, z, c, seg = 10) => colored(new THREE.ConeGeometry(rad, h, seg).translate(x, y, z), c);
  // Gruppe an der Strecke, Vorderseite (+z) zur Straße
  const place = (d, off, parts, { face = true, extra } = {}) => {
    const p = at(d, off), g = new THREE.Group(); g.position.copy(p); g.rotation.y = -R.headAt(d) + (face ? (off > 0 ? -Math.PI / 2 : Math.PI / 2) : 0); // lokal +z zeigt zur Straße
    if (parts?.length) { const m = new THREE.Mesh(merge(parts), vc); m.castShadow = m.receiveShadow = true; g.add(m); }
    extra?.(g); scene.add(g); return g;
  };
  // Figur (Mensch): Beine, Körper, Kopf, Arme; Haltung „stand“ oder „sit“
  const person = ({ shirt = '#c8102e', pants = '#2b3a55', skin = '#e0ac85', hat, x = 0, y = 0, z = 0, sit = false, arms = 'down' } = {}) => {
    const P = [], hy = sit ? .45 : .85;
    if (sit) { for (const s of [-1, 1]) P.push(B(.16, .16, .5, s * .1 + x, y + .45, z + .2, pants), B(.14, .45, .14, s * .1 + x, y + .22, z + .45, pants)); }
    else for (const s of [-1, 1]) P.push(B(.16, .85, .16, s * .1 + x, y + .42, z, pants));
    P.push(B(.42, .6, .26, x, y + hy + .3, z, shirt), Sp(.14, x, y + hy + .78, z, skin));
    for (const s of [-1, 1]) {
      if (arms === 'up') P.push(B(.1, .55, .1, s * .27 + x, y + hy + .85, z, shirt));
      else if (arms === 'wave' && s > 0) P.push(B(.1, .55, .1, s * .3 + x, y + hy + .8, z, shirt));
      else if (arms === 'front') P.push(B(.1, .1, .45, s * .27 + x, y + hy + .45, z + .2, shirt));
      else P.push(B(.1, .55, .1, s * .27 + x, y + hy + .25, z, shirt));
    }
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
    for (const t of R.towns) { const d = (t.from + t.to) / 2; place(d, -(EDGE + 6), [Cy(1.2, 1.2, .25, 0, .12, 0, '#6a6460', 12), ...[0, 1, 2].map(i => colored(new THREE.BoxGeometry(.14, .14, 1.4).rotateY(i).translate(0, .3, 0), '#5a3a22')), Cone(.5, .9, 0, .7, 0, '#ff8a1a', 6), ...[0, 1, 2, 3].map(i => { const a = i * 1.57; return B(.8, .35, .35, Math.cos(a) * 2.2, .18, Math.sin(a) * 2.2, '#6b4a2e'); }), colored(new THREE.CylinderGeometry(.35, .35, 4.5, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(4.5, .3, 1), '#6b4a2e')]); }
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
  if (key === 'egypt') scenes.push(() => [[], 'Mumie', g => { const m = new THREE.Group(), P = person({ shirt: '#e8e0c8', pants: '#e8e0c8', skin: '#e8e0c8', arms: 'front' }); for (let k = 0; k < 6; k++) P.push(B(.46, .04, .3, 0, .3 + k * .28, .01, '#cfc6a8')); m.add(new THREE.Mesh(merge(P), vc)); g.add(m); upd.push(t => { m.position.x = Math.sin(t * .25) * 14; m.rotation.y = Math.cos(t * .25) > 0 ? Math.PI / 2 : -Math.PI / 2; m.position.y = Math.abs(Math.sin(t * 6)) * .12; }); signPost(g, 'MUMIEN-MARATHON', 0, -3, 3, .7, 1.6); }]);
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
    monkey: () => { const g = new THREE.Group(), m = new THREE.Mesh(G('monkey'), vc); m.rotation.x = Math.PI; m.position.y = .9; g.add(m); const li = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1, 5).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: 0x3f5a2a })); g.userData.liana = li; scene.add(li); return g; },
  };
  const T = (...l) => l.includes(key);
  // Welche Wesen wie oft (Sekunden zwischen zwei) und wie sie sich bewegen
  const plan = [];
  const add = (kind, every, mode, opt = {}) => plan.push({ kind, every, mode, opt, next: 3 + Math.random() * every });
  if (T('jungle')) { add('monkey', 9, 'swing'); add('parrot', 6, 'fly', { h: [4, 12], n: [1, 3] }); add('butterfly', 5, 'flutter'); add('dragonfly', 8, 'flutter'); add('lizard', 12, 'run', { v: 4 }); }
  if (T('alpine', 'himalaya')) { add('marmot', 10, 'run', { v: 3.5 }); add('eagle', 18, 'fly', { h: [25, 45], v: 9 }); add('butterfly', 9, 'flutter'); }
  if (T('meadow', 'farm', 'plains', 'lake', 'autumn', 'tuscany', 'lavender', 'sakura', 'forest', 'ridge', 'rome', 'medieval')) { add('mouse', 8, 'run', { v: 4.5 }); add('rabbit', 16, 'run', { v: 6 }); add('bird', 7, 'fly', { h: [3, 9], n: [1, 4], v: 11 }); }
  if (T('meadow', 'farm', 'plains', 'lake', 'tuscany', 'lavender', 'sakura', 'autumn', 'rome')) add('butterfly', 6, 'flutter');
  if (T('lake', 'meadow', 'tropical')) add('dragonfly', 10, 'flutter');
  if (T('medieval')) { add('dragon', 30, 'fly', { h: [35, 60], v: 16, far: true }); add('raven', 14, 'fly', { h: [6, 14], n: [2, 4] }); }
  if (T('viking', 'fjord', 'winter')) add('raven', 10, 'fly', { h: [6, 16], n: [1, 3] });
  if (T('coast', 'tropical', 'pirate', 'fjord')) { add('gull', 7, 'fly', { h: [6, 16], n: [1, 3] }); add('crab', 12, 'run', { v: 1.6, side: true }); }
  if (T('egypt', 'desert', 'savanna')) { add('lizard', 9, 'run', { v: 4 }); add('eagle', 16, 'fly', { h: [20, 40], v: 9 }); }
  if (T('savanna', 'egypt')) add('bird', 9, 'fly', { h: [4, 10], n: [3, 6], v: 12 });
  const natural = !['space', 'moon', 'deepsea', 'candy', 'lava', 'mushroom', 'clouds', 'dino'].includes(key);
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
    for (const P of plan) { P.next -= dt; if (P.next <= 0) { P.next = P.every * (.6 + Math.random() * .8); spawn(P, d0); } }
    for (let k = act.length - 1; k >= 0; k--) {
      const a = act[k], m = a.m, u = (a.t += dt) / a.dur, P = a.P;
      if (u >= 1) { m.visible = false; if (m.userData.liana) m.userData.liana.visible = false; act.splice(k, 1); continue; }
      let pos, prev = m.position.clone();
      if (P.mode === 'swing') { const ang = (u * 2 - 1) * .95 * a.dir, R_ = 13, piv = wp(a.d, 0, 19); pos = wp(a.d, Math.sin(ang) * R_, 19 - Math.cos(ang) * R_ - .9); const li = m.userData.liana; li.visible = true; li.position.copy(pos).add(new THREE.Vector3(0, .9, 0)); const dv = piv.clone().sub(li.position); li.scale.set(1, dv.length(), 1); li.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.normalize()); m.rotation.y = -R.headAt(a.d) + (a.dir > 0 ? -Math.PI / 2 : Math.PI / 2); m.rotation.z = Math.sin(ang) * .5; }
      else if (P.mode === 'run') { const w_ = P.opt.side ? 3 : 9; pos = wp(a.d, (u * 2 - 1) * w_ * a.dir + (P.opt.side ? a.dir * ((R.roadW || 3.3) + 2) : 0), Math.abs(Math.sin(a.t * (P.kind === 'rabbit' ? 9 : 22))) * (P.kind === 'rabbit' ? .25 : .03)); }
      else if (P.mode === 'flutter') { pos = wp(a.d + Math.sin(a.t * .7 + a.ph) * 3, (u * 2 - 1) * 7 * a.dir, 1.1 + Math.sin(a.t * 3 + a.ph) * .5 + Math.sin(a.t * 11) * .08); }
      else if (P.mode === 'vee') { pos = wp(a.d + a.off * .6, (u * 2 - 1) * 260 * a.dir + a.off * 1.6, a.h + Math.sin(a.t * .5) * 2); }
      else { const span = P.opt.far ? 160 : 45; pos = wp(a.d + Math.sin(a.t * .6 + a.ph) * 2 + (a.i || 0) * 2, (u * 2 - 1) * span * a.dir + (a.i || 0) * 1.5, a.h + Math.sin(a.t * 1.3 + a.ph) * (P.opt.far ? 4 : .6)); }
      m.position.copy(pos); if (P.mode !== 'swing') face(m, prev, pos);
      const W_ = m.userData.wings; if (W_) { const f = P.kind === 'butterfly' || P.kind === 'dragonfly' ? Math.sin(a.t * 30 + a.ph) * 1.1 : P.kind === 'dragon' || P.kind === 'eagle' ? Math.sin(a.t * 3 + a.ph) * .5 : Math.sin(a.t * 14 + a.ph) * .7; W_[0].rotation.z = f; W_[1].rotation.z = -f; }
    }
  };
  return { step, act };
}
