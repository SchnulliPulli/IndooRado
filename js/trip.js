// Weltreise: jeder gefahrene Kilometer bringt dich auf der Weltkarte weiter. Reisen, Fortschritt, Karte, Stempel und Postkarten.
// Karte: Natural Earth (gemeinfrei), stark vereinfacht in img/world.json.
import { esc, clamp } from './util.js';
import { progress, saveProgress } from './state.js';
import { t } from './i18n.js';

// Orte: Name, Breite, Länge, Postkarten-Motiv
export const TRIPS = [
  { id: 'bodensee', ic: '⛵', name: 'Rund um den Bodensee', k: 1.05, pts: [['Konstanz', 47.66, 9.18, 'see'], ['Überlingen', 47.77, 9.16, 'wein'], ['Friedrichshafen', 47.65, 9.48, 'ballon'], ['Lindau', 47.55, 9.68, 'hafen'], ['Bregenz', 47.5, 9.75, 'berge'], ['Romanshorn', 47.57, 9.38, 'see'], ['Konstanz', 47.66, 9.18, 'see']] },
  { id: 'nordsee', ic: '🐑', name: 'Von Berlin an die Nordsee', k: 1.2, pts: [['Berlin', 52.52, 13.4, 'turm'], ['Schwerin', 53.63, 11.41, 'schloss'], ['Lübeck', 53.87, 10.69, 'tor'], ['Hamburg', 53.55, 9.99, 'hafen'], ['Husum', 54.48, 9.05, 'leucht'], ['St. Peter-Ording', 54.3, 8.65, 'strand']] },
  { id: 'hhrom', ic: '🏛️', name: 'Von Hamburg nach Rom', k: 1.2, pts: [['Hamburg', 53.55, 9.99, 'hafen'], ['Hannover', 52.37, 9.73, 'park'], ['Kassel', 51.31, 9.49, 'schloss'], ['Würzburg', 49.79, 9.95, 'wein'], ['München', 48.14, 11.58, 'dom'], ['Innsbruck', 47.27, 11.39, 'berge'], ['Verona', 45.44, 10.99, 'arena'], ['Florenz', 43.77, 11.26, 'kuppel'], ['Rom', 41.9, 12.5, 'arena']] },
  { id: 'rhein', ic: '🏰', name: 'Den Rhein entlang', k: 1.25, pts: [['Chur', 46.85, 9.53, 'berge'], ['Konstanz', 47.66, 9.18, 'see'], ['Basel', 47.56, 7.59, 'bruecke'], ['Straßburg', 48.58, 7.75, 'dom'], ['Mainz', 50, 8.27, 'wein'], ['Koblenz', 50.36, 7.6, 'schloss'], ['Köln', 50.94, 6.96, 'dom'], ['Düsseldorf', 51.23, 6.78, 'turm'], ['Rotterdam', 51.92, 4.48, 'hafen']] },
  { id: 'paris', ic: '🗼', name: 'Von Wien nach Paris', k: 1.2, pts: [['Wien', 48.21, 16.37, 'schloss'], ['Salzburg', 47.8, 13.04, 'berge'], ['München', 48.14, 11.58, 'dom'], ['Stuttgart', 48.78, 9.18, 'wein'], ['Straßburg', 48.58, 7.75, 'dom'], ['Reims', 49.26, 4.03, 'wein'], ['Paris', 48.86, 2.35, 'eiffel']] },
  { id: 'jakob', ic: '🐚', name: 'Auf dem Jakobsweg', k: 1.25, pts: [['Biarritz', 43.48, -1.56, 'strand'], ['Pamplona', 42.81, -1.65, 'tor'], ['Logroño', 42.46, -2.45, 'wein'], ['Burgos', 42.34, -3.7, 'dom'], ['León', 42.6, -5.57, 'dom'], ['Ponferrada', 42.55, -6.6, 'schloss'], ['Santiago de Compostela', 42.88, -8.54, 'dom']] },
  { id: 'nordkap', ic: '🦌', name: 'Zum Nordkap', k: 1.3, pts: [['Kopenhagen', 55.68, 12.57, 'hafen'], ['Göteborg', 57.71, 11.97, 'leucht'], ['Oslo', 59.91, 10.75, 'schloss'], ['Trondheim', 63.43, 10.4, 'hafen'], ['Bodø', 67.28, 14.4, 'berge'], ['Tromsø', 69.65, 18.96, 'licht'], ['Nordkap', 71.17, 25.78, 'licht']] },
  { id: 'donau', ic: '🌊', name: 'Die Donau bis zum Schwarzen Meer', k: 1.25, pts: [['Donaueschingen', 47.95, 8.5, 'park'], ['Ulm', 48.4, 9.99, 'dom'], ['Passau', 48.57, 13.46, 'bruecke'], ['Wien', 48.21, 16.37, 'schloss'], ['Budapest', 47.5, 19.04, 'bruecke'], ['Belgrad', 44.79, 20.45, 'tor'], ['Constanța', 44.17, 28.64, 'strand']] },
  { id: 'japan', ic: '🗾', name: 'Durch Japan', k: 1.25, pts: [['Sapporo', 43.06, 141.35, 'berge'], ['Aomori', 40.82, 140.74, 'leucht'], ['Sendai', 38.27, 140.87, 'park'], ['Tokio', 35.68, 139.69, 'stadt'], ['Kyoto', 35.01, 135.77, 'pagode'], ['Hiroshima', 34.39, 132.46, 'tor'], ['Kagoshima', 31.6, 130.56, 'vulkan']] },
  { id: 'usa', ic: '🎸', name: 'Quer durch Amerika', k: 1.2, pts: [['New York', 40.71, -74.01, 'stadt'], ['Chicago', 41.88, -87.63, 'stadt'], ['St. Louis', 38.63, -90.2, 'bruecke'], ['Oklahoma City', 35.47, -97.52, 'park'], ['Santa Fe', 35.69, -105.94, 'wueste'], ['Las Vegas', 36.17, -115.14, 'wueste'], ['San Francisco', 37.77, -122.42, 'bruecke']] },
  { id: 'afrika', ic: '🦁', name: 'Von Kairo nach Kapstadt', k: 1.25, pts: [['Kairo', 30.04, 31.24, 'pyramide'], ['Assuan', 24.09, 32.9, 'wueste'], ['Khartum', 15.5, 32.56, 'wueste'], ['Addis Abeba', 9.03, 38.74, 'berge'], ['Nairobi', -1.29, 36.82, 'savanne'], ['Sansibar', -6.16, 39.2, 'strand'], ['Lusaka', -15.39, 28.32, 'savanne'], ['Windhoek', -22.56, 17.08, 'wueste'], ['Kapstadt', -33.92, 18.42, 'tafel']] },
  { id: 'seide', ic: '🐫', name: 'Auf der Seidenstraße', k: 1.25, pts: [['Istanbul', 41.01, 28.98, 'kuppel'], ['Ankara', 39.93, 32.86, 'tor'], ['Tiflis', 41.72, 44.79, 'berge'], ['Baku', 40.41, 49.87, 'stadt'], ['Aschgabat', 37.96, 58.33, 'wueste'], ['Samarkand', 39.65, 66.96, 'kuppel'], ['Almaty', 43.24, 76.89, 'berge'], ['Dunhuang', 40.14, 94.66, 'wueste'], ['Xi’an', 34.34, 108.94, 'pagode'], ['Peking', 39.9, 116.4, 'pagode']] },
  { id: 'oz', ic: '🦘', name: 'Quer durch Australien', k: 1.2, pts: [['Sydney', -33.87, 151.21, 'oper'], ['Canberra', -35.28, 149.13, 'park'], ['Melbourne', -37.81, 144.96, 'stadt'], ['Adelaide', -34.93, 138.6, 'wein'], ['Alice Springs', -23.7, 133.88, 'tafel'], ['Darwin', -12.46, 130.84, 'strand']] },
];
const R = 6371, rad = Math.PI / 180;
const hav = (a, b) => { const p = (b[1] - a[1]) * rad, l = (b[2] - a[2]) * rad, h = Math.sin(p / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(l / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
for (const T of TRIPS) { let s = 0; T.at = T.pts.map((p, i) => { if (i) s += hav(T.pts[i - 1], p) * T.k; return Math.round(s); }); T.km = T.at.at(-1); }
export const trip = id => TRIPS.find(x => x.id === id) || null;

/* ---------- Eigener Fortschritt ---------- */
export const tripState = id => progress.trips?.[id] || null;
export const activeTrip = () => { const T = trip(progress.tripId); return T ? { T, s: tripState(T.id) || { km: 0, st: {} } } : null; };
export function startTrip(id, again = false) {
  const A = progress.trips ||= {}; if (!A[id] || again) A[id] = { km: 0, start: new Date().toISOString(), st: { 0: new Date().toISOString() }, n: (A[id]?.n || 0) };
  progress.tripId = id; saveProgress();
}
// Kilometer einer Fahrt gutschreiben → neu erreichte Orte
export function addTripKm(km, date = new Date().toISOString()) {
  const a = activeTrip(); if (!a || a.s.done || !(km > 0)) return null;
  const { T, s } = a, from = s.km; s.km = Math.min(T.km, +(s.km + km).toFixed(2)); const news = [];
  T.at.forEach((at, i) => { if (s.km >= at - .005 && !s.st[i]) { s.st[i] = date; news.push(i); } });
  if (s.km >= T.km - .005) { s.done = date; s.n = (s.n || 0) + 1; }
  return { id: T.id, from, to: s.km, cities: news.map(i => T.pts[i][0]), idx: news, done: !!s.done };
}
export function tripPos(T, km) {
  let i = 0; while (i < T.at.length - 2 && km >= T.at[i + 1]) i++;
  const f = clamp((km - T.at[i]) / Math.max(1, T.at[i + 1] - T.at[i]), 0, 1), a = T.pts[i], b = T.pts[i + 1];
  return { i, f, lat: a[1] + (b[1] - a[1]) * f, lon: a[2] + (b[2] - a[2]) * f, next: km >= T.km ? null : i + 1, left: Math.max(0, T.at[i + 1] - km) };
}

/* ---------- Karte (SVG) ---------- */
let W = null;
export const loadWorld = async () => W ||= await fetch(new URL('../img/world.json', import.meta.url)).then(r => r.json());
// box: Element mit fester Breite; marks: [{km, label, color}] (Mitreisende)
export async function drawTripMap(box, T, km, marks = null) {
  const w = await loadWorld(), cw = Math.max(260, box.clientWidth || 600), ch = Math.round(clamp(cw * .56, 230, 440));
  const la = T.pts.map(p => p[1]), lo = T.pts.map(p => p[2]), mid = (Math.min(...la) + Math.max(...la)) / 2, c = Math.cos(mid * rad);
  let x0 = Math.min(...lo) * c, x1 = Math.max(...lo) * c, y0 = -Math.max(...la), y1 = -Math.min(...la);
  let bw = Math.max(x1 - x0, .3), bh = Math.max(y1 - y0, .3); const px = 70 / cw, py = 46 / ch; bw /= 1 - 2 * px; bh /= 1 - 2 * py;
  if (bw / bh < cw / ch) bw = bh * cw / ch; else bh = bw * ch / cw;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, k = cw / bw, X = l => (l * c - cx + bw / 2) * k, Y = l => (-l - cy + bh / 2) * k;
  const P = T.pts.map(p => [X(p[2]), Y(p[1])]), at = tripPos(T, km), pos = [X(at.lon), Y(at.lat)];
  const line = a => a.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');
  const used = [], text = (x, y, s, cls) => { // Beschriftung nur, wo Platz ist
    const l = s.length * 6.6 + 6; for (const [dx, dy, an] of [[9, 4, 'start'], [-9, 4, 'end'], [0, -11, 'middle'], [0, 19, 'middle']]) {
      const tx = x + dx, ty = y + dy, bx = an === 'start' ? tx : an === 'end' ? tx - l : tx - l / 2, b = [bx, ty - 12, bx + l, ty + 4];
      if (b[0] < 2 || b[2] > cw - 2 || b[1] < 2 || b[3] > ch - 2 || used.some(u => u[0] < b[2] && u[2] > b[0] && u[1] < b[3] && u[3] > b[1])) continue;
      used.push(b); return `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${an}" class="${cls}">${esc(s)}</text>`;
    } return ''; };
  used.push([pos[0] - 13, pos[1] - 24, pos[0] + 13, pos[1] + 8]);
  const order = [...new Set([at.next ?? T.pts.length - 1, T.pts.length - 1, 0, ...T.pts.keys()])], names = new Set(); let lab = '';
  for (const i of order) { if (names.has(T.pts[i][0])) continue; names.add(T.pts[i][0]); lab += text(P[i][0], P[i][1], t(T.pts[i][0]), i <= at.i || at.next == null ? 'tl on' : 'tl'); }
  const tf = `translate(${((bw / 2 - cx) * k).toFixed(2)} ${((bh / 2 - cy) * k).toFixed(2)}) scale(${(c * k / 10).toFixed(4)} ${(k / 10).toFixed(4)})`;
  box.innerHTML = `<svg class="tripmap" viewBox="0 0 ${cw} ${ch}" role="img" aria-label="${esc(t(T.name))}"><rect width="${cw}" height="${ch}" class="tsea"/><g transform="${tf}"><path d="${w.land}" class="tland"/><path d="${w.borders}" class="tborder"/></g>
    <path d="${line(P)}" class="troute"/><path d="${line([...P.slice(0, at.i + 1), pos])}" class="tdone"/>
    ${P.map((q, i) => `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${i === 0 || i === P.length - 1 ? 5.5 : 4}" class="tstop ${km >= T.at[i] ? 'on' : ''}"><title>${esc(t(T.pts[i][0]))} · ${T.at[i]} km</title></circle>`).join('')}${lab}
    ${(marks || []).map(m => { const q = tripPos(T, m.km); return `<circle cx="${X(q.lon).toFixed(1)}" cy="${Y(q.lat).toFixed(1)}" r="6" fill="${m.color}" stroke="#fff" stroke-width="2"><title>${esc(m.label)}</title></circle>`; }).join('')}
    <g transform="translate(${pos[0].toFixed(1)} ${pos[1].toFixed(1)})" class="tme"><circle r="11" class="tpulse"/><path d="M0 0C-9-10-8-22 0-22S9-10 0 0Z"/><circle cy="-14" r="3.6" fill="#fff"/></g></svg>`;
}

/* ---------- Postkarten: gezeichnete Motive (SVG, 300 × 200) ---------- */
const hills = (y, col, a = 14) => `<path d="M0 ${y}Q50 ${y - a} 110 ${y}T220 ${y - 4}T300 ${y}V200H0Z" fill="${col}"/>`;
const water = (y, c = '#2d7fa8') => `<rect y="${y}" width="300" height="${200 - y}" fill="${c}"/>${[0, 1, 2, 3, 4].map(i => `<path d="M${20 + i * 57} ${y + 10 + i % 3 * 9}h34" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>`).join('')}`;
const win = (x, y, n, m, dx, dy, c = '#ffd98a') => { let s = ''; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) s += `<rect x="${x + i * dx}" y="${y + j * dy}" width="4" height="6" fill="${c}"/>`; return s; };
const palm = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0Q6-28 2-52" stroke="#7a5230" stroke-width="5" fill="none"/><path d="M2-52Q-20-62-30-46M2-52Q-12-74-28-68M2-52Q12-76 28-66M2-52Q24-62 34-44M2-52Q4-40-10-34" stroke="#2f8a4c" stroke-width="6" fill="none" stroke-linecap="round"/></g>`;
const peak = (x, h, w, c, snow = true) => `<path d="M${x - w} 160L${x} ${160 - h}L${x + w} 160Z" fill="${c}"/>${snow ? `<path d="M${x} ${160 - h}L${x - w * .3} ${160 - h * .7}L${x - w * .1} ${160 - h * .76}L${x + w * .08} ${160 - h * .68}L${x + w * .3} ${160 - h * .7}Z" fill="#fff"/>` : ''}`;
const MOTIF = {
  see: () => hills(120, '#6f93a8') + hills(134, '#4c7f5b') + water(142) + '<path d="M150 158V92l34 58ZM146 156V104l-24 46Z" fill="#fff"/><path d="M112 160h84l-12 14h-60Z" fill="#c8452f"/>',
  hafen: () => water(150, '#2a6486') + '<g fill="#a5503c"><path d="M20 150V104l18-16 18 16v46ZM60 150V96l18-18 18 18v54ZM100 150v-48l16-16 16 16v48Z"/></g>' + win(30, 110, 2, 3, 12, 12) + win(70, 104, 2, 3, 12, 14) + win(108, 108, 2, 3, 12, 12) + '<path d="M170 156h100l-14 22h-74Z" fill="#23303b"/><path d="M196 156v-26h36v26Z" fill="#f2efe6"/><path d="M206 130v-20h12v20Z" fill="#e2563a"/><path d="M262 150V74M262 78h-46M262 78h22" stroke="#e0a63a" stroke-width="5"/>',
  berge: () => peak(80, 104, 84, '#6d7f92') + peak(190, 122, 100, '#566a7e') + peak(262, 80, 66, '#7d8fa0') + hills(158, '#4f8a4e') + '<path d="M126 176v-16l14-10 14 10v16Z" fill="#8a5a36"/><path d="M122 162l18-14 18 14" stroke="#5c3a22" stroke-width="4" fill="none"/>',
  dom: () => hills(166, '#7c9a5e') + '<path d="M104 168V92l14-54 14 54v76ZM168 168V92l14-54 14 54v76Z" fill="#6b5a4e"/><path d="M130 168v-62l20-24 20 24v62Z" fill="#83705f"/><circle cx="150" cy="112" r="10" fill="#ffd98a"/><path d="M142 168v-22q8-14 16 0v22Z" fill="#3c2f28"/>' + win(115, 100, 1, 4, 8, 14) + win(179, 100, 1, 4, 8, 14),
  kuppel: () => hills(168, '#a8925c') + '<path d="M88 168v-46h124v46Z" fill="#e6d3ae"/><path d="M104 122q4-56 46-60 42 4 46 60Z" fill="#c4603c"/><path d="M146 62V46h8v16Z" fill="#e6d3ae"/><path d="M50 168V72l7-14 7 14v96ZM236 168V72l7-14 7 14v96Z" fill="#d9c08f"/>' + win(104, 134, 6, 1, 17, 1, '#7a5230'),
  schloss: () => hills(160, '#5f8a4e') + '<path d="M70 162v-54h160v54Z" fill="#f0e2c4"/><path d="M56 162V84h28v78ZM216 162V84h28v78ZM134 162V72h32v90Z" fill="#e3cfa6"/><path d="M52 84l18-26 18 26ZM212 84l18-26 18 26ZM130 72l20-30 20 30Z" fill="#3e6f8f"/>' + win(92, 118, 3, 2, 14, 20, '#54708a') + win(174, 118, 3, 2, 14, 20, '#54708a') + '<path d="M144 162v-18q6-10 12 0v18Z" fill="#5b3b22"/>',
  tor: () => hills(170, '#7c9a5e') + '<path d="M92 170V98h40v72ZM168 170V98h40v72Z" fill="#a34b34"/><path d="M88 98l24-46 24 46ZM164 98l24-46 24 46Z" fill="#39424c"/><path d="M130 170v-52h40v52Z" fill="#b8593f"/><path d="M138 170v-24q12-20 24 0v24Z" fill="#33231c"/>' + win(102, 110, 3, 3, 9, 16) + win(178, 110, 3, 3, 9, 16),
  turm: () => hills(168, '#64805a') + '<g fill="#8fa3b5"><path d="M40 168v-48h34v48ZM84 168v-34h26v34ZM196 168v-58h32v58ZM236 168v-38h30v38Z"/></g>' + win(46, 126, 3, 3, 10, 13) + win(202, 116, 3, 4, 10, 13) + '<path d="M147 168L149 40h2l2 128Z" fill="#dfe6ec"/><circle cx="150" cy="72" r="13" fill="#c3ced8"/><path d="M137 72h26" stroke="#7f8f9e" stroke-width="4"/>',
  eiffel: () => hills(172, '#5f8a4e') + '<path d="M150 30L144 92L118 172h16q16-34 32 0h16L156 92Z" fill="#7a5c45"/><path d="M140 96h20M130 134h40" stroke="#5a4232" stroke-width="5"/>',
  arena: () => hills(160, '#a89a5c') + '<path d="M50 170v-52q100-34 200 0v52Z" fill="#d9b88a"/><path d="M50 118q100-34 200 0v8q-100-34-200 0Z" fill="#b8935f"/><path d="M50 118V86q26-12 60-17v32Z" fill="#cfa977"/>' + [0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${62 + i * 26} 166v-20q8-12 16 0v20Z" fill="#6b4a2c"/>`).join('') + [0, 1, 2, 3].map(i => `<path d="M${114 + i * 26} 132v-10q7-9 14 0v10Z" fill="#6b4a2c"/>`).join(''),
  bruecke: () => hills(130, '#6f93a8') + water(150) + '<path d="M0 138h300v8H0Z" fill="#b5442c"/><path d="M84 176V60h10v116ZM206 176V60h10v116Z" fill="#c9502f"/><path d="M0 128Q56 124 89 62Q150 176 211 62Q244 124 300 128" stroke="#c9502f" stroke-width="4" fill="none"/>' + [110, 130, 150, 170, 190].map(x => `<path d="M${x} 138V${(138 - (Math.abs(x - 150) / 61) ** 2 * 60).toFixed(0)}" stroke="#c9502f" stroke-width="1.6"/>`).join(''),
  wein: () => hills(132, '#7f9d6a', 26) + hills(150, '#5f8a4e', 20) + [0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${10 + i * 44} 198L${70 + i * 26} 154" stroke="#3f6b38" stroke-width="7" stroke-dasharray="7 4"/>`).join('') + '<path d="M196 150v-26l16-14 16 14v26Z" fill="#f0e2c4"/><path d="M192 126l20-17 20 17" stroke="#a5503c" stroke-width="5" fill="none"/>',
  park: () => hills(150, '#6fa05a', 22) + water(172, '#5aa3bf') + [40, 84, 210, 256].map((x, i) => `<path d="M${x} 168v-24" stroke="#6b4a2c" stroke-width="6"/><circle cx="${x}" cy="${128 - i % 2 * 8}" r="22" fill="${i % 2 ? '#3f8a4a' : '#4f9c52'}"/>`).join('') + '<path d="M126 166v-34h48v34Z" fill="#f2efe6"/><path d="M118 134l32-22 32 22Z" fill="#c4603c"/>',
  ballon: () => hills(150, '#5f8a4e') + water(170) + '<path d="M150 118C112 86 122 34 150 34S188 86 150 118Z" fill="#e2563a"/><path d="M150 118C136 86 138 34 150 34S164 86 150 118Z" fill="#ffd166"/><path d="M142 124h16v14h-16Z" fill="#7a5230"/><path d="M144 116l0 8M156 116v8" stroke="#7a5230" stroke-width="2"/>',
  leucht: () => water(156) + '<path d="M96 172q54-30 108 0v28H96Z" fill="#6c7a5c"/><path d="M138 160L143 72h14l5 88Z" fill="#fff"/><path d="M141 108h18l1 18h-20ZM139 142h22l1 18h-24Z" fill="#d43f33"/><path d="M141 72V58h18v14Z" fill="#ffd98a"/><path d="M138 58l12-12 12 12Z" fill="#d43f33"/><path d="M160 64l110-22v40ZM140 64L30 42v40Z" fill="#fff3c4" opacity=".45"/>',
  strand: () => water(128, '#38a3b8') + '<path d="M0 166q90-28 190-10t110-4v48H0Z" fill="#f0d79a"/>' + palm(56, 172, 1.1) + palm(236, 168, .8) + '<path d="M140 176l26-34" stroke="#8a5a36" stroke-width="3"/><path d="M138 146q26-26 54 6Z" fill="#e2563a"/>',
  licht: () => '<path d="M0 86Q70 20 150 70T300 40V84Q220 60 150 104T0 126Z" fill="#54e0a0" opacity=".6"/><path d="M0 60Q80 6 170 48T300 16V44Q220 34 160 74T0 96Z" fill="#8a7cf0" opacity=".45"/>' + peak(70, 60, 80, '#33475c') + peak(200, 76, 96, '#2a3c50') + '<rect y="158" width="300" height="42" fill="#dfeaf2"/><path d="M140 172v-14l12-9 12 9v14Z" fill="#a34b34"/>',
  stadt: () => hills(172, '#51606d') + '<g fill="#3f5468"><path d="M24 172V96h30v76ZM62 172V70h28v102ZM98 172V108h26v64ZM132 172V44h12l4-16 4 16h12v128ZM172 172V86h30v86ZM210 172V62h26v110ZM244 172v-66h32v66Z"/></g>' + win(29, 102, 3, 5, 9, 13) + win(67, 78, 3, 7, 8, 13) + win(137, 54, 3, 8, 9, 14) + win(178, 94, 3, 5, 9, 14) + win(214, 70, 3, 7, 8, 14) + win(250, 112, 3, 4, 9, 14),
  wueste: () => '<path d="M0 150Q70 104 150 142T300 128V200H0Z" fill="#e0a95c"/><path d="M0 176Q90 138 180 168T300 160V200H0Z" fill="#c98b43"/><g stroke="#3f7d4a" stroke-width="10" stroke-linecap="round" fill="none"><path d="M226 172V112M226 142h-16v-16M226 134h16v-18"/></g><path d="M70 150v-6q4-10 12-4 4-10 12 0 8-2 8 6v14h-4v-9H80v9h-4ZM102 146l8-12h8v4h-6l-6 12Z" fill="#7a5230"/>',
  savanne: () => hills(158, '#c9a14e') + '<path d="M214 166V112" stroke="#5b3b22" stroke-width="7"/><path d="M160 112q54-34 110 0Z" fill="#5c8a3e"/><path d="M84 168v-34h28v34h-5v-20H89v20ZM108 134l8-40 6-2 6 6h-6l-8 40Z" fill="#d18f3a"/>',
  tafel: () => '<path d="M20 156L58 84h184l38 72Z" fill="#a5573a"/><path d="M58 84h184l6 12H52Z" fill="#c4714a"/>' + hills(158, '#8a8a4a') + hills(178, '#6f7f3e'),
  pyramide: () => '<path d="M130 160L196 62L262 160Z" fill="#d9a85c"/><path d="M196 62L262 160H214Z" fill="#b8853f"/><path d="M34 160L84 88L134 160Z" fill="#e3b56c"/><path d="M84 88L134 160H98Z" fill="#c2914b"/><rect y="158" width="300" height="42" fill="#e6c07e"/>' + palm(24, 178, .8),
  pagode: () => hills(166, '#7c9a5e') + [0, 1, 2, 3].map(i => { const y = 150 - i * 28, w = 56 - i * 9; return `<path d="M${150 - w * .62} ${y + 20}v-22h${w * 1.24}v22Z" fill="#f0e2c4"/><path d="M${150 - w} ${y}Q150 ${y - 12} ${150 + w} ${y}L${150 + w * .6} ${y - 14}H${150 - w * .6}Z" fill="#b5342c"/>`; }).join('') + '<path d="M150 54V34" stroke="#c9a14e" stroke-width="4"/><path d="M34 170q10-40 40-52" stroke="#5b3b22" stroke-width="5" fill="none"/><g fill="#f5a8c0"><circle cx="50" cy="122" r="14"/><circle cx="74" cy="112" r="16"/><circle cx="62" cy="100" r="12"/></g>',
  vulkan: () => '<path d="M50 162L128 66h44l78 96Z" fill="#5d5a66"/><path d="M128 66h44l10 12q-32 14-64 0Z" fill="#e2563a"/><g fill="#c9ccd4" opacity=".85"><circle cx="150" cy="46" r="16"/><circle cx="170" cy="30" r="20"/><circle cx="196" cy="20" r="16"/></g>' + water(160),
  oper: () => water(156, '#2a6486') + '<path d="M60 160h180v-14H60Z" fill="#c9b79a"/><g fill="#fbfaf5" stroke="#c9ccd4" stroke-width="1.5"><path d="M78 146q6-54 54-72-8 44 4 72ZM122 146q6-46 48-62-6 38 4 62ZM166 146q6-34 40-48-6 30 6 48Z"/></g>',
};
const SKY = { licht: ['#0d1b2f', '#1f3b57'], wueste: ['#f2955a', '#ffe0a8'], savanne: ['#ee8650', '#ffd894'], pyramide: ['#f0a765', '#ffe6b8'], tafel: ['#e8875a', '#ffd9a0'], stadt: ['#33476b', '#e89a86'], kuppel: ['#e9a07a', '#ffe8c4'], arena: ['#7db4d8', '#ffe6bd'] };
export function postcard(name, motif, date) {
  const [a, b] = SKY[motif] || ['#5fb0dc', '#dff1f7'], id = 'pc' + Math.random().toString(36).slice(2, 8), n = t(name);
  const fs = Math.min(30, 260 / Math.max(1, n.length) * 1.75), d = date ? new Date(date).toLocaleDateString(document.documentElement.lang || 'de', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '';
  return `<svg class="postc" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" role="img" aria-label="${esc(n)}"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><clipPath id="${id}c"><rect x="7" y="7" width="286" height="186" rx="5"/></clipPath></defs>
    <rect width="300" height="200" rx="8" fill="#fbf7ec"/><g clip-path="url(#${id}c)"><rect width="300" height="200" fill="url(#${id})"/>${motif === 'licht' ? '' : `<circle cx="${motif === 'vulkan' ? 60 : 252}" cy="44" r="15" fill="#fff3c4" opacity=".9"/>`}${(MOTIF[motif] || MOTIF.see)()}<rect y="164" width="300" height="36" fill="#101820" opacity=".5"/></g>
    <text x="18" y="187" font-family="Barlow Condensed, Barlow, Arial, sans-serif" font-weight="700" font-size="${fs.toFixed(1)}" fill="#fff">${esc(n)}</text>
    ${d ? `<g transform="translate(252 46) rotate(-14)" fill="none" stroke="#b3261e" stroke-width="2.4" opacity=".92"><circle r="30" fill="#fbf7ec" fill-opacity=".72"/><circle r="23"/></g><text transform="translate(252 46) rotate(-14)" y="4" text-anchor="middle" font-family="Barlow, Arial, sans-serif" font-weight="700" font-size="10.5" fill="#b3261e">${d}</text>` : ''}</svg>`;
}
// Postkarte als Bild (zum Teilen und Speichern)
export async function postcardBlob(svg, w = 1500) {
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', `<svg width="${w}" height="${w * 2 / 3}" `)); await img.decode();
  const c = document.createElement('canvas'); c.width = w; c.height = w * 2 / 3; c.getContext('2d').drawImage(img, 0, 0); return new Promise(r => c.toBlob(r, 'image/jpeg', .92));
}
