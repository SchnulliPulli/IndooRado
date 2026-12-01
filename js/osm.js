// Echte Gebäude aus OpenStreetMap entlang einer importierten Strecke (Overpass-API, Server der FOSSGIS e.V. in Deutschland).
// Abgefragt wird nur ein Korridor von 150 m um die Strecke. Daten: © OpenStreetMap-Mitwirkende, Lizenz ODbL.
// Gespeichert lokal an der Strecke (nicht im Abgleich, zu groß); auf anderen Geräten bei Bedarf neu laden.
const CORR = 150, MAXB = 20000;
export const OSM_ATTR = '© OpenStreetMap-Mitwirkende (ODbL)';
const R2D = 180 / Math.PI, hav = (a, b) => { const dl = (b[0] - a[0]) / R2D, dn = (b[1] - a[1]) / R2D, x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] / R2D) * Math.cos(b[0] / R2D) * Math.sin(dn / 2) ** 2; return 2 * 6371000 * Math.asin(Math.sqrt(x)); };
// Strecken mit echter Lage (GPX, Strava). Eingebaute und Baukasten-Strecken liegen an erfundenen Orten.
export const osmPossible = raw => !!raw && !raw.builtin && !raw.kit && Array.isArray(raw.pts) && raw.pts.length > 1;
const TYPE_H = { house: 7, detached: 7, residential: 9, semidetached_house: 7, terrace: 8, bungalow: 4, garage: 3, garages: 3, shed: 3, hut: 3, carport: 3, roof: 4, apartments: 15, commercial: 12, retail: 8, office: 18, industrial: 9, warehouse: 9, church: 18, cathedral: 30, chapel: 9, school: 11, university: 15, hospital: 18, hotel: 18, barn: 8, farm: 7, farm_auxiliary: 6, greenhouse: 4, stadium: 18, train_station: 12, civic: 12, public: 12, tower: 25 };
const KIND = t => /church|cathedral|chapel/.test(t) ? 2 : /industrial|warehouse|garage|shed|hut|carport|barn|farm_aux|greenhouse/.test(t) ? 1 : /apartments|commercial|office|retail|hotel|hospital|school|university|civic|public|train/.test(t) ? 3 : 0;
function heightOf(tags) {
  const h = parseFloat(String(tags.height || '').replace(',', '.')); if (h > 1 && h < 400) return h;
  const lv = parseFloat(tags['building:levels']); if (lv > 0 && lv < 120) return lv * 3.1 + (parseFloat(tags['roof:levels']) || 0) * 2 + 1.5;
  return TYPE_H[tags.building] || 8;
}
// Strecke alle ~80 m abtasten und in Abschnitte für einzelne Anfragen teilen
function corridors(pts) {
  const s = [pts[0]]; let acc = 0;
  for (let i = 1; i < pts.length; i++) { acc += hav(pts[i - 1], pts[i]); if (acc >= 80) { s.push(pts[i]); acc = 0; } }
  s.push(pts.at(-1)); const out = []; for (let i = 0; i < s.length; i += 40) out.push(s.slice(Math.max(0, i - 1), i + 40)); return out;
}
// Umrissbox (s,w,n,e) eines Abschnitts mit Rand in Metern – Box-Abfragen sind für Overpass viel leichter als „around“
const bboxOf = (part, m) => { let s = 90, w = 180, n = -90, e = -180; for (const p of part) { s = Math.min(s, p[0]); n = Math.max(n, p[0]); w = Math.min(w, p[1]); e = Math.max(e, p[1]); }
  const dl = m / 111320, dn = m / (111320 * Math.cos((s + n) / 2 / R2D)); return [s - dl, w - dn, n + dl, e + dn].map(v => v.toFixed(5)).join(','); };
