// Admin-Konsole: Verdachtsfälle (auffällige Konten). Liste der offenen und beobachteten Fälle, Details mit allen Hinweisen
// und Kennzahlen, Entscheidungen. Die Datenbank prüft selbst, dass nur Admins mit 2FA das sehen und entscheiden dürfen.
import { esc, toast, dialog, fmtDate } from './util.js';
import * as O from './online/client.js';

const KIND = {
  report: '⚑ Meldung', sid_takeover: '🔑 Versuch, fremde Live-Sitzung zu übernehmen', chat_flood: '💬 Sehr viele Chat-Nachrichten', chat_mass: '📢 Nachrichten an sehr viele Empfänger',
  chat_badword: '🤬 Schimpfwort im Chat', friend_spam: '👥 Sehr viele Freundschaftsanfragen', call_flood: '📞 Sehr viele Anrufe', search_scrape: '🔎 Auffällig viele Suchen',
  support_spam: '🛠️ Sehr viele Support-Nachrichten', invite_spam: '✉️ Sehr viele E-Mail-Einladungen', name_churn: '🏷️ Häufige Namenswechsel', name_change: '🏷️ Namenswechsel',
  name_offensive: '🚫 Anstößiger Name', forgery: '🕵️ Gefälschte Live-Nachricht gesehen', forgery_wave: '🕵️ Mehrere Fälschungsmeldungen',
};
const REASON = { insult: 'Beleidigung/Belästigung', name: 'Anstößiger Name', impersonation: 'Gibt sich als jemand aus', spam: 'Spam', cheating: 'Schummeln', other: 'Sonstiges' };
const STATUS = { open: ['Offen', 'bad'], watch: ['Beobachtet', 'trial'], dismissed: ['Verworfen', ''], banned: ['Gesperrt', 'bad'], resolved: ['Erledigt', 'ok'] };
const ACTIONS = [
  ['dismiss', '✓ Verwerfen', 'Kein Missbrauch. Hinweise zählen ab jetzt neu.'],
  ['watch', '👁 Beobachten', 'Fall bleibt sichtbar und meldet sich bei neuen Hinweisen wieder.'],
  ['rename', '🏷️ Namen zurücksetzen', 'Name wird zu „Fahrer …“. Der Fall bleibt offen.'],
  ['warn', '✉️ Verwarnen', 'Nachricht erscheint im Support-Chat des Kontos.'],
  ['ban', '⛔ Sperren', 'Kein Online-Zugang mehr, Live-Schlüssel und Push-Geräte werden entfernt.'],
  ['unban', '↩ Entsperren', 'Konto wieder als Nutzer freigeben.'],
  ['resolve', '✔ Erledigt', 'Fall abschließen (z. B. nach Verwarnung).'],
];
const detailTxt = (k, d = {}) => {
  if (k === 'report') return `${REASON[d.reason] || d.reason || ''}${d.where ? ' · in ' + d.where : ''}${d.text ? ` · „${d.text}“` : ''}`;
  if (k === 'name_change') return `${d.from || ''} → ${d.to || ''}`;
  if (k === 'name_offensive') return d.name || '';
  if (k === 'forgery') return `vorgetäuschte Sitzung ${d.sid || ''}${d.where ? ' · ' + d.where : ''}`;
  if (d.n != null) return `${d.n}× in ${d.in || ''}`;
  if (d.recipients != null) return `${d.recipients} Empfänger in ${d.in || ''}`;
  if (d.reporters != null) return `${d.reporters} Melder in ${d.in || ''}`;
  return '';
};

