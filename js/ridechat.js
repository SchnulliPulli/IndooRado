// Chat während der Fahrt: Auswahl der Freunde (neueste Unterhaltung oben, ungelesene markiert) als kleines Fenster über
// der Fahrt. Ein Tipp öffnet den Chat mit diesem Freund im selben kompakten Fenster (siehe friends.js, .ridechat).
import { esc, toast, bus } from './util.js';
import { avatarSvg } from './components.js';
import * as O from './online/client.js';

const ago = t => { const s = (Date.now() - new Date(t)) / 1000; return s < 60 ? 'gerade' : s < 3600 ? Math.floor(s / 60) + ' min' : s < 86400 ? Math.floor(s / 3600) + ' h' : Math.floor(s / 86400) + ' T'; };

export async function openChatPicker() {
  if (!O.configured?.() || !O.loggedIn()) { toast('Zum Chatten mit deinem IndooRado-Konto anmelden (Online › Konto)', 3500); return; }
  const ex = document.querySelector('.chatpick'); if (ex) { ex.closest('.modal')?.remove(); return; } // zweites Antippen schließt
  document.querySelector('.frdlg')?.closest('.modal')?.remove();
  const w = document.createElement('div'); w.className = 'modal on ridechat';
  w.innerHTML = `<div class="card dlg frdlg chatpick" role="dialog" aria-label="Chats"><div class="row between"><h2 style="margin:0">💬 Chats</h2><button class="btn sm ghost" data-x aria-label="Schließen">✕</button></div>
    <div class="cplist"><div class="pageload"><div class="spinner"></div></div></div></div>`;
  document.body.appendChild(w);
  const close = () => { w.remove(); document.removeEventListener('keydown', k, true); };
  const k = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }; document.addEventListener('keydown', k, true);
  const list = w.querySelector('.cplist');
  try {
    const sb = await O.client(), me = O.online.user?.id;
    const [fl, ms] = await Promise.all([sb.rpc('friend_list'), sb.from('chat_messages').select('sender,recipient,body,created_at').order('created_at', { ascending: false }).limit(150)]);
    if (fl.error) throw fl.error;
    const fr = (fl.data || []).filter(f => f.status === 'accepted'), last = new Map();
    for (const m of ms.data || []) { const o = m.sender === me ? m.recipient : m.sender; if (!last.has(o)) last.set(o, m); }
    const online = new Set([...(window.__presence?.list?.() || [])].map(p => p.id || p.uid));
    fr.sort((a, b) => (+b.unread || 0) - (+a.unread || 0) || (+new Date(last.get(b.id)?.created_at || 0)) - (+new Date(last.get(a.id)?.created_at || 0)) || a.display_name.localeCompare(b.display_name));
    if (!w.isConnected) return;
    list.innerHTML = fr.length ? fr.map(f => { const m = last.get(f.id), call = m && /^\[\[call:/.test(m.body), prev = m ? (m.sender === me ? 'Du: ' : '') + (call ? '📹 Anruf' : m.body) : 'Noch keine Nachrichten';
      return `<button class="cprow ${+f.unread ? 'new' : ''}" data-open="${esc(f.id)}">${avatarSvg(f.avatar || {}, 34)}<span class="cpt"><span class="row between"><b>${online.has(f.id) ? '<i class="cpon" title="online"></i>' : ''}${esc(f.display_name)}</b>${m ? `<small class="muted">${ago(m.created_at)}</small>` : ''}</span><small class="muted cpprev" data-noi18n>${esc(prev.length > 60 ? prev.slice(0, 60) + ' …' : prev)}</small></span>${+f.unread ? `<b class="cpbadge">${+f.unread}</b>` : ''}</button>`; }).join('')
      : '<div class="empty"><div class="emi">👥</div><b>Noch keine Freunde</b><span>Freunde hinzufügen unter Online › Freunde.</span></div>';
  } catch (e) { list.innerHTML = `<p class="small muted">Chats konnten nicht geladen werden: ${esc(e.message || '')}</p>`; }
  w.addEventListener('click', async e => {
    if (e.target.closest('[data-x]')) return close();
    const r = e.target.closest('[data-open]'); if (!r) return;
    close(); (await import('./pages/friends.js')).openChatWith(r.dataset.open);
  });
  bus.emit('inbox');
}