export async function loadBuildings(raw, onProgress = () => { }) {
  const parts = corridors(raw.pts), seen = new Set(), b = [];
  for (let i = 0; i < parts.length; i++) {
    onProgress(`Gebäude werden geladen … Abschnitt ${i + 1}/${parts.length}`);
    const q = `[out:json][timeout:60];way["building"](${bboxOf(parts[i], CORR)});out tags geom qt;`;
    const { overpass } = await import('./overpass.js'), res = await overpass(q, { onProgress });
    const near = (la, lo) => parts[i].some(p => hav(p, [la, lo]) < CORR + 60);
    for (const w of res?.elements || []) {
      if (w.type !== 'way' || seen.has(w.id) || !Array.isArray(w.geometry) || w.geometry.length < 4 || !near(w.geometry[0].lat, w.geometry[0].lon)) continue; seen.add(w.id);
      const g = w.geometry, tags = w.tags || {}, lat0 = Math.round(g[0].lat * 1e6), lon0 = Math.round(g[0].lon * 1e6), d = [];
      let pl = lat0, pn = lon0; for (let k = 1; k < g.length - 1; k++) { const la = Math.round(g[k].lat * 1e6), lo = Math.round(g[k].lon * 1e6); d.push(la - pl, lo - pn); pl = la; pn = lo; }
      const rs = tags['roof:shape'] || '', roof = rs === 'flat' ? 0 : /gabled|hipped|pyramidal|gambrel|mansard|half|saltbox|skillion|round|dome/.test(rs) ? 1 : -1;
      b.push([Math.round(heightOf(tags) * 10) / 10, KIND(tags.building || ''), lat0, lon0, d, roof]);
      if (b.length >= MAXB) break;
    }
    if (b.length >= MAXB) break;
    if (i < parts.length - 1) await new Promise(f => setTimeout(f, 600)); // fair zur kostenlosen Schnittstelle
  }
  raw.osm = { v: 2, at: new Date().toISOString(), n: b.length, b };
  return b.length;
}
// Gebäude als Grundriss [[lat, lon], …] + Höhe + Art
export function* footprints(osm) {
  for (const [h, kind, la, lo, d, roof = -1] of osm?.b || []) {
    const p = [[la / 1e6, lo / 1e6]]; let a = la, o = lo; for (let k = 0; k < d.length; k += 2) { a += d[k]; o += d[k + 1]; p.push([a / 1e6, o / 1e6]); }
    yield { h, kind, p, roof };
  }
}

