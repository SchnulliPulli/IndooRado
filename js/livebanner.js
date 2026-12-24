// Eigene Fahrt läuft auf einem anderen Gerät: sofort ein Hinweis mit Knopf zur Fernbedienung. Kommt über den Echtzeitkanal des
// Kontos (offene App, ohne Umweg über den Push-Dienst); bei geschlossener App übernimmt die Push-Meldung.
import { bus, esc } from './util.js';
import { profile } from './state.js';

let seen = '', last = 0, box = null;
const page = () => document.body.dataset.page, TABKEY = () => { try { return sessionStorage.getItem('vvTab') || ''; } catch (e) { return ''; } };
const close = () => { box?.remove(); box = null; };
function open(L) {
  close(); const c = box = document.createElement('div'); c.className = 'invcard msgpop livepop'; c.setAttribute('role', 'status');
  c.innerHTML = `<button class="mpx" data-x aria-label="Schließen">✕</button><div class="mpt"><b>🚴 Deine Fahrt läuft</b><div class="small mpbody" data-noi18n>${esc([L.route, L.devName].filter(Boolean).join(' · '))}</div></div>
    <div class="row end"><button class="btn sm pri" data-go>🎮 Fernbedienung öffnen</button></div>`;
  document.body.appendChild(c); setTimeout(() => { if (box === c) close(); }, 45e3);
  c.onclick = e => { if (e.target.closest('[data-x]')) return close(); if (!e.target.closest('[data-go]')) return; close(); try { sessionStorage.setItem('vvLvTab', 'remote'); } catch (x) { } location.hash = '#/companion'; };
}
// L = Live-Stand (Echtzeitkanal) oder { route } aus einer Push-Meldung
export function liveHint(L) {
  if (!L) return; if (L.state === 'ended') { seen = ''; return close(); }
  if (L.tab && L.tab === TABKEY()) return;
  const now = Date.now(); if (now - last > 180e3) seen = ''; last = now; // lange nichts gehört: neue Fahrt
  if (['ride', 'companion', 'live'].includes(page())) { seen = 'x'; return close(); }
  if (seen || document.hidden || profile.notif?.live === false || (L.state === 'ready' && L.since && now - L.since > 600e3)) return; // nur offen gelassen
  seen = 'x'; open(L);
}
bus.on('liveRt', liveHint);
