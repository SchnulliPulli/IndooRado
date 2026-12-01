// Konto melden (Lobby, Live-Fahrt, Freunde/Chat, Einladung). Die Meldung geht an die Admins (Verdachtsfälle in der
// Admin-Konsole); das gemeldete Konto erfährt nichts davon. Je Konto einmal am Tag, höchstens 10 Meldungen am Tag.
import { esc, toast } from './util.js';

const REASONS = [['insult', 'Beleidigung oder Belästigung'], ['name', 'Anstößiger Name'], ['impersonation', 'Gibt sich als jemand anderes aus'], ['spam', 'Spam oder Werbung'], ['cheating', 'Schummeln (unrealistische Werte)'], ['other', 'Etwas anderes']];

export function reportUser(uid, name, where = '') {
  if (!uid) return toast('Dieses Konto ist nicht bestätigt und kann nicht gemeldet werden');
  const w = document.createElement('div'); w.className = 'modal on';
  w.innerHTML = `<form class="card dlg form" style="max-width:440px">
    <h2>⚑ ${esc(name || 'Konto')} melden</h2>
    <p class="small muted">Die Admins sehen deine Meldung und entscheiden, was passiert. ${esc(name || 'Das Konto')} erfährt nicht, wer gemeldet hat.</p>
    <div class="replist">${REASONS.map(([k, l], i) => `<label class="radio"><input type="radio" name="r" value="${k}" ${i ? '' : 'checked'}> ${l}</label>`).join('')}</div>
    <label class="f">Was ist passiert? <span class="muted small">(freiwillig)</span><textarea class="inp" name="t" rows="3" maxlength="300" placeholder="z. B. beleidigende Nachricht im Chat"></textarea></label>
    <div class="row end"><button type="button" class="btn ghost" data-x>Abbrechen</button><button class="btn pri danger" type="submit">Melden</button></div>
  </form>`;
  document.body.appendChild(w);
  const f = w.querySelector('form'), close = () => w.remove();
  w.querySelector('[data-x]').onclick = close; w.onclick = e => { if (e.target === w) close(); };
  f.onsubmit = async e => {
    e.preventDefault(); const b = f.querySelector('[type=submit]'); b.disabled = true;
    try {
      const O = await import('./online/client.js'), sb = await O.client();
      const { data, error } = await sb.rpc('abuse_report', { p_user: uid, p_reason: f.r.value, p_where: where, p_text: f.t.value.trim() });
      if (error) throw error;
      close();
      toast(data === 'already' ? 'Du hast dieses Konto heute schon gemeldet' : data === 'limit' ? 'Heute sind keine weiteren Meldungen möglich' : '✓ Danke, die Admins schauen sich das an', 4000);
      if (data === 'ok') relaySoon();
    } catch (err) { b.disabled = false; toast(/function|schema cache/i.test(err.message || '') ? 'Melden ist noch nicht eingerichtet (Datenbankschema aktualisieren)' : err.message, 5000); }
  };
}

// Offene, noch nicht gemeldete Verdachtsfälle per Push an die Admins weiterreichen (die Datenbank kann selbst keinen Push senden).
// Läuft beim Start, alle 10 Minuten und direkt nach einer Meldung. Kostet nur dann einen Aufruf der Edge Function, wenn wirklich etwas offen ist.
let busy = false;
export async function relay() {
  if (busy) return; busy = true;
  try {
    const O = await import('./online/client.js'); if (!O.loggedIn() || !O.access().ok) return;
    const sb = await O.client(); const { data, error } = await sb.rpc('abuse_need_relay'); if (error || !data) return;
    await (await import('./push.js')).pushTo(O.online.user.id, 'abuse');
  } catch (e) { } finally { busy = false; }
}
const relaySoon = () => setTimeout(relay, 1500);

// Im Hintergrund (angemeldet, mit Zugang): Verdachtsfälle weiterreichen; Admins sehen offene Fälle als Hinweis.
let watchT = null, lastN = -1;
export function startWatch() {
  clearInterval(watchT);
  setTimeout(relay, 20e3);
  const tick = async () => {
    relay();
    try {
      const O = await import('./online/client.js'); if (!O.loggedIn() || !O.isAdmin() || O.online.aal?.currentLevel !== 'aal2') return;
      const { data: n, error } = await (await O.client()).rpc('admin_abuse_count'); if (error) return;
      document.body.dataset.abuse = n || '';
      if (n > 0 && n !== lastN) {
        const msg = n === 1 ? '🚨 1 offener Verdachtsfall' : `🚨 ${n} offene Verdachtsfälle`;
        if (n > lastN && !location.hash.startsWith('#/admin')) {
          const { toast } = await import('./util.js'); toast(msg + ' – in der Admin-Konsole prüfen', 6000);
          import('./notilog.js').then(N => N.addNote({ icon: '🚨', title: msg, body: 'Admin-Konsole › Verdachtsfälle', act: { t: 'href', href: '#/?pgo=abuse' } })).catch(() => { });
        }
      }
      lastN = n || 0;
    } catch (e) { }
  };
  setTimeout(tick, 4000); watchT = setInterval(tick, 10 * 60e3);
  // Admins etwas häufiger (3 min), damit neue Fälle zügig auffallen
  clearInterval(adminT); adminT = setInterval(async () => { try { const O = await import('./online/client.js'); if (O.isAdmin()) tick(); } catch (e) { } }, 3 * 60e3);
}
let adminT = null;