// ---------- Landnutzung: Wald, Wasser, Felder, Wiesen, Siedlungen (Streifen 1,2 km, auch für den Hintergrund) ----------
export const LAND_R = 1200;
// Klassen: 1 Laubwald, 2 Nadelwald, 3 Mischwald, 4 Wasser, 5 Acker, 6 Wiese, 7 Siedlung, 8 Obst/Wein, 9 Gebüsch/Heide, 10 Lichtung (Loch im Wald)
export const LAND_N = { 1: 'Wald', 2: 'Wald', 3: 'Wald', 4: 'Wasser', 5: 'Acker', 6: 'Wiese', 7: 'Siedlung', 8: 'Obst/Wein', 9: 'Gebüsch' };
const LAND_PRIO = [6, 5, 9, 8, 1, 3, 2, 7, 10, 4]; // später gezeichnet = wichtiger
function landClass(t) {
  const lu = t.landuse, na = t.natural, lt = t.leaf_type;
  if (na === 'water' || t.water || lu === 'reservoir' || lu === 'basin' || t.waterway === 'riverbank') return 4;
  if (lu === 'forest' || na === 'wood') return lt === 'needleleaved' ? 2 : lt === 'mixed' ? 3 : lt === 'broadleaved' ? 1 : 3;
  if (/^(residential|industrial|commercial|retail|farmyard|garages|construction|railway)$/.test(lu)) return 7;
  if (/^(orchard|vineyard|allotments|plant_nursery)$/.test(lu)) return 8;
  if (/^(scrub|heath)$/.test(na)) return 9;
  if (lu === 'farmland') return 5;
  if (/^(meadow|grass|village_green|recreation_ground)$/.test(lu) || /^(grassland|wetland)$/.test(na)) return 6;
  return 0;
}
// Ringe aus Wegstücken bilden (Multipolygon: äußere und innere Wege)
function rings(ways) {
  const out = [], key = p => p.lat.toFixed(7) + ',' + p.lon.toFixed(7), rest = ways.map(w => w.slice());
  while (rest.length) {
    let r = rest.shift();
    for (let guard = 0; guard < 500 && key(r[0]) !== key(r.at(-1)); guard++) {
      const i = rest.findIndex(w => key(w[0]) === key(r.at(-1)) || key(w.at(-1)) === key(r.at(-1)));
      if (i < 0) break; const w = rest.splice(i, 1)[0]; r = r.concat(key(w[0]) === key(r.at(-1)) ? w.slice(1) : w.reverse().slice(1));
    }
    if (r.length >= 4) out.push(r);
  }
  return out;
}
// Ring vereinfachen (Punkte näher als 12 m weglassen) und kompakt speichern: [klasse, lat0, lon0, Δ…] in 1e-6 Grad
function pack(cls, ring) {
  const g = []; let last = null; for (const p of ring) { if (last && hav([last.lat, last.lon], [p.lat, p.lon]) < 12) continue; g.push(p); last = p; }
  if (g.length < 3) return null;
  const la0 = Math.round(g[0].lat * 1e6), lo0 = Math.round(g[0].lon * 1e6), d = []; let pl = la0, pn = lo0;
  for (let k = 1; k < g.length; k++) { const la = Math.round(g[k].lat * 1e6), lo = Math.round(g[k].lon * 1e6); d.push(la - pl, lo - pn); pl = la; pn = lo; }
  return [cls, la0, lo0, d];
}
export async function loadLand(raw, onProgress = () => { }) {
  const parts = corridors(raw.pts), seen = new Set(), P = []; let nPts = 0;
  const LU = 'forest|farmland|meadow|grass|residential|industrial|commercial|retail|orchard|vineyard|allotments|farmyard|reservoir|basin|village_green|recreation_ground';
  const NA = 'wood|water|scrub|heath|grassland|wetland';
  for (let i = 0; i < parts.length; i++) {
    onProgress(`Wald und Wasser werden geladen … Abschnitt ${i + 1}/${parts.length}`);
    const bb = bboxOf(parts[i], LAND_R), A = `(${bb})`;
    const q = `[out:json][timeout:90];(way["landuse"~"^(${LU})$"]${A};way["natural"~"^(${NA})$"]${A};way["waterway"="riverbank"]${A};relation["type"="multipolygon"]["landuse"~"^(${LU})$"]${A};relation["type"="multipolygon"]["natural"~"^(${NA})$"]${A};);out geom(${bb}) qt;`;
    const { overpass } = await import('./overpass.js'), res = await overpass(q, { onProgress });
    for (const el of res?.elements || []) {
      const k = el.type + el.id; if (seen.has(k)) continue; seen.add(k);
      const cls = landClass(el.tags || {}); if (!cls) continue;
      if (el.type === 'way' && Array.isArray(el.geometry)) { const p = pack(cls, el.geometry.filter(g => g && g.lat != null)); if (p) { P.push(p); nPts += p[3].length / 2; } }
      else if (el.type === 'relation') {
        const mem = el.members || [], geo = role => mem.filter(m => m.type === 'way' && (m.role || 'outer') === role && Array.isArray(m.geometry) && m.geometry.length > 1).map(m => m.geometry.filter(g => g && g.lat != null)).filter(g => g.length > 1);
        for (const r of rings(geo('outer'))) { const p = pack(cls, r); if (p) { P.push(p); nPts += p[3].length / 2; } }
        if (cls <= 4) for (const r of rings(geo('inner'))) { const p = pack(cls === 4 ? 6 : 10, r); if (p) { P.push(p); nPts += p[3].length / 2; } } // Inseln, Lichtungen
      }
      if (nPts > 400000) break;
    }
    if (nPts > 400000) break;
    if (i < parts.length - 1) await new Promise(f => setTimeout(f, 600));
  }
  raw.land = { v: 2, r: LAND_R, at: new Date().toISOString(), n: P.length, p: P };
  raw.land.mix = landMix(raw);
  return P.length;
}
// In lokale Meter umrechnen (einmal je Strecke), mit Umrissbox
export function landPolys(land, geo) {
  const M = 111320, out = [];
  for (const [cls, la, lo, d] of land?.p || []) {
    const xs = [], zs = []; let a = la, o = lo; const put = () => { xs.push((o / 1e6 - geo.lon0) * geo.kx); zs.push(-(a / 1e6 - geo.lat0) * M); };
    put(); for (let k = 0; k < d.length; k += 2) { a += d[k]; o += d[k + 1]; put(); }
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < xs.length; i++) { x0 = Math.min(x0, xs[i]); x1 = Math.max(x1, xs[i]); z0 = Math.min(z0, zs[i]); z1 = Math.max(z1, zs[i]); }
    out.push({ cls, xs, zs, bb: [x0, x1, z0, z1] });
  }
  return out.sort((p, q) => LAND_PRIO.indexOf(p.cls) - LAND_PRIO.indexOf(q.cls));
}
// Raster der Landnutzung für ein Quadrat (x0, z0, Kantenlänge size) mit n×n Zellen: per Canvas gefüllt (schnell)
let gcv = null;
export function landGrid(polys, x0, z0, size, n) {
  gcv ||= document.createElement('canvas'); if (gcv.width !== n) { gcv.width = gcv.height = n; }
  const c = gcv.getContext('2d', { willReadFrequently: true }), k = n / size; c.clearRect(0, 0, n, n);
  let any = false;
  for (const p of polys) {
    const b = p.bb; if (b[1] < x0 || b[0] > x0 + size || b[3] < z0 || b[2] > z0 + size) continue;
    any = true; c.fillStyle = `rgb(${p.cls * 20},0,0)`; c.beginPath();
    for (let i = 0; i < p.xs.length; i++) { const X = (p.xs[i] - x0) * k, Y = (p.zs[i] - z0) * k; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }
    c.closePath(); c.fill();
  }
  const out = new Uint8Array(n * n); if (!any) return out;
  const d = c.getImageData(0, 0, n, n).data;
  for (let i = 0; i < n * n; i++) { const a = d[i * 4 + 3]; if (a < 128) continue; const v = Math.round(d[i * 4] / (a / 255) / 20); out[i] = v === 10 ? 0 : v; }
  return out;
}

