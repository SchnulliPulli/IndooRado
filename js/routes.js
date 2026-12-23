// Strecken: eingebaute Welten, GPX-Import, Aufbereitung für Physik und 3D-Welt
import { clamp, lerp, smooth, fbm, noise1 } from './util.js';
import { db, tomb } from './db.js';

const R2D = 180 / Math.PI, M_DEG = 111320;
const TAU = Math.PI * 2;

/* ---------- Themen der Landschaft ---------- */
export const THEMES = {
  meadow: { sky: ['#3d86d4', '#cfe6f7'], grass: ['#5f9a46', '#78ad4f', '#8fb85a'], hillAmp: 22, hillScale: 520, valley: 0.04, trees: 0.6, conifer: 0.35, houses: 0.08, rocks: 0.05, snow: 9999, mountains: 0.5 },
  lake: { sky: ['#3f8ed8', '#d4ebf8'], grass: ['#5b9844', '#74ab4c', '#93bb5c'], hillAmp: 16, hillScale: 480, valley: 0.05, trees: 0.55, conifer: 0.4, houses: 0.06, rocks: 0.04, snow: 9999, mountains: 0.8, lake: true },
  alpine: { sky: ['#2f74c4', '#d9ecf8'], grass: ['#5a8f43', '#6d9a4a', '#8aa46a'], hillAmp: 45, hillScale: 650, valley: 0.22, trees: 0.7, conifer: 0.95, houses: 0.02, rocks: 0.25, snow: 1750, mountains: 1.6 },
  coast: { sky: ['#4a92d8', '#e2f1fa'], grass: ['#86a85a', '#9db66a', '#c7c08a'], hillAmp: 26, hillScale: 600, valley: 0.06, trees: 0.25, conifer: 0.2, houses: 0.1, rocks: 0.15, snow: 9999, mountains: 0.4, coast: -1 },
  forest: { sky: ['#4b8fd0', '#d6eaf5'], grass: ['#4c853a', '#5d9343', '#6f9d48'], hillAmp: 20, hillScale: 380, valley: 0.05, trees: 1.0, conifer: 0.6, houses: 0.01, rocks: 0.08, snow: 9999, mountains: 0.3 },
  tropical: { sky: ['#2d8fe0', '#e6f6ff'], grass: ['#3f9a3a', '#4fac43', '#76b84e'], hillAmp: 55, hillScale: 420, valley: 0.08, trees: 0.8, conifer: 0, palm: 0.45, houses: 0.25, rocks: 0.12, snow: 9999, mountains: 0.9, coast: -1, landmark: 'dome', waterGap: 4 },
  himalaya: { sky: ['#1c5fc4', '#d7e8f7'], grass: ['#8c8a5e', '#9e8f66', '#b5a57a'], hillAmp: 70, hillScale: 700, valley: 0.3, trees: 0.12, conifer: 0.9, houses: 0.03, rocks: 0.7, snow: 4950, mountains: 2.6, flags: true, dry: true },
  desert: { sky: ['#3d8bd0', '#f4ead8'], grass: ['#d6b47a', '#c99d62', '#e0c48c'], hillAmp: 30, hillScale: 500, valley: 0.05, trees: 0.12, conifer: 0, cactus: 0.85, houses: 0.02, rocks: 0.5, snow: 9999, mountains: 0.6, landmark: 'mesa', dry: true },
  fjord: { sky: ['#3f7fc0', '#dce9f2'], grass: ['#4f7f3f', '#5d8c45', '#7a9a5a'], hillAmp: 60, hillScale: 520, valley: 0.35, trees: 0.8, conifer: 0.95, houses: 0.05, rocks: 0.3, snow: 1150, mountains: 1.5, coast: 1, waterGap: 7 },
  ridge: { sky: ['#2a6cc4', '#e0eef9'], grass: ['#8a8f72', '#9a9a80', '#b2ab92'], hillAmp: 8, hillScale: 300, valley: -0.62, trees: 0.02, conifer: 1, houses: 0, rocks: 0.9, snow: 3150, mountains: 2.2, dry: true },
  farm: { sky: ['#4790db', '#e4f1f8'], grass: ['#6fa64a', '#86b552', '#b9c26a'], hillAmp: 7, hillScale: 600, valley: 0.01, trees: 0.3, conifer: 0.1, houses: 0.08, rocks: 0.01, snow: 9999, mountains: 0.25, cows: true },
  moon: { sky: ['#000000', '#07080c'], grass: ['#8d8f93', '#a3a5a9', '#77797d'], hillAmp: 14, hillScale: 220, valley: 0.03, trees: 0, conifer: 0, houses: 0, rocks: 1.4, snow: 99999, mountains: 0.9, moon: true, gravity: 1.62, dry: true },
  tuscany: { cypress: true, sky: ['#3f8ad8', '#f0eee0'], grass: ['#9aa651', '#b8a95c', '#c6b06a'], hillAmp: 28, hillScale: 420, valley: 0.04, trees: 0.35, conifer: 0.7, houses: 0.14, rocks: 0.03, snow: 9999, mountains: 0.35 },
  // Jahreszeiten und Regionen für mehr Abwechslung
  autumn: { sky: ['#5d86b8', '#f1dcc0'], grass: ['#8c8a3c', '#9c7e3e', '#76803a'], hillAmp: 24, hillScale: 420, valley: 0.05, trees: 0.95, conifer: 0.2, houses: 0.05, rocks: 0.08, snow: 9999, mountains: 0.5, tints: ['#e2762a', '#c9452a', '#e8b12f', '#b35a24', '#d89a2c', '#8f9a3a'], tintKinds: ['leafy'], particles: 'autumn' },
  winter: { sky: ['#8ea6bf', '#e9eef3'], grass: ['#eef3f6', '#e3eaef', '#f7f9fb'], rock: '#9aa3ab', hillAmp: 30, hillScale: 480, valley: 0.08, trees: 0.8, conifer: 0.85, houses: 0.06, rocks: 0.15, snow: 99999, mountains: 1.2, tints: ['#e9f0ec', '#c9d8cf', '#a9bfb2'], particles: 'snow', noTufts: true, walls: ['#7a4a32', '#8b5a3c', '#6b3f2a', '#9a6a4a'], roofs: ['#ffffff', '#f2f5f7', '#e8eef2', '#ffffff'] },
  lavender: { sky: ['#4a8fd8', '#f3ecdc'], grass: ['#8a9a4c', '#a1a35a', '#7f8f44'], fields: ['#8a6cc8', '#e3c35a', '#9aa04a', '#7a5bb8', null, '#d9b45a', '#a7b45a', null], hillAmp: 10, hillScale: 600, valley: 0.02, trees: 0.25, conifer: 0.75, houses: 0.1, rocks: 0.03, snow: 9999, mountains: 0.35, tints: ['#8a9a5a', '#7f8f4f'], tintKinds: ['leafy'], walls: ['#e8c98f', '#dcb676', '#f0d8a8', '#e2bf86'], roofs: ['#c4623a', '#b5562c', '#d07040', '#a84a28'], particles: 'pollen' },
  sakura: { sky: ['#78a8e0', '#fbe9f0'], grass: ['#7fb85a', '#93c467', '#a9cf7a'], hillAmp: 26, hillScale: 400, valley: 0.06, trees: 0.7, conifer: 0.12, houses: 0.08, rocks: 0.1, snow: 9999, mountains: 0.9, tints: ['#ffb7d5', '#ffc9e0', '#f7a1c4', '#fff0f6'], tintKinds: ['leafy'], walls: ['#f6f2ea', '#efe6d6', '#f8f6f0', '#e9e1d0'], roofs: ['#3a3f4a', '#2f3440', '#8b2a2a', '#44403c'], particles: 'petals', landmark: 'fuji' },
  savanna: { sky: ['#3d8ad6', '#f6e6c4'], grass: ['#c9b25a', '#d8c070', '#b89e4a'], hillAmp: 16, hillScale: 650, valley: 0.03, trees: 0.22, conifer: 0, houses: 0.01, rocks: 0.2, snow: 9999, mountains: 0.6, flatTrees: true, tints: ['#7a8a3a', '#6f7f34', '#8a9a48'], tintKinds: ['leafy'], safari: true, dry: true },
  // Verrückte Welten
  clouds: { sky: ['#4aa8ff', '#e8f6ff'], grass: ['#ffffff', '#f2f7ff', '#e6eefc'], rock: '#dfe8f5', hillAmp: 26, hillScale: 300, valley: 0.04, trees: 0.45, conifer: 0, houses: 0, rocks: 0.2, snow: 99999, mountains: 0.4, tints: ['#ffffff', '#f4f8ff', '#ffe6f4', '#e6f0ff'], noTufts: true, particles: 'pollen', fields: ['#fff1f8', '#eef6ff', null, '#f6fff0'] },
  lava: { sky: ['#2a1410', '#c2502a'], grass: ['#2b2422', '#3a2f2b', '#1f1a19'], rock: '#3c3532', fields: ['#ff5a1a', null, null, '#ff8a2a', null, null, null], hillAmp: 48, hillScale: 260, valley: 0.1, trees: 0.12, conifer: 0, palm: 0.7, houses: 0, rocks: 1.2, snow: 99999, mountains: 1.6, landmark: 'volcano', dry: true, noTufts: true },
  mushroom: { sky: ['#5b3f8f', '#f3c6e8'], grass: ['#3f6b3a', '#56803f', '#7a6bb0'], hillAmp: 22, hillScale: 340, valley: 0.05, trees: 0.35, conifer: 0, houses: 0.02, rocks: 0.15, snow: 99999, mountains: 0.7, mushrooms: true, tints: ['#8fd16a', '#c08fe0', '#6ac0d1'], tintKinds: ['leafy'], particles: 'pollen' },
  // Spielzeugwelt: winzig klein durch Küche, Kinderzimmer und Garten (toy = Requisiten in worldtoys.js)
  toykitchen: { sky: ['#8fc7e8', '#fff3dc'], grass: ['#e9dcc3', '#f3ead6', '#dccba8'], rock: '#cfc4ae', hillAmp: 5, hillScale: 420, valley: 0.01, trees: 0, conifer: 0, houses: 0, rocks: 0, snow: 99999, mountains: 0, noTufts: true, toy: 'kitchen' },
  toyroom: { sky: ['#6fa8ef', '#ffe9d6'], grass: ['#5f8fd6', '#6f9de0', '#e8a0b8'], rock: '#5f7fb0', fields: ['#6f9de0', '#f2c24a', null, '#e8788a', '#7ec48a', null], hillAmp: 7, hillScale: 360, valley: 0.01, trees: 0, conifer: 0, houses: 0, rocks: 0, snow: 99999, mountains: 0, noTufts: true, toy: 'room' },
  toygarden: { sky: ['#3f93e0', '#e2f4ff'], grass: ['#4f9a36', '#62ad42', '#83c04f'], hillAmp: 12, hillScale: 300, valley: 0.02, trees: 0, conifer: 0, houses: 0, rocks: 0.3, snow: 99999, mountains: 0.1, toy: 'garden', particles: 'pollen' },
  // Fantasiewelten
  space: { sky: ['#000000', '#07040f'], grass: ['#2c2346', '#3b2f5e', '#221a36'], hillAmp: 20, hillScale: 240, valley: 0.04, trees: 0, conifer: 0, houses: 0, rocks: 1.1, snow: 99999, mountains: 1.1, moon: true, planet: 'ring', crystals: true, gravity: 3.71, dry: true },
  deepsea: { sky: ['#010b14', '#063a52'], grass: ['#5d6b66', '#6f7867', '#8a8466'], hillAmp: 34, hillScale: 300, valley: 0.12, trees: 0.75, conifer: 0.55, houses: 0, rocks: 0.9, snow: 99999, mountains: 1.6, underwater: true, fish: true, dry: true, tints: ['#3f9a52', '#2f7a44', '#c0412f', '#e0703a', '#d65a9a', '#5a8a3a'] },
  dino: { sky: ['#d9774a', '#f8d9a4'], grass: ['#4f7f2f', '#5f8f36', '#7a9a3e'], hillAmp: 42, hillScale: 420, valley: 0.08, trees: 0.85, conifer: 0.15, palm: 0.6, houses: 0, rocks: 0.3, snow: 99999, mountains: 1.3, landmark: 'volcano', dinos: true },
  spin: { sky: ['#140a2e', '#3a1466'], grass: ['#2b2340', '#30284a', '#251e36'], hillAmp: .4, hillScale: 400, valley: 0, trees: 0, conifer: 0, houses: 0, rocks: 0, snow: 99999, mountains: 0, spin: true, indoor: true, noTufts: true, particles: 'sprinkles' },
  candy: { sky: ['#ff8fd0', '#ffe8f6'], grass: ['#ff6fbf', '#4fe0b0', '#ffcf3a'], hillAmp: 18, hillScale: 360, valley: 0.03, trees: 0.6, conifer: 0.2, houses: 0.06, rocks: 0, snow: 99999, mountains: 0.5, candy: true, tints: ['#ff5aa8', '#ffd23f', '#6fe0ff', '#9a7bff', '#5affb0', '#ff8a3d'], walls: ['#b8743e', '#c98a4e', '#a5652f', '#d29a5c'], roofs: ['#ffffff', '#ffe6f2', '#fff7d6', '#e8fbff'] },
  medieval: { sky: ['#4a86c8', '#e6eef2'], grass: ['#5f9a46', '#6fa64e', '#8fb85a'], hillAmp: 40, hillScale: 460, valley: 0.06, trees: 0.65, conifer: 0.35, houses: 0.01, rocks: 0.12, snow: 99999, mountains: 0.7, medieval: true },
  rome: { cypress: true, sky: ['#4a8fd8', '#f4e8cf'], grass: ['#8a9a4c', '#9aa65a', '#b5ad6a'], hillAmp: 22, hillScale: 500, valley: 0.04, trees: 0.35, conifer: 0.85, houses: 0.05, rocks: 0.08, snow: 99999, mountains: 0.45, rome: true, walls: ['#e9dcc0', '#e3cfa5', '#f1e6d2', '#d8c39a'], roofs: ['#b5562c', '#a8442f', '#c0643a', '#9c4a3a'] },
  viking: { sky: ['#5f7d9c', '#d5dde4'], grass: ['#4f6f3f', '#5d7c48', '#6f8a5a'], hillAmp: 55, hillScale: 480, valley: 0.3, trees: 0.7, conifer: 0.95, houses: 0.01, rocks: 0.35, snow: 1250, mountains: 1.4, coast: 1, waterGap: 6, viking: true },
  pirate: { sky: ['#2f93e6', '#e8f8ff'], grass: ['#d9c58c', '#e3cf96', '#7fae4a'], hillAmp: 34, hillScale: 420, valley: 0.05, trees: 0.45, conifer: 0, palm: 0.85, houses: 0.03, rocks: 0.2, snow: 99999, mountains: 0.7, coast: -1, waterGap: 3, pirate: true },
  jungle: { sky: ['#4f9a86', '#dcefe2'], grass: ['#2f6f2a', '#3a7d31', '#4a8a38'], hillAmp: 34, hillScale: 380, valley: 0.06, trees: 1.3, conifer: 0, palm: 0.3, houses: 0.004, rocks: 0.12, snow: 99999, mountains: 1.0, jungle: true },
  egypt: { sky: ['#4b92dc', '#f7e6c2'], grass: ['#dcc28a', '#e4cb95', '#cfb47c'], hillAmp: 10, hillScale: 520, valley: 0.02, trees: 0.22, conifer: 0, palm: 0.95, houses: 0.03, rocks: 0.18, snow: 99999, mountains: 0.25, coast: 1, waterGap: 3, egypt: true, dry: true, walls: ['#d8c39a', '#e3cfa5', '#c9b083', '#e9dcc0'], roofs: ['#cbb388', '#d6c194', '#bfa678', '#c4ab7f'] },
  wonders: { sky: ['#3f8ad8', '#f3ecd6'], grass: ['#97a556', '#aeaa62', '#c4b176'], hillAmp: 26, hillScale: 620, valley: 0.05, trees: 0.28, conifer: 0.3, palm: 0.15, houses: 0, rocks: 0.06, snow: 9999, mountains: 0.7, wonders: true },
  peaks: { sky: ['#2f74c4', '#dbeaf6'], grass: ['#5c9045', '#6f9c4c', '#8aa86a'], hillAmp: 16, hillScale: 640, valley: 0.08, trees: 0.45, conifer: 0.85, houses: 0.03, rocks: 0.12, snow: 2400, mountains: 0.5, peaks: true },
  plains: { sky: ['#4790db', '#e4f1f8'], grass: ['#7ea94c', '#a8b85a', '#c9b864'], hillAmp: 6, hillScale: 700, valley: 0.01, trees: 0.25, conifer: 0.1, houses: 0.12, rocks: 0.01, snow: 9999, mountains: 0.2 },
};

