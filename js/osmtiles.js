// Echte Kartenkacheln aus OpenStreetMap (Standard, Radkarte CyclOSM, Topo) für Minikarte, große Karte und Routenplaner.
// Kacheln werden per fetch geladen (die strenge Content-Security-Policy erlaubt Bilder nur aus blob:) und als ImageBitmap
// im Speicher gehalten. Nur mit Anmeldung und Einwilligung (consent 'osmmap'); Kartendaten © OpenStreetMap-Mitwirkende.
import { consent } from './consent.js';
import { profile } from './state.js';

const sub = (x, y) => 'abc'[(x + y) % 3];
export const STYLES = {
  osm: { n: 'OpenStreetMap', url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`, attr: '© OpenStreetMap-Mitwirkende', max: 19 },
  cyclosm: { n: 'Radkarte (CyclOSM)', url: (z, x, y) => `https://${sub(x, y)}.tile-cyclosm.openstreetmap.fr/cyclosm/${z}/${x}/${y}.png`, attr: '© OpenStreetMap-Mitwirkende · CyclOSM', max: 19 },
  topo: { n: 'Topografisch (OpenTopoMap)', url: (z, x, y) => `https://${sub(x, y)}.tile.opentopomap.org/${z}/${x}/${y}.png`, attr: '© OpenStreetMap-Mitwirkende, SRTM · OpenTopoMap (CC-BY-SA)', max: 17 },
};
export const OSM_COPY = 'Kartendaten © OpenStreetMap-Mitwirkende, ODbL';

// Web-Mercator
export const lon2x = (lon, z) => (lon + 180) / 360 * 2 ** z;
export const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };
export const x2lon = (x, z) => x / 2 ** z * 360 - 180;
export const y2lat = (y, z) => { const n = Math.PI - 2 * Math.PI * y / 2 ** z; return 180 / Math.PI * Math.atan(Math.sinh(n)); };

// Einwilligung (einmal); ohne Anmeldung keine Anfragen ins Internet
export async function allowTiles(force = false) {
  try { const O = await import('./online/client.js'); if (!O.loggedIn()) return false; } catch (e) { return false; }
  return consent('osmmap', 2, { force, title: 'Echte Karten (OpenStreetMap)', html: `<p>Für echte Karten, den Routenplaner und offizielle Radrouten ruft IndooRado Daten bei OpenStreetMap-Diensten ab:</p>
    <ul class="small"><li><b>Kartenkacheln</b>: tile.openstreetmap.org (OpenStreetMap Foundation, UK), tile-cyclosm.openstreetmap.fr (OpenStreetMap France) bzw. tile.opentopomap.org (OpenTopoMap, Deutschland)</li>
    <li><b>Ortssuche</b>: nominatim.openstreetmap.org (OpenStreetMap Foundation)</li>
    <li><b>Routenberechnung</b>: brouter.de</li><li><b>Radrouten, Gebäude, Wald und Wasser</b>: overpass-api.de (FOSSGIS e.V., Deutschland), bei Überlastung die öffentlichen Spiegelserver overpass.private.coffee und overpass.kumi.systems</li></ul>
    <p>Übertragen werden der <b>Kartenausschnitt</b> bzw. die <b>Wegpunkte</b> und – technisch bedingt – deine <b>IP-Adresse</b>. Keine Konto-, Fahrt- oder Gesundheitsdaten.</p>
    <p class="small muted">${OSM_COPY}. Abrufe nur, solange du eine Karte ansiehst oder planst.</p>` });
}
// Schon erlaubt? (ohne Nachfrage, z. B. für die Minikarte während der Fahrt)
export const tilesAllowed = () => profile.consents?.osmmap === 2;

