// Gym-Begleiter: laufendes Training als Vollbild-Ansicht. Sätze abhaken, Gewicht und Wiederholungen eintragen,
// Pausentimer startet automatisch, Zeitübungen mit Countdown, Supersätze, Aufwärmsätze, Scheibenrechner.
// Der Stand wird laufend gespeichert („gymActive“) und übersteht Neuladen und Abstürze.
import { esc, toast } from '../util.js';
import { G, save, ex, getActive, setActive, uid, fmtKg, fmtSec, lastOf, prsOf, workSets, volume, durMin, plates, warmup, beep, vib, isWork, buildWorkout } from './core.js';
import { sheet, ask, thumb, exLine, showExercise, pickExercises, setTxt } from './ui.js';
import { program, totalSessions } from './programs.js';
import { effMode, RIR_OPTS, autoAdjust, livePr, inDeload, applyDeload, gymTss } from './coach.js';

let A = null, root = null, tick = 0, rest = null, tset = null, wake = null, onDone = null, saveT = 0;
const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => A && setActive(A), 300); };
export const isOpen = () => !!root;
export async function startWorkout(w, cb) {
  const cur = await getActive();
  if (cur && !(await ask('Training läuft schon', `${cur.name}: Noch nicht beendet. Verwerfen und neu starten?`, 'Neu starten', true))) { openRun(cb); return; }
  if (inDeload() && !w.deload && (w.pid || w.rid)) applyDeload(w);
  A = w; await setActive(A); sessionStorage.removeItem('gymOpen'); openRun(cb);
}
export async function openRun(cb) {
  if (cb) onDone = cb;
  A ||= await getActive(); if (!A) return;
  if (root) { draw(); return; }
  root = document.createElement('div'); root.className = 'gymrun'; document.body.appendChild(root); document.body.classList.add('gymrunning');
  root.addEventListener('click', onClick); root.addEventListener('input', onInput); root.addEventListener('change', onInput);
  tick = setInterval(onTick, 250); draw();
  if (G.settings.wake) try { wake = await navigator.wakeLock?.request('screen'); } catch (e) { }
}
export function closeRun() {
  if (!root) return; clearInterval(tick); tick = 0; root.remove(); root = null; document.body.classList.remove('gymrunning');
  try { wake?.release(); } catch (e) { } wake = null; if (A) setActive(A); onDone?.();
}
document.addEventListener('visibilitychange', async () => { if (root && document.visibilityState === 'visible' && G.settings.wake) try { wake = await navigator.wakeLock?.request('screen'); } catch (e) { } });

const elapsed = () => Math.max(0, (Date.now() - new Date(A.start)) / 1000);
const fmtClock = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const TYPES = ['n', 'w', 'd', 'f'], TLBL = { w: 'W', d: 'D', f: 'F' }, TNAME = { n: 'Normaler Satz', w: 'Aufwärmsatz', d: 'Dropsatz', f: 'Bis zum Versagen' };
function setLabel(it, j) { const s = it.sets[j]; if (s.t !== 'n') return TLBL[s.t]; return it.sets.slice(0, j + 1).filter(x => x.t === 'n').length; }

