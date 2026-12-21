// Handy und Tablet: (1) Bildschirmtastatur verdeckt keine Eingabefelder in Fenstern (Chat), (2) Ziehen nach unten lädt neu,
// auch in der installierten App und im Vollbild (dort fehlt das Neuladen des Browsers), (3) installierte App dauerhaft im Vollbild.
import { profile } from './state.js';
import { isPWA, appFullscreen, toggleFullscreen } from './util.js';

const root = document.documentElement, touch = matchMedia('(pointer: coarse)').matches;
const fsNow = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

// (1) Tastatur: nur wenn wirklich eine Bildschirmtastatur aufgeht (nicht bei externer Tastatur) und erst, wenn ein Feld
// in einem Fenster (Chat) angetippt ist. Erkennung: VirtualKeyboard-API (Chrome, auch im Vollbild) oder kleinere sichtbare Höhe.
const vv = window.visualViewport, VK = navigator.virtualKeyboard;
if (VK) try { VK.overlaysContent = true; } catch (e) { } // Tastatur legt sich über die Seite, ihre Höhe kommt über geometrychange
const field = t => t?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),textarea,[contenteditable]');
const kbH = () => { if (VK) { const r = VK.boundingRect; return r && r.height > 60 ? r.height : 0; } if (!vv) return 0; const d = innerHeight - vv.height - vv.offsetTop; return d > 120 ? d : 0; };
function kbUpdate() {
  const a = document.activeElement, h = kbH(), on = touch && h > 0 && field(a) && !!a.closest('.modal');
  root.style.setProperty('--kb', h + 'px');
  root.style.setProperty('--vvh', Math.round((VK ? innerHeight - h : vv ? vv.height : innerHeight)) + 'px');
  // Felder außerhalb von Fenstern (Anmelden, Einstellungen): Seite unten um die Tastaturhöhe verlängern und das Feld sichtbar scrollen
  const pg = touch && h > 0 && field(a) && !on; if (pg !== root.classList.contains('kbpage')) { root.classList.toggle('kbpage', pg); if (pg) setTimeout(() => a.scrollIntoView({ block: 'center' }), 60); }
  if (on === root.classList.contains('kbopen')) return;
  root.classList.toggle('kbopen', on);
  if (on) setTimeout(() => { a.scrollIntoView({ block: 'nearest' }); const log = a.closest('.frdlg')?.querySelector('.chat'); if (log) log.scrollTop = log.scrollHeight; }, 60);
}
VK?.addEventListener('geometrychange', kbUpdate); vv?.addEventListener('resize', kbUpdate); addEventListener('resize', kbUpdate);
document.addEventListener('focusin', () => setTimeout(kbUpdate, 350));
document.addEventListener('focusout', () => setTimeout(kbUpdate, 80));
kbUpdate();

// (2) Ziehen zum Neuladen: nur außerhalb der Fahrt, ganz oben auf der Seite, ohne offenes Fenster
const needPtr = () => touch && (isPWA() || fsNow());
let y0 = null, dy = 0, ind = null;
const blocked = t => document.body.dataset.page === 'ride' || root.classList.contains('ridelock') || document.querySelector('.modal.on, .moresheet:not([hidden]), .usermenu:not([hidden])') || t.closest('input,textarea,select,canvas,.nbtrack,[data-noptr]') || (() => { for (let n = t; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight && n.scrollTop > 0) return true; } return false; })();
addEventListener('touchstart', e => { y0 = null; if (!needPtr() || e.touches.length !== 1 || scrollY > 0 || blocked(e.target)) return; y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
addEventListener('touchmove', e => {
  if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy <= 0 || scrollY > 0) { if (ind) ind.style.opacity = 0; return; }
  if (!ind) { ind = document.createElement('div'); ind.className = 'ptr'; ind.innerHTML = '<span>↻</span>'; document.body.appendChild(ind); }
  const p = Math.min(1, dy / 110); ind.style.opacity = p; ind.style.transform = `translate(-50%, ${Math.min(dy, 130) * .6}px) rotate(${p * 300}deg)`; ind.classList.toggle('go', p >= 1);
}, { passive: true });
addEventListener('touchend', () => { if (y0 == null) return; y0 = null; if (dy >= 110 && scrollY <= 0) { ind?.classList.add('spin'); location.reload(); return; } if (ind) { ind.style.opacity = 0; } });
if (needPtr() || isPWA()) root.classList.add('noptr'); // eingebautes Neuladen des Browsers abschalten, sonst doppelt

// (3) Installierte App dauerhaft im Vollbild – nur auf Wunsch: Vollbild über die Browser-Schnittstelle zeigt bei jedem Start
// den nicht abschaltbaren Hinweis „Zum Beenden … wischen“. Ohne Hinweis geht es nur, wenn das System die App selbst im
// Vollbild öffnet (Manifest „fullscreen“, nach Neuinstallation); dann passiert hier nichts.
let asked = false;
const wantFs = () => profile.fsAlways === true && isPWA() && touch && !appFullscreen() && !fsNow() && !asked;
document.addEventListener('pointerup', () => { if (!wantFs()) return; asked = true; toggleFullscreen(); }, true);
export const fsHandled = () => profile.fsAlways === true && isPWA() && touch;