// Kachel-Zwischenspeicher (höchstens 600 Kacheln im Speicher), höchstens 6 Abrufe gleichzeitig
const cache = new Map(), done = new Map(); let active = 0; const waitQ = [];
// Neueste Anfragen zuerst (beim Zoomen und Verschieben sind die alten meist nicht mehr zu sehen); zu alte verfallen
const slot = () => active < 6 ? (active++, Promise.resolve(true)) : new Promise(r => { waitQ.push(r); if (waitQ.length > 150) waitQ.shift()(false); });
const free = () => { const n = waitQ.pop(); if (n) n(true); else active--; };
export function tile(style, z, x, y) {
  const S = STYLES[style] || STYLES.osm, n = 2 ** z; x = ((x % n) + n) % n; if (y < 0 || y >= n) return Promise.resolve(null);
  const k = style + '/' + z + '/' + x + '/' + y;
  if (cache.has(k)) { const v = cache.get(k); cache.delete(k); cache.set(k, v); return v; }
  const p = (async () => { if (!(await slot())) { cache.delete(k); return null; } try { const r = await fetch(S.url(z, x, y), { mode: 'cors', credentials: 'omit' }); if (!r.ok) throw new Error('HTTP ' + r.status); const bm = await createImageBitmap(await r.blob()); done.set(k, bm); if (done.size > 600) done.delete(done.keys().next().value); return bm; } catch (e) { cache.delete(k); return null; } finally { free(); } })();
  cache.set(k, p); if (cache.size > 600) cache.delete(cache.keys().next().value);
  return p;
}
// fertig geladene Kachel sofort (oder undefined)
export const ready = (style, z, x, y) => done.get(style + '/' + z + '/' + x + '/' + y);

// Karte für eine Strecke in deren lokalen Koordinaten (x Ost, z Süd, Meter ab lat0/lon0) als Bild – Gegenstück zu
// mapterrain.terrainImage, damit Minikarte und große Karte sie gleich zeichnen können. maxPx: Kantenlänge des Bilds.
export async function routeMapImage(geo, bounds, style = 'osm', maxPx = 2048) {
  const M = 111320, [a, b, c, e] = bounds, side = Math.max(1500, Math.max(b - a, e - c) * 1.5), mx = (a + b) / 2, mz = (c + e) / 2;
  const x0 = mx - side / 2, x1 = mx + side / 2, z0 = mz - side / 2, z1 = mz + side / 2;
  const latN = geo.lat0 - z0 / M, latS = geo.lat0 - z1 / M, lonW = geo.lon0 + x0 / geo.kx, lonE = geo.lon0 + x1 / geo.kx;
  // Zoomstufe: so dass das Bild etwa maxPx breit wird, höchstens 64 Kacheln
  let z = Math.min(STYLES[style]?.max || 17, 17), tx0, tx1, ty0, ty1;
  for (; z > 3; z--) { tx0 = Math.floor(lon2x(lonW, z)); tx1 = Math.floor(lon2x(lonE, z)); ty0 = Math.floor(lat2y(latN, z)); ty1 = Math.floor(lat2y(latS, z)); if ((lon2x(lonE, z) - lon2x(lonW, z)) * 256 <= maxPx * 1.15 && (tx1 - tx0 + 1) * (ty1 - ty0 + 1) <= 64) break; }
  const W = Math.round((lon2x(lonE, z) - lon2x(lonW, z)) * 256), H = Math.round((lat2y(latS, z) - lat2y(latN, z)) * 256);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  g.fillStyle = '#e8e4dc'; g.fillRect(0, 0, W, H);
  const fx0 = lon2x(lonW, z), fy0 = lat2y(latN, z), jobs = [];
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) jobs.push(tile(style, z, tx, ty).then(bm => { if (bm) g.drawImage(bm, Math.round((tx - fx0) * 256), Math.round((ty - fy0) * 256)); return !!bm; }));
  const ok = (await Promise.all(jobs)).filter(Boolean).length;
  if (!ok) throw new Error('Kartenkacheln nicht erreichbar');
  // Mercator → lokale Meter: über diese kleine Fläche ist die Abbildung praktisch linear, die Ecken passen
  return { cv, x0, x1, z0, z1, osm: true, style, attr: STYLES[style]?.attr || STYLES.osm.attr };
}