function draw() {
  if (!root || !A) return;
  const top = root.scrollTop, done = A.items.reduce((a, it) => a + it.sets.filter(s => s.done).length, 0), all = A.items.reduce((a, it) => a + it.sets.length, 0);
  root.innerHTML = `<header class="grhead"><button class="btn sm ghost" data-min aria-label="Minimieren">⌄</button><div class="grtitle"><b data-rename>${esc(A.name)}</b><small><span class="num" data-clock>${fmtClock(elapsed())}</span> · ${done}/${all} Sätze</small></div><button class="btn sm pri" data-finish>Fertig</button></header>
    <div class="grprog"><i style="width:${all ? done / all * 100 : 0}%"></i></div>
    <div class="grlist">${A.items.map(card).join('')}</div>
    <div class="grfoot"><button class="btn" data-addex>＋ Übung hinzufügen</button>
      <textarea class="ginput" rows="2" placeholder="Notiz zum Training (Tagesform, Schmerzen, Ideen …)" data-note>${esc(A.note || '')}</textarea>
      <button class="btn ghost danger" data-discard>Training verwerfen</button></div>
    <div class="grrest" data-rest hidden></div>`;
  root.scrollTop = top; onTick();
}
function card(it, i) {
  const e = ex(it.ex), last = lastOf(it.ex), ssPrev = i > 0 && it.ss && A.items[i - 1].ss === it.ss, ssNext = it.ss && A.items[i + 1]?.ss === it.ss, eff = effMode(), rpe = !!eff;
  const prevOf = j => { const s = last?.sets[j]; return s ? setTxt(s, e).replace(' kg × ', '×').replace(' Wdh.', '') : '–'; };
  const head = e.type === 't' ? '<span>Zeit</span>' : `${e.type === 'w' ? '<span>kg</span>' : '<span>+kg</span>'}<span>Wdh.</span>`;
  return `<section class="grcard${ssPrev ? ' ssin' : ''}${ssNext ? ' ssout' : ''}" data-i="${i}">
    ${ssPrev ? '' : it.ss ? '<div class="grss">Supersatz</div>' : ''}
    <div class="grch"><button class="grthumb" data-info>${thumb(e)}</button><div class="grcn"><b data-info>${exLine(e)}</b><small>${esc(it.dose || '')}${it.rest ? ` · Pause ${fmtSec(it.rest)}` : ''}</small></div><button class="btn sm ghost" data-menu aria-label="Mehr">⋯</button></div>
    ${it.hint ? `<p class="grhint">📈 ${esc(it.hint)}</p>` : ''}${e.warn ? `<p class="gwarn sm">⚠️ ${esc(e.warn)}</p>` : ''}${it.note ? `<p class="grnote">📝 ${esc(it.note)}</p>` : ''}
    <div class="grsets ${rpe ? 'rpe' : ''} t-${e.type}"><div class="grsh"><span>Satz</span><span>Vorher</span>${head}${eff === 'rir' ? '<span title="Wiederholungen im Tank">RIR</span>' : rpe ? '<span>RPE</span>' : ''}<span>✓</span></div>
    ${it.sets.map((s, j) => `<div class="grs${s.done ? ' done' : ''} st-${s.t}" data-j="${j}"><button class="grsn" data-type title="${TNAME[s.t]}">${setLabel(it, j)}</button><span class="grprev" data-prev>${prevOf(j)}</span>
      ${e.type === 't' ? `<span class="grtime"><input class="ginput num" inputmode="numeric" data-f="sec" value="${s.sec ?? ''}" aria-label="Sekunden"><button class="btn xs" data-go>${tset && tset.i === i && tset.j === j ? '■' : '▶'}</button></span>`
        : `<input class="ginput num" inputmode="decimal" data-f="kg" value="${s.kg ?? ''}" placeholder="${e.type === 'w' ? 'kg' : '–'}" aria-label="kg"><input class="ginput num" inputmode="numeric" data-f="reps" value="${s.reps ?? ''}" placeholder="Wdh" aria-label="Wiederholungen">`}
      ${eff === 'rir' ? `<select class="ginput" data-f="rir" aria-label="Wiederholungen im Tank"><option value=""></option>${RIR_OPTS.map(([v, l]) => `<option value="${v}" ${s.rir !== '' && s.rir != null && +s.rir === v ? 'selected' : ''}>${v === 5 ? '5+' : v}</option>`).join('')}</select>` : rpe ? `<select class="ginput" data-f="rpe" aria-label="RPE"><option value=""></option>${[6, 7, 7.5, 8, 8.5, 9, 9.5, 10].map(v => `<option ${+s.rpe === v ? 'selected' : ''}>${v}</option>`).join('')}</select>` : ''}
      <button class="grck" data-check aria-label="Satz erledigt">✓</button></div>`).join('')}
    </div>
    <div class="row grcf"><button class="btn xs ghost" data-addset>＋ Satz</button>${it.sets.length > 1 ? '<button class="btn xs ghost" data-delset>− Satz</button>' : ''}
    ${e.src === 'reha' || it.pain != null ? `<label class="grpain">Schmerz <input type="range" min="0" max="10" step="1" value="${it.pain ?? 0}" data-pain><b class="num">${it.pain ?? 0}</b></label>` : ''}</div>
  </section>`;
}
const painCol = v => v >= 6 ? '#ef4458' : v >= 3 ? '#f5c542' : '#4fd18b';

