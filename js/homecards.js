// Startseite (PC und Handy): Weltreise, Jahresziel, Pflege-Hinweis und Jahresrückblick
import { esc, fmtNum } from './util.js';
import { activeTrip, tripPos } from './trip.js';
import { yearGoalHtml, editYearGoal } from './pages/yearreview.js';
import { realDue, REAL, wearOf, WEAR } from './care.js';
import { profile } from './state.js';
export function tripCardHtml() {
  const a = activeTrip(); if (!a) return `<div class="row between"><h2>🌍 Weltreise</h2></div><p class="small muted">Lass deine Kilometer reisen, zum Beispiel von Hamburg nach Rom, mit Stempeln und Postkarten.</p><a class="btn sm" href="#/trip">Reise wählen</a>`;
  const p = tripPos(a.T, a.s.km); return `<div class="row between"><h2>${a.T.ic} Weltreise</h2><a class="small" href="#/trip">Karte</a></div><b>${esc(a.T.name)}</b><div class="bar"><i style="width:${(a.s.km / a.T.km * 100).toFixed(1)}%"></i></div><p class="small muted">${a.s.done ? '🎉 Geschafft! Wähle deine nächste Reise.' : `Nächster Halt: <b>${esc(a.T.pts[p.next][0])}</b> · noch ${fmtNum(p.left, p.left < 100 ? 1 : 0)} km`}</p>`;
}
export function hintsHtml(rides) {
  const d = realDue(rides), v = profile.wearOn === false ? [] : Object.keys(WEAR).filter(k => wearOf(k) >= .95), m = new Date().getMonth(), y = new Date().getFullYear() - (m === 0 ? 1 : 0), out = [];
  if (d.length) out.push(`<a class="hintrow" href="#/season"><span>🔧</span><div><b>Dein echtes Rad braucht Pflege</b><div class="small muted">${d.map(k => REAL[k].n).join(' · ')}</div></div></a>`);
  if (v.length) out.push(`<a class="hintrow" href="#/season"><span>${WEAR[v[0]].i}</span><div><b>Ab in die Werkstatt</b><div class="small muted">Dein virtuelles Rad rollt schwerer: ${v.map(k => WEAR[k].n).join(', ')}</div></div></a>`);
  if ((m === 11 && new Date().getDate() >= 10 || m === 0) && rides.some(r => new Date(r.date).getFullYear() === y)) out.push(`<a class="hintrow" href="#/yearreview/${y}"><span>📖</span><div><b>Dein Jahresrückblick ${y} ist da</b><div class="small muted">Deine Bilder zum Ansehen und Teilen</div></div></a>`);
  return out.join('');
}
export { yearGoalHtml, editYearGoal };
