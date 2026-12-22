// Online › Zusammen: gemeinsame Weltreise und Staffel über mehrere Tage
import { $, esc, toast, dialog, fmtNum, fmtT, bus } from '../util.js';
import { avatarSvg } from '../components.js';
import * as O from '../online/client.js';
import { gate } from './online.js';
import { TRIPS, trip, drawTripMap } from '../trip.js';

export const missing = e => (/function|relation|does not exist|schema cache/i.test(e?.message || '') && !/permission denied/i.test(e?.message || '')) ? 'Diese Funktion fehlt noch in der Datenbank: Datenbankschema im SQL-Editor erneut ausführen.' : e?.message;
const COL = ['#ff6a3d', '#3fa7f5', '#4fd18b', '#f5c542', '#c77dff', '#ff4fa3', '#5ad1d1', '#b0c04a', '#ff9c7a', '#94a1ad'];
let off = null, ro = null;
export function leave() { off?.(); off = null; ro?.disconnect(); ro = null; document.querySelector('.questnew')?.remove(); }
const push = (to, k, title) => import('../push.js').then(P => P.pushTo(to, 'relay', null, { k, title })).catch(() => { });

export async function render(el) {
  leave(); if (!(await gate(el))) return; const sb = await O.client();
  el.innerHTML = `<section class="pagehead"><h1>🤝 Zusammen unterwegs</h1><span class="small muted">Jeder fährt, wann er Zeit hat. Gespeicherte Fahrten zählen automatisch.</span></section>
    <section class="grid2 questnewrow"><button class="card questkind" data-new="trip"><b>🌍 Gemeinsame Weltreise</b><span class="small muted">Alle Kilometer der Gruppe zählen zusammen, bis ihr am Ziel seid.</span></button><button class="card questkind" data-new="relay"><b>🏃 Staffel über Tage</b><span class="small muted">Einer fährt seine Etappe und übergibt den Stab an den Nächsten. Der bekommt eine Meldung.</span></button></section>
    <div id="qList"><div class="pageload"><div class="spinner"></div></div></div>`;
  let data = [];
  const draw = async () => {
    const r = await sb.rpc('quest_list'); if (!el.isConnected) return; const box = $('#qList', el); if (!box) return; ro?.disconnect();
    if (r.error) { box.innerHTML = `<section class="card"><p class="muted">${esc(missing(r.error))}</p></section>`; return; } data = r.data || [];
    box.innerHTML = data.length ? data.map(card).join('') : '<section class="card"><p class="muted">Noch kein gemeinsames Vorhaben. Starte oben eins mit deinen Freunden.</p></section>';
    ro = new ResizeObserver(es => es.forEach(x => { const q = data.find(z => z.id === x.target.dataset.map), T = trip(q?.trip); if (T && Math.abs(x.contentRect.width - (x.target.w || 0)) > 4) { x.target.w = x.contentRect.width; drawTripMap(x.target, T, Math.min(T.km, sum(q))).catch(() => { }); } })); box.querySelectorAll('[data-map]').forEach(m => ro.observe(m));
  };
  off = bus.on('quests', draw); draw();
  el.onclick = async e => {
    const n = e.target.closest('[data-new]'); if (n) return create(sb, n.dataset.new, draw);
    const b = e.target.closest('[data-q]'); if (!b) return; const q = data.find(x => x.id === b.dataset.q); if (!q) return; const act = b.dataset.act;
    if (act === 'yes' || act === 'no') { const r = await sb.rpc('quest_answer', { p_id: q.id, p_accept: act === 'yes' }); if (r.error) return toast(missing(r.error)); toast(act === 'yes' ? '🤝 Du bist dabei!' : 'Abgelehnt'); draw(); }
    if (act === 'leave') { if (!(await dialog({ title: q.own && q.members.length > 1 ? 'Aussteigen? Jemand anderes führt das Vorhaben weiter.' : 'Aussteigen?', html: '<p class="muted">Deine Kilometer in diesem Vorhaben gehen verloren.</p>', buttons: [{ label: 'Abbrechen', value: 0 }, { label: 'Aussteigen', value: 1, cls: 'danger' }] }))) return; const r = await sb.rpc('quest_leave', { p_id: q.id }); if (r.error) return toast(missing(r.error)); draw(); }
    if (act === 'kick') { const m = q.members.find(x => x.id === b.dataset.u); if (!m || !(await dialog({ title: `${esc(m.name)} entfernen?`, html: '<p class="muted">Danach ist der Nächste an der Reihe.</p>', buttons: [{ label: 'Abbrechen', value: 0 }, { label: 'Entfernen', value: 1, cls: 'danger' }] }))) return; const r = await sb.rpc('quest_leave', { p_id: q.id, p_user: m.id }); if (r.error) return toast(missing(r.error)); draw(); }
  };
}
const sum = q => q.members.filter(m => m.joined).reduce((a, m) => a + +m.km, 0);
function card(q) {
  const T = trip(q.trip), rel = q.kind === 'relay', done = !!q.done_at, tot = sum(q), f = rel ? q.members.filter(m => m.done).length / Math.max(1, q.members.filter(m => m.joined).length) : Math.min(1, tot / q.goal_km), who = q.members.find(m => m.turn), time = q.members.reduce((a, m) => a + (m.time || 0), 0);
  return `<section class="card quest ${done ? 'done' : ''}"><div class="row between"><h2>${rel ? '🏃' : T?.ic || '🌍'} ${esc(q.title)}</h2>${done ? '<span class="tag ok">✓ Geschafft</span>' : rel ? `<b class="num">${fmtNum(q.goal_km, 0)} km je Etappe</b>` : `<b class="num">${fmtNum(Math.min(tot, q.goal_km), 0)} / ${fmtNum(q.goal_km, 0)} km</b>`}</div>
    ${!q.joined ? `<div class="qinv"><span>${esc(q.members.find(m => m.n === 1)?.name || 'Ein Freund')} lädt dich ein.</span><span class="row"><button class="btn sm pri" data-act="yes" data-q="${q.id}">Mitmachen</button><button class="btn sm ghost" data-act="no" data-q="${q.id}">Ablehnen</button></span></div>` : ''}
    ${T && !rel ? `<div class="tmapbox" data-map="${q.id}"></div>` : ''}<div class="bar"><i style="width:${(f * 100).toFixed(1)}%"></i></div>
    ${rel && !done && q.joined ? `<p>${q.my_turn ? `<b>🏃 Du hast den Stab!</b> Fahr mindestens ${fmtNum(q.goal_km, 0)} km am Stück und speichere die Fahrt. Gewertet wird deine Zeit bis dahin.` : who ? `Gerade dran: <b>${esc(who.name)}</b>` : 'Warten auf Zusagen'}</p>` : ''}${rel && time ? `<p class="small muted">Gesamtzeit bisher: <b class="num">${fmtT(time)}</b></p>` : ''}
    <div class="qmem">${q.members.map((m, i) => `<div class="qm ${m.turn && !done ? 'turn' : ''} ${m.joined ? '' : 'wait'}">${avatarSvg(m.avatar || {}, 30)}<span><b>${esc(m.name)}</b>${m.me ? ' <small class="muted">(du)</small>' : ''}</span><span class="num small">${!m.joined ? 'eingeladen' : rel ? m.done ? `✅ ${fmtT(m.time || 0)}` : m.turn && !done ? '🏃 fährt' : 'wartet' : `<i style="background:${COL[i % 10]}"></i> ${fmtNum(+m.km, 0)} km`}</span>${q.own && !m.me && !done && !m.done ? `<button class="btn xs ghost" data-act="kick" data-q="${q.id}" data-u="${m.id}" title="Entfernen" aria-label="Entfernen">✕</button>` : ''}</div>`).join('')}</div>
    ${q.joined ? `<div class="row end">${rel && q.my_turn && !done ? '<a class="btn sm pri" href="#/">Etappe fahren</a>' : ''}<button class="btn sm ghost" data-act="leave" data-q="${q.id}">Aussteigen</button></div>` : ''}</section>`;
}
async function create(sb, kind, redraw) {
  const r = await sb.rpc('friend_list'), fr = (r.data || []).filter(f => f.status === 'accepted'); if (r.error) return toast(missing(r.error));
  if (!fr.length) { if (await dialog({ title: 'Noch keine Freunde', html: '<p class="muted">Gemeinsame Vorhaben gehen nur mit bestätigten Freunden.</p>', buttons: [{ label: 'Schließen', value: 0 }, { label: 'Freunde finden', value: 1, cls: 'pri' }] })) location.hash = '#/friends'; return; }
  const w = document.createElement('div'), rel = kind === 'relay'; w.className = 'modal on questnew';
  w.innerHTML = `<div class="card dlg form" role="dialog" aria-modal="true" aria-label="Neues Vorhaben"><h2>${rel ? '🏃 Neue Staffel' : '🌍 Neue gemeinsame Reise'}</h2>
    ${rel ? `<label class="f">Name<input class="inp" id="qT" maxlength="40" value="" placeholder="z. B. Feierabend-Staffel"></label><label class="f">Länge jeder Etappe<select class="inp" id="qG">${[5, 10, 15, 20, 30, 40, 50].map(k => `<option value="${k}" ${k === 10 ? 'selected' : ''}>${k} km</option>`).join('')}</select></label>` : `<label class="f">Reise<select class="inp" id="qTr">${TRIPS.map(T => `<option value="${T.id}">${T.ic} ${esc(T.name)} · ${T.km} km</option>`).join('')}</select></label>`}
    <div class="f">Wer ist dabei?${rel ? ' <small class="muted">Reihenfolge wie angetippt, du beginnst.</small>' : ''}<div class="qfr">${fr.map(f => `<label class="chk"><input type="checkbox" value="${esc(f.id)}"><span>${avatarSvg(f.avatar || {}, 26)} ${esc(f.display_name)} <b class="qo"></b></span></label>`).join('')}</div></div>
    <p class="small muted">Alle Beteiligten sehen Namen${rel ? ', Kilometer und Etappenzeit' : ' und Kilometer'} der anderen in diesem Vorhaben.</p><div class="row end"><button class="btn ghost" data-x>Abbrechen</button><button class="btn pri" data-ok>Einladen</button></div></div>`;
  const pick = []; document.body.appendChild(w);
  w.onchange = e => { const c = e.target; if (c.type !== 'checkbox') return; if (c.checked) { if (pick.length >= 9) { c.checked = false; return toast('Höchstens 9 Freunde'); } pick.push(c.value); } else pick.splice(pick.indexOf(c.value), 1); if (rel) w.querySelectorAll('.qfr input').forEach(i => { i.parentElement.querySelector('.qo').textContent = i.checked ? pick.indexOf(i.value) + 2 + '.' : ''; }); };
  w.onclick = async e => {
    if (e.target === w || e.target.closest('[data-x]')) return w.remove(); const ok = e.target.closest('[data-ok]'); if (!ok) return;
    if (!pick.length) return toast('Bitte mindestens einen Freund auswählen'); const T = rel ? null : trip($('#qTr', w).value), title = rel ? $('#qT', w).value.trim() || 'Staffel' : T.name; ok.disabled = true;
    const x = await sb.rpc('quest_create', { p_kind: kind, p_title: title, p_trip: T?.id || null, p_goal: rel ? +$('#qG', w).value : T.km, p_friends: pick }); if (x.error) { ok.disabled = false; return toast(missing(x.error), 5000); }
    pick.forEach(f => push(f, 'quest', title)); w.remove(); toast('🤝 Eingeladen!'); redraw();
  };
}