function onTick() {
  if (!root || !A) return;
  const c = root.querySelector('[data-clock]'); if (c) c.textContent = fmtClock(elapsed());
  const R = root.querySelector('[data-rest]'); const now = Date.now();
  if (tset) { // Zeitübung läuft
    const left = Math.ceil((tset.end - now) / 1000), it = A.items[tset.i];
    if (left <= 3 && left > 0 && tset.beeped !== left) { tset.beeped = left; beep(660, 90); }
    if (left <= 0) { const { i, j } = tset; tset = null; beep(1000, 300); vib([200, 80, 200]); it.sets[j].done = true; persist(); afterSet(i, j); return; }
    R.hidden = false; R.className = 'grrest work'; R.innerHTML = `<div class="grrbar"><i style="width:${(1 - (tset.end - now) / (tset.total * 1000)) * 100}%"></i></div><div class="grrrow"><span>⏱️ ${esc(ex(it.ex).n)}</span><b class="num">${fmtSec(left)}</b><button class="btn sm" data-tstop>Stopp</button></div>`;
    return;
  }
  if (rest) {
    const left = Math.ceil((rest.end - now) / 1000);
    if (left <= 3 && left > 0 && rest.beeped !== left) { rest.beeped = left; beep(660, 90); }
    if (left <= 0) { restNote('end'); rest = null; beep(990, 220); setTimeout(() => beep(1320, 260), 260); vib([250, 100, 250]); R.hidden = true; toast('💪 Pause vorbei – nächster Satz!'); return; }
    R.hidden = false; R.className = 'grrest'; R.innerHTML = `<div class="grrbar"><i style="width:${(1 - (rest.end - now) / (rest.total * 1000)) * 100}%"></i></div><div class="grrrow"><button class="btn sm" data-rest="-15">−15</button><div class="grrc"><small>Pause${rest.next ? ' · als Nächstes: ' + esc(rest.next) : ''}</small><b class="num">${fmtClock(left)}</b></div><button class="btn sm" data-rest="15">+15</button><button class="btn sm pri" data-rskip>Weiter</button></div>`;
  } else if (R) R.hidden = true;
}
function startRest(sec, next) { if (!sec || !G.settings.autoRest) return; rest = { end: Date.now() + sec * 1000, total: sec, next }; restNote('start'); onTick(); }
// Pause im Sperrbildschirm: stille Meldung mit Endzeit, am Ende Ton und Vibration (wo möglich zeitgesteuert vom System)
async function restNote(kind) {
  if (!G.settings.restNotif || !('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker?.ready; if (!reg) return;
    for (const n of await reg.getNotifications({ tag: 'gymrest' })) n.close();
    if (kind === 'clear' || !rest) return;
    const at = new Date(rest.end).toLocaleTimeString(document.documentElement.lang, { hour: '2-digit', minute: '2-digit', second: '2-digit' }), nx = rest.next ? ' · als Nächstes: ' + rest.next : '';
    const data = { url: './#/gym' };
    if (kind === 'start') {
      await reg.showNotification('⏱️ Pause läuft', { tag: 'gymrest', body: `Weiter um ${at}${nx}`, silent: true, data, icon: 'icons/icon-192.png' });
      if ('TimestampTrigger' in window) reg.showNotification('💪 Pause vorbei – nächster Satz!', { tag: 'gymrest', body: rest.next || '', renotify: true, vibrate: [250, 100, 250], data, icon: 'icons/icon-192.png', showTrigger: new window.TimestampTrigger(rest.end) }).catch(() => { });
    } else if (kind === 'end' && document.visibilityState !== 'visible') await reg.showNotification('💪 Pause vorbei – nächster Satz!', { tag: 'gymrest', body: rest?.next || '', renotify: true, vibrate: [250, 100, 250], data, icon: 'icons/icon-192.png' });
  } catch (e) { }
}
// Neuer Bestwert mitten im Training: große Einblendung mit Konfetti
function prPop(pr) {
  document.querySelector('.gprpop')?.remove();
  const el = document.createElement('div'); el.className = 'gprpop'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="gprc">${Array.from({ length: 18 }, (_, k) => `<i style="--a:${k * 20}deg;--c:${['#ff6a3d', '#f5c542', '#4fd18b', '#3fa7f5', '#b07cf5'][k % 5]}"></i>`).join('')}</div><div class="gprm">🏅</div><small>Neuer Bestwert</small><b>${esc(pr.txt)}</b><span>${esc(pr.name)} · ${esc(pr.sub)}</span>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
  [784, 988, 1175, 1568].forEach((f, k) => setTimeout(() => beep(f, 160, .22), k * 120)); vib([80, 60, 80, 60, 200]);
  const off = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 300); }; el.onclick = off; setTimeout(off, 2600);
}
function afterSet(i, j) {
  const it = A.items[i], nxt = A.items[i + 1];
  // Supersatz: direkt zur nächsten Übung der Gruppe, Pause erst nach der letzten
  if (it.ss && nxt?.ss === it.ss) { toast('➡️ Weiter mit: ' + ex(nxt.ex).n); draw(); return; }
  let first = i; while (first > 0 && it.ss && A.items[first - 1].ss === it.ss) first--;
  const moreHere = A.items[first].sets.some(s => !s.done), nextEx = moreHere ? ex(A.items[first].ex).n : nxt ? ex(nxt.ex).n : '';
  const allDone = A.items.every(x => x.sets.every(s => s.done));
  draw(); if (allDone) { toast('🎉 Alle Sätze geschafft! Tippe auf „Fertig“.', 4000); return; }
  startRest(it.sets[j].t === 'w' ? Math.min(60, it.rest) : it.rest, nextEx);
}

