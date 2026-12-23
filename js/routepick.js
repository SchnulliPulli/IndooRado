// Ablauf „Workout wählen → Strecke wählen“: Nach der Auswahl eines Workouts (aus einem Plan oder einzeln) geht es zu den
// Strecken; dort zeigt ein Hinweis oben das gewählte Workout, und „Fahren“ bei der Strecke startet die Fahrt damit.
import { sel, saveSel } from './state.js';
export function pickRouteFor(workoutId) {
  sel.workoutId = workoutId; saveSel();
  try { sessionStorage.setItem('vvPickRoute', String(Date.now())); } catch (e) { }
  location.hash = '#/routes';
}
export const picking = () => { try { return Date.now() - (+sessionStorage.getItem('vvPickRoute') || 0) < 30 * 60e3; } catch (e) { return false; } };
export const donePicking = () => { try { sessionStorage.removeItem('vvPickRoute'); } catch (e) { } };

// 🎲 Zufällige Strecke: erst das Gebiet, dann die Variante, damit Gruppen mit vielen Varianten nicht häufiger kommen.
// Die zuletzt gelosten Strecken fallen weg, ebenso Strecken, die vor dem Ende des Workouts aufhören würden.
export async function randomRoute(workoutId, cat = '') {
  const [{ listRoutes, quickStats }, { GROUP_OF, catOf }] = await Promise.all([import('./routes.js'), import('./routegroups.js')]);
  let w = null; if (workoutId) try { const W = await import('./workouts.js'); w = await W.getWorkout(workoutId); if (w) w = W.stats(w).dur; } catch (e) { w = null; }
  let last = []; try { last = JSON.parse(localStorage.getItem('vvRandLast') || '[]'); } catch (e) { }
  const all = await listRoutes(), inCat = all.filter(r => !cat || catOf(r) === cat), base = inCat.length ? inCat : all;
  const long = base.filter(r => r.loop || !w || quickStats(r).dist >= w * 9.5), fit = long.length ? long : base; // 9,5 m/s ≈ 34 km/h
  const now = last.at(-1) || sel.routeId, fresh = fit.filter(r => r.id !== sel.routeId && !last.includes(r.id)), other = fit.filter(r => r.id !== now), pool = fresh.length ? fresh : other.length ? other : fit;
  const by = new Map(); for (const r of pool) { const k = GROUP_OF[r.id]?.g.id || r.id; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const any = a => a[Math.random() * a.length | 0], r = any(any([...by.values()]));
  try { localStorage.setItem('vvRandLast', JSON.stringify([...last.filter(x => x !== r.id), r.id].slice(-8))); } catch (e) { }
  return r;
}
// Strecke auslosen und zeigen; „Mit Workout fahren“ startet, der Würfel oben lost neu
export async function pickRandomFor(workoutId, cat) {
  const r = await randomRoute(workoutId, cat); sel.workoutId = workoutId; sel.routeId = r.id; saveSel();
  try { sessionStorage.setItem('vvPickRoute', String(Date.now())); sessionStorage.setItem('vvRand', r.id); } catch (e) { }
  if (location.hash === '#/routes/' + r.id) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/routes/' + r.id;
}