// Anteile der Landnutzung entlang der Strecke (auf und 80 m neben der Straße, alle 100 m) – für die Wahl der Landschaft
export function landMix(raw) {
  const P = raw.pts, lat0 = P[0][0], lon0 = P[0][1], kx = 111320 * Math.cos(lat0 / R2D), polys = landPolys(raw.land, { lat0, lon0, kx });
  const inPoly = (x, z, p) => { let c = false; const X = p.xs, Z = p.zs; for (let i = 0, j = X.length - 1; i < X.length; j = i++) if ((Z[i] > z) !== (Z[j] > z) && x < (X[j] - X[i]) * (z - Z[i]) / (Z[j] - Z[i]) + X[i]) c = !c; return c; };
  const cnt = { forest: 0, water: 0, field: 0, built: 0, open: 0, none: 0 }; let n = 0, acc = 100;
  for (let i = 1; i < P.length; i++) {
    acc += hav(P[i - 1], P[i]); if (acc < 100) continue; acc = 0;
    const x = (P[i][1] - lon0) * kx, z = -(P[i][0] - lat0) * 111320, dx = (P[i][1] - P[i - 1][1]) * kx, dz = -(P[i][0] - P[i - 1][0]) * 111320, L = Math.hypot(dx, dz) || 1;
    for (const o of [-80, 0, 80]) {
      const px = x - dz / L * o, pz = z + dx / L * o; let cls = 0;
      for (const p of polys) if (px >= p.bb[0] && px <= p.bb[1] && pz >= p.bb[2] && pz <= p.bb[3] && inPoly(px, pz, p)) cls = p.cls === 10 ? 0 : p.cls; // höchste Priorität zuletzt
      cnt[cls >= 1 && cls <= 3 ? 'forest' : cls === 4 ? 'water' : cls === 5 ? 'field' : cls === 7 ? 'built' : cls ? 'open' : 'none']++; n++;
    }
  }
  const out = {}; for (const k in cnt) out[k] = n ? +(cnt[k] / n).toFixed(3) : 0; return out;
}
