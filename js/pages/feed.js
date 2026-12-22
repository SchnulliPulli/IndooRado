// Online › Neuigkeiten: Fahrten, Rekorde und Abzeichen von Freunden, mit Applaus und kurzem Kommentar. Geteilt wird nur, was man einschaltet.
import { $, esc, toast, fmtDur, fmtNum, fmtDate, dialog } from '../util.js';
import { avatarSvg } from '../components.js';
import { profile, saveProfile } from '../state.js';
import * as O from '../online/client.js';
import { gate } from './online.js';
import { missing } from './quests.js';

const K = { ride: ['🚴', 'ist gefahren'], record: ['🏆', 'hat einen Rekord aufgestellt'], badge: ['🎖️', 'hat ein Abzeichen bekommen'], trip: ['🌍', 'hat auf Weltreise einen neuen Ort erreicht'] };
export const SHARE = [['ride', '🚴 Fahrten', 'Strecke, Workout, Distanz, Dauer und Höhenmeter. Kein Puls, keine Wattwerte.'], ['record', '🏆 Rekorde', 'Dass du einen Bestwert oder eine Bestzeit geschafft hast, ohne Zahlen'], ['badge', '🎖️ Abzeichen', 'Name des Abzeichens'], ['trip', '🌍 Weltreise', 'Erreichte Orte']];
let timer = null; export function leave() { clearInterval(timer); }
const ago = d => { const m = (Date.now() - new Date(d)) / 6e4; return m < 2 ? 'gerade eben' : m < 60 ? `vor ${Math.round(m)} min` : m < 1440 ? `vor ${Math.round(m / 60)} Std.` : m < 10080 ? `vor ${Math.round(m / 1440)} Tg.` : fmtDate(d, { dateStyle: 'medium' }); };
export async function render(el) {
  leave(); if (!(await gate(el))) return; const sb = await O.client(), F = profile.feedShare || {}, any = SHARE.some(([k]) => F[k]);
  el.innerHTML = `<section class="pagehead"><h1>📰 Neuigkeiten</h1><span class="small muted">Was deine Freunde fahren</span></section>
  <details class="card feedset" ${any ? '' : 'open'}><summary><b>Was sollen Freunde von dir sehen?</b> <span class="small muted" id="fsSum"></span></summary><p class="small muted">Standardmäßig teilst du nichts. Nur bestätigte Freunde sehen deine Einträge. Schaltest du etwas aus, werden die Einträge dazu gelöscht.</p>${SHARE.map(([k, l, h]) => `<label class="switch"><input type="checkbox" data-fs="${k}" ${F[k] ? 'checked' : ''}><span></span> <div class="swt">${l}<small class="muted">${h}</small></div></label>`).join('')}</details>
  <div id="fdList" class="feed"><div class="pageload"><div class="spinner"></div></div></div><div class="row center"><button class="btn" id="fdMore" hidden>Ältere anzeigen</button></div>`;
  const summ = () => { $('#fsSum', el).textContent = SHARE.filter(([k]) => profile.feedShare?.[k]).length ? 'Einige Einträge sind geteilt' : 'Du teilst gerade nichts'; }; summ();
  let items = [];
  const one = x => `<article class="card fitem" data-id="${x.id}">${avatarSvg(x.avatar || {}, 40)}<div class="fib"><div class="small"><b>${esc(x.name)}</b> <span class="muted">${K[x.kind]?.[1] || ''} · ${ago(x.at)}</span>${x.mine ? '<button class="btn xs ghost fidel" data-del title="Eintrag löschen" aria-label="Eintrag löschen">🗑</button>' : ''}</div>
    <div class="fit"><span>${K[x.kind]?.[0] || ''}</span><div><b>${esc(x.data?.title || '')}</b>${x.data?.txt ? `<div class="small muted">${esc(x.data.txt)}</div>` : ''}${x.data?.km != null ? `<div class="num fistat">${fmtNum(x.data.km, 1)} km${x.data.dur ? ` · ${fmtDur(x.data.dur)}` : ''}${x.data.hm != null ? ` · ${x.data.hm} hm` : ''}</div>` : ''}</div></div>
    <div class="row fiact"><button class="btn sm ${x.clapped ? 'pri' : ''}" data-clap ${x.mine ? 'disabled' : ''} aria-pressed="${!!x.clapped}" aria-label="Applaus">👏 <span class="num">${x.claps || 0}</span></button><button class="btn sm ghost" data-com>💬 Kommentieren</button></div>
    ${x.comments?.length ? `<div class="ficom">${x.comments.map(c => `<div class="small"><b>${esc(c.name)}</b> <span data-noi18n>${esc(c.body)}</span>${c.mine || x.mine ? ` <button class="btn xs ghost" data-cdel="${c.id}" aria-label="Kommentar löschen">✕</button>` : ''}</div>`).join('')}</div>` : ''}
    <form class="row fiform" hidden><input class="inp" maxlength="200" placeholder="Kurzer Kommentar …" autocomplete="off"><button class="btn sm pri">Senden</button></form></div></article>`;
  const show = () => { $('#fdList', el).innerHTML = items.length ? items.map(one).join('') : '<section class="card"><p class="muted">Noch keine Neuigkeiten. Sobald du oder deine Freunde etwas teilen, erscheint es hier.</p></section>'; };
  const load = async (more = false) => {
    const { data, error } = await sb.rpc('feed_list', { p_before: more ? items.at(-1)?.id : null }); if (!el.isConnected) return leave();
    if (error) { $('#fdList', el).innerHTML = `<section class="card"><p class="muted">${esc(missing(error))}</p></section>`; return; }
    if (!more && el.querySelector('.fiform:not([hidden])')) return; // nicht beim Schreiben neu zeichnen
    items = more ? [...items, ...data] : data; $('#fdMore', el).hidden = data.length < 30; show();
  };
  load(); timer = setInterval(() => { if (!document.hidden && items.length <= 30) load(); }, 60e3); $('#fdMore', el).onclick = () => load(true);
  el.onchange = async e => { const k = e.target.dataset.fs; if (!k) return; profile.feedShare = { ...(profile.feedShare || {}), [k]: e.target.checked }; saveProfile(); summ(); toast('Gespeichert', 900); if (!e.target.checked) { const r = await sb.rpc('feed_clear', { p_kinds: [k] }); if (r.error) toast(missing(r.error)); load(); } };
  el.onclick = async e => {
    const a = e.target.closest('.fitem'), x = a && items.find(i => String(i.id) === a.dataset.id); if (!x) return;
    if (e.target.closest('[data-clap]')) { const r = await sb.rpc('feed_clap', { p_id: x.id }); if (r.error) return toast(missing(r.error)); if (r.data == null) return; x.clapped = !x.clapped; x.claps = Math.max(0, +x.claps + (x.clapped ? 1 : -1)); a.outerHTML = one(x); }
    else if (e.target.closest('[data-com]')) { const f = a.querySelector('.fiform'); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input').focus(); }
    else if (e.target.closest('[data-cdel]')) { const r = await sb.rpc('feed_comment_del', { p_id: +e.target.closest('[data-cdel]').dataset.cdel }); if (r.error) return toast(missing(r.error)); load(); }
    else if (e.target.closest('[data-del]')) { if (!(await dialog({ title: 'Eintrag löschen?', html: '<p class="muted">Freunde sehen ihn dann nicht mehr. Die Fahrt selbst bleibt.</p>', buttons: [{ label: 'Abbrechen', value: 0 }, { label: 'Löschen', value: 1, cls: 'danger' }] }))) return; const r = await sb.rpc('feed_del', { p_id: x.id }); if (r.error) return toast(missing(r.error)); items = items.filter(i => i !== x); show(); }
  };
  el.onsubmit = async e => { const f = e.target.closest('.fiform'); if (!f) return; e.preventDefault(); const i = f.querySelector('input'), b = i.value.trim(); if (!b) return; const r = await sb.rpc('feed_comment', { p_id: +f.closest('.fitem').dataset.id, p_body: b }); if (r.error) return toast(missing(r.error)); i.value = ''; f.hidden = true; load(); };
}
