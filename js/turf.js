// Gebiete: 19 Felder, jedes gehört in dieser Woche zu einer eingebauten Strecke. Die Zuordnung rechnet jedes Gerät gleich aus.
import { rng } from './util.js';
import { BUILTIN } from './routes.js';
// Wochenbeginn wie in der Datenbank: Montag, UTC
export const weekStart = (d = new Date()) => { const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); m.setUTCDate(m.getUTCDate() - (m.getUTCDay() + 6) % 7); return m.toISOString().slice(0, 10); };
export function turfFields(wk = weekStart()) {
  const r = rng(+wk.replace(/-/g, '')), ids = BUILTIN.map(x => x.id).sort(); for (let i = 0; i < 5; i++) r();
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.slice(0, 19).map((id, i) => ({ field: i + 1, route: BUILTIN.find(x => x.id === id) }));
}
export const turfField = routeId => turfFields().find(f => f.route.id === routeId)?.field || null;
