// Gym-Begleiter: gemeinsame Bausteine der Oberfläche (Blatt von unten, Übungsbild, Übungsauswahl, Übungsdetails, Liniendiagramm)
import { esc, toast } from '../util.js';
import { t, lang } from '../i18n.js';
import { EX, EQUIP, REGIONS, RPARTS, HOME_DEFAULT, regionOf } from './data.js';
import { figure, patOf, PAT } from './fig.js';
import { G, save, ex, muscleName, history, bests, fmtKg, fmtSec, e1rm, isWork } from './core.js';

// Blatt von unten (am Handy) bzw. Dialog in der Mitte; Rückgabe: { el, close, done }
export function sheet(html, { cls = '', onClose } = {}) {
  const wrap = document.createElement('div'); wrap.className = 'gysheetwrap';
  wrap.innerHTML = `<div class="gysheet ${cls}" role="dialog" aria-modal="true"><button class="gysx" data-close aria-label="Schließen">✕</button>${html}</div>`;
  document.body.appendChild(wrap); requestAnimationFrame(() => wrap.classList.add('on'));
  let res; const done = new Promise(r => res = r);
  const close = v => { if (!wrap.isConnected) return; wrap.classList.remove('on'); setTimeout(() => wrap.remove(), 220); document.removeEventListener('keydown', key, true); onClose?.(v); res(v); };
  const key = e => { if (e.key === 'Escape' && [...document.querySelectorAll('.gysheetwrap')].at(-1) === wrap) { e.stopPropagation(); close(null); } };
  document.addEventListener('keydown', key, true);
  wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-close]')) close(null); });
  return { el: wrap.querySelector('.gysheet'), close, done };
}
export function ask(title, txt, ok = 'OK', danger = false) {
  const S = sheet(`<h2>${esc(title)}</h2><p class="muted">${esc(txt)}</p><div class="row end"><button class="btn" data-close>Abbrechen</button><button class="btn ${danger ? 'danger' : 'pri'}" data-ok>${esc(ok)}</button></div>`, { cls: 'small' });
  S.el.querySelector('[data-ok]').onclick = () => S.close(true);
  return S.done.then(v => v === true);
}
// Bild einer Übung: Reha-Abbildung, Figur oder Symbol; ▶ spielt die Bewegung direkt im kleinen Bild ab (gplay, siehe unten)
const fig = (e, o) => figure(patOf(e), { muscles: e.m, gear: (patOf(e) === e.pat && e.gear) || undefined, ...o });
export const canPlay = e => !!(e && patOf(e) && PAT[patOf(e)]);
const still = e => e.img ? `<img src="${e.img}" alt="" loading="lazy" decoding="async">` : e.pat ? fig(e, { still: true, frame: 1 }) : EQUIP[e.eq?.[0]]?.[1] || '🏋️';
export function thumb(e) {
  if (!e) return '<span class="gthumb"></span>';
  return `<span class="gthumb${e.img ? ' img' : e.pat ? '' : ' ico'}">${still(e)}${canPlay(e) ? `<i class="gplay" data-play="${esc(e.id)}" role="button" aria-label="Bewegung abspielen">▶</i>` : ''}</span>`;
}
// ▶ in Listen und Karten: nur dieses Bild bewegt sich, immer höchstens eines gleichzeitig. Der Tipp öffnet nicht die Übung.
function stopThumbs() { document.querySelectorAll('.gthumb.play').forEach(b => { const i = b.querySelector('.gplay'), e = EX[i?.dataset.play]; b.classList.remove('play'); b.querySelector('.gfig.mv')?.remove(); if (i) { i.textContent = '▶'; i.setAttribute('aria-label', 'Bewegung abspielen'); } if (e?.img) b.classList.add('img'); }); }
document.addEventListener('click', ev => {
  const i = ev.target.closest?.('.gplay'); if (!i) return;
  ev.stopPropagation(); ev.preventDefault();
  const b = i.closest('.gthumb'), on = b.classList.contains('play'), e = EX[i.dataset.play]; stopThumbs(); if (on || !e) return;
  b.classList.add('play'); b.classList.remove('img'); b.insertAdjacentHTML('afterbegin', fig(e, { cls: 'mv' })); i.textContent = '⏸'; i.setAttribute('aria-label', 'Anhalten');
}, true);
// Großer Abspieler in den Übungsdetails: Piktogramm und Bewegung nebeneinander, dazu Pause, Zeitlupe und Einzelbilder
export function playerHtml(e) {
  if (!canPlay(e)) return `<div class="gexhero"><span class="gthumb big ${e.img ? 'img' : 'ico'}">${still(e)}</span></div>`;
  const n = PAT[patOf(e)].k.length;
  return `<div class="gexhero gpl"><figure class="gplpic${e.img ? ' one' : ''}">${e.img ? `<img src="${e.img}" alt="">` : `<span>${fig(e, { still: true, frame: 0 })}<small>Anfang</small></span><span>${fig(e, { still: true, frame: n === 2 ? 1 : Math.floor(n / 2) })}<small>${n === 2 ? 'Ende' : 'Mitte'}</small></span>`}</figure>
    <figure class="gplmv"><div class="gplstage">${fig(e, { cls: 'big' })}</div><div class="gpctl"><button class="btn sm" data-pl="back" aria-label="Schritt zurück">⏮</button><button class="btn sm pri" data-pl="play" aria-label="Abspielen oder anhalten">⏸</button><button class="btn sm" data-pl="fwd" aria-label="Schritt vor">⏭</button><button class="btn sm" data-pl="slow" aria-pressed="false" aria-label="Zeitlupe">🐢</button></div></figure></div>`;
}
export function playerWire(root) {
  const box = root.querySelector('.gplmv'), svg = box?.querySelector('svg'); if (!svg?.setCurrentTime) return;
  const dur = parseFloat(svg.querySelector('animate')?.getAttribute('dur')) || 3, bt = k => box.querySelector(`[data-pl="${k}"]`);
  let on = !matchMedia('(prefers-reduced-motion:reduce)').matches, sp = 1, pos = 0, last = 0; svg.pauseAnimations();
  const show = () => svg.setCurrentTime(pos), lab = () => { bt('play').textContent = on ? '⏸' : '▶'; };
  const loop = now => { if (!svg.isConnected && last) return; if (on && last) { pos = (pos + Math.min(.1, (now - last) / 1000) * sp) % dur; show(); } last = now; requestAnimationFrame(loop); };
  lab(); requestAnimationFrame(loop);
  box.addEventListener('click', ev => {
    const k = ev.target.closest('[data-pl]')?.dataset.pl; if (!k && !ev.target.closest('.gplstage')) return;
    if (k === 'slow') { sp = sp === 1 ? .4 : 1; bt('slow').setAttribute('aria-pressed', String(sp !== 1)); bt('slow').classList.toggle('on', sp !== 1); return; }
    if (k === 'back' || k === 'fwd') { on = false; pos = (pos + (k === 'fwd' ? 1 : -1) * dur / 12 + dur) % dur; show(); } else on = !on;
    lab();
  });
}
export const equipOk = (e, have = G.settings.equip || HOME_DEFAULT) => e.eq.every(q => q === 'none' || q === 'mat' || have.includes(q));
const tag = (t, c = '') => `<span class="gtag ${c}">${esc(t)}</span>`;
export const phaseTag = e => e.src === 'reha' ? tag(e.phase === 'late' ? 'Späte Phase' : 'Mittlere Phase', e.phase === 'late' ? 'late' : 'mid') : '';
export const exLine = e => `${e.src === 'reha' ? `<b class="gnr">${e.nr}</b> ` : ''}${esc(e.n)}`;
export const muscLine = e => [...e.m.map(muscleName)].join(', ') + (e.s?.length ? ` · ${e.s.slice(0, 2).map(muscleName).join(', ')}` : '');
// Übungsliste filtern
export function filterEx({ q = '', cat = 'all', region = '' } = {}) {
  const s = q.trim().toLowerCase();
  return Object.values(EX).filter(e => {
    if (cat === 'fav' && !G.favs.includes(e.id)) return false;
    if (cat === 'reha' && e.src !== 'reha') return false;
    if (cat === 'home' && (e.src === 'reha' || !equipOk(e))) return false;
    if (cat === 'gym' && e.src === 'reha') return false;
    if (cat === 'own' && e.src !== 'custom') return false;
    if (region && !e.m.some(m => regionOf(m) === region)) return false;
    if (s && !(`${e.n} ${e.nr || ''} ${e.m.map(muscleName).join(' ')} ${e.eq.map(q => EQUIP[q]?.[0] || '').join(' ')}`.toLowerCase().includes(s) || lang() !== 'de' && String(t(e.n)).toLowerCase().includes(s))) return false;
    return true;
  }).sort((a, b) => (a.src === 'reha') - (b.src === 'reha') || (a.nr || 0) - (b.nr || 0) || (G.favs.includes(b.id) - G.favs.includes(a.id)));
}
export const CATS = [['all', 'Alle'], ['fav', '⭐ Favoriten'], ['home', '🏠 Zuhause'], ['gym', '🏋️ Studio'], ['reha', '🩹 Reha'], ['own', '✏️ Eigene']];
export const catSeg = cur => `<div class="gchips" data-cats>${CATS.map(([k, l]) => `<button class="gchipb${cur === k ? ' on' : ''}" data-cat="${k}">${l}</button>`).join('')}</div>`;
export const regSeg = cur => `<div class="gchips" data-regs><button class="gchipb${!cur ? ' on' : ''}" data-reg="">Alle Muskeln</button>${REGIONS.map(([k, l, i]) => `<button class="gchipb${cur === k ? ' on' : ''}" data-reg="${k}">${i} ${l}</button>`).join('')}</div>`;
export const exRow = (e, sel = false) => `<button class="gexrow${sel ? ' sel' : ''}" data-ex="${e.id}">${thumb(e)}<span class="gexn"><b>${exLine(e)}</b><small>${esc(muscLine(e))}</small></span>${G.favs.includes(e.id) ? '<i class="gfav">★</i>' : ''}${sel ? '<i class="gchk">✓</i>' : ''}</button>`;