async function onClick(ev) {
  const t = ev.target, cardEl = t.closest('[data-i]'), i = cardEl ? +cardEl.dataset.i : -1, it = A.items[i], row = t.closest('[data-j]'), j = row ? +row.dataset.j : -1;
  if (t.closest('[data-min]')) { sessionStorage.setItem('gymOpen', '0'); closeRun(); return; }
  if (t.closest('[data-rskip]')) { rest = null; restNote('clear'); onTick(); return; }
  if (t.closest('button[data-rest]')) { if (rest) { rest.end += +t.closest('button[data-rest]').dataset.rest * 1000; rest.total = Math.max(rest.total, (rest.end - Date.now()) / 1000); restNote('start'); onTick(); } return; }
  if (t.closest('[data-tstop]')) { const { i: a, j: b } = tset; const ran = Math.round((Date.now() - (tset.end - tset.total * 1000)) / 1000); tset = null; A.items[a].sets[b].sec = ran; A.items[a].sets[b].done = true; persist(); afterSet(a, b); return; }
  if (t.closest('[data-rename]')) { const S = sheet(`<h2>Name des Trainings</h2><input class="ginput" data-nm value="${esc(A.name)}"><div class="row end"><button class="btn pri" data-ok>Übernehmen</button></div>`, { cls: 'small' }); S.el.querySelector('[data-ok]').onclick = () => { A.name = S.el.querySelector('[data-nm]').value.trim() || A.name; persist(); S.close(); draw(); }; return; }
  if (t.closest('[data-info]')) { showExercise(it.ex); return; }
  if (t.closest('[data-check]')) {
    const s = it.sets[j], e = ex(it.ex); s.done = !s.done;
    if (s.done) { // leere Felder mit den Vorschlägen füllen
      if (e.type !== 't' && (s.reps === '' || s.reps == null)) { const l = lastOf(it.ex)?.sets[j]; s.reps = l?.reps || ''; if (e.type === 'w' && (s.kg === '' || s.kg == null)) s.kg = l?.kg || ''; }
      beep(1200, 50, .15); vib(30);
      const pr = livePr(A, i, j); if (pr) prPop(pr);
      const adj = autoAdjust(it, j); if (adj) setTimeout(() => toast(adj, 3500), pr ? 2800 : 0);
      persist(); afterSet(i, j);
    } else { persist(); draw(); }
    return;
  }
  if (t.closest('[data-go]')) {
    if (tset && tset.i === i && tset.j === j) { tset = null; draw(); return; }
    const sec = +it.sets[j].sec || 30; rest = null; let n = 3; toast('Los in 3 …', 1000); beep(660, 90);
    const cd = setInterval(() => { n--; if (n > 0) { beep(660, 90); return; } clearInterval(cd); beep(1000, 200); tset = { i, j, end: Date.now() + sec * 1000, total: sec }; draw(); }, 1000);
    return;
  }
  if (t.closest('[data-type]')) { const s = it.sets[j]; s.t = TYPES[(TYPES.indexOf(s.t) + 1) % TYPES.length]; toast(TNAME[s.t], 1200); persist(); draw(); return; }
  if (t.closest('[data-addset]')) { const l = it.sets.at(-1) || {}; it.sets.push({ t: 'n', kg: l.kg ?? '', reps: l.reps ?? '', sec: l.sec ?? '', done: false }); persist(); draw(); return; }
  if (t.closest('[data-delset]')) { it.sets.pop(); persist(); draw(); return; }
  if (t.closest('[data-menu]')) { exMenu(i); return; }
  if (t.closest('[data-addex]')) { const ids = await pickExercises(); if (ids?.length) { const w = buildWorkout({ name: '', items: ids.map(id => [id]) }); A.items.push(...w.items); persist(); draw(); root.scrollTop = root.scrollHeight; } return; }
  if (t.closest('[data-discard]')) { if (await ask('Training verwerfen?', 'Alle Einträge dieses Trainings gehen verloren.', 'Verwerfen', true)) { A = null; rest = tset = null; await setActive(null); closeRun(); } return; }
  if (t.closest('[data-finish]')) finish();
}
function onInput(ev) {
  const t = ev.target;
  if (t.dataset.note != null) { A.note = t.value; persist(); return; }
  const cardEl = t.closest('[data-i]'); if (!cardEl) return; const it = A.items[+cardEl.dataset.i];
  if (t.dataset.pain != null) { it.pain = +t.value; const b = t.nextElementSibling; b.textContent = t.value; b.style.color = painCol(+t.value); persist(); if (+t.value >= 6 && ev.type === 'change') toast('⚠️ Starker Schmerz: Belastung reduzieren und mit Arzt oder Physio sprechen.', 5000); return; }
  const row = t.closest('[data-j]'); if (!row || !t.dataset.f) return;
  const v = t.value.replace(',', '.'); it.sets[+row.dataset.j][t.dataset.f] = t.dataset.f === 'rpe' ? v : v === '' ? '' : +v;
  // Anstrengung nachträglich eingetragen: Folgesätze gleich anpassen
  if (t.dataset.f === 'rir' || t.dataset.f === 'rpe') { const msg = autoAdjust(it, +row.dataset.j); if (msg) { toast(msg, 3500); persist(); draw(); return; } }
  // Gewicht in nachfolgende, noch offene Sätze übernehmen
  if (t.dataset.f === 'kg' && ev.type === 'change') { let ch = false; for (let k = +row.dataset.j + 1; k < it.sets.length; k++) if (!it.sets[k].done && it.sets[k].t === it.sets[+row.dataset.j].t) { it.sets[k].kg = it.sets[+row.dataset.j].kg; ch = true; } if (ch) draw(); }
  persist();
}
function exMenu(i) {
  const it = A.items[i], e = ex(it.ex), work = Math.max(0, ...it.sets.map(s => +s.kg || 0));
  const S = sheet(`<h2>${esc(e.n)}</h2><div class="gmenu">
    <button data-a="info">ℹ️ Anleitung und Verlauf</button>
    ${e.type === 'w' ? '<button data-a="warm">🔥 Aufwärmsätze einfügen</button>' : ''}
    ${e.eq.includes('bb') ? '<button data-a="plates">🧮 Scheiben ausrechnen</button>' : ''}
    <button data-a="rest">⏱️ Pause ändern (${fmtSec(it.rest)})</button>
    <button data-a="note">📝 Notiz</button>
    <button data-a="swap">🔄 Übung ersetzen</button>
    ${i < A.items.length - 1 ? `<button data-a="ss">🔗 ${it.ss && A.items[i + 1].ss === it.ss ? 'Supersatz auflösen' : 'Supersatz mit nächster Übung'}</button>` : ''}
    ${i > 0 ? '<button data-a="up">⬆️ Nach oben</button>' : ''}${i < A.items.length - 1 ? '<button data-a="down">⬇️ Nach unten</button>' : ''}
    ${e.src !== 'reha' && it.pain == null ? '<button data-a="pain">🩹 Schmerz notieren</button>' : ''}
    <button data-a="del" class="danger">🗑️ Übung entfernen</button></div>`, { cls: 'small' });
  S.el.onclick = async ev => {
    const a = ev.target.closest('[data-a]')?.dataset.a; if (!a) return; S.close();
    if (a === 'info') showExercise(it.ex);
    if (a === 'warm') { const w = warmup(work || +(lastOf(it.ex)?.sets.find(isWork)?.kg) || 0, e); if (!w.length) { toast('Erst ein Arbeitsgewicht eintragen'); return; } it.sets.unshift(...w.map(x => ({ t: 'w', kg: x.kg, reps: x.reps, sec: '', done: false }))); toast(`${w.length} Aufwärmsätze eingefügt`); }
    if (a === 'plates') platesSheet(work || 60);
    if (a === 'rest') { const S2 = sheet(`<h2>Pause</h2><div class="gchips">${[30, 45, 60, 90, 120, 150, 180, 240, 300].map(s => `<button class="gchipb${s === it.rest ? ' on' : ''}" data-s="${s}">${fmtSec(s)}</button>`).join('')}</div>`, { cls: 'small' }); S2.el.onclick = e2 => { const b = e2.target.closest('[data-s]'); if (b) { it.rest = +b.dataset.s; persist(); draw(); S2.close(); } }; return; }
    if (a === 'note') { const S2 = sheet(`<h2>Notiz</h2><textarea class="ginput" rows="3" data-n>${esc(it.note || '')}</textarea><div class="row end"><button class="btn pri" data-ok>Speichern</button></div>`, { cls: 'small' }); S2.el.querySelector('[data-ok]').onclick = () => { it.note = S2.el.querySelector('[data-n]').value.trim(); persist(); draw(); S2.close(); }; return; }
    if (a === 'swap') { const ids = await pickExercises({ title: 'Übung ersetzen', multi: false }); if (ids?.[0]) { const w = buildWorkout({ name: '', items: [[ids[0]]] }).items[0]; w.sets = w.sets.slice(0, Math.max(1, it.sets.length)); while (w.sets.length < it.sets.length) w.sets.push({ ...w.sets[0] }); w.ss = it.ss; A.items[i] = w; } }
    if (a === 'ss') { const n = A.items[i + 1]; if (it.ss && n.ss === it.ss) n.ss = null; else { const g = it.ss || uid(); it.ss = g; n.ss = g; } }
    if (a === 'up') [A.items[i - 1], A.items[i]] = [A.items[i], A.items[i - 1]];
    if (a === 'down') [A.items[i + 1], A.items[i]] = [A.items[i], A.items[i + 1]];
    if (a === 'pain') it.pain = 0;
    if (a === 'del') { if (!(await ask('Übung entfernen?', e.n, 'Entfernen', true))) return; A.items.splice(i, 1); }
    persist(); draw();
  };
}
export function platesSheet(kg = 60) {
  const S = sheet(`<h2>Scheibenrechner</h2><div class="row"><label class="gfield">Gesamtgewicht <input class="ginput num" inputmode="decimal" data-kg value="${kg}"></label><label class="gfield">Stange <input class="ginput num" inputmode="decimal" data-bar value="${G.settings.bar}"></label></div><div data-out></div>`, { cls: 'small' });
  const upd = () => { const t = +S.el.querySelector('[data-kg]').value.replace(',', '.') || 0, b = +S.el.querySelector('[data-bar]').value.replace(',', '.') || 0; S.el.querySelector('[data-out]').innerHTML = platesHtml(t, b); };
  S.el.oninput = upd; upd();
}
const PCOL = { 25: '#d8322f', 20: '#2f6fd6', 15: '#f5c542', 10: '#2fa866', 5: '#eef2f5', 2.5: '#d8322f', 1.25: '#94a1ad' };
export function platesHtml(total, bar) {
  const { out, rest } = plates(total, bar);
  if (total <= bar) return '<p class="muted">Nur die Stange.</p>';
  return `<div class="gplates"><span class="gplbar"></span>${out.map(p => `<span class="gplate" style="--c:${PCOL[p] || '#7c8792'};--h:${30 + Math.min(p, 25) * 2.4}px">${fmtKg(p)}</span>`).join('')}</div><p>Pro Seite: <b>${out.map(fmtKg).join(' + ') || '–'}</b> kg${rest ? ` <span class="muted">(${fmtKg(rest)} kg nicht darstellbar)</span>` : ''}</p>`;
}