/* ---------- Eingebaute Strecken ---------- */
function polarLoop({ len, lobes, seed, ele, lat0, lon0 }) {
  const N = 6000, P = [];
  const R = th => 1 + lobes.reduce((s, [k, a, ph]) => s + a * Math.sin(k * th + ph), 0);
  for (let i = 0; i <= N; i++) { const th = i / N * TAU; const r = R(th); P.push([Math.cos(th) * r, Math.sin(th) * r, th]); }
  let L = 0; for (let i = 1; i <= N; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const sc = len / L;
  return resampleXY(P.map(p => [p[0] * sc, p[1] * sc, ele(p[2])]), lat0, lon0, { center: [-P[0][0] * sc, -P[0][1] * sc], rAt: th => R(th) * sc });
}
export function buildPath(o) { return pathOpen(o); } // für Spiele: eigene Strecke aus Richtung und Höhe je Meter
function pathOpen({ len, heading, ele, lat0, lon0 }) {
  const P = []; let x = 0, z = 0;
  for (let d = 0; d <= len; d += 2) { const h = heading(d); P.push([x, z, ele(d)]); x += Math.sin(h) * 2; z -= Math.cos(h) * 2; }
  return resampleXY(P, lat0, lon0, null);
}
function resampleXY(P, lat0, lon0, shape) {
  const pts = []; let acc = 0, next = 0;
  for (let i = 0; i < P.length; i++) {
    if (i) acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    if (acc >= next || i === P.length - 1) {
      const [x, z, e] = P[i];
      pts.push([lat0 + (-z) / M_DEG, lon0 + x / (M_DEG * Math.cos(lat0 / R2D)), +e.toFixed(2)]);
      next += 10;
    }
  }
  return { pts, shape };
}
const S = (k, a, ph) => [k, a, ph];
// Hügel für Kombi-Strecken: Höhe h, Mitte c, Breite w (Gauß-Glocke, max. Steigung ≈ 0,86·h/w)
const bumps = (d, list) => list.reduce((s, [c, w, h]) => s + h * Math.exp(-(((d - c) / w) ** 2)), 0);
const BUILTIN_DEF = [
  { id: 'b-jungle', name: 'Dschungel: Affen und Papageien', theme: 'jungle', surface: 'dirt', width: 2.4, desc: '14 km auf rotem Lehmpfad durch den Regenwald: Urwaldriesen mit Lianen, schaukelnde Affen, bunte Papageien und zirpende Insekten.', make: () => polarLoop({ len: 14000, lobes: [S(2, .2, 1.1), S(3, .13, .2), S(7, .04, 2)], lat0: -3.4, lon0: -62.2, ele: th => 90 + 28 * Math.sin(th * 3 + .9) + 12 * Math.sin(th * 8 + .2) }), loop: true, climbNames: ['Affenhügel', 'Lianenrampe', 'Jaguarbuckel'] },
  { id: 'b-burg', name: 'Mittelalter: Ritterburg Falkenstein', theme: 'medieval', surface: 'dirt', width: 2.4, desc: '17 km auf Lehmwegen: eine Burg auf dem Hügel mit Mauern, Türmen und Fahnen, Fachwerkdorf mit Marktplatz, Windmühle, ein Turnierplatz mit Rittern – und Ritter, die neben dir reiten.', make: () => polarLoop({ len: 17000, lobes: [S(2, .2, .7), S(3, .12, 1.9), S(6, .05, .2)], lat0: 49.97, lon0: 7.66, ele: th => 210 + 45 * Math.max(0, Math.sin(th * 2 + .3)) + 14 * Math.sin(th * 7 + .9) }), loop: true, climbNames: ['Burgberg', 'Galgenbuckel', 'Mühlenrain'] },
  { id: 'b-rom', name: 'Altes Rom: Via Appia zum Kolosseum', theme: 'rome', surface: 'cobble', width: 2.8, desc: '18 km auf römischem Pflaster: Aquädukt, Triumphbogen, Tempel, Kolosseum, Pinien und Zypressen – und eine marschierende Legion.', make: () => polarLoop({ len: 18000, lobes: [S(2, .18, .9), S(3, .1, 2), S(5, .04, .4)], lat0: 41.86, lon0: 12.52, ele: th => 40 + 18 * Math.sin(th * 3 + .6) + 7 * Math.sin(th * 7 + 1.4) }), loop: true, climbNames: ['Palatin', 'Kapitol', 'Esquilin'] },
  { id: 'b-wikinger', name: 'Wikinger: Fjord der Drachenboote', theme: 'viking', surface: 'dirt', width: 2.4, desc: '20 km am Fjord: Langhäuser mit Grasdach, Drachenboote mit gestreiften Segeln, Runensteine, Krieger mit Rundschilden und krächzende Raben.', make: () => pathOpen({ len: 20000, heading: d => 2.1 + 0.45 * Math.sin(d / 1500) + 0.2 * Math.sin(d / 380 + 1), ele: d => 30 + 60 * Math.max(0, Math.sin(d / 2600)) + 12 * Math.sin(d / 600), lat0: 60.86, lon0: 7.12 }), loop: false, climbNames: ['Odinshöhe', 'Rabenklippe'] },
  { id: 'b-piraten', name: 'Pirateninsel: Schatzbucht', theme: 'pirate', surface: 'sand', width: 2.6, desc: '16 km um eine Karibikinsel: Piratenschiffe mit Totenkopfflagge, Kanonendonner, Schatztruhen, ein Wrack und eine Hafen-Taverne.', make: () => polarLoop({ len: 16000, lobes: [S(2, .2, 1.6), S(3, .12, .3), S(6, .05, 1.2)], lat0: 18.2, lon0: -64.8, ele: th => 8 + 26 * Math.max(0, Math.sin(th * 2 + .4)) + 6 * Math.sin(th * 7) }), loop: true, climbNames: ['Ausguck', 'Galgenhügel'] },
  { id: 'b-mix', name: 'Abenteuer-Mix: Straße, Schotter, Pfad', theme: 'meadow', desc: '20 km mit wechselndem Untergrund: Landstraße durch Dörfer, Schotter durchs Feld, ein schmaler Waldpfad und ein Feldweg. Der Rollwiderstand ändert sich mit.', make: () => polarLoop({ len: 20000, lobes: [S(2, .22, .4), S(3, .12, 2.2), S(6, .05, .9)], lat0: 48.9, lon0: 9.6, ele: th => 380 + 32 * Math.sin(th * 3 + 1.1) + 14 * Math.sin(th * 7 + .3) }), loop: true, climbNames: ['Schotterstich', 'Waldkante', 'Kapellenberg'] },
  { id: 'b-nil', name: 'Ägypten: Am Nil zu den Pyramiden', theme: 'egypt', surface: 'dirt', width: 3.0, desc: '24 km am Nilufer entlang: Pyramiden von Gizeh, die Sphinx, Pharaonen-Kolosse, Obelisken, Krokodile, Nilpferde und eine Kamelkarawane.', make: () => pathOpen({ len: 24000, heading: d => 1.4 + 0.3 * Math.sin(d / 2100) + 0.12 * Math.sin(d / 520 + 1), ele: d => 40 + 6 * Math.sin(d / 1900) + 2 * Math.sin(d / 400), lat0: 29.97, lon0: 31.13 }), loop: false, climbNames: [] },
  { id: 'b-wunder', name: 'Weltwunder-Reise', theme: 'wonders', desc: '36 km Weltreise an einem Nachmittag: Chinesische Mauer, Petra, Stonehenge, Chichén Itzá, Machu Picchu, Cristo Redentor und Taj Mahal – dazu als Ehrenwunder die Steinfiguren der Osterinsel.', make: () => polarLoop({ len: 36000, lobes: [S(2, .2, .6), S(3, .12, 1.7), S(5, .05, .3)], lat0: 30.0, lon0: 31.2, ele: th => 160 + 34 * Math.sin(th * 3 + .6) + 14 * Math.sin(th * 7 + 1.1) + 5 * Math.sin(th * 13) }), loop: true, climbNames: ['Mauerberg', 'Corcovado-Rampe', 'Inka-Pfad', 'Dschungelhügel'] },
  { id: 'b-gipfel', name: 'Gipfelblicke: Berühmte Berge der Welt', theme: 'peaks', desc: '42 km durch grüne Täler mit Blick auf Matterhorn, Mount Everest, Kilimandscharo, Fuji, Eiger, Mont Blanc, K2 und Denali. An jedem Aussichtspunkt steht ein Schild mit Name und Höhe.', make: () => pathOpen({ len: 42000, heading: d => 0.6 + 0.55 * Math.sin(d / 3100) + 0.2 * Math.sin(d / 900 + 1), ele: d => 1150 + 70 * Math.sin(d / 3400) + 45 * Math.max(0, Math.sin(d / 5200 + 1)) * Math.sin(d / 1300) + 10 * Math.sin(d / 420), lat0: 46.0, lon0: 7.75 }), loop: false, climbNames: ['Riffelrampe', 'Kleine Scheidegg', 'Col des Montets', 'Talstufe'] },
  { id: 'b-hills', name: 'Hügelland-Runde', theme: 'meadow', desc: 'Welliger Rundkurs durch Wiesen, Wälder und Dörfer.', make: () => polarLoop({ len: 24000, lobes: [S(2, .18, .5), S(3, .12, 1.3), S(5, .05, 2)], lat0: 49.55, lon0: 11.0, ele: th => 330 + 38 * Math.sin(th * 3 + .4) + 16 * Math.sin(th * 7 + 1.2) + 5 * Math.sin(th * 15 + .3) + 2 * Math.sin(th * 23) }), loop: true, climbNames: ['Kirchberg', 'Hohe Leite', 'Lindenbuck', 'Steinacker'] },
  { id: 'b-lake', name: 'Seenrunde', theme: 'lake', desc: 'Flache Runde um einen Bergsee, ideal für Intervalle.', make: () => polarLoop({ len: 16000, lobes: [S(2, .22, 0), S(3, .08, 2.1), S(4, .04, .7)], lat0: 47.7, lon0: 11.75, ele: th => 780 + 3 * Math.sin(th * 2) + 1.5 * Math.sin(th * 9 + 1) }), loop: true, climbNames: [] },
  { id: 'b-pass', name: 'Passo Bianco', theme: 'alpine', desc: '13 km Bergauffahrt mit Kehren bis über die Baumgrenze.', make: () => pathOpen({ len: 13000, heading: d => 0.3 + 1.5 * Math.sin(d / 230) + 0.25 * Math.sin(d / 71), ele: d => 920 + d * 0.074 + 9 * Math.sin(d / 400) + 4 * Math.sin(d / 130) + (d > 12400 ? -(d - 12400) * 0.05 : 0), lat0: 46.55, lon0: 11.85 }), loop: false, climbNames: ['Passo Bianco'] },
  { id: 'b-coast', name: 'Küstenstraße', theme: 'coast', desc: '28 km entlang des Meeres, leicht wellig.', make: () => pathOpen({ len: 28000, heading: d => 1.2 + 0.35 * Math.sin(d / 1700) + 0.18 * Math.sin(d / 430 + 1), ele: d => 40 + 22 * Math.sin(d / 2100) + 12 * Math.sin(d / 760 + .5) + 5 * Math.sin(d / 230) + 18 * Math.max(0, Math.sin(d / 5200 - 1)), lat0: 43.6, lon0: 7.2 }), loop: false, climbNames: ['Capo Rosso', 'Punta Verde', 'Belvedere'] },
  { id: 'b-forest', name: 'Herbstwald-Runde', theme: 'autumn', desc: 'Kurze, knackige Runde im dichten Mischwald.', make: () => polarLoop({ len: 9000, lobes: [S(2, .2, 1), S(3, .15, 0), S(6, .05, 1)], lat0: 50.1, lon0: 10.4, ele: th => 450 + 14 * Math.sin(th * 2 + 1) + 9 * Math.sin(th * 5) + 4 * Math.sin(th * 11 + 2) }), loop: true, climbNames: ['Buchenrampe', 'Fuchsbau'] },
  { id: 'b-tour', name: 'Königsetappe', theme: 'alpine', desc: '55 km mit Talfahrt und zwei harten Anstiegen.', make: () => pathOpen({ len: 55000, heading: d => 0.8 * Math.sin(d / 3100) + 0.5 * Math.sin(d / 900 + .3) + (d > 18000 && d < 25000 ? 1.2 * Math.sin((d - 18000) / 200) : 0) + (d > 42000 && d < 47000 ? 1.3 * Math.sin((d - 42000) / 170) : 0), ele: d => { let e = 600 + 8 * Math.sin(d / 1300) + 4 * Math.sin(d / 400); if (d > 18000) e += Math.min(d - 18000, 7000) * 0.062; if (d > 25000) e -= Math.min(d - 25000, 9000) * 0.042; if (d > 42000) e += Math.min(d - 42000, 5000) * 0.078; if (d > 47000) e -= Math.min(d - 47000, 8000) * 0.04; return e; }, lat0: 46.9, lon0: 10.8 }), loop: false, climbNames: ['Colle di Fieno', 'Muro Finale'] },
  { id: 'b-glacier', name: 'Alpen: Gletscherstraße', theme: 'alpine', desc: '24 km in Kehren bis auf 2750 m, oben Schnee und Fels.', make: () => pathOpen({ len: 24000, heading: d => 0.6 + 0.4 * Math.sin(d / 2300) + (d > 9000 ? 1.6 * Math.sin((d - 9000) / 210) : 0.2 * Math.sin(d / 500)), ele: d => 1280 + 25 * Math.sin(d / 900) + Math.min(d, 2000) * 0.01 + Math.max(0, d - 2000) * 0.065 - Math.max(0, d - 23300) * 0.08 + 6 * Math.sin(d / 170), lat0: 46.53, lon0: 10.45 }), loop: false, climbNames: ['Gletscherstraße'] },
  { id: 'b-alps3', name: 'Alpen: Drei-Pässe-Runde', theme: 'alpine', desc: '62 km Rundfahrt über drei Pässe, dazwischen schnelle Abfahrten durch Täler.', make: () => polarLoop({ len: 62000, lobes: [S(2, .2, .3), S(3, .14, 1.1), S(7, .04, .5)], lat0: 46.6, lon0: 8.5, ele: th => 1200 + 520 * Math.max(0, Math.sin(th * 3 + .4)) ** 1.6 + 40 * Math.sin(th * 11) + 15 * Math.sin(th * 29) }), loop: true, climbNames: ['Furkelpass', 'Grimselhöhe', 'Sustenjoch'] },
  { id: 'b-rio', name: 'Rio: Strände und Felsen', theme: 'tropical', desc: '21 km an Palmenstränden entlang, ein steiler Hügel mit Blick auf den Felsdom im Meer.', make: () => pathOpen({ len: 21000, heading: d => 0.9 + 0.45 * Math.sin(d / 1500) + 0.2 * Math.sin(d / 380 + 2), ele: d => 8 + 3 * Math.sin(d / 600) + 95 * Math.exp(-(((d - 11500) / 1300) ** 2)) + 20 * Math.exp(-(((d - 4000) / 600) ** 2)), lat0: -22.95, lon0: -43.2 }), loop: false, climbNames: ['Morro Vista', 'Mirante'] },
  { id: 'b-himalaya', name: 'Himalaya: Pass der Gebetsfahnen', theme: 'himalaya', desc: '30 km von 3800 m auf über 5100 m, dünne Luft, Gebetsfahnen und Gletscherriesen.', make: () => pathOpen({ len: 30000, heading: d => 0.2 + 0.5 * Math.sin(d / 2600) + (d > 14000 && d < 26000 ? 1.3 * Math.sin((d - 14000) / 260) : 0.15 * Math.sin(d / 700)), ele: d => 3800 + 12 * Math.sin(d / 800) + Math.min(d, 27500) * 0.048 - Math.max(0, d - 28200) * 0.06 + 8 * Math.sin(d / 230), lat0: 27.9, lon0: 86.8 }), loop: false, climbNames: ['La Dzong', 'Gebetsfahnen-Pass'] },
  { id: 'b-desert', name: 'Canyon-Wüste', theme: 'desert', desc: '35 km wellig durch rote Tafelberge, Kakteen und Felsen.', make: () => polarLoop({ len: 35000, lobes: [S(2, .28, .9), S(3, .1, 0), S(5, .05, 2.2)], lat0: 36.9, lon0: -111.5, ele: th => 1300 + 30 * Math.sin(th * 4 + .2) + 14 * Math.sin(th * 9) + 6 * Math.sin(th * 21 + 1) }), loop: true, climbNames: ['Red Mesa'] },
  { id: 'b-fjord', name: 'Fjordrunde', theme: 'fjord', desc: '26 km am Wasser entlang zwischen steilen Bergflanken und Nadelwald.', make: () => pathOpen({ len: 26000, heading: d => 1.8 + 0.5 * Math.sin(d / 2000) + 0.25 * Math.sin(d / 520 + 1), ele: d => 15 + 10 * Math.sin(d / 1100) + 120 * Math.exp(-(((d - 16000) / 2200) ** 2)) + 4 * Math.sin(d / 240), lat0: 61.1, lon0: 7.1 }), loop: false, climbNames: ['Fjellkante'] },
  { id: 'b-tuscany', name: 'Toskana-Hügel', theme: 'tuscany', desc: '32 km Runde über sanfte Hügel mit Zypressen und Dörfern.', make: () => polarLoop({ len: 32000, lobes: [S(2, .16, 1.4), S(3, .14, .2), S(6, .05, 1)], lat0: 43.3, lon0: 11.3, ele: th => 280 + 60 * Math.sin(th * 4 + 1) + 22 * Math.sin(th * 9 + .4) + 7 * Math.sin(th * 19) }), loop: true, climbNames: ['Poggio Alto', 'Colle Verde', 'San Ciro', 'Montepino'] },
  { id: 'b-gravel', name: 'Gravel: Schotter im Hochwald', theme: 'forest', surface: 'gravel', width: 2.1, desc: '18 km Schotterweg durch hohen Nadelwald, wellig und schattig.', make: () => polarLoop({ len: 18000, lobes: [S(2, .2, .4), S(3, .12, 1.7), S(7, .04, .2)], lat0: 48.2, lon0: 8.2, ele: th => 720 + 34 * Math.sin(th * 3 + .2) + 14 * Math.sin(th * 8 + 1) + 5 * Math.sin(th * 17) }), loop: true, climbNames: ['Holzfällerstich', 'Hirschbuckel'] },
  { id: 'b-feldweg', name: 'Feldweg mit Kuhweide', theme: 'farm', surface: 'dirt', width: 1.5, desc: '14 km flacher Feldweg zwischen Weiden. Die Kühe schauen zu.', make: () => polarLoop({ len: 14000, lobes: [S(2, .3, 1), S(5, .05, .3)], lat0: 47.8, lon0: 10.3, ele: th => 640 + 4 * Math.sin(th * 3) + 2 * Math.sin(th * 9) }), loop: true, climbNames: [] },
  { id: 'b-trail', name: 'MTB: Wurzel-Singletrail', theme: 'forest', surface: 'trail', width: 0.85, desc: '9 km schmaler Pfad mit kurzen, giftigen Rampen und Abfahrten.', make: () => pathOpen({ len: 9000, heading: d => 0.4 + 0.9 * Math.sin(d / 160) + 0.35 * Math.sin(d / 47), ele: d => 540 + 28 * Math.sin(d / 420) + 15 * Math.sin(d / 130 + 1) + 6 * Math.sin(d / 37) + d * 0.012, lat0: 50.3, lon0: 7.9 }), loop: false, climbNames: ['Wurzelwand', 'Fuchsbau-Rampe', 'Krähenkopf'] },
  { id: 'b-grat', name: 'Gipfelgrat', theme: 'ridge', surface: 'dirt', width: 1.1, desc: '6 km auf dem Grat in 2900 m Höhe, links und rechts geht es steil hinab. Nichts für schwache Nerven.', make: () => pathOpen({ len: 6000, heading: d => 0.9 + 0.25 * Math.sin(d / 600) + 0.1 * Math.sin(d / 90), ele: d => 2880 + 45 * Math.sin(d / 700) + 18 * Math.sin(d / 180 + 2) + 6 * Math.sin(d / 55), lat0: 46.4, lon0: 9.9 }), loop: false, climbNames: ['Gratturm'] },
  { id: 'b-mond', name: 'Mond: Krater-Runde', theme: 'moon', surface: 'moon', width: 2.6, desc: '12 km durch Staub und Krater bei einem Sechstel der Schwerkraft. Bergauf fühlt sich an wie fliegen.', make: () => polarLoop({ len: 12000, lobes: [S(2, .15, .8), S(4, .1, 2), S(9, .03, .4)], lat0: 0.67, lon0: 23.47, ele: th => 100 + 40 * Math.sin(th * 3 + 1) + 18 * Math.sin(th * 7) + 8 * Math.sin(th * 13 + 2) }), loop: true, climbNames: ['Kraterrand', 'Tranquility-Hügel'] },
  { id: 'b-weltall', name: 'Weltall: Ringplanet-Orbit', theme: 'space', surface: 'cosmic', width: 3, desc: '16 km auf einem Asteroiden mit Ringplanet am Himmel, leuchtenden Kristallen und Mars-Schwerkraft (38 %).', make: () => polarLoop({ len: 16000, lobes: [S(2, .2, .3), S(3, .12, 1.7), S(7, .04, .2)], lat0: -1.2, lon0: -40.5, ele: th => 300 + 60 * Math.sin(th * 2 + .4) + 30 * Math.sin(th * 5 + 1) + 12 * Math.sin(th * 11) }), loop: true, climbNames: ['Kristallkamm', 'Orbit-Rampe', 'Kometenhügel'] },
  { id: 'b-marianen', name: 'Marianengraben: Tiefsee-Runde', theme: 'deepsea', surface: 'sand', width: 3, desc: '18 km am tiefsten Punkt der Erde, fast 11 km unter dem Meer: Tangwälder, Korallen, Fischschwärme und leuchtende Quallen.', make: () => polarLoop({ len: 18000, lobes: [S(2, .22, 1.1), S(4, .08, .3), S(6, .04, 2)], lat0: 11.35, lon0: 142.2, ele: th => -10920 + 45 * Math.sin(th * 2) + 25 * Math.sin(th * 5 + 2) + 10 * Math.sin(th * 9 + 1) }), loop: true, climbNames: ['Challenger-Tiefe', 'Riffkante'] },
  { id: 'b-dino', name: 'Urzeit-Tal: Dinosaurier-Runde', theme: 'dino', surface: 'dirt', width: 2.6, desc: '15 km durch den Dschungel der Kreidezeit: Langhälse, ein T-Rex am Wegesrand, Flugsaurier und ein rauchender Vulkan.', make: () => polarLoop({ len: 15000, lobes: [S(2, .18, 2.2), S(3, .14, .5), S(8, .03, 1)], lat0: 4.6, lon0: 9.4, ele: th => 220 + 55 * Math.sin(th * 3 + .2) + 22 * Math.sin(th * 6 + 1.5) }), loop: true, climbNames: ['Vulkanflanke', 'Farnhügel', 'Raptor-Rampe'] },
  { id: 'b-candy', name: 'Zuckerland-Runde', theme: 'candy', surface: 'candy', width: 3, desc: '10 km durch rosa Hügel mit Lollibäumen, Zuckerstangen und Lebkuchenhäusern. Garantiert kalorienfrei.', make: () => polarLoop({ len: 10000, lobes: [S(2, .25, .5), S(5, .06, 1), S(3, .08, 2)], lat0: 47.1, lon0: 9.5, ele: th => 400 + 35 * Math.sin(th * 2 + 1) + 15 * Math.sin(th * 7) }), loop: true, climbNames: ['Zuckerwatteberg', 'Gummibärchen-Pass'] },
  { id: 'b-winter', name: 'Winterwald im Schnee', theme: 'winter', desc: '16 km durch verschneite Nadelwälder und an Holzhütten vorbei, leise rieselt der Schnee.', make: () => polarLoop({ len: 16000, lobes: [S(2, .2, .6), S(3, .12, 2.1), S(6, .04, .4)], lat0: 46.9, lon0: 11.3, ele: th => 1250 + 70 * Math.sin(th * 2 + .8) + 30 * Math.sin(th * 5 + 1.2) }), loop: true, climbNames: ['Hüttenstich', 'Schneekamm'] },
  { id: 'b-sakura', name: 'Kirschblüten-Runde', theme: 'sakura', desc: '13 km unter blühenden Kirschbäumen, durch Dörfer mit dunklen Dächern und mit Blick auf einen Vulkankegel.', make: () => polarLoop({ len: 13000, lobes: [S(2, .18, 1.6), S(4, .1, .3), S(7, .03, 2)], lat0: 35.36, lon0: 138.73, ele: th => 320 + 45 * Math.sin(th * 3 + .5) + 15 * Math.sin(th * 8) }), loop: true, climbNames: ['Tempelstufe', 'Blütenhang'] },
  { id: 'b-savanne', name: 'Savanne: Safari-Runde', theme: 'savanna', surface: 'dirt', width: 2.8, desc: '22 km über rote Pisten durch goldenes Gras und Schirmakazien, vorbei an Giraffen und Elefanten.', make: () => polarLoop({ len: 22000, lobes: [S(2, .24, .2), S(3, .1, 1.4), S(5, .05, .7)], lat0: -2.33, lon0: 34.83, ele: th => 1500 + 25 * Math.sin(th * 2 + 1) + 12 * Math.sin(th * 6 + .4) }), loop: true, climbNames: ['Kopje-Anstieg'] },
  { id: 'b-spin', name: 'Spinning-Klasse XXL', theme: 'spin', surface: 'gym', width: 3.4, desc: '8 km durch die längste Fitnesshalle der Welt: Die ganze Spinning-Klasse rollt mit dir, vorne brüllt der Trainer völlig drüber, Neonbögen blinken im Musiktakt, Discokugeln, Riesenventilatoren, Konfettikanonen und Motivationsbanner.', make: () => polarLoop({ len: 8000, lobes: [S(2, .15, .4), S(3, .08, 1.1)], lat0: 51.51, lon0: 7.46, ele: th => 80 + 5 * Math.sin(th * 4) }), loop: true, climbNames: ['Sattel-Rampe'] },
  { id: 'b-wolken', name: 'Wolkenstraße mit Regenbogen', theme: 'clouds', surface: 'rainbow', width: 3.2, desc: '14 km auf einer Regenbogen-Fahrbahn über einem Meer aus Wolken. Fahr nicht zu weit an den Rand!', make: () => polarLoop({ len: 14000, lobes: [S(2, .22, .9), S(3, .1, 2.6), S(5, .05, .3)], lat0: 47.5, lon0: 10.9, ele: th => 2200 + 50 * Math.sin(th * 2 + .3) + 25 * Math.sin(th * 5 + 1) }), loop: true, climbNames: ['Kumulus-Kamm', 'Schäfchenhügel'] },
  { id: 'b-lava', name: 'Lava-Insel', theme: 'lava', surface: 'dirt', width: 2.8, desc: '16 km über schwarzen Basalt zwischen glühenden Lavafeldern, immer mit Blick auf den rauchenden Vulkan.', make: () => polarLoop({ len: 16000, lobes: [S(2, .2, 1.2), S(4, .1, .4), S(7, .04, 2.2)], lat0: 19.4, lon0: -155.3, ele: th => 180 + 80 * Math.sin(th * 2 + 1) + 30 * Math.sin(th * 6) }), loop: true, climbNames: ['Kraterauffahrt', 'Ascheberg'] },
  { id: 'b-pilze', name: 'Riesenpilz-Wald', theme: 'mushroom', surface: 'trail', width: 1.6, desc: '9 km auf weichem Waldboden zwischen haushohen Fliegenpilzen in Abendlicht. Ein bisschen wie im Märchen.', make: () => polarLoop({ len: 9000, lobes: [S(2, .2, 2), S(3, .12, .7), S(6, .05, 1.5)], lat0: 50.9, lon0: 10.6, ele: th => 420 + 30 * Math.sin(th * 3 + .4) + 12 * Math.sin(th * 8) }), loop: true, climbNames: ['Hutkrempe', 'Sporenstich'] },
  // Kombi-Strecken: mehrere Landschaften nacheinander, an den Grenzen weich überblendet (Gelände, Himmel, Bäume, Licht)
  { id: 'b-zeitreise', name: 'Zeitreise: Rom – Ritterburg – Wikingerfjord', theme: 'rome', surface: 'cobble', width: 2.8, desc: '45 km durch drei Epochen: auf römischem Pflaster an Aquädukt und Legion vorbei, über Lehmwege zur Ritterburg und hinunter an den Fjord der Drachenboote. Landschaft, Himmel und Licht wechseln unterwegs fließend.', zones: [[0, 'rome', 'Altes Rom'], [15000, 'medieval', 'Mittelalter'], [30000, 'viking', 'Wikinger']], surfaces: [[15000, 45000, 'dirt', 2.4]], make: () => pathOpen({ len: 45000, heading: d => 0.9 + 0.38 * Math.sin(d / 2300) + 0.16 * Math.sin(d / 640 + 1.1), ele: d => { const a = 128 + 14 * Math.sin(d / 1700) + 6 * Math.sin(d / 520 + 1), b = 175 + 38 * Math.sin((d - 15000) / 2100 - 1.2) + 8 * Math.sin(d / 600), c = 34 + 10 * Math.sin(d / 1500) + 4 * Math.sin(d / 430); return lerp(lerp(a, b, smooth(13500, 16500, d)), c, smooth(29000, 33500, d)) + bumps(d, [[6000, 700, 45], [11500, 600, 30], [21000, 900, 85], [26000, 600, 40], [36000, 700, 55], [41500, 900, 70]]); }, lat0: 41.9, lon0: 12.5 }), loop: false, climbNames: ['Kapitolshügel', 'Rabenhöhe', 'Runenpass'] },
  { id: 'b-fantasie', name: 'Fantasiereise: Zuckerland – Riesenpilze – Wolkenstraße', theme: 'candy', surface: 'candy', width: 3, desc: '30 km Traumreise: durch rosa Zuckerhügel, dann auf weichem Pfad unter haushohen Pilzen und zum Schluss auf der Regenbogen-Fahrbahn über den Wolken. Die Welt verwandelt sich unterwegs.', zones: [[0, 'candy', 'Zuckerland'], [10000, 'mushroom', 'Riesenpilz-Wald'], [20000, 'clouds', 'Wolkenstraße']], surfaces: [[10000, 20000, 'trail', 1.8], [20000, 30000, 'rainbow', 3.2]], make: () => pathOpen({ len: 30000, heading: d => 2.2 + 0.45 * Math.sin(d / 1800) + 0.2 * Math.sin(d / 520 + .4), ele: d => 120 + 22 * Math.sin(d / 1300) + 9 * Math.sin(d / 410 + 2) + 60 * smooth(18000, 26000, d) + bumps(d, [[3000, 600, 35], [7800, 600, 42], [14500, 700, 60], [24000, 900, 80], [28000, 500, 30]]), lat0: 47.5, lon0: 10.7 }), loop: false, climbNames: ['Lollihügel', 'Pilzrampe', 'Himmelsleiter', 'Regenbogenbrücke'] },
  { id: 'b-afrika', name: 'Afrika: Savanne – Nil – Dschungel', theme: 'savanna', surface: 'dirt', width: 2.8, desc: '50 km Abenteuer: Safari durch goldenes Gras mit Giraffen und Elefanten, dann am Nil zu Pyramiden und Sphinx und zum Schluss auf rotem Lehmpfad in den Regenwald mit Affen und Papageien.', zones: [[0, 'savanna', 'Savanne'], [17000, 'egypt', 'Am Nil'], [34000, 'jungle', 'Dschungel']], surfaces: [[34000, 50000, 'dirt', 2.4]], make: () => pathOpen({ len: 50000, heading: d => 1.3 + 0.32 * Math.sin(d / 2600) + 0.14 * Math.sin(d / 700 + .8), ele: d => { const a = 150 + 16 * Math.sin(d / 1900) + 5 * Math.sin(d / 500), b = 44 + 4 * Math.sin(d / 1800) + 1.5 * Math.sin(d / 400), c = 120 + 40 * Math.sin((d - 34000) / 1900 - 1.4) + 8 * Math.sin(d / 520); return lerp(lerp(a, b, smooth(12500, 18000, d)), c, smooth(32500, 37500, d)) + bumps(d, [[5000, 800, 40], [10500, 800, 60], [39000, 800, 70], [44500, 900, 85], [48500, 500, 35]]); }, lat0: -2.3, lon0: 34.8 }), loop: false, climbNames: ['Akazienhügel', 'Urwaldrampe', 'Affenfelsen'] },
  { id: 'b-spielzeug', name: 'Spielzeugwelt: Küche – Kinderzimmer – Garten', theme: 'toykitchen', surface: 'wood', width: 3, desc: '12 km auf einer Holzbahn, winzig klein: zwischen Kaffeetassen und Milchkartons durch die Küche, vorbei an Bauklötzen, Teddy und Eisenbahn im Kinderzimmer und unter Riesenblumen durch den Garten.', zones: [[0, 'toykitchen', 'Riesenküche'], [4000, 'toyroom', 'Kinderzimmer'], [8000, 'toygarden', 'Riesengarten']], surfaces: [[8000, 12000, 'dirt', 2.6]], make: () => pathOpen({ len: 12000, heading: d => 0.7 + 0.55 * Math.sin(d / 900) + 0.25 * Math.sin(d / 310 + .7), ele: d => 100 + 8 * Math.sin(d / 700) + 4 * Math.sin(d / 230 + 1) + bumps(d, [[2600, 350, 16], [6000, 450, 24], [10200, 450, 20]]), lat0: 48.1, lon0: 11.6 }), loop: false, climbNames: ['Kochbuchstapel', 'Bauklotzberg', 'Maulwurfshügel'] },
  { id: 'b-portal', name: 'Portal-Reise: Wähle deine Welten', theme: 'meadow', desc: '20 km durch fünf Welten: Alle 4 km stehen zwei Portale über der Straße, und du entscheidest, wohin es geht – Weltall oder Zuckerland, Tiefsee oder Ritterburg. Keine Fahrt ist wie die andere.', make: () => pathOpen({ len: 20000, heading: d => 1.1 + 0.42 * Math.sin(d / 1500) + 0.18 * Math.sin(d / 470 + .5), ele: d => 180 + 12 * Math.sin(d / 1200) + 5 * Math.sin(d / 380 + 1) + bumps(d, [[2300, 500, 26], [6400, 600, 38], [10300, 600, 44], [14200, 600, 34], [18300, 600, 52]]), lat0: 47.9, lon0: 11.2 }), loop: false, climbNames: ['Weltentor', 'Sprungbrett', 'Schwellenberg', 'Zwischenwelt', 'Letzte Pforte'] },
  { id: 'b-flat', name: 'Provence-Achter (flach)', theme: 'lavender', desc: 'Topfebene Runde durch Felder für ERG-Workouts.', make: () => polarLoop({ len: 20000, lobes: [S(2, .35, .3), S(4, .06, 1)], lat0: 52.3, lon0: 9.7, ele: th => 60 + 1.2 * Math.sin(th * 3) }), loop: true, climbNames: [] },
];
// Ortschaften [Beginn m, Länge m, Name] und Tunnel [von m, bis m]
const EXTRAS = {
  'b-gipfel': { towns: [[1200, 700, 'Bergtal'], [21000, 600, 'Gletscherdorf'], [39500, 700, 'Panoramaplatz']] },
  'b-hills': { towns: [[2500, 650, 'Kirchdorf'], [11000, 800, 'Lindenau'], [18500, 550, 'Steinach']] },
  'b-lake': { towns: [[4000, 700, 'Seehausen'], [12000, 500, 'Uferweiler']] },
  'b-pass': { towns: [[250, 500, 'Fondovalle']], tunnels: [[6200, 6650]] },
  'b-coast': { towns: [[2500, 900, 'Marina Chiara'], [15500, 700, 'San Vento'], [25500, 800, 'Capo Lume']], tunnels: [[9500, 9900], [20000, 20380]] },
  'b-forest': { towns: [[6000, 300, 'Forsthaus']] },
  'b-tour': { towns: [[2000, 1000, 'Talstadt'], [30000, 1200, 'Mittelberg'], [52800, 900, 'Gipfeldorf']], tunnels: [[27000, 27550], [38000, 38420]] },
  'b-glacier': { towns: [[400, 600, 'Bormino']], tunnels: [[5200, 5550]] },
  'b-alps3': { towns: [[1500, 800, 'Andermatt-Dorf'], [22000, 700, 'Innertal'], [43000, 800, 'Wassen']], tunnels: [[30000, 30500]] },
  'b-rio': { towns: [[1200, 1500, 'Praia Clara'], [16000, 1200, 'Leme']], tunnels: [[8200, 8600]] },
  'b-himalaya': { towns: [[1500, 700, 'Namche'], [12000, 500, 'Tengbo']] },
  'b-burg': { towns: [[5200, 600, 'Falkenstein'], [12500, 350, 'Mühlhausen']] },
  'b-rom': { towns: [[12500, 900, 'Roma']] },
  'b-wikinger': { towns: [[4000, 500, 'Haithabu'], [14000, 400, 'Birka']] },
  'b-piraten': { towns: [[6500, 500, 'Port Royal']] },
  'b-mix': { towns: [[1000, 500, 'Mühlbach'], [13000, 500, 'Waldheim']], surfaces: [[3000, 6500, 'gravel', 2.2], [8000, 9600, 'trail', 1.0], [9600, 11600, 'dirt', 1.6], [15000, 17500, 'gravel', 2.2]] },
  'b-nil': { towns: [[3500, 700, 'Al-Gizeh'], [16000, 600, 'Saqqara']] },
  'b-jungle': { towns: [[7000, 250, 'Aldeia Verde']], surfaces: [[3800, 5200, 'trail', 1.1], [10000, 11200, 'trail', 1.1]] },
  'b-desert': { towns: [[9000, 500, 'Dusty Springs']] },
  'b-fjord': { towns: [[2000, 900, 'Flåm-by'], [20500, 700, 'Nesvik']], tunnels: [[7000, 7900], [12500, 13100]] },
  'b-tuscany': { towns: [[3000, 800, 'Montalba'], [13500, 700, 'Pienzia'], [24000, 900, 'Castel Lupo']], surfaces: [[6000, 9500, 'gravel', 2.4], [18500, 22000, 'gravel', 2.4]] }, // Strade Bianche
  'b-feldweg': { towns: [[6000, 300, 'Hof Sonnleiten']] },
  'b-mond': { tunnels: [[7400, 7800]] },
  'b-zeitreise': { towns: [[8500, 800, 'Roma'], [21000, 600, 'Falkenstein'], [38000, 500, 'Haithabu']] },
  'b-fantasie': { towns: [[4000, 400, 'Lebkuchendorf']] },
  'b-afrika': { towns: [[7000, 300, 'Safari-Lodge'], [21500, 700, 'Al-Gizeh'], [42000, 250, 'Aldeia Verde']] },
  'b-flat': { towns: [[5000, 900, 'Feldheim'], [14000, 700, 'Kornau']] },
};
// Reihenfolge in der Auswahl: bunt gemischt (Klassiker, Fantasie, Jahreszeiten, Berge, Gelände), nicht alle Alpen am Stück
const ORDER = ['b-hills', 'b-portal', 'b-spielzeug', 'b-zeitreise', 'b-wunder', 'b-afrika', 'b-fantasie', 'b-burg', 'b-gipfel', 'b-rom', 'b-jungle', 'b-wikinger', 'b-mix', 'b-piraten', 'b-candy', 'b-spin', 'b-coast', 'b-nil', 'b-dino', 'b-pass', 'b-wolken', 'b-winter', 'b-lake', 'b-marianen', 'b-flat', 'b-rio', 'b-pilze', 'b-forest', 'b-sakura', 'b-savanne', 'b-mond', 'b-tuscany', 'b-lava', 'b-desert', 'b-weltall', 'b-glacier', 'b-fjord', 'b-himalaya', 'b-gravel', 'b-tour', 'b-feldweg', 'b-alps3', 'b-trail', 'b-grat'];
BUILTIN_DEF.sort((a, b) => (ORDER.indexOf(a.id) + 1 || 999) - (ORDER.indexOf(b.id) + 1 || 999));
export const BUILTIN = BUILTIN_DEF.map(r => ({ id: r.id, name: r.name, theme: r.theme, desc: r.desc, loop: r.loop, builtin: true, climbNames: r.climbNames, surface: r.surface, width: r.width, zones: r.zones, surfaces: r.surfaces, _make: r.make, ...EXTRAS[r.id] }));

let cache = new Map();
// Aufbereitete Strecken freigeben (nach der Fahrt)
export function clearRouteCache() { cache.clear(); }
export async function listRoutes() {
  const own = (await db.all('routes')).sort((a, b) => (b.created || '').localeCompare(a.created || ''));
  return [...BUILTIN, ...own];
}
export async function getRaw(id) {
  const b = BUILTIN.find(r => r.id === id);
  if (b) { if (!b.pts) { const m = b._make(); b.pts = m.pts; b.shape = m.shape; } return b; }
  return db.get('routes', id);
}
export async function getRoute(id) {
  if (cache.has(id)) return cache.get(id);
  const raw = await getRaw(id) || await getRaw('b-hills');
  // Gelände fehlt (z. B. nach Wiederherstellung aus Sicherung oder NAS): erneut laden
  if (raw.realTerrain && !raw.dem) { try { await loadDem(raw); await db.put('routes', raw); } catch (e) { console.warn('Gelände nicht geladen', e); } }
  const r = prepare(raw);
  cache.set(id, r);
  return r;
}
export function quickStats(raw) {
  if (raw.stats) return raw.stats;
  if (!raw.pts) { const m = raw._make(); raw.pts = m.pts; raw.shape = m.shape; }
  let d = 0, asc = 0;
  for (let i = 1; i < raw.pts.length; i++) {
    d += hav(raw.pts[i - 1], raw.pts[i]);
    const de = raw.pts[i][2] - raw.pts[i - 1][2]; if (de > 0) asc += de;
  }
  raw.stats = { dist: d, asc };
  return raw.stats;
}
function hav(a, b) { const r = 6371000, dl = (b[0] - a[0]) / R2D, dn = (b[1] - a[1]) / R2D, x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] / R2D) * Math.cos(b[0] / R2D) * Math.sin(dn / 2) ** 2; return 2 * r * Math.asin(Math.sqrt(x)); }

