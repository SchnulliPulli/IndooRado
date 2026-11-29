// Nachrichten an die Admins: Nutzer schreiben unter Konto „an alle Admins“ (nie an ein bestimmtes Konto, Chatfilter aktiv).
// Admins sehen in der Admin-Konsole alle Unterhaltungen, antworten und können Nutzer stummschalten (7 Tage oder dauerhaft).
// Datenbank: support_send, support_reply, support_thread, support_threads, support_mute, support_status (schema.sql).
import { esc, toast, bus } from './util.js';
import { avatarSvg } from './components.js';
import * as O from './online/client.js';

const when = t => new Date(t).toLocaleString(document.documentElement.lang, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const missing = e => /function|schema cache|does not exist/i.test(e?.message || '') ? 'Die Datenbank kennt diese Funktion noch nicht: schema.sql in Supabase erneut ausführen.' : (e?.message || 'Fehler');
const msgHtml = (m, mineIsUser) => `<div class="msg ${m.from_admin === !mineIsUser ? 'me' : ''}"><span data-noi18n>${esc(m.body)}</span><small>${m.from_admin ? '🛠️ Admin · ' : ''}${when(m.created_at)}</small></div>`;
const micBtn = () => (window.SpeechRecognition || window.webkitSpeechRecognition) ? '<button type="button" class="btn ghost chmic" data-mic title="Sprechen statt tippen" aria-label="Spracheingabe">🎙️</button>' : '';
// Live-Signale (ohne Inhalt) über private Realtime-Kanäle: sofort neu laden statt auf den nächsten Abruf zu warten
const chans = new Map();
async function listen(topic, fn, box) {
  const sb = await O.client(); await O.realtimeAuth?.().catch(() => { });
  chans.get(topic)?.ch && sb.removeChannel(chans.get(topic).ch);
  const ch = sb.channel(topic, { config: { private: true, broadcast: { self: false } } }); ch.on('broadcast', { event: 'sig' }, () => fn()); ch.subscribe(); chans.set(topic, { ch, box });
  const off = bus.on('supportsignal', () => box.isConnected ? fn() : off());
  const iv = setInterval(() => { if (!box.isConnected) { clearInterval(iv); off(); sb.removeChannel(ch); chans.delete(topic); } }, 5000);
}
async function ping(topic, payload = {}) {
  try { const sb = await O.client(); await O.realtimeAuth?.().catch(() => { }); const have = topic === 'support:admins' && admCh && admState === 'SUBSCRIBED' ? admCh : chans.get(topic)?.ch;
    if (have) return have.send({ type: 'broadcast', event: 'sig', payload });
    const ch = sb.channel(topic, { config: { private: true } });
    await new Promise(res => { const t = setTimeout(res, 4000); ch.subscribe(st => { if (st === 'SUBSCRIBED') ch.send({ type: 'broadcast', event: 'sig', payload }).finally(() => { clearTimeout(t); res(); }); else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { clearTimeout(t); res(); } }); });
    sb.removeChannel(ch);
  } catch (e) { }
}
const push = (to, kind) => import('./push.js').then(P => P.pushTo(to, kind)).catch(() => { });
const wireMic = box => { const b = box.querySelector('[data-mic]'); if (b) b.onclick = async () => (await import('./comfort.js')).dictate(box.querySelector('input'), b); };

// Karte unter Konto (für Nutzer)
export async function userCard(box) {
  box.innerHTML = `<h2>💬 Nachricht an die Admins</h2><p class="small muted">Frage, Problem oder Idee? Deine Nachricht geht an alle Admins, nicht an ein bestimmtes Konto. Links, E-Mail-Adressen und Telefonnummern sind nicht erlaubt, unpassende Wörter werden ausgeblendet.</p>
    <div class="chat suplog" id="supLog"><div class="pageload"><div class="spinner"></div></div></div>
    <form class="chatin" id="supForm">${micBtn()}<input class="inp" id="supTxt" maxlength="1000" placeholder="Nachricht an die Admins …" autocomplete="off"><button class="btn pri" type="submit">Senden</button></form><p class="small muted" id="supNote"></p>`;
  const sb = await O.client(), log = box.querySelector('#supLog'), note = box.querySelector('#supNote');
  const load = async () => {
    const [{ data, error }, st] = await Promise.all([sb.rpc('support_thread'), sb.rpc('support_status')]);
    if (!box.isConnected) return;
    if (error) { log.innerHTML = `<p class="small muted">${esc(missing(error))}</p>`; return; }
    log.innerHTML = data.length ? data.reverse().map(m => msgHtml(m, true)).join('') : '<div class="empty"><div class="emi">🛠️</div><b>Noch keine Nachrichten</b><span>Die Antwort der Admins erscheint hier.</span></div>';
    log.scrollTop = log.scrollHeight;
    const s = st.data || {}; const form = box.querySelector('#supForm');
    form.querySelectorAll('input,button').forEach(x => x.disabled = !!s.muted);
    note.textContent = s.muted ? '🔇 Du kannst den Admins gerade keine Nachrichten schicken' + (s.muted_until ? ' (bis ' + when(s.muted_until) + ')' : '') + '.' : '';
    bus.emit('inbox');
  };
  box.querySelector('#supForm').onsubmit = async e => {
    e.preventDefault(); const inp = box.querySelector('#supTxt'), body = inp.value.trim(); if (!body) return;
    const { error } = await sb.rpc('support_send', { p_body: body });
    if (error) return toast(missing(error).replace(/^Chat-Filter: /, '🛡️ '), 4000);
    inp.value = ''; toast('Gesendet – die Admins melden sich', 1800); load();
    const me = O.online.user?.id; ping('support:admins', { new: 1, name: O.online.profile?.display_name || '' }); if (me) push(me, 'support'); // Admins sofort benachrichtigen (offene Konsole und Handy)
  };
  wireMic(box); await load();
  const me = O.online.user?.id; if (me) listen('support:' + me, load, box);
  const iv = setInterval(() => box.isConnected ? (document.hidden || load()) : clearInterval(iv), 20e3);
}

// Bereich in der Admin-Konsole
export async function adminSection(box) {
  box.innerHTML = `<div class="row between"><h2>💬 Nachrichten an die Admins <span class="badge" id="supCnt" hidden></span></h2><button class="btn sm ghost" data-reload>↻</button></div>
    <div class="supadm"><div class="suplist" id="supList"><div class="pageload"><div class="spinner"></div></div></div><div class="supthread" id="supThread"><p class="small muted">Links eine Unterhaltung wählen.</p></div></div>`;
  const sb = await O.client(); let cur = null, rows = [];
  const list = box.querySelector('#supList'), th = box.querySelector('#supThread');
  const drawList = async () => {
    const { data, error } = await sb.rpc('support_threads');
    if (!box.isConnected) return;
    if (error) { list.innerHTML = `<p class="small muted">${esc(missing(error))}</p>`; return; }
    rows = data; const un = data.reduce((a, r) => a + (+r.unread || 0), 0), c = box.querySelector('#supCnt'); c.hidden = !un; c.textContent = un;
    list.innerHTML = data.length ? data.map(r => `<button class="cprow ${+r.unread ? 'new' : ''} ${r.user_id === cur ? 'on' : ''}" data-u="${esc(r.user_id)}">${avatarSvg(r.avatar || {}, 32)}<span class="cpt"><span class="row between"><b>${r.muted ? '🔇 ' : ''}${esc(r.display_name)}</b><small class="muted">${when(r.last_at)}</small></span><small class="muted cpprev" data-noi18n>${r.last_from_admin ? '↩︎ ' : ''}${esc(r.last_body.length > 60 ? r.last_body.slice(0, 60) + ' …' : r.last_body)}</small></span>${+r.unread ? `<b class="cpbadge">${+r.unread}</b>` : ''}</button>`).join('')
      : '<p class="small muted">Noch keine Nachrichten.</p>';
  };
  // Nur die Nachrichten der offenen Unterhaltung neu zeichnen, wenn sich etwas geändert hat (Eingabe und Scrollstand bleiben)
  let tkey = null;
  const drawThread = async u => {
    const log = th.querySelector('#supTLog'); if (!log || cur !== u) return false;
    const { data, error } = await sb.rpc('support_thread', { p_user: u });
    if (!box.isConnected || cur !== u) return false;
    if (error) { log.innerHTML = `<p class="small muted">${esc(missing(error))}</p>`; return false; }
    const key = data.map(m => m.id ?? m.created_at).join(); if (key === tkey) return false; tkey = key;
    const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 60 || !log.querySelector('.msg');
    log.innerHTML = data.reverse().map(m => msgHtml(m, false)).join('') || '<p class="small muted">Noch keine Nachrichten.</p>';
    if (atBottom) log.scrollTop = log.scrollHeight; return true;
  };
  const open = async u => {
    cur = u; const r = rows.find(x => x.user_id === u) || {};
    th.innerHTML = `<div class="row between"><b>${esc(r.display_name || '')}</b><span class="row">${r.muted ? `<span class="small muted">🔇 stumm${r.muted_until ? ' bis ' + when(r.muted_until) : ' (dauerhaft)'}</span><button class="btn xs" data-unmute>Stumm aufheben</button>` : '<button class="btn xs ghost" data-mute="7">🔇 7 Tage stumm</button><button class="btn xs ghost danger" data-mute="0">🔇 Dauerhaft stumm</button>'}</span></div>
      <div class="chat suplog" id="supTLog"><div class="pageload"><div class="spinner"></div></div></div>
      <form class="chatin" id="supRe">${micBtn()}<input class="inp" maxlength="1000" placeholder="Antwort …" autocomplete="off"><button class="btn pri" type="submit">Antworten</button></form>`;
    tkey = null; await drawThread(u); wireMic(th);
    th.querySelector('#supRe').onsubmit = async e => { e.preventDefault(); const inp = th.querySelector('#supRe input'), body = inp.value.trim(); if (!body) return; const { error: er } = await sb.rpc('support_reply', { p_user: u, p_body: body }); if (er) return toast(missing(er)); inp.value = ''; ping('support:' + u); ping('support:admins'); push(u, 'supportreply'); await drawList(); open(u); };
    await drawList(); bus.emit('inbox');
  };
  box.addEventListener('click', async e => {
    if (e.target.closest('[data-reload]')) { await drawList(); if (cur) open(cur); return; }
    const row = e.target.closest('[data-u]'); if (row) return open(row.dataset.u);
    const m = e.target.closest('[data-mute]'); if (m && cur) { const d = +m.dataset.mute; const { error } = await sb.rpc('support_mute', { p_user: cur, p_on: true, p_days: d || null }); if (error) return toast(missing(error)); toast(d ? 'Für 7 Tage stummgeschaltet' : 'Dauerhaft stummgeschaltet'); await drawList(); return open(cur); }
    if (e.target.closest('[data-unmute]') && cur) { const { error } = await sb.rpc('support_mute', { p_user: cur, p_on: false }); if (error) return toast(missing(error)); toast('Stummschaltung aufgehoben'); await drawList(); return open(cur); }
  });
  await drawList();
  // Eine gemeinsame Verbindung für „support:admins“ (adminWatch); ein zweites Abo desselben Kanals würde das erste verdrängen
  const refresh = async () => { if (!box.isConnected) return; if (cur && await drawThread(cur)) bus.emit('inbox'); await drawList(); };
  const offA = bus.on('supportadm', () => box.isConnected ? refresh() : offA()), offB = bus.on('supportsignal', () => box.isConnected ? refresh() : offB());
  adminWatch().catch(() => { });
  // Ersatz, falls das Live-Signal nicht ankommt: offene Unterhaltung alle 4 s, Liste alle 8 s prüfen
  let n = 0; const iv = setInterval(() => { if (!box.isConnected) return clearInterval(iv); if (document.hidden) return; n++; if (cur) drawThread(cur).then(ch => ch && (bus.emit('inbox'), drawList())); if (n % 2 === 0) drawList(); }, 4e3);
}
// Zähler für die Glocke/den Posteingang: ungelesene Admin-Antworten bzw. (als Admin) ungelesene Nutzernachrichten
// Admins: auf jeder Seite sofort ein Hinweis bei neuen Nachrichten an die Admins (die Konsole hört selbst mit)
let admCh = null, admUid = null, admState = '';
async function adminWatch() {
  // neu verbinden bei Kontowechsel, nach der 2FA-Bestätigung (Live-Dienst prüft aal2) oder nach einem Verbindungsfehler
  const me = O.loggedIn() && O.isAdmin() ? O.online.user?.id + '|' + (O.online.aal?.currentLevel || '') : null; if (me === admUid && !/ERROR|TIMED_OUT|CLOSED/.test(admState)) return;
  const sb = await O.client(); if (admCh) { sb.removeChannel(admCh); admCh = null; } admUid = me; if (!me) return;
  await O.realtimeAuth?.().catch(() => { });
  admCh = sb.channel('support:admins', { config: { private: true } });
  admCh.on('broadcast', { event: 'sig' }, ({ payload }) => { bus.emit('inbox'); bus.emit('supportadm', payload || {}); if (!payload?.new || document.querySelector('#supAdm')) return;
    import('./notilog.js').then(N => N.addNote({ icon: '🛠️', title: 'Neue Nachricht an die Admins' + (payload.name ? ' von ' + payload.name : ''), act: { t: 'href', href: '#/admin' } })).catch(() => { });
    window.__admToast = Date.now(); toast(`🛠️ Neue Nachricht an die Admins${payload.name ? ' von ' + payload.name : ''} – in der Admin-Konsole lesen`, 6000); }).subscribe(st => { admState = st; if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') console.warn('support:admins', st); });
}
export function watchAdmins() { bus.on('online', () => adminWatch().catch(() => { })); bus.on('profile', () => adminWatch().catch(() => { })); adminWatch().catch(() => { }); }
let lastUn = null;
export async function supportUnread() { try { const { data } = await (await O.client()).rpc('support_status'); const n = +(data?.unread || 0); if (lastUn != null && n > lastUn) bus.emit('supportadm', {}); lastUn = n; return n; } catch (e) { return 0; } }
