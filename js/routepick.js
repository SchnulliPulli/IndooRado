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
