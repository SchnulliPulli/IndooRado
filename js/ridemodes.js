// Auswahl „Spielmodi“: Rennen, Zeitfahren, Boss-Kampf, Ausscheidungsrennen, Teamzeitfahren
import { esc } from './util.js';
import { sel, saveSel, progress } from './state.js';
import { BOSSES, bossFor } from './ridex.js';
import { listRoutes } from './routes.js';

export async function openModes(routeId = sel.routeId) {
  const r = (await listRoutes()).find(x => x.id === routeId); if (!r) return;
  const kind = bossFor(r.theme), [ic, name] = BOSSES[kind], won = progress.bosses?.[kind] || 0, tb = progress.tttBest?.[r.id], wo = !!sel.workoutId;
  const w = document.createElement('div'); w.className = 'modal on';
  w.innerHTML = `<div class="card dlg modesdlg" role="dialog" aria-modal="true" aria-label="Spielmodi"><div class="row between"><h2>🎮 Spielmodi</h2><button class="btn sm ghost" data-x aria-label="Schließen">✕</button></div>
    <p class="small muted">Strecke: ${esc(r.name)}</p>
    <div class="modelist">
      <div class="moderow boss"><span class="mdi">${ic}</span><div><b>Boss-Kampf: ${esc(name)}</b><small class="muted">Triff in den Angriffen die Zielwatt, dann verliert der Boss Energie.${won ? ` Schon ${won}× besiegt.` : ''}</small>${wo ? '<small class="muted">Mit deinem gewählten Workout: Jedes harte Intervall ist ein Angriff.</small>' : ''}
        <div class="row">${[[1, 'Leicht', 'ca. 6 min'], [2, 'Mittel', 'ca. 8 min'], [3, 'Schwer', 'ca. 12 min']].map(([v, l, m]) => `<button class="btn sm ${v === 1 ? 'pri' : ''}" data-m="bossNext" data-v="${v}">${l}${wo ? '' : ` <small>${m}</small>`}</button>`).join('')}</div></div></div>
      ${[['elimNext', '⏳', 'Ausscheidungsrennen', `Neun am Start, alle zwei Minuten fliegt der Letzte raus.${progress.elimWins ? ` Schon ${progress.elimWins}× gewonnen.` : ''}`], ['tttNext', '🚴‍♂️', 'Teamzeitfahren', `Mit drei Teamkollegen im Windschatten abwechseln, die Teamzeit zählt.${tb ? ` Bestzeit ${Math.floor(tb.time / 60)}:${String(Math.round(tb.time % 60)).padStart(2, '0')}.` : ''}`], ['raceNext', '🏁', 'Rennen gegen Bots', 'Wer ist zuerst im Ziel?'], ['ttNext', '⏱️', 'Zeitfahren', 'Allein gegen die Uhr, ohne Windschatten.']].map(([k, i, n, d]) => `<div class="moderow"><span class="mdi">${i}</span><div><b>${n}</b><small class="muted">${d}</small></div><button class="btn sm pri" data-m="${k}" data-v="1">Los</button></div>`).join('')}
    </div><p class="small muted">Ausscheidungsrennen und Teamzeitfahren laufen ohne Workout. Mit echten Mitfahrern startest du sie als Gruppenfahrt in der <a href="#/lobby">Lobby</a>.</p></div>`;
  const close = () => { w.remove(); document.removeEventListener('keydown', k, true); }, k = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  w.onclick = e => {
    if (e.target === w || e.target.closest('[data-x]')) return close(); if (e.target.closest('a')) return close();
    const b = e.target.closest('[data-m]'); if (!b) return; sel.routeId = r.id; if (/elim|ttt/.test(b.dataset.m)) sel.workoutId = null; saveSel();
    for (const f of ['bossNext', 'elimNext', 'tttNext', 'raceNext', 'ttNext']) sessionStorage.removeItem(f);
    sessionStorage.setItem(b.dataset.m, b.dataset.v); close(); location.hash = '#/ride';
  };
  document.addEventListener('keydown', k, true); document.body.appendChild(w); w.querySelector('[data-m]').focus({ preventScroll: true });
}
