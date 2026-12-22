// Echte Jahreszeiten: dieselbe Strecke je nach Datum mit Blüten, sattem Sommergrün, Herbstlaub oder Schnee.
// Nur für gemäßigte Landschaften; Wüste, Tropen, Fantasie- und Schneewelten bleiben, wie sie sind.
import { THEMES } from './routes.js';
import * as THREE from 'three';
const GREEN = new Set(['meadow', 'lake', 'alpine', 'forest', 'farm', 'fjord', 'coast', 'tuscany', 'medieval', 'viking', 'peaks', 'plains']);
export const SEASON_N = { spring: '🌸 Frühling', summer: '☀️ Sommer', autumn: '🍂 Herbst', winter: '❄️ Winter' };
// Meteorologische Jahreszeiten; südlich des Äquators um ein halbes Jahr versetzt
export function seasonNow(date = new Date(), lat = 50) { const m = (date.getMonth() + (lat < -5 ? 6 : 0)) % 12; return m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn'; }
const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
function dress(th, key, s) {
  if (!GREEN.has(key)) return th; const o = { ...th };
  if (s === 'spring') { o.grass = th.grass.map(c => mix(c, '#8fd05a', .35)); o.tints = ['#ffc4dc', '#ffe3ee', '#ffffff', '#8fcf5f', '#7fc054', '#a6d86e']; o.tintKinds = ['leafy']; o.particles = 'petals'; }
  else if (s === 'autumn') { o.grass = th.grass.map((c, i) => mix(c, ['#8c7a34', '#a07c3a', '#8a8a42'][i], .55)); o.tints = ['#e2762a', '#c9452a', '#e8b12f', '#b35a24', '#d89a2c', '#8f9a3a']; o.tintKinds = ['leafy']; o.particles = 'autumn'; o.sky = [mix(th.sky[0], '#5d86b8', .5), mix(th.sky[1], '#f1dcc0', .5)]; }
  else if (s === 'winter') { const W = THEMES.winter; o.grass = [...W.grass]; o.fields = undefined; o.rock = W.rock; o.tints = W.tints; o.tintKinds = undefined; o.particles = 'snow'; o.noTufts = true; o.cows = false; o.roofs = W.roofs || th.roofs; o.sky = [mix(th.sky[0], W.sky[0], .75), mix(th.sky[1], W.sky[1], .75)]; }
  else o.grass = th.grass.map(c => mix(c, '#6fae3c', .12));
  return o;
}
// Setzt route.theme (und die Zonen) um; gibt die aktive Jahreszeit zurück oder null, wenn die Strecke keine hat
export function applySeason(route, mode = 'auto', now = new Date()) {
  route.themeOrig ||= { theme: route.theme, zones: route.zones?.map(z => z.theme) };
  const O = route.themeOrig; route.theme = O.theme; route.zones?.forEach((z, i) => { z.theme = O.zones[i]; });
  if (mode === 'off') return null;
  const has = GREEN.has(route.themeKey) || route.zones?.some(z => GREEN.has(z.key)); if (!has) return null;
  const s = SEASON_N[mode] ? mode : seasonNow(now, route.latAt?.(0) ?? 50);
  route.theme = dress(O.theme, route.themeKey, s); route.zones?.forEach((z, i) => { z.theme = dress(O.zones[i], z.key, s); });
  return s;
}
