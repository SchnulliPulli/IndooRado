// Routenplaner-Logik: Ortssuche (Nominatim) und Routenberechnung für Räder (BRouter).
// Alles nur auf Knopfdruck bzw. beim Setzen von Wegpunkten.
// Daten © OpenStreetMap-Mitwirkende (ODbL).
const R2D = 180 / Math.PI;
export const hav = (a, b) => { const dl = (b[0] - a[0]) / R2D, dn = (b[1] - a[1]) / R2D, x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] / R2D) * Math.cos(b[0] / R2D) * Math.sin(dn / 2) ** 2; return 2 * 6371000 * Math.asin(Math.sqrt(x)); };

// Routing-Profile von BRouter (brouter.de)
export const PROFILES = [['trekking', '🚲 Touren'], ['fastbike', '🏁 Rennrad'], ['safety', '🛡️ Ruhige Wege'], ['shortest', '📏 Kürzeste']];

// Ortssuche: höchstens eine Anfrage pro Sekunde (Nutzungsregeln von Nominatim), nur auf Knopfdruck
let lastGeo = 0;
export async function geocode(q) {
  const wait = 1100 - (Date.now() - lastGeo); if (wait > 0) await new Promise(r => setTimeout(r, wait)); lastGeo = Date.now();
  const lang = document.documentElement.lang || 'de';
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=${encodeURIComponent(lang)}&q=${encodeURIComponent(q)}`, { credentials: 'omit' });
  if (!r.ok) throw new Error('Ortssuche nicht erreichbar (HTTP ' + r.status + ')');
  return (await r.json()).map(x => ({ name: x.display_name, lat: +x.lat, lon: +x.lon, bb: x.boundingbox?.map(Number) }));
}

// Route zwischen zwei Punkten [lat, lon] → [[lat, lon, ele], …]
const legCache = new Map();
export async function routeLeg(a, b, profile = 'trekking') {
  const k = `${profile}|${a[0].toFixed(5)},${a[1].toFixed(5)}|${b[0].toFixed(5)},${b[1].toFixed(5)}`;
  if (legCache.has(k)) return legCache.get(k);
  const url = `https://brouter.de/brouter?lonlats=${a[1].toFixed(6)},${a[0].toFixed(6)}|${b[1].toFixed(6)},${b[0].toFixed(6)}&profile=${encodeURIComponent(profile)}&alternativeidx=0&format=geojson`;
  const r = await fetch(url, { credentials: 'omit' });
  if (!r.ok) { const t = (await r.text().catch(() => '')).slice(0, 120); throw new Error(/not mapped|no track|from-position|to-position/i.test(t) ? 'Hier gibt es keinen befahrbaren Weg in der Nähe' : 'Routenberechnung fehlgeschlagen (' + (t || 'HTTP ' + r.status) + ')'); }
  const j = await r.json(), co = j.features?.[0]?.geometry?.coordinates;
  if (!Array.isArray(co) || co.length < 2) throw new Error('Keine Route gefunden');
  const pts = co.map(c => [+c[1], +c[0], c[2] != null ? +c[2] : NaN]);
  legCache.set(k, pts); return pts;
}

// Linie (mit oder ohne Höhe) als neue IndooRado-Strecke: Punkte alle ≥ 8 m, Name, Rundkurs erkennen
export function toRaw(pts, name, extra = {}) {
  const out = []; let last = null, acc = 0;
  for (const p of pts) { if (!last) { out.push(p); last = p; continue; } acc += hav(last, p); last = p; if (acc >= 8) { out.push(p); acc = 0; } }
  if (out.at(-1) !== pts.at(-1)) out.push(pts.at(-1));
  const hasEle = out.some(p => p[2] != null && !isNaN(p[2]));
  const loop = hav(out[0], out.at(-1)) < 150;
  return { id: 'p-' + Date.now().toString(36), name: (name || 'Geplante Strecke').slice(0, 60), theme: 'auto', loop, builtin: false, created: new Date().toISOString(),
    pts: out.map(p => [+p[0].toFixed(6), +p[1].toFixed(6), hasEle && !isNaN(p[2]) ? +(+p[2]).toFixed(1) : 0]), noEle: !hasEle, src: 'osm', ...extra };
}
// GPX zum Herunterladen
export function gpx(name, pts) {
  const e = s => String(s).replace(/[<&>"]/g, c => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="IndooRado" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${e(name)}</name><copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/</license></copyright></metadata><trk><name>${e(name)}</name><trkseg>\n${pts.map(p => `<trkpt lat="${p[0]}" lon="${p[1]}">${p[2] != null && !isNaN(p[2]) ? `<ele>${p[2]}</ele>` : ''}</trkpt>`).join('\n')}\n</trkseg></trk></gpx>`;
}