export async function abuseSection(box) {
  if (!box) return;
  const sb = await O.client();
  let all = false;
  const draw = async () => {
    const { data, error } = await sb.rpc('admin_abuse_list', { p_all: all });
    if (error) { box.innerHTML = `<h2>🚨 Verdachtsfälle</h2><p class="small muted">${/function|schema cache/i.test(error.message) ? 'Noch nicht eingerichtet: Datenbankschema aktualisieren.' : esc(error.message)}</p>`; return; }
    const open = data.filter(c => c.status === 'open').length;
    document.body.dataset.abuse = open || '';
    box.innerHTML = `<div class="row between"><h2>🚨 Verdachtsfälle ${open ? `<span class="stbadge bad">${open} offen</span>` : ''}</h2>
      <label class="switch sm"><input type="checkbox" id="abAll" ${all ? 'checked' : ''}><span></span> auch abgeschlossene</label></div>
      <p class="small muted">Der Server sammelt Hinweise je Konto (Meldungen anderer, Übernahmeversuche, Fluten, Schimpfwörter …). Ab einer Schwelle entsteht ein Fall, und die Admins werden benachrichtigt. Hier entscheidest du, was passiert.</p>
      ${data.length ? `<div class="ablist">${data.map(c => { const [st, cl] = STATUS[c.status] || [c.status, '']; return `<details class="abcase" data-id="${c.id}">
        <summary><span class="abname"><b>${esc(c.name)}</b>${c.role === 'banned' ? ' <span class="stbadge bad">gesperrt</span>' : ''}</span>
          <span class="abkinds small muted">${Object.entries(c.kinds || {}).map(([k, n]) => `${esc((KIND[k] || k).split(' ')[0])} ${n}`).join(' · ')}</span>
          <span class="row"><span class="stbadge ${cl}">${st}</span><span class="small muted">${fmtDate(c.last_at)}</span></span></summary>
        <div class="abdetail small muted">Wird geladen …</div></details>`; }).join('')}</div>` : '<p class="muted">Keine offenen Fälle. 👍</p>'}`;
    box.querySelector('#abAll').onchange = e => { all = e.target.checked; draw(); };
    box.querySelectorAll('.abcase').forEach(d => d.addEventListener('toggle', () => { if (d.open && !d.dataset.loaded) { d.dataset.loaded = 1; detail(d); } }));
  };
  const detail = async d => {
    const id = +d.dataset.id, out = d.querySelector('.abdetail');
    const { data, error } = await sb.rpc('admin_abuse_detail', { p_case: id }); if (error) { out.textContent = error.message; return; }
    const c = data.case, p = data.profile, s = data.stats;
    out.classList.remove('muted');
    out.innerHTML = `${p ? `<div class="abgrid"><div><b>Konto</b><br>${esc(p.name)} · Level ${p.level}<br>seit ${fmtDate(p.created_at)} · zuletzt ${p.last_seen ? fmtDate(p.last_seen) : '–'}<br>${p.role === 'banned' ? '⛔ gesperrt' : p.approved ? 'freigeschaltet' : 'Testphase'}${p.public ? '' : ' · privat'}</div>
      <div><b>Aktivität</b><br>Chat 24 h: ${s.chat24} Nachr. an ${s.chatRecipients24} Personen<br>Freundschaftsanfragen 7 T.: ${s.friendReq7} · blockiert von ${s.blockedBy}<br>Anrufe 7 T.: ${s.calls7} · Fahrten: ${s.rides}<br>Gemeldet von ${s.reporters} Person(en)</div></div>`
      : '<p>Diesem Fall ist kein Konto zugeordnet: Jemand hat Live-Nachrichten mit falscher Signatur verschickt (fremden Namen vorgetäuscht). Die App hat sie verworfen; mehrere Nutzer haben das gemeldet. Den Absender kann der Server nicht erkennen. Häufen sich solche Fälle, lohnt ein Blick auf neue oder auffällige Konten.</p>'}
      <p><b>Hinweise</b> <span class="muted">(Punkte zählen 7 Tage, Schwelle 6; aktuell ${c.score})</span></p>
      <div class="scroll"><table class="tbl"><tr><th>Wann</th><th>Was</th><th>Details</th><th class="n">Punkte</th></tr>${(data.events || []).map(e => `<tr><td>${fmtDate(e.at)}</td><td>${esc(KIND[e.kind] || e.kind)}</td><td>${esc(detailTxt(e.kind, e.detail))}${e.reporter ? ` <span class="muted">(von ${esc(e.reporter)})</span>` : ''}</td><td class="n">${e.weight}</td></tr>`).join('')}</table></div>
      ${c.decision ? `<p class="muted">Bisher: ${esc(c.decision)}${c.note ? ` · Notiz: ${esc(c.note)}` : ''}</p>` : ''}
      <label class="f">Notiz <span class="muted">(nur für Admins)</span><input class="inp" data-note maxlength="300" value="${esc(c.note || '')}"></label>
      <div class="row wrap abact">${ACTIONS.filter(([a]) => p || ['dismiss', 'watch', 'resolve'].includes(a)).filter(([a]) => a !== 'unban' || p?.role === 'banned').filter(([a]) => a !== 'ban' || p?.role !== 'banned')
        .map(([a, l, t]) => `<button class="btn sm ${a === 'ban' ? 'danger' : a === 'dismiss' ? '' : 'ghost'}" data-act="${a}" title="${esc(t)}">${l}</button>`).join('')}</div>`;
    out.onclick = async e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const act = b.dataset.act, note = out.querySelector('[data-note]').value.trim(); let msg = '';
      if (act === 'warn') {
        const dp = dialog({ title: 'Verwarnung senden', html: `<p class="small muted">Die Nachricht erscheint im Support-Chat von ${esc(p?.name || '')}.</p><textarea class="inp" id="abMsg" rows="4" maxlength="1000">Hallo, uns sind Meldungen zu deinem Verhalten in IndooRado erreicht. Bitte halte dich an einen freundlichen Umgang – sonst müssen wir dein Konto sperren.</textarea>`, buttons: [{ label: 'Abbrechen', value: null }, { label: 'Senden', value: 'ok', cls: 'pri' }] });
        const ta = document.querySelector('#abMsg'); msg = ta?.value || ''; if (ta) { ta.oninput = () => { msg = ta.value; }; ta.focus(); } // Fenster wird beim Schließen entfernt: Text vorher merken
        if ((await dp) !== 'ok') return;
      }
      if (act === 'ban' && (await dialog({ title: `${p?.name} sperren?`, html: '<p class="muted">Das Konto verliert sofort den Online-Zugang (Lobby, Live, Chat, Abgleich). Lokale Daten auf dessen Geräten bleiben. Entsperren ist jederzeit möglich.</p>', buttons: [{ label: 'Abbrechen', value: null }, { label: 'Sperren', value: 'ok', cls: 'danger' }] })) !== 'ok') return;
      b.disabled = true;
      const { error } = await sb.rpc('admin_abuse_decide', { p_case: c.id, p_action: act, p_note: note, p_message: msg });
      if (error) { b.disabled = false; return toast(error.message, 5000); }
      toast({ dismiss: 'Fall verworfen', watch: 'Wird beobachtet', rename: 'Name zurückgesetzt', warn: 'Verwarnung gesendet', ban: 'Konto gesperrt', unban: 'Konto entsperrt', resolve: 'Fall erledigt' }[act]);
      draw();
    };
  };
  await draw();
  return draw;
}