async function finish() {
  const open = A.items.reduce((a, it) => a + it.sets.filter(s => !s.done).length, 0), done = A.items.reduce((a, it) => a + it.sets.filter(s => s.done).length, 0);
  if (!done) { if (await ask('Noch kein Satz erledigt', 'Ohne erledigte Sätze wird nichts gespeichert. Training verwerfen?', 'Verwerfen', true)) { A = null; await setActive(null); closeRun(); } return; }
  if (open && !(await ask('Training beenden?', `${open} Sätze sind noch offen und werden nicht gespeichert.`, 'Beenden'))) return;
  rest = tset = null;
  const log = { ...A, id: A.id || uid(), end: new Date().toISOString(), items: A.items.map(it => ({ ...it, sets: it.sets.filter(s => s.done) })).filter(it => it.sets.length) };
  const prs = prsOf(log); restNote('clear');
  log.prs = prs.map(p => p.txt);
  log.tss = gymTss(log); G.logs.push(log); import('./load.js').then(m => m.syncLoads()).catch(() => { });
  if (A.pid && G.prog?.id === A.pid && A.pidx === (G.prog.idx || 0)) { G.prog.idx = (G.prog.idx || 0) + 1; G.prog.last = log.end; const p = program(A.pid); if (p && G.prog.idx >= totalSessions(p)) toast('🏆 Trainingsplan abgeschlossen!', 5000); }
  if (A.rid) { const r = G.routines.find(r => r.id === A.rid); if (r) r.last = log.end; }
  save(true); A = null; await setActive(null);
  const fromTemplate = log.rid || log.pid;
  const S = sheet(`<div class="gdone"><div class="gdbig">🎉</div><h2>Stark gemacht!</h2><p class="muted">${esc(log.name)}</p>
    <div class="gstats"><div><b class="num">${durMin(log)}</b><small>Minuten</small></div><div><b class="num">${workSets(log)}</b><small>Sätze</small></div><div><b class="num">${fmtKg(Math.round(volume(log)))}</b><small>kg bewegt</small></div><div title="Trainingsbelastung, zählt in Fitness und Form mit"><b class="num">${log.tss}</b><small>Belastung (TSS)</small></div></div>
    ${prs.length ? `<div class="gprs"><h3>🏅 Neue Bestwerte</h3>${prs.map(p => `<div>${esc(p.txt)}</div>`).join('')}</div>` : ''}
    <h3>Wie war’s?</h3><div class="gchips gfeel">${[['1', '😫', 'Sehr schwer'], ['2', '😮‍💨', 'Schwer'], ['3', '🙂', 'Gut'], ['4', '💪', 'Stark'], ['5', '🔥', 'Bestform']].map(([v, i, l]) => `<button class="gchipb" data-feel="${v}" title="${l}">${i}</button>`).join('')}</div>
    <div class="row end gstick">${fromTemplate ? '' : '<button class="btn" data-asr>Als Routine speichern</button>'}<button class="btn pri" data-close>Fertig</button></div></div>`, { cls: 'small' });
  S.el.onclick = e => {
    const f = e.target.closest('[data-feel]'); if (f) { log.feel = +f.dataset.feel; log.tss = gymTss(log); save(); import('./load.js').then(m => m.syncLoads()).catch(() => { }); S.el.querySelectorAll('[data-feel]').forEach(b => b.classList.toggle('on', b === f)); }
    if (e.target.closest('[data-asr]')) { G.routines.push({ id: uid(), name: log.name, days: [], items: log.items.map(it => ({ ex: it.ex, dose: `${it.sets.filter(s => s.t !== 'w').length || it.sets.length}×${ex(it.ex).type === 't' ? (it.sets[0].sec || 30) + ' s' : it.sets.at(-1).reps || 10}`, rest: it.rest })) }); save(); toast('Als Routine gespeichert'); e.target.closest('[data-asr]').remove(); }
  };
  closeRun();
}
