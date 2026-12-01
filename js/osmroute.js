// Routenplaner-Logik: Ortssuche (Nominatim), Routenberechnung für Räder (BRouter) und offizielle Radrouten aus
// OpenStreetMap (Overpass: Routen-Relationen route=bicycle/mtb). Alles nur auf Knopfdruck bzw. beim Setzen von Wegpunkten.
// Daten © OpenStreetMap-Mitwirkende (ODbL).
const OVERPASS = 'https://overpass-api.de/api/interpreter';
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

async function overpass(q, signal) {
  for (let tr = 0; tr < 4; tr++) {
    const r = await fetch(OVERPASS, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal });
    if ([429, 500, 502, 503, 504].includes(r.status)) { await new Promise(f => setTimeout(f, 4000 * (tr + 1))); continue; }
    if (!r.ok) throw new Error('Overpass antwortet mit ' + r.status);
    return r.json();
  }
  throw new Error('Overpass ist gerade ausgelastet, bitte später erneut versuchen');
}

// Offizielle Radrouten (Relationen) im Kartenausschnitt oder nach Name
const NET = { icn: ['🌍', 'International'], ncn: ['🇩🇪', 'National'], rcn: ['🗺️', 'Regional'], lcn: ['📍', 'Lokal'], imtb: ['⛰️', 'MTB'], nmtb: ['⛰️', 'MTB'], rmtb: ['⛰️', 'MTB'], lmtb: ['⛰️', 'MTB'] };
const rank = t => ({ icn: 0, ncn: 1, rcn: 2, lcn: 3 }[t.network] ?? 4);
export const netInfo = t => NET[t.network] || (t.route === 'mtb' ? ['⛰️', 'MTB'] : ['🚲', 'Radroute']);
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&');
export async function findRoutes({ bbox, name }, signal) {
  const flt = '["type"="route"]["route"~"^(bicycle|mtb)$"]';
  const q = name
    ? `[out:json][timeout:60];relation${flt}["name"~"${reEsc(name)}",i]${bbox ? `(${bbox.join(',')})` : ''};out tags 80;`
    : `[out:json][timeout:40];relation${flt}(${bbox.join(',')});out tags 150;`;
  const j = await overpass(q, signal);
  return (j.elements || []).filter(e => e.tags?.name || e.tags?.ref).map(e => ({ id: e.id, name: e.tags.name || e.tags.ref, ref: e.tags.ref || '', net: e.tags.network || '', tags: e.tags, dist: parseFloat(String(e.tags.distance || '').replace(',', '.')) || null }))
    .sort((a, b) => rank(a.tags) - rank(b.tags) || a.name.localeCompare(b.name));
}

// Geometrie einer Radroute: Wege in Mitglieder-Reihenfolge (auch über Unter-Relationen), zu Linien verkettet
const SKIP_ROLE = /^(backward|alternative|excursion|approach|connection|link|platform|stop)$/;
export async function routeGeometry(id, signal) {
  const j = await overpass(`[out:json][timeout:120];relation(${id});(._;rel(r););out geom;`, signal);
  const rels = new Map((j.elements || []).filter(e => e.type === 'relation').map(e => [e.id, e]));
  const top = rels.get(id); if (!top) throw new Error('Route nicht gefunden');
  const ways = [], seen = new Set();
  const walk = (rel, depth) => {
    for (const m of rel.members || []) {
      if (SKIP_ROLE.test(m.role || '')) continue;
      if (m.type === 'way' && Array.isArray(m.geometry) && m.geometry.length > 1) ways.push(m.geometry.filter(g => g && g.lat != null).map(g => [g.lat, g.lon]));
      else if (m.type === 'relation' && depth < 3 && rels.has(m.ref) && !seen.has(m.ref)) { seen.add(m.ref); walk(rels.get(m.ref), depth + 1); }
    }
  };
  seen.add(id); walk(top, 0);
  if (!ways.length) throw new Error('Diese Route hat in OpenStreetMap keine Wege');
  return { name: top.tags?.name || top.tags?.ref || 'Radroute', tags: top.tags || {}, parts: chain(ways) };
}

// Wegstücke zu möglichst langen Linien verbinden (Stücke können umgedreht und vorne oder hinten angehängt werden)
export function chain(ways, tol = 60) {
  const segs = []; let cur = null;
  const near = (a, b) => hav(a, b) < tol;
  for (const w0 of ways) {
    if (!cur) { cur = [...w0]; continue; }
    const s = cur[0], e = cur.at(-1), a = w0[0], b = w0.at(-1);
    if (near(e, a)) cur.push(...w0.slice(1));
    else if (near(e, b)) cur.push(...[...w0].reverse().slice(1));
    else if (near(s, b)) cur = [...w0, ...cur.slice(1)];
    else if (near(s, a)) cur = [...[...w0].reverse(), ...cur.slice(1)];
    else { segs.push(cur); cur = [...w0]; }
  }
  if (cur) segs.push(cur);
  // Teile mit kleinen Lücken (bis 400 m) zusammenfügen
  let merged = true;
  while (merged && segs.length > 1) {
    merged = false;
    outer: for (let i = 0; i < segs.length; i++) for (let k = 0; k < segs.length; k++) {
      if (i === k) continue; const A = segs[i], B = segs[k];
      const opts = [[A.at(-1), B[0], () => [...A, ...B]], [A.at(-1), B.at(-1), () => [...A, ...[...B].reverse()]], [A[0], B[0], () => [...[...A].reverse(), ...B]]];
      for (const [p, q, f] of opts) if (hav(p, q) < 400) { const n = f(); segs.splice(Math.max(i, k), 1); segs.splice(Math.min(i, k), 1, n); merged = true; break outer; }
    }
  }
  return segs.map(p => ({ pts: p, len: lenOf(p) })).sort((a, b) => b.len - a.len);
}
export const lenOf = p => { let d = 0; for (let i = 1; i < p.length; i++) d += hav(p[i - 1], p[i]); return d; };
// Abschnitt from…to (Meter) einer Linie
export function section(pts, from, to) {
  const out = []; let d = 0;
  for (let i = 0; i < pts.length; i++) { if (i) d += hav(pts[i - 1], pts[i]); if (d >= from && d <= to) out.push(pts[i]); if (d > to) break; }
  return out;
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
