// Weltreise: eigene Reise auf der Weltkarte, Stempel und Postkarten
import { $, esc, toast, dialog, fmtNum } from '../util.js';
import { progress } from '../state.js';
import { TRIPS, activeTrip, tripState, startTrip, tripPos, drawTripMap, postcard, postcardBlob } from '../trip.js';
import { t } from '../i18n.js';

let ro = null;
export function leave() { ro?.disconnect(); ro = null; document.querySelector('.pcview')?.remove(); }
const kmT = v => fmtNum(v, v < 100 ? 1 : 0);
export async function render(el) {
  leave(); const a = activeTrip(), doneN = Object.values(progress.trips || {}).filter(x => x.n || x.done).length;
  const cards = TRIPS.flatMap(T => { const s = tripState(T.id); return s ? Object.entries(s.st).filter(([i], x, all) => T.pts[i]).map(([i, d]) => ({ T, i: +i, d })) : []; }).sort((x, y) => String(y.d).localeCompare(String(x.d)));
  el.innerHTML = `<section class="pagehead"><h1>🌍 Weltreise</h1><span class="small muted">Jeder gefahrene Kilometer bringt dich weiter</span></section>
  ${a ? active(a) : `<section class="card"><h2>Wohin soll es gehen?</h2><p class="muted">Wähle unten eine Reise. Ab dann zählt jede gespeicherte Fahrt, egal auf welcher Strecke. In jedem Ort bekommst du einen Stempel und eine Postkarte.</p></section>`}
  <section class="card"><div class="row between"><h2>📮 Postkarten</h2><span class="small muted">${cards.length} gesammelt</span></div>
    ${cards.length ? `<div class="pcgrid">${cards.map((c, n) => `<button class="pcbtn" data-pc="${n}" title="Postkarte ansehen">${postcard(c.T.pts[c.i][0], c.T.pts[c.i][3], c.d)}</button>`).join('')}</div>` : '<p class="muted small">Deine erste Postkarte wartet am Anfang der ersten Reise.</p>'}</section>
  <section class="card"><div class="row between"><h2>Alle Reisen</h2><span class="small muted">${doneN} von ${TRIPS.length} geschafft</span></div>
    <div class="triplist">${TRIPS.map(T => { const s = tripState(T.id), on = a?.T.id === T.id, f = s ? s.km / T.km : 0; return `<div class="triprow ${on ? 'on' : ''}"><span class="tric">${T.ic}</span><div class="trm"><b>${esc(T.name)}</b><div class="small muted">${T.km} km · ${T.pts.length} Orte${s?.n ? ' · ✅ geschafft' : ''}</div>${s && !s.done ? `<div class="bar"><i style="width:${(f * 100).toFixed(1)}%"></i></div>` : ''}</div>
      ${on && !s?.done ? '<span class="tag ok">Unterwegs</span>' : `<button class="btn sm ${a && !a.s.done ? '' : 'pri'}" data-go="${T.id}" data-again="${s?.done ? 1 : ''}">${s?.done ? 'Noch einmal' : s ? 'Weiterreisen' : 'Losfahren'}</button>`}</div>`; }).join('')}</div>
    <p class="small muted">Du kannst jederzeit wechseln, der Stand jeder Reise bleibt erhalten. <a href="#/quests">Mit Freunden gemeinsam reisen</a></p></section>`;
  const box = $('#tMap', el); if (box && a) { let w = 0; const draw = () => { if (Math.abs(box.clientWidth - w) < 4) return; w = box.clientWidth; drawTripMap(box, a.T, a.s.km).catch(() => { box.innerHTML = '<p class="muted small">Die Karte konnte nicht geladen werden.</p>'; }); }; draw(); ro = new ResizeObserver(draw); ro.observe(box); }
  el.onclick = async e => {
    const g = e.target.closest('[data-go]'); if (g) { startTrip(g.dataset.go, !!g.dataset.again); toast('🌍 Gute Reise!'); await render(el); scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const p = e.target.closest('[data-pc]'); if (p) { const c = cards[+p.dataset.pc]; view(c); }
  };
}
function active({ T, s }) {
  const p = tripPos(T, s.km), nx = p.next != null ? T.pts[p.next][0] : null;
  return `<section class="card tripcard"><div class="row between"><h2>${T.ic} ${esc(T.name)}</h2><b class="num">${kmT(s.km)} / ${T.km} km</b></div>
    <div class="tmapbox" id="tMap"></div><div class="bar"><i style="width:${(s.km / T.km * 100).toFixed(1)}%"></i></div>
    ${s.done ? '<p><b>🎉 Geschafft! Du bist am Ziel.</b> Such dir unten die nächste Reise aus.</p>' : `<p>Nächster Halt: <b>${esc(nx)}</b> <span class="muted">· noch ${kmT(p.left)} km</span></p>`}
    <div class="stamps">${T.pts.map((q, i) => `<span class="stamp ${s.st[i] ? 'on' : ''}"><b>${esc(q[0])}</b><small>${s.st[i] ? new Date(s.st[i]).toLocaleDateString(document.documentElement.lang, { day: '2-digit', month: '2-digit', year: '2-digit' }) : T.at[i] + ' km'}</small></span>`).join('')}</div></section>`;
}
function view(c) {
  const svg = postcard(c.T.pts[c.i][0], c.T.pts[c.i][3], c.d), w = document.createElement('div'), n = t(c.T.pts[c.i][0]); w.className = 'modal on pcview';
  w.innerHTML = `<div class="card dlg" role="dialog" aria-modal="true" aria-label="Postkarte">${svg}<p class="small muted">${esc(c.T.name)} · ${c.T.at[c.i]} km</p><div class="row end"><button class="btn" data-x>Schließen</button><button class="btn pri" data-s>📤 Teilen</button></div></div>`;
  const k = e => { if (e.key === 'Escape') close(); }, close = () => { w.remove(); document.removeEventListener('keydown', k); }; document.addEventListener('keydown', k);
  w.onclick = async e => { if (e.target === w || e.target.closest('[data-x]')) return close();
    if (e.target.closest('[data-s]')) { try { await shareBlob(await postcardBlob(svg), `IndooRado-${n}.jpg`); } catch (er) { toast('Das Bild konnte nicht erstellt werden'); } } };
  document.body.appendChild(w);
}
export async function shareBlob(blob, name) {
  const f = new File([blob], name, { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  (await import('../util.js')).download(name, blob, 'image/jpeg');
}