// Übungsauswahl (mehrere möglich): Rückgabe Liste der IDs
export function pickExercises({ title = 'Übungen hinzufügen', multi = true, cat = 'all' } = {}) {
  const st = { q: '', cat, region: '', sel: [] };
  const S = sheet(`<h2>${esc(title)}</h2><input class="ginput" type="search" placeholder="Suchen …" data-q><div data-f></div><div class="gexlist" data-l></div><div class="row end gstick"><button class="btn" data-close>Abbrechen</button>${multi ? '<button class="btn pri" data-take disabled>Hinzufügen</button>' : ''}</div>`, { cls: 'tall' });
  const draw = () => {
    S.el.querySelector('[data-f]').innerHTML = catSeg(st.cat) + regSeg(st.region);
    const L = filterEx(st); S.el.querySelector('[data-l]').innerHTML = L.length ? L.map(e => exRow(e, st.sel.includes(e.id))).join('') : '<p class="muted">Keine Übung gefunden.</p>';
    const b = S.el.querySelector('[data-take]'); if (b) { b.disabled = !st.sel.length; b.textContent = st.sel.length ? `Hinzufügen (${st.sel.length})` : 'Hinzufügen'; }
  };
  draw();
  let res; const p = new Promise(r => res = r); S.done.then(() => res(null));
  S.el.querySelector('[data-q]').oninput = e => { st.q = e.target.value; draw(); };
  S.el.addEventListener('click', e => {
    const c = e.target.closest('[data-cat]'), r = e.target.closest('[data-reg]'), x = e.target.closest('[data-ex]');
    if (c) { st.cat = c.dataset.cat; draw(); } else if (r) { st.region = r.dataset.reg; draw(); }
    else if (x) { const id = x.dataset.ex; if (!multi) { res([id]); S.close(); return; } st.sel = st.sel.includes(id) ? st.sel.filter(i => i !== id) : [...st.sel, id]; draw(); }
    else if (e.target.closest('[data-take]')) { res(st.sel.slice()); S.close(); }
  });
  return p;
}