/* ---------- GPX ---------- */
export function parseGpx(text, fname) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Datei ist kein gültiges GPX');
  let nodes = [...doc.getElementsByTagName('trkpt')];
  if (!nodes.length) nodes = [...doc.getElementsByTagName('rtept')];
  if (nodes.length < 2) throw new Error('Keine Trackpunkte gefunden');
  const raw = nodes.map(n => [+n.getAttribute('lat'), +n.getAttribute('lon'), parseFloat(n.getElementsByTagName('ele')[0]?.textContent), Date.parse(n.getElementsByTagName('time')[0]?.textContent || '')]);
  const hasTime = raw.every(p => !isNaN(p[3])) && raw[raw.length - 1][3] > raw[0][3]; // Zeitstempel: für Videofahrten
  const hasEle = raw.some(p => !isNaN(p[2]));
  const pts = []; let last = null, acc = 0;
  for (const p of raw) {
    if (isNaN(p[2])) p[2] = 0;
    if (!last) { pts.push(p); last = p; continue; }
    acc += hav(last, p); last = p;
    if (acc >= 8) { pts.push(p); acc = 0; }
  }
  if (pts.length < 3) throw new Error('Strecke ist zu kurz');
  const nm = (doc.getElementsByTagName('name')[0]?.textContent || fname || 'Eigene Strecke').trim().slice(0, 60);
  const loop = hav(pts[0], pts[pts.length - 1]) < 150;
  const r = { id: 'g-' + Date.now().toString(36), src: 'gpx', name: nm, theme: 'auto', loop, builtin: false, created: new Date().toISOString(), pts: pts.map(p => [+p[0].toFixed(6), +p[1].toFixed(6), +p[2].toFixed(1)]), noEle: !hasEle };
  if (hasTime) { r.t0 = new Date(pts[0][3]).toISOString(); r.tm = pts.map(p => Math.round((p[3] - pts[0][3]) / 100) / 10); } // Sekunden ab Start
  r.stats = quickStats(r);
  if (r.stats.dist < 500) throw new Error('Strecke ist kürzer als 500 m');
  return r;
}
/* ---------- Echtes Gelände: Höhenmodell aus freien Terrain-Kacheln (AWS Open Data, Terrarium-Format) ---------- */
const TILE_URL = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const lon2x = (lon, z) => (lon + 180) / 360 * 2 ** z;
const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };
async function tileData(z, x, y) {
  const res = await fetch(TILE_URL(z, x, y), { mode: 'cors' });
  if (!res.ok) throw new Error('Höhendaten nicht erreichbar (HTTP ' + res.status + ')');
  const bmp = await createImageBitmap(await res.blob());
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
  return g.getImageData(0, 0, c.width, c.height).data;
}
// Lädt das Gelände rund um die Strecke (Rand 2,5 km) und speichert es als Raster in der Strecke
export async function loadDem(raw, onProgress = () => { }) {
  const P = raw.pts, lat0 = P[0][0], lon0 = P[0][1], kx = M_DEG * Math.cos(lat0 / R2D), M = 2500;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of P) { const x = (p[1] - lon0) * kx, z = -(p[0] - lat0) * M_DEG; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  x0 -= M; x1 += M; z0 -= M; z1 += M;
  const latN = lat0 - z0 / M_DEG, latS = lat0 - z1 / M_DEG, lonW = lon0 + x0 / kx, lonE = lon0 + x1 / kx;
  // Zoomstufe: so fein wie möglich, höchstens 80 Kacheln
  let z = 13, tx0, tx1, ty0, ty1;
  for (; z >= 9; z--) { tx0 = Math.floor(lon2x(lonW, z)); tx1 = Math.floor(lon2x(lonE, z)); ty0 = Math.floor(lat2y(latN, z)); ty1 = Math.floor(lat2y(latS, z)); if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) <= 80) break; }
  const tiles = new Map(), list = [];
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) list.push([tx, ty]);
  let done = 0;
  // 6 Kacheln gleichzeitig laden
  const queue = [...list]; const worker = async () => { while (queue.length) { const [tx, ty] = queue.shift(); tiles.set(tx + ',' + ty, await tileData(z, tx, ty)); onProgress(++done / list.length); } };
  await Promise.all(Array.from({ length: 6 }, worker));
  const ele = (lat, lon) => {
    const fx = lon2x(lon, z), fy = lat2y(lat, z), tx = Math.floor(fx), ty = Math.floor(fy), d = tiles.get(tx + ',' + ty); if (!d) return 0;
    const px = Math.min(255, Math.floor((fx - tx) * 256)), py = Math.min(255, Math.floor((fy - ty) * 256)), o = (py * 256 + px) * 4;
    return d[o] * 256 + d[o + 1] + d[o + 2] / 256 - 32768;
  };
  // Raster in lokalen Metern, Zellgröße nach Fläche (höchstens ~1,4 Mio. Punkte)
  const cell = Math.max(15, Math.ceil(Math.sqrt((x1 - x0) * (z1 - z0) / 1.4e6))), nx = Math.ceil((x1 - x0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;
  const scale = .25, data = new Int16Array(nx * nz); let min = Infinity, max = -Infinity;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * cell, zz = z0 + j * cell, e = ele(lat0 - zz / M_DEG, lon0 + x / kx);
    data[j * nx + i] = Math.round(Math.max(-500, Math.min(8000, e)) / scale); min = Math.min(min, e); max = Math.max(max, e);
  }
  raw.dem = { x0, z0, cell, nx, nz, scale, data, min, max, zoom: z, src: 'AWS Terrain Tiles' }; raw.realTerrain = true;
  // GPX ohne Höhen: Straßenhöhe aus dem Gelände übernehmen
  if (raw.noEle) { for (const p of P) p[2] = +ele(p[0], p[1]).toFixed(1); raw.noEle = false; raw.stats = null; quickStats(raw); }
  return raw;
}

