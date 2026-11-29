// Handy und Tablet: (1) Bildschirmtastatur verdeckt keine Eingabefelder in Fenstern (Chat), (2) Ziehen nach unten lädt neu,
// auch in der installierten App und im Vollbild (dort fehlt das Neuladen des Browsers), (3) installierte App dauerhaft im Vollbild.
import { profile } from './state.js';
import { isPWA, appFullscreen, toggleFullscreen } from './util.js';

const root = document.documentElement, touch = matchMedia('(pointer: coarse)').matches;
const fsNow = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

// (1) Tastatur: sichtbare Höhe als --vvh. Meldet der Browser keine kleinere Höhe (Android im Vollbild), wird die Tastatur geschätzt.
const vv = window.visualViewport;
let est = false;
function setVvh() {
  const open = root.classList.contains('kbopen'), h = vv ? vv.height : innerHeight;
  const shrunk = h < innerHeight * .85 || (screen.height && h < screen.height * .7);
  if (open && !shrunk && est) root.style.setProperty('--vvh', Math.round(innerHeight * .55) + 'px');
  else root.style.setProperty('--vvh', Math.round(h) + 'px');
}
vv?.addEventListener('resize', setVvh); vv?.addEventListener('scroll', setVvh); addEventListener('resize', setVvh); setVvh();
const field = t => t?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),textarea,[contenteditable]');
document.addEventListener('focusin', e => {
  if (!touch || !field(e.target) || !e.target.closest('.modal')) return;
  root.classList.add('kbopen'); est = false; setVvh();
  setTimeout(() => { if (!root.classList.contains('kbopen')) return; const h = vv ? vv.height : innerHeight; est = !(h < innerHeight * .85); setVvh(); e.target.scrollIntoView({ block: 'nearest' }); const log = e.target.closest('.frdlg')?.querySelector('.chat'); if (log) log.scrollTop = log.scrollHeight; }, 450);
});
document.addEventListener('focusout', () => setTimeout(() => { if (!field(document.activeElement)) { root.classList.remove('kbopen'); est = false; setVvh(); } }, 80));

// (2) Ziehen zum Neuladen: nur außerhalb der Fahrt, ganz oben auf der Seite, ohne offenes Fenster
const needPtr = () => touch && (isPWA() || fsNow());
let y0 = null, dy = 0, ind = null;
const blocked = t => document.body.dataset.page === 'ride' || document.querySelector('.modal.on, .moresheet:not([hidden]), .usermenu:not([hidden])') || t.closest('input,textarea,select,canvas,.nbtrack,[data-noptr]') || (() => { for (let n = t; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight && n.scrollTop > 0) return true; } return false; })();
addEventListener('touchstart', e => { y0 = null; if (!needPtr() || e.touches.length !== 1 || scrollY > 0 || blocked(e.target)) return; y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
addEventListener('touchmove', e => {
  if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy <= 0 || scrollY > 0) { if (ind) ind.style.opacity = 0; return; }
  if (!ind) { ind = document.createElement('div'); ind.className = 'ptr'; ind.innerHTML = '<span>↻</span>'; document.body.appendChild(ind); }
  const p = Math.min(1, dy / 110); ind.style.opacity = p; ind.style.transform = `translate(-50%, ${Math.min(dy, 130) * .6}px) rotate(${p * 300}deg)`; ind.classList.toggle('go', p >= 1);
}, { passive: true });
addEventListener('touchend', () => { if (y0 == null) return; y0 = null; if (dy >= 110 && scrollY <= 0) { ind?.classList.add('spin'); location.reload(); return; } if (ind) { ind.style.opacity = 0; } });
if (needPtr() || isPWA()) root.classList.add('noptr'); // eingebautes Neuladen des Browsers abschalten, sonst doppelt

// (3) Installierte App dauerhaft im Vollbild: einmal pro Start beim ersten Antippen (der Browser verlangt eine Berührung
// und zeigt dabei einmal seinen Hinweis). Öffnet das System die App schon im Vollbild, passiert nichts.
let asked = false;
const wantFs = () => profile.fsAlways !== false && isPWA() && touch && !appFullscreen() && !fsNow() && !asked;
document.addEventListener('pointerup', () => { if (!wantFs()) return; asked = true; toggleFullscreen(); }, true);
export const fsHandled = () => profile.fsAlways !== false && isPWA() && touch;