// Einfaches Liniendiagramm als SVG: pts = [{ t: Datum, v: Wert }]
export function lineSvg(pts, { fmt = v => fmtKg(v), unit = '' } = {}) {
  if (pts.length < 2) return '<p class="small muted">Für einen Verlauf braucht es mindestens zwei Einträge.</p>';
  const W = 320, H = 120, P = 22, xs = pts.map(p => +new Date(p.t)), ys = pts.map(p => p.v);
  const x0 = Math.min(...xs), x1 = Math.max(...xs) || x0 + 1, y0 = Math.min(...ys), y1 = Math.max(...ys), dy = (y1 - y0) || 1;
  const X = x => P + (x - x0) / ((x1 - x0) || 1) * (W - 2 * P), Y = y => H - P - (y - y0) / dy * (H - 2 * P);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('');
  const dt = t => new Date(t).toLocaleDateString(document.documentElement.lang, { day: 'numeric', month: 'short' });
  return `<svg class="gline" viewBox="0 0 ${W} ${H}"><path d="M${P} ${H - P}H${W - P}" class="ax"/><path d="${d}" class="ln"/>${pts.map((p, i) => `<circle cx="${X(xs[i]).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="3"/>`).join('')}
    <text x="${P}" y="${H - 6}">${dt(x0)}</text><text x="${W - P}" y="${H - 6}" text-anchor="end">${dt(x1)}</text><text x="${P}" y="12">${fmt(y1)}${unit}</text><text x="${W - P}" y="12" text-anchor="end">min ${fmt(y0)}${unit}</text></svg>`;
}

// Übungsdetails mit Anleitung, Bestwerten und Verlauf
export function showExercise(id, { onAdd } = {}) {
  const e = ex(id), h = history(id), b = bests(id), fav = () => G.favs.includes(id);
  const best = e.type === 'w' ? [['Höchstes Gewicht', b.kg ? fmtKg(b.kg) + ' kg' : '–'], ['1RM geschätzt', b.e1rm ? fmtKg(Math.round(b.e1rm * 2) / 2) + ' kg' : '–'], ['Bester Satz', b.vol ? fmtKg(b.vol) + ' kg' : '–']]
    : e.type === 't' ? [['Längste Zeit', b.sec ? fmtSec(b.sec) : '–'], ['Einheiten', h.length]] : [['Meiste Wdh.', b.reps || '–'], ['Einheiten', h.length]];
  const pts = h.slice().reverse().map(x => ({ t: x.date, v: e.type === 'w' ? Math.max(...x.sets.filter(isWork).map(s => e1rm(+s.kg, +s.reps)), 0) : e.type === 't' ? Math.max(...x.sets.map(s => +s.sec || 0)) : Math.max(...x.sets.map(s => +s.reps || 0)) })).filter(p => p.v > 0);
  const S = sheet(`${playerHtml(e)}
    <h2>${exLine(e)}</h2><div class="row gtags">${phaseTag(e)}${e.part ? tag('Teil ' + e.part + ': ' + RPARTS[e.part]) : ''}${e.m.map(m => tag(muscleName(m), 'm')).join('')}${(e.s || []).map(m => tag(muscleName(m), 's')).join('')}</div>
    <div class="row gtags">${e.eq.map(q => tag((EQUIP[q]?.[1] || '') + ' ' + (EQUIP[q]?.[0] || q), 'eq')).join('')}</div>
    ${e.warn ? `<p class="gwarn">⚠️ ${esc(e.warn)}</p>` : ''}
    <h3>So geht’s</h3>${e.how.length > 1 ? `<ol class="ghow">${e.how.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : `<p>${esc(e.how[0] || '')}</p>`}
    ${e.doseTxt ? `<p><b>Dosierung:</b> ${esc(e.doseTxt)}</p>` : e.dose ? `<p><b>Empfehlung:</b> ${esc(e.dose)}${e.rest ? ` · Pause ${fmtSec(e.rest)}` : ''}</p>` : ''}
    ${e.tip ? `<p class="gtip">💡 ${esc(e.tip)}</p>` : ''}
    ${e.src === 'reha' ? '<p class="small muted">Tempo: 2 Sekunden heben, 1–2 Sekunden halten, 3 Sekunden absenken. Die Freigaben von Operateur und Physio haben immer Vorrang.</p>' : ''}
    ${e.note ? `<p>${esc(e.note)}</p>` : ''}
    <h3>Deine Werte</h3><div class="gstats">${best.map(([l, v]) => `<div><b class="num">${v}</b><small>${l}</small></div>`).join('')}</div>
    ${pts.length ? lineSvg(pts, e.type === 't' ? { fmt: fmtSec } : e.type === 'r' ? { fmt: v => v } : { unit: ' kg' }) : ''}
    ${h.length ? `<div class="ghist">${h.slice(0, 6).map(x => `<div><small>${new Date(x.date).toLocaleDateString(document.documentElement.lang, { dateStyle: 'medium' })}</small><span>${x.sets.map(s => setTxt(s, e)).join(' · ')}</span></div>`).join('')}</div>` : '<p class="small muted">Noch nicht trainiert.</p>'}
    <div class="row end gstick"><button class="btn" data-fav>${fav() ? '★ Favorit' : '☆ Favorit'}</button>${e.src === 'custom' ? '<button class="btn danger" data-delx>Löschen</button>' : ''}${onAdd ? '<button class="btn pri" data-add>＋ Zum Training</button>' : ''}</div>`, { cls: 'tall' });
  playerWire(S.el);
  S.el.onclick = ev => {
    if (ev.target.closest('[data-fav]')) { G.favs = fav() ? G.favs.filter(i => i !== id) : [...G.favs, id]; save(); ev.target.closest('[data-fav]').textContent = fav() ? '★ Favorit' : '☆ Favorit'; }
    if (ev.target.closest('[data-add]')) { onAdd(id); S.close(); }
    if (ev.target.closest('[data-delx]')) { G.custom = G.custom.filter(c => c.id !== id); G.gone = [...new Set([...(G.gone || []), 'c:' + id])]; delete EX[id]; save(); toast('Übung gelöscht'); S.close('deleted'); }
  };
  return S.done;
}
export const setTxt = (s, e) => e.type === 't' ? fmtSec(+s.sec || 0) : e.type === 'w' || +s.kg ? `${fmtKg(+s.kg || 0)} kg × ${s.reps || 0}` : `${s.reps || 0} Wdh.`;