export async function saveRoute(r) { await db.put('routes', r); cache.delete(r.id); }
export async function deleteRoute(id) { await tomb('deletedRoutes', id); await db.del('routes', id); cache.delete(id); }

/* ---------- Aufbereitung ---------- */
export function prepare(raw) {
  const P = raw.pts, lat0 = P[0][0], lon0 = P[0][1], kx = M_DEG * Math.cos(lat0 / R2D);
  // lokale Koordinaten (x Ost, z Süd), dann auf 5 m neu abtasten
  const L = P.map(p => [(p[1] - lon0) * kx, -(p[0] - lat0) * M_DEG, p[2]]);
  if (raw.loop) L.push([...L[0]]);
  const cum = [0]; for (let i = 1; i < L.length; i++) cum.push(cum[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
  const total0 = cum[cum.length - 1], STEP = 5, N = Math.max(4, Math.floor(total0 / STEP));
  let x = new Float64Array(N + 1), z = new Float64Array(N + 1), e = new Float64Array(N + 1);
  let j = 0;
  for (let i = 0; i <= N; i++) {
    const d = i * total0 / N;
    while (j < L.length - 2 && cum[j + 1] < d) j++;
    const t = cum[j + 1] > cum[j] ? clamp((d - cum[j]) / (cum[j + 1] - cum[j]), 0, 1) : 0;
    x[i] = lerp(L[j][0], L[j + 1][0], t); z[i] = lerp(L[j][1], L[j + 1][1], t); e[i] = lerp(L[j][2], L[j + 1][2], t);
  }
  const wrap = i => raw.loop ? ((i % N) + N) % N : clamp(i, 0, N);
  const smoothArr = (a, w) => { const o = new Float64Array(a.length); for (let i = 0; i <= N; i++) { let s = 0, c = 0; for (let k = -w; k <= w; k++) { const q = wrap(i + k); s += a[q]; c++; } o[i] = s / c; } return o; };
  if (!raw.builtin) { x = smoothArr(x, 3); z = smoothArr(z, 3); e = smoothArr(e, 8); }
  else e = smoothArr(e, 2);
  if (raw.loop) { x[N] = x[0]; z[N] = z[0]; e[N] = e[0]; }
  const step = total0 / N, total = total0, step0 = step;
  // Kurs, Steigung
  const head = new Float64Array(N + 1), grade = new Float64Array(N + 1);
  for (let i = 0; i <= N; i++) {
    const a = wrap(i - 2), b = wrap(i + 2);
    head[i] = Math.atan2(x[b] - x[a], -(z[b] - z[a]));
    const ga = wrap(i - 5), gb = wrap(i + 5);
    const span = raw.loop ? 10 * step : (Math.min(N, i + 5) - Math.max(0, i - 5)) * step;
    grade[i] = span > 0 ? clamp((e[gb] - e[ga]) / span * 100, -25, 25) : 0;
  }
  let asc = 0, minE = Infinity, maxE = -Infinity;
  for (let i = 0; i <= N; i++) { if (i && e[i] > e[i - 1]) asc += e[i] - e[i - 1]; minE = Math.min(minE, e[i]); maxE = Math.max(maxE, e[i]); }
  const lat = i => lat0 - z[i] / M_DEG, lon = i => lon0 + x[i] / kx;

  // Themenwahl für GPX: Höhe entscheidet
  let themeKey = raw.theme;
  const LM = raw.land?.mix; // Anteile der echten Landnutzung entlang der Strecke
  if (themeKey === 'auto' && LM && maxE <= 1300) themeKey = LM.forest > .45 ? 'forest' : LM.water > .12 ? 'lake' : LM.field > .4 ? 'farm' : LM.open > .45 ? 'meadow' : 'auto';
  if (themeKey === 'auto') themeKey = maxE > 1300 ? 'alpine' : (maxE - minE > 250 ? 'meadow' : (asc / total * 1000 < 5 ? 'plains' : 'forest'));
  const theme = THEMES[themeKey] || THEMES.meadow;
  // Kombi-Strecken: Landschafts-Zonen [ab Meter, Thema, Name]; an jeder Grenze 800 m weicher Übergang
  const ZB = 800, zones = raw.zones?.length > 1 ? raw.zones.map(([from, key, label], i, a) => ({ i, key, label, theme: THEMES[key] || theme, from: i ? from : 0, to: i < a.length - 1 ? a[i + 1][0] : total0 })) : null;
  const zoneMix = d => { if (!zones) return null; for (let i = 1; i < zones.length; i++) { const b = zones[i].from; if (d < b - ZB / 2) return [zones[i - 1], zones[i - 1], 0]; if (d < b + ZB / 2) return [zones[i - 1], zones[i], smooth(b - ZB / 2, b + ZB / 2, d)]; } const L = zones[zones.length - 1]; return [L, L, 0]; };
  const zoneAt = d => { const m = zoneMix(d); return m && (m[2] < .5 ? m[0] : m[1]); };
  // Echtes Höhenmodell (nur importierte Strecken, wenn geladen)
  const dem = raw.dem && raw.dem.data ? raw.dem : null;
  const demAt = dem ? (px, pz) => {
    const gx = (px - dem.x0) / dem.cell, gz = (pz - dem.z0) / dem.cell, w = dem.nx, D = dem.data;
    const i = clamp(Math.floor(gx), 0, w - 2), j = clamp(Math.floor(gz), 0, dem.nz - 2), fx = clamp(gx - i, 0, 1), fz = clamp(gz - j, 0, 1);
    return lerp(lerp(D[j * w + i], D[j * w + i + 1], fx), lerp(D[(j + 1) * w + i], D[(j + 1) * w + i + 1], fx), fz) * dem.scale;
  } : null;
  let water = dem ? (dem.min <= .5 ? 0 : null) : theme.lake ? minE - 2.5 : theme.coast ? (theme.waterGap != null ? minE - theme.waterGap : Math.min(0, minE - 25)) : null;
  // Zonen: Wasser nur dort, wo eine Küsten-Landschaft liegt (Höhe aus dem tiefsten Punkt dieser Zone); die übrigen Zonen liegen höher
  if (zones) { water = null; for (const Z of zones) { if (!Z.theme.coast) continue; let m = Infinity; for (let i = Math.floor(Z.from / step0); i <= Math.min(N, Z.to / step0); i++) m = Math.min(m, e[i]); const w = Z.theme.waterGap != null ? m - Z.theme.waterGap : Math.min(0, m - 25); water = water == null ? w : Math.min(water, w); } }

  // Räumlicher Index: grob (25 m) und fein (5 m)
  const CELL = 100, grid = new Map(), FAR = 600, far = new Map();
  const key = (a, b) => a * 73856093 ^ b * 19349663;
  for (let i = 0; i <= N; i += 5) {
    const k = key(Math.floor(x[i] / CELL), Math.floor(z[i] / CELL));
    if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i);
  }
  for (let i = 0; i <= N; i += 20) {
    const k = key(Math.floor(x[i] / FAR), Math.floor(z[i] / FAR));
    if (!far.has(k)) far.set(k, []); far.get(k).push(i);
  }
  let meanE = 0; for (let i = 0; i <= N; i++) meanE += e[i]; meanE /= N + 1;

  // Abzweige (freie Fahrt): Seitenwege, die vor dem Bau der Welt angemeldet werden. Gelände und Bäume richten sich danach,
  // die Höhe folgt der Hauptstraße an derselben Stelle (Steigung und Physik bleiben gleich).
  let BR = null;
  function setBranches(list) {
    if (!list?.length) { BR = null; return; }
    const bx = [], bz = [], bm = [], bs = [], bf = [], g = new Map();
    list.forEach((f, fi) => { for (let d = f.d0; d <= f.d1 + .01; d += 2) { const h = headAt(d), o = f.off(d), mx = sample(x, d), mz = sample(z, d);
      const j = bx.length; bx.push(mx + Math.cos(h) * o); bz.push(mz + Math.sin(h) * o); bm.push(d / step); bs.push(Math.sign(o) || 1); bf.push(fi);
      const k = key(Math.floor(bx[j] / CELL), Math.floor(bz[j] / CELL)); if (!g.has(k)) g.set(k, []); g.get(k).push(j); } });
    BR = { bx, bz, bm, bs, bf, g };
  }
  function nearBranch(px, pz) {
    const B = BR, cx = Math.floor(px / CELL), cz = Math.floor(pz / CELL); let best = -1, bd = Infinity;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = B.g.get(key(cx + a, cz + b)); if (!l) continue; for (const j of l) { const dd = (B.bx[j] - px) ** 2 + (B.bz[j] - pz) ** 2; if (dd < bd) { bd = dd; best = j; } } }
    if (best < 0) return null; let res = null, rd = Infinity;
    for (const a of [best - 1, best]) { const b = a + 1; if (a < 0 || b >= B.bx.length || B.bf[a] !== B.bf[b]) continue;
      const ux = B.bx[b] - B.bx[a], uz = B.bz[b] - B.bz[a], l2 = ux * ux + uz * uz || 1, t = clamp(((px - B.bx[a]) * ux + (pz - B.bz[a]) * uz) / l2, 0, 1);
      const dd = (px - B.bx[a] - ux * t) ** 2 + (pz - B.bz[a] - uz * t) ** 2; if (dd < rd) { rd = dd; const m = lerp(B.bm[a], B.bm[b], t), i = Math.min(N - 1, Math.floor(m)); res = { i, t: m - i, dist: Math.sqrt(dd), ele: lerp(e[i], e[i + 1], m - i), side: B.bs[a], branch: true }; } }
    if (!res && bd < Infinity) { const m = B.bm[best], i = Math.min(N - 1, Math.floor(m)); res = { i, t: m - i, dist: Math.sqrt(bd), ele: lerp(e[i], e[i + 1], m - i), side: B.bs[best], branch: true }; }
    return res;
  }
  // Auslaufstraßen (keine Rundkurse): Die Straße endet nicht abrupt am Start und am Ziel, sondern läuft rund 400 m weiter
  // und biegt sanft ab. Gelände und Bäume richten sich danach; gefahren wird darauf nie (rein für Drohne und Vogelperspektive).
  const leads = []; let LD = null;
  if (!raw.loop && N > 10 && !theme.indoor && !raw.video) {
    let hs = Math.round(total) % 997;
    for (const end of [0, 1]) {
      const i0 = end ? N : 0, sg = end ? 1 : -1, slope = clamp((end ? grade[N] : -grade[0]) / 100, -.06, .06), dem0 = demAt ? demAt(x[i0], z[i0]) : 0;
      let a = head[i0] + (end ? 0 : Math.PI), px = x[i0], pz = z[i0]; const curv = ((hs = (hs * 31 + 7) % 997) / 997 - .5) * .006, pts = [[px, pz, e[i0], dem0]];
      for (let sd = 4; sd <= 420; sd += 4) {
        if (sd > 60) a += curv * 4; px += Math.sin(a) * 4; pz -= Math.cos(a) * 4;
        if (sd > 30) { const m = nearMain(px, pz); if (m && m.dist < 28) break; }
        const dv = demAt ? demAt(px, pz) : 0, ele = demAt ? dv + (e[i0] - dem0) * Math.exp(-sd / 150) : e[i0] + slope * 140 * (1 - Math.exp(-sd / 140));
        if (water != null && !demAt && ele < water + 1.2) break;
        pts.push([px, pz, ele, dv]);
      }
      if (pts.length > 8) leads.push({ i0, end: sg, pts });
    }
    if (leads.length) { const g = new Map(); leads.forEach((L, li) => L.pts.forEach((q, j) => { const k = key(Math.floor(q[0] / CELL), Math.floor(q[1] / CELL)); if (!g.has(k)) g.set(k, []); g.get(k).push([li, j]); })); LD = g; }
  }
  function nearLead(px, pz) {
    const cx = Math.floor(px / CELL), cz = Math.floor(pz / CELL); let res = null, rd = Infinity;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = LD.get(key(cx + a, cz + b)); if (!l) continue;
      for (const [li, j] of l) { const P = leads[li].pts; if (j + 1 >= P.length) continue; const A = P[j], B = P[j + 1], ux = B[0] - A[0], uz = B[1] - A[1], l2 = ux * ux + uz * uz || 1, t = clamp(((px - A[0]) * ux + (pz - A[1]) * uz) / l2, 0, 1);
        const dd = (px - A[0] - ux * t) ** 2 + (pz - A[1] - uz * t) ** 2; if (dd < rd) { rd = dd; const i0 = leads[li].i0; res = { i: i0 ? N - 1 : 0, t: i0 ? 1 : 0, dist: Math.sqrt(dd), ele: lerp(A[2], B[2], t), dem: lerp(A[3], B[3], t), side: Math.sign(ux * (pz - A[1]) - uz * (px - A[0])), lead: true }; } } }
    return res;
  }
  function nearest(px, pz) { let m = nearMain(px, pz); if (LD) { const l = nearLead(px, pz); if (l && (!m || l.dist < m.dist)) m = l; } if (!BR) return m; const b = nearBranch(px, pz); return b && (!m || b.dist < m.dist) ? b : m; }
  function nearMain(px, pz) {
    const cx = Math.floor(px / CELL), cz = Math.floor(pz / CELL);
    let best = -1, bd = Infinity;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const l = grid.get(key(cx + a, cz + b)); if (!l) continue;
      for (const i of l) { const dd = (x[i] - px) ** 2 + (z[i] - pz) ** 2; if (dd < bd) { bd = dd; best = i; } }
    }
    if (best < 0) return null;
    // fein: Segmentprojektion in der Umgebung
    let res = null, rd = Infinity;
    for (let k = best - 6; k < best + 6; k++) {
      const a = raw.loop ? wrap(k) : clamp(k, 0, N - 1), b = raw.loop ? wrap(a + 1) : a + 1;
      if (b > N) continue;
      const ux = x[b] - x[a], uz = z[b] - z[a], l2 = ux * ux + uz * uz || 1;
      const t = clamp(((px - x[a]) * ux + (pz - z[a]) * uz) / l2, 0, 1);
      const qx = x[a] + ux * t, qz = z[a] + uz * t, dd = (px - qx) ** 2 + (pz - qz) ** 2;
      if (dd < rd) { rd = dd; res = { i: a, t, dist: Math.sqrt(dd), ele: lerp(e[a], e[b], t), side: Math.sign(ux * (pz - z[a]) - uz * (px - x[a])) }; }
    }
    return res;
  }
  function farBase(px, pz) {
    const cx = Math.floor(px / FAR), cz = Math.floor(pz / FAR);
    let bd = Infinity, be = meanE, bi = -1, ws = 1 / 1400 ** 4, es = meanE * ws; // es/ws: weiches Mittel aller nahen Straßenpunkte
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const l = far.get(key(cx + a, cz + b)); if (!l) continue;
      for (const i of l) { const dd = (x[i] - px) ** 2 + (z[i] - pz) ** 2, w = 1 / (dd * dd + 1); ws += w; es += e[i] * w; if (dd < bd) { bd = dd; be = e[i]; bi = i; } }
    }
    be = lerp(be, es / ws, smooth(260, 520, Math.sqrt(bd))); // abseits kein Sprung (Steilwand) zwischen zwei Straßenabschnitten
    let side = 0;
    if (bi >= 0) { const j = Math.min(N, bi + 1), i0 = j === bi ? bi - 1 : bi; const ux = x[j] - x[i0], uz = z[j] - z[i0]; side = Math.sign(ux * (pz - z[i0]) - uz * (px - x[i0])); }
    return { ele: be, dist: bi >= 0 ? Math.sqrt(bd) : 5000, side, i: bi };
  }
  const shape = raw.shape;
  // Orte und Tunnel (GPX: Orte automatisch, keine Tunnel)
  let towns = (raw.towns || []).map(([at, len, name]) => ({ from: at, to: Math.min(total - 50, at + len), name }));
  if (!raw.builtin && !raw.towns && total > 8000 && !raw.osm?.b?.length) towns = [[.3, 'Ortschaft'], [.7, 'Weiler']].map(([f, name]) => ({ from: total * f, to: total * f + 600, name }));
  const tunnels = (raw.tunnels || []).map(([from, to]) => ({ from, to })).filter(t => t.to < total - 60);
  const townAt = d => towns.find(t => d >= t.from && d <= t.to) || null;
  // Wechselnder Belag: Abschnitte [von, bis, Art, Breite]; dazwischen gilt der Grundbelag der Strecke
  const baseSurf = raw.surface || (theme.moon ? 'moon' : 'asphalt'), baseW = raw.width || 3.3;
  const surfs = (raw.surfaces || []).map(([from, to, kind, w]) => ({ from, to: Math.min(total, to), kind, w: w || baseW })).filter(x => x.to > x.from).sort((a, b) => a.from - b.from);
  const surfAt = d => surfs.find(x => d >= x.from && d < x.to) || null;
  const surfaceAt = d => surfAt(d)?.kind || baseSurf;
  // Breite mit 20 m weichem Übergang an den Abschnittsgrenzen
  const widthAt = d => { let w = baseW; for (const x of surfs) { const k = Math.min(1, Math.max(0, (d - x.from) / 20), Math.max(0, (x.to - d) / 20)); if (k > 0) w = baseW + (x.w - baseW) * k; } return w; };
  const tunnelAt = (d, pad = 0) => tunnels.find(t => d >= t.from - pad && d <= t.to + pad) || null;
  const cover = d => { let c = 0; for (const t of tunnels) c = Math.max(c, smooth(t.from - 30, t.from + 15, d) * (1 - smooth(t.to - 15, t.to + 30, d))); return c; };
  const RW = raw.width || 3.3;
  let zmix = null; // Zonenmischung des zuletzt berechneten Geländepunkts (für die Farben der Geländekacheln)
  function heightAt(px, pz) {
    const n = nearest(px, pz); zmix = null;
    let h, hills = 0, d = 999, side = 0;
    if (demAt) {
      // Echtes Gelände: Höhenmodell, nahe der Straße auf deren GPX-Höhe angeglichen
      h = demAt(px, pz);
      if (n && n.dist < 400) h += (n.ele - (n.lead ? n.dem : demAt(x[n.i], z[n.i]))) * smooth(400, 30, n.dist);
      hills = 4 * fbm(px / 60, pz / 60, 2, 9); h += hills * smooth(20, 120, n ? n.dist : 999);
    } else {
    let base, ai = 0;
    if (n && n.dist < 260) { base = n.ele; d = n.dist; side = n.side; ai = n.i; }
    else { const f = farBase(px, pz); base = f.ele; d = Math.max(260, f.dist); side = f.side; ai = Math.max(0, f.i); }
    const vf = 0.6 + 0.4 * fbm(px / 800, pz / 800, 2, 5), T = th => { const sc = th.hillScale, hl = th.hillAmp * (fbm(px / sc, pz / sc, 4, 3) + 0.25 * fbm(px / 90, pz / 90, 2, 9));
      let hh = base + hl * smooth(14, 150, d) + Math.min(d, 900) * th.valley * vf; if (th.mountains) hh += th.mountains * 180 * smooth(500, 2200, d) * (0.55 + 0.45 * fbm(px / 1500, pz / 1500, 3, 11)); return [hh, hl]; };
    if (zones) { // Kombi-Strecke: Gelände der Zone, im Übergang beide gemischt
      const zm = zmix = zoneMix(ai * step), A = T(zm[0].theme); if (zm[2] > 0) { const B = T(zm[1].theme); h = lerp(A[0], B[0], zm[2]); hills = lerp(A[1], B[1], zm[2]); } else [h, hills] = A;
    } else [h, hills] = T(theme);
    }
    if (water != null && !demAt) {
      if (zones && zmix) { const cw = (zmix[0].theme.coast ? 1 - zmix[2] : 0) + (zmix[1].theme.coast ? zmix[2] : 0), cs = zmix[0].theme.coast || zmix[1].theme.coast; if (cw > 0 && side === cs) h = lerp(h, water - 14, smooth(22, 150, d) * cw); }
      else if (theme.coast && side === theme.coast) h = lerp(h, water - 14, smooth(22, 150, d));
      if (theme.lake && shape) {
        const ang = Math.atan2(pz - shape.center[1], px - shape.center[0]);
        const th = ang < 0 ? ang + TAU : ang;
        const r = Math.hypot(px - shape.center[0], pz - shape.center[1]), R = shape.rAt(th);
        if (r < R) h = lerp(h, water - 10, smooth(R - 25, R - 140, r));
      }
    }
    const cv = n && tunnels.length && n.dist < 90 ? cover(n.i * step) * smooth(90, 50, n.dist) : 0;
    if (n && n.dist < 40) h = lerp(lerp(n.ele - 0.7, h, smooth(RW + 1.3, RW * 7 + 9, n.dist)), h, cv);
    // Echtes Gelände: Hang an der Straße abtragen bzw. aufschütten, damit er nicht über die Fahrbahn ragt
    if (demAt && n && n.dist < 70 && !cv) { const e = Math.max(0, n.dist - RW - 1.6); h = Math.min(h, n.ele - .55 + e * .42); h = Math.max(h, n.ele - .9 - e * .9); }
    // Tunnel: Bergrücken über der Straße
    if (cv > 0) h = lerp(h, Math.max(h, n.ele + 13 + n.dist * .55 + hills * .5), cv);
    // Orte: Gelände flacher
    if (n && n.dist < 70 && towns.length) { const tw = townAt(n.i * step); if (tw) h = lerp(n.ele - .5, h, smooth(20, 70, n.dist)); }
    return h;
  }

  // Anstiege erkennen
  const climbs = [];
  {
    let low = 0, hi = 0, inC = false;
    for (let i = 1; i <= N; i++) {
      if (!inC) { if (e[i] < e[low]) low = i; if (e[i] - e[low] > 12) { inC = true; hi = i; } }
      else {
        if (e[i] > e[hi]) hi = i;
        if (e[hi] - e[i] > 10 || i === N) {
          const g200 = (a, dir) => { const b = clamp(a + dir * Math.round(200 / step), 0, N); return (e[Math.max(a, b)] - e[Math.min(a, b)]) / (Math.abs(b - a) * step || 1); };
          while (low < hi - 40 && g200(low, 1) < 0.02) low += 10;
          while (hi > low + 40 && g200(hi, -1) < 0.02) hi -= 10;
          const len = (hi - low) * step, gain = e[hi] - e[low];
          if (gain >= 25 && len >= 500 && gain / len >= 0.03) climbs.push({ from: low * step, to: hi * step, len, gain, avg: gain / len * 100 });
          inC = false; low = i;
        }
      }
    }
    climbs.forEach((c, k) => { c.name = raw.climbNames?.[k] || 'Anstieg ' + (k + 1); c.id = k; let mx = 0; for (let i = Math.floor(c.from / step); i < c.to / step; i += 4) mx = Math.max(mx, grade[i]); c.max = mx; });
  }

  // Sprintwertungen: 300 m in Ortschaften
  const sprints = towns.filter(t => t.to - t.from >= 400).map((t, k) => ({ id: k, name: 'Sprint ' + t.name, from: t.from + 60, to: t.from + 360, len: 300 }));

  const idxAt = d => { const u = d / step; return [Math.floor(u), u - Math.floor(u)]; };
  function sample(arr, d) {
    if (raw.loop) d = ((d % total) + total) % total; else d = clamp(d, 0, total);
    const [i, t] = idxAt(d); const a = clamp(i, 0, N), b = clamp(i + 1, 0, N);
    return lerp(arr[a], arr[b], t);
  }
  function headAt(d) {
    if (raw.loop) d = ((d % total) + total) % total; else d = clamp(d, 0, total);
    const [i, t] = idxAt(d); const a = clamp(i, 0, N), b = clamp(i + 1, 0, N);
    let h1 = head[a], h2 = head[b]; let dh = h2 - h1; while (dh > Math.PI) dh -= TAU; while (dh < -Math.PI) dh += TAU;
    return h1 + dh * t;
  }
  const out = {
    id: raw.id, name: raw.name, desc: raw.desc, builtin: raw.builtin, loop: raw.loop, themeKey, theme, water, surface: raw.surface || (theme.moon ? 'moon' : 'asphalt'), roadW: raw.width || 3.3,
    N, step, total, x, z, e, head, grade, asc, minE, maxE, climbs, lat, lon, towns, tunnels, sprints, townAt, tunnelAt, surfaces: surfs, mixed: surfs.length > 0, surfaceAt, widthAt,
    eleAt: d => sample(e, d), gradeAt: d => sample(grade, d), xAt: d => sample(x, d), zAt: d => sample(z, d), headAt,
    latAt: d => lat0 - sample(z, d) / M_DEG, lonAt: d => lon0 + sample(x, d) / kx,
    heightAt, nearest, nearMain, setBranches, leads, realTerrain: !!dem, dem, demAt,
    video: raw.video || null, vraw: raw.video ? { pts: raw.pts, tm: raw.tm } : null, // Videofahrt (Video bleibt auf dem Gerät)
    osm: raw.osm?.b?.length ? raw.osm : null, geo: { lat0, lon0, kx }, mlyAt: raw.mly?.s?.length ? (S => d => { let lo = 0, hi = S.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (S[m][0] < d) lo = m + 1; else hi = m; } let b = S[lo]; if (lo && Math.abs(S[lo - 1][0] - d) < Math.abs(b[0] - d)) b = S[lo - 1]; return Math.abs(b[0] - d) < 200 ? b[1] : 0; })(raw.mly.s) : null, // Landschaft aus Straßenbildern
    realPlace: !raw.builtin && !raw.kit && (raw.src ? ['gpx', 'osm', 'osm-route', 'strava'].includes(raw.src) : /^[gp]-/.test(raw.id)), mapStyle: raw.mapStyle || null, land: raw.land?.p?.length ? raw.land : null, // echte Gebäude (OpenStreetMap) und Umrechnung Grad → Meter
    zones, zoneMix, zoneAt, zmixLast: () => zmix,
    themeAt: d => zones ? zoneAt(d).theme : theme, themeKeyAt: d => zones ? zoneAt(d).key : themeKey,
    // Zone an einem Geländepunkt (nächster Streckenpunkt; weit weg: grob)
    zoneMixXZ: (px, pz) => { if (!zones) return null; const n = nearest(px, pz); return zoneMix((n && n.dist < 260 ? n.i : Math.max(0, farBase(px, pz).i)) * step); },
  };
  // Ansicht auf einen Abschnitt (Kombi-Strecken): Die Themen-Bausteine (Burg, Pyramiden, Wikingerdorf …) bauen ihre Welt
  // nur in diesem Abschnitt, mit dessen Thema; Meter 0 der Ansicht liegt am Zonenbeginn.
  out.zoneView = Z => {
    const off = Z.from + (Z.i ? ZB / 2 : 0), len = Math.max(500, Z.to - off - (Z.i < zones.length - 1 ? ZB / 2 : 0)), c = d => clamp(d, 0, len) + off, V = Object.create(out);
    const inZ = a => a.from >= off - 1 && a.to <= off + len + 1;
    out.mapMarks ||= []; return Object.assign(V, { mapMarks: out.mapMarks, off, total: len, loop: false, theme: Z.theme, themeKey: Z.key, zone: Z, zones: null, water: Z.theme.coast || Z.theme.lake ? water : null,
      xAt: d => out.xAt(c(d)), zAt: d => out.zAt(c(d)), eleAt: d => out.eleAt(c(d)), headAt: d => out.headAt(c(d)), gradeAt: d => out.gradeAt(c(d)), latAt: d => out.latAt(c(d)), lonAt: d => out.lonAt(c(d)),
      tunnelAt: (d, pad) => out.tunnelAt(c(d), pad), townAt: d => { const t = out.townAt(c(d)); return t && { ...t, from: t.from - off, to: t.to - off }; },
      surfaceAt: d => out.surfaceAt(c(d)), widthAt: d => out.widthAt(c(d)), roadW: raw.width || 3.3,
      towns: towns.filter(inZ).map(t => ({ ...t, from: t.from - off, to: t.to - off })), tunnels: tunnels.filter(inZ).map(t => ({ ...t, from: t.from - off, to: t.to - off })),
      climbs: climbs.filter(inZ).map(t => ({ ...t, from: t.from - off, to: t.to - off })), sprints: [] });
  };
  return out;
}
