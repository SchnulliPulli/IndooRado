// Kontextmenü: Rechtsklick (Maus), langes Drücken (Touch) und Kontextmenü-Taste.
// Nur auf Elementen, wo es etwas zu tun gibt (Listenzeilen, Karten, Nachrichten). Überall sonst wird das
// Browser-Menü gesperrt; Eingabefelder und markierter Text behalten das normale Menü (Kopieren/Einfügen).
import { toast } from './util.js';

const TARGETS = '[data-ctx], .riderow, .compride, .wcard, .groutine, .glog, .gprog, .msg, .rcard';
const NATIVE = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], .selectable';
const HOLD = 520;
let menu = null, lastOpen = 0, swallowClick = 0;

const letters = s => (s.match(/\p{L}/gu) || []).length;
function labelOf(b) {
  const txt = b.textContent.replace(/\s+/g, ' ').trim(), aria = b.getAttribute('aria-label') || b.getAttribute('title') || '';
  if (letters(txt) >= 3) return txt.length > 40 && aria ? aria : txt;
  return aria ? `${txt && !letters(txt) ? txt + ' ' : ''}${aria}` : txt;
}

function itemsFor(el) {
  const out = [], seen = new Set(), add = (label, run, cls = '') => { if (!label || seen.has(label)) return; seen.add(label); out.push({ label, run, cls }); };
  if (typeof el._ctx === 'function') for (const it of el._ctx() || []) add(it.label, it.run, it.cls);
  const href = el.matches('a[href]') ? el.getAttribute('href') : null;
  if (href) {
    add('↗ Öffnen', () => { location.hash = href.replace(/^#/, ''); });
    if (matchMedia('(pointer:fine)').matches) add('🗗 In neuem Tab öffnen', () => window.open(href, '_blank', 'noopener'));
  } else if (el.matches('button, [data-log], [data-pinfo]')) add('↗ Öffnen', () => el.click());
  if (el.matches('.msg')) {
    const t = (el.querySelector('[data-noi18n]') || el.firstElementChild || el).textContent.trim();
    if (t) add('📋 Text kopieren', async () => { try { await navigator.clipboard.writeText(t); toast('Kopiert', 1200); } catch (e) { toast('Kopieren nicht möglich', 2000); } });
  }
  for (const b of el.querySelectorAll('button, a[href]')) {
    if (b.disabled || b.closest('[data-noctx]') || b === el) continue;
    const lbl = labelOf(b); if (!lbl) continue;
    add(lbl, () => b.click(), b.classList.contains('danger') || b.matches('.rdel, [data-del], [data-delride]') ? 'danger' : '');
  }
  return out;
}

function close() { menu?.remove(); menu = null; }
function open(el, x, y) {
  const items = itemsFor(el); if (!items.length) return false;
  close(); lastOpen = Date.now();
  menu = document.createElement('div'); menu.className = 'ctxm'; menu.setAttribute('role', 'menu');
  menu.innerHTML = items.map((it, i) => `<button role="menuitem" class="${it.cls}" data-i="${i}"></button>`).join('');
  menu.querySelectorAll('button').forEach((b, i) => { b.textContent = items[i].label; });
  document.body.append(menu);
  const r = menu.getBoundingClientRect(), W = innerWidth, H = innerHeight;
  menu.style.left = Math.max(8, Math.min(x, W - r.width - 8)) + 'px';
  menu.style.top = Math.max(8, y + r.height > H - 8 ? y - r.height : y) + 'px';
  el.classList.add('ctxon'); const un = () => el.classList.remove('ctxon');
  menu.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const it = items[+b.dataset.i]; close(); un(); it.run(); });
  menu._un = un; menu.querySelector('button')?.focus({ preventScroll: true });
  return true;
}
function dismiss() { menu?._un?.(); close(); }

export function initCtxMenu() {
  // Kontextmenü (Rechtsklick, Android-Langdruck, Tastatur)
  document.addEventListener('contextmenu', e => {
    const t = e.target;
    if (t.closest?.(NATIVE) || String(getSelection?.() || '').trim()) return; // Text/Eingaben: normales Menü
    e.preventDefault();
    if (Date.now() - lastOpen < 700) return; // schon per langem Drücken geöffnet
    const el = t.closest?.(TARGETS); if (!el || el.closest('.modal, .ctxm')) return;
    let x = e.clientX, y = e.clientY; if (!x && !y) { const r = el.getBoundingClientRect(); x = r.left + 16; y = r.top + r.height / 2; }
    if (open(el, x, y) && matchMedia('(pointer:coarse)').matches) { swallowClick = Date.now(); navigator.vibrate?.(12); }
  });
  // Langes Drücken auf Touch (iOS feuert kein contextmenu)
  let tm = null, sx = 0, sy = 0;
  const cancel = () => { clearTimeout(tm); tm = null; };
  document.addEventListener('pointerdown', e => {
    if (menu && !e.target.closest('.ctxm')) dismiss();
    if (e.pointerType !== 'touch') return;
    const el = e.target.closest?.(TARGETS); if (!el || e.target.closest(NATIVE) || el.closest('.modal')) return;
    sx = e.clientX; sy = e.clientY; cancel();
    tm = setTimeout(() => { tm = null; if (open(el, sx, sy)) { swallowClick = Date.now(); navigator.vibrate?.(12); } }, HOLD);
  }, true);
  document.addEventListener('pointermove', e => { if (tm && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); }, true);
  for (const ev of ['pointerup', 'pointercancel', 'scroll']) document.addEventListener(ev, cancel, true);
  // Nach dem Öffnen per langem Drücken den folgenden Klick (Link öffnen) verschlucken
  document.addEventListener('click', e => { if (swallowClick && Date.now() - swallowClick < 800 && !e.target.closest('.ctxm')) { e.preventDefault(); e.stopPropagation(); } swallowClick = 0; }, true);
  document.addEventListener('keydown', e => { if (menu && e.key === 'Escape') dismiss(); if (menu && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); const bs = [...menu.querySelectorAll('button')], i = bs.indexOf(document.activeElement); bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length]?.focus(); } });
  addEventListener('resize', dismiss); addEventListener('hashchange', dismiss);
  document.addEventListener('scroll', e => menu && !menu.contains(e.target) && Date.now() - lastOpen > 400 && dismiss(), true);
}
