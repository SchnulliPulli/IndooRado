// Gym-Begleiter (Handy): Krafttraining planen und mitschreiben – zuhause, im Studio und für die Schulter-Reha.
// Reiter: Heute · Übungen · Pläne · Verlauf · Werkzeuge. Daten lokal (Schlüssel „gym“), laufendes Training in „gymActive“.
import { esc, toast, download, fmtDate } from '../util.js';
import { profile, saveProfile } from '../state.js';
import { barChart } from '../charts.js';
import { EX, EQUIP, MUSCLES, REGIONS, RPARTS, REHA_INFO, HOME_DEFAULT } from '../gym/data.js';
import { PROGRAMS, program, sessionAt, totalSessions, totalWeeks } from '../gym/programs.js';
import * as C from '../gym/core.js';
import { G, save, ex, fmtKg, fmtSec, uid } from '../gym/core.js';
import { sheet, ask, thumb, exLine, muscLine, exRow, filterEx, catSeg, regSeg, pickExercises, showExercise, lineSvg, setTxt, phaseTag, equipOk } from '../gym/ui.js';
import { startWorkout, openRun, closeRun, isOpen, platesSheet, platesHtml } from '../gym/run.js';
import * as K from '../gym/coach.js';
import { db } from '../db.js';

const TABS = { today: 'gym', ex: 'gymex', plans: 'gymplans', log: 'gymlog', tools: 'gymtools' };
const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const wd = (d = new Date()) => (new Date(d).getDay() + 6) % 7;
let rides = [], bike = null, bodyMode = 'rec';
let host = null, sec = 'today', exState = { q: '', cat: 'all', region: '' }, logView = 'list', statEx = '', timer = null;

export function leave() { host = null; closeRun(); stopTimer(); }
export async function render(el, params = []) {
  host = el; sec = params[0] in TABS ? params[0] : 'today'; await C.load();
  if (sec === 'today') await loadCoachData();
  if (sec === 'ex' && params[1] === 'reha') exState.cat = 'reha';
  el.innerHTML = `<div class="gym">${await runBanner()}<div data-body></div></div>`;
  el.onclick = onClick; el.oninput = onInput; el.onchange = onInput;
  await draw();
  // Laufendes Training nach Neuladen direkt wieder öffnen
  if (sec === 'today' && (await C.getActive()) && sessionStorage.getItem('gymOpen') !== '0') openRun(refresh);
}
// Fahrten der letzten Tage und nächste Rad-Einheit aus dem Trainingsplan (für Erholung und Planungs-Tipps)
async function loadCoachData() {
  try { const since = new Date(Date.now() - 6 * 864e5).toISOString(); rides = (await db.all('rides')).filter(r => r.date >= since).map(r => ({ date: r.date, sum: { tss: r.sum?.tss || 0, dur: r.sum?.dur || 0 } })).sort((a, b) => b.date.localeCompare(a.date)); } catch (e) { rides = []; }
  try { const P = await import('../plans.js'), W = await import('../workouts.js'); if (!P.plan.active) await P.loadPlan(); const w = P.nextWorkout();
    bike = w ? { name: w.name, hard: (w.segs?.length ? W.stats(w).IF >= .85 : false) || /vo2|schwelle|threshold|sprint|anaerob|max/i.test(w.name) } : null; } catch (e) { bike = null; }
}
async function runBanner() {
  const a = await C.getActive(); if (!a) return '';
  const min = Math.round((Date.now() - new Date(a.start)) / 60000);
  return `<button class="gymbanner" data-resume><span class="gbpulse"></span><span><b>${esc(a.name)}</b><small>Training läuft seit ${min} min · tippen zum Fortsetzen</small></span><span>▶</span></button>`;
}
async function refresh() { if (!host?.querySelector('.gym')) return; const b = host.querySelector('.gymbanner'); const nb = await runBanner(); if (b) b.outerHTML = nb || ''; else if (nb) host.querySelector('.gym').insertAdjacentHTML('afterbegin', nb); if (sec === 'today' || sec === 'log') draw(); }
async function draw() {
  const b = host?.querySelector('[data-body]'); if (!b) return;
  b.innerHTML = sec === 'today' ? today() : sec === 'ex' ? exercises() : sec === 'plans' ? plans() : sec === 'log' ? logPage() : tools();
  if (sec === 'log') drawCharts();
}

/* ---------- Heute ---------- */
function today() {
  const nx = C.nextProgramSession(), now = new Date(), ws = C.weekStart(), wlogs = G.logs.filter(l => new Date(l.start) >= ws);
  const trained = new Set(wlogs.map(l => wd(l.start))), streak = C.weekStreak(), reg = C.regionSets(7);
  const todayR = G.routines.filter(r => r.days?.includes(wd(now)));
  const recentPR = G.logs.filter(l => l.prs?.length && Date.now() - new Date(l.start) < 30 * 864e5).flatMap(l => l.prs).slice(-4).reverse();
  const hello = now.getHours() < 11 ? 'Guten Morgen' : now.getHours() < 18 ? 'Hallo' : 'Guten Abend';
  let plan = '';
  if (nx?.done) plan = `<section class="card gcardhi"><h2>🏆 ${esc(nx.p.n)} abgeschlossen</h2><p class="muted">Stark durchgezogen! Wähle einen neuen Plan oder starte ihn noch einmal.</p><div class="row"><a class="btn pri" href="#/gymplans">Pläne ansehen</a><button class="btn" data-prestart="${nx.p.id}">Neu starten</button></div></section>`;
  else if (nx) {
    const tot = totalSessions(nx.p), pc = Math.round(nx.idx / tot * 100);
    plan = `<section class="card gcardhi"><div class="row between"><small class="gkick">${nx.p.ico} ${esc(nx.p.n)} · Woche ${nx.week}/${totalWeeks(nx.p)}</small><small class="muted">${nx.idx}/${tot}</small></div>
      <div class="gpbar"><i style="width:${pc}%"></i></div><h2>Als Nächstes: ${esc(nx.s.n)}</h2>${nx.block.n ? `<p class="small muted">${esc(nx.block.n)}</p>` : ''}
      <div class="gmini">${nx.s.items.map(([id, d]) => { const e = ex(id); return `<button class="gminirow" data-exinfo="${id}">${thumb(e)}<span class="gmn">${exLine(e)}</span><small>${esc(d)}</small></button>`; }).join('')}</div>
      <div class="row"><button class="btn pri big" data-startnext>▶ Training starten</button><button class="btn sm ghost" data-skipnext>Überspringen</button></div></section>`;
  } else plan = `<section class="card gcardhi"><h2>💪 Los geht’s</h2><p class="muted">Wähle einen fertigen Trainingsplan, baue eine eigene Routine oder starte einfach ein freies Training.</p><div class="row"><a class="btn pri" href="#/gymplans">Plan wählen</a><button class="btn" data-empty>Freies Training</button></div></section>`;
  return `<section class="pagehead"><div><h1>${hello}${profile.name && profile.name !== 'Fahrer' ? ', ' + esc(profile.name) : ''}!</h1><p class="muted">Dein Gym-Begleiter für Studio, Zuhause und Reha.</p></div></section>
    ${plan}
    ${todayR.length ? `<section class="card"><h2>📅 Heute geplant</h2>${todayR.map(r => routineRow(r)).join('')}</section>` : ''}
    <section class="card"><div class="row between"><h2>Diese Woche</h2><span class="small muted">${streak ? `🔥 ${streak} ${streak === 1 ? 'Woche' : 'Wochen'} in Folge` : ''}</span></div>
      <div class="gweek">${DAYS.map((d, i) => `<span class="${trained.has(i) ? 'on' : ''}${i === wd(now) ? ' now' : ''}"><small>${d}</small><i>${trained.has(i) ? '✓' : ''}</i></span>`).join('')}</div>
      <div class="gstats"><div><b class="num">${wlogs.length}</b><small>Trainings</small></div><div><b class="num">${wlogs.reduce((a, l) => a + C.workSets(l), 0)}</b><small>Sätze</small></div><div><b class="num">${fmtKg(Math.round(wlogs.reduce((a, l) => a + C.volume(l), 0) / 100) / 10)}</b><small>Tonnen</small></div><div><b class="num">${wlogs.reduce((a, l) => a + C.durMin(l), 0)}</b><small>Minuten</small></div></div></section>
    ${coachCards(nx)}
    ${bodyCard(reg)}
    ${recentPR.length ? `<section class="card"><h2>🏅 Neue Bestwerte</h2>${recentPR.map(t => `<div class="gprline">${esc(t)}</div>`).join('')}</section>` : ''}
    <section class="gquick"><button data-empty>⚡<span>Freies Training</span></button><button data-newroutine>➕<span>Routine bauen</span></button><a href="#/gymex">📚<span>Übungen</span></a><button data-bodyadd>⚖️<span>Gewicht eintragen</span></button><a href="#/gymtools">⏱️<span>Intervall-Timer</span></a><a href="#/gymex/reha">🩹<span>Schulter-Reha</span></a></section>`;
}
function coachCards(nx) {
  const R = K.recovery(K.fatigue(rides)), dl = K.deloadAdvice();
  const next = nx && !nx.done ? { name: nx.s.n, items: nx.s.items } : null, tip = K.planTip({ rides, bike, next, R });
  const deload = dl.on ? `<section class="card gdeload"><div class="row between"><h2>🌿 Entlastungswoche</h2><small class="muted">noch ${dl.left} ${dl.left === 1 ? 'Tag' : 'Tage'}</small></div><p class="small">Alle Trainings aus Plänen und Routinen haben jetzt ein Drittel weniger Sätze und sind etwa 10 % leichter. So erholen sich Muskeln, Sehnen und Nerven – danach geht es stärker weiter.</p><button class="btn sm ghost" data-deload="0">Vorzeitig beenden</button></section>`
    : dl.due ? `<section class="card gdeload"><h2>🌿 Zeit für eine Entlastungswoche</h2><p class="small">${esc(dl.why)}. Eine Woche mit weniger Sätzen und leichterem Gewicht beugt Plateaus und Überlastung vor.</p><div class="row"><button class="btn sm pri" data-deload="1">Entlastungswoche starten</button><button class="btn sm ghost" data-deload="later">Später</button></div></section>` : '';
  const hideDl = sessionStorage.getItem('gymDlLater') === '1' && !dl.on;
  return `${hideDl ? '' : deload}<section class="card gcoach"><div class="row between"><h2>🚴 Rad &amp; Kraft</h2><span class="gleg ${tip.legs < 50 ? 'bad' : tip.legs < 80 ? 'mid' : 'ok'}">🦵 ${tip.legs} %</span></div>
    ${tip.tips.map(([k, t]) => `<p class="gtipl ${k}">${k === 'warn' ? '⚠️' : k === 'info' ? 'ℹ️' : '✅'} ${esc(t)}</p>`).join('')}
    <p class="small muted">Beine erholt (aus Krafttraining${rides.length ? ' und deinen Fahrten' : ''})${tip.ride24 ? ` · Rad letzte 24 h: ${tip.ride24} TSS` : ''}${bike ? ` · nächste Rad-Einheit: ${esc(bike.name)}` : ''}</p></section>`;
}
function bodyCard(reg) {
  const R = K.recovery(K.fatigue(rides)), V = K.muscleSets(7), vals = bodyMode === 'rec' ? R : V;
  const low = K.MAP_MUSCLES.filter(m => R[m] < 80).sort((a, b) => R[a] - R[b]).slice(0, 4);
  const legend = bodyMode === 'rec' ? `<div class="gbleg"><span><i style="background:#ef4458"></i>unter 50 %</span><span><i style="background:#f5c542"></i>50–80 %</span><span><i style="background:#4fd18b"></i>erholt</span></div>`
    : `<div class="gbleg"><span><i style="background:rgba(255,106,61,.45)"></i>1–4</span><span><i style="background:#f5c542"></i>5–9</span><span><i style="background:#4fd18b"></i>10–20</span><span><i style="background:#ef4458"></i>über 20 Sätze</span></div>`;
  return `<section class="card"><div class="row between"><h2>Muskeln</h2><div class="seg sm">${[['rec', 'Erholung'], ['vol', 'Sätze · 7 Tage']].map(([k, l]) => `<button aria-pressed="${bodyMode === k}" data-bmode="${k}">${l}</button>`).join('')}</div></div>
    ${K.bodyMap(vals, bodyMode)}${legend}
    ${bodyMode === 'rec' ? (low.length ? `<p class="small">Noch nicht ganz erholt: ${low.map(m => `<b>${esc(MUSCLES[m])}</b> ${R[m]} %`).join(' · ')}</p>` : '<p class="small">Alles erholt – freie Wahl! 💪</p>') : regionBars(reg)}</section>`;
}
function regionBars(reg) {
  return `<div class="gregs">${REGIONS.filter(r => r[0] !== 'mobility').map(([k, l, i]) => { const v = reg[k] || 0, w = Math.min(100, v / 20 * 100); return `<div class="greg"><span>${i} ${l}</span><div class="gregbar"><i style="width:${w}%" class="${v >= 10 ? 'ok' : v > 0 ? 'lo' : ''}"></i><em style="left:50%"></em></div><b class="num">${Math.round(v * 2) / 2}</b></div>`; }).join('')}</div>`;
}
const routineRow = r => `<div class="groutine"><div><b>${esc(r.name)}</b><small>${r.items.length} Übungen${r.days?.length ? ' · ' + r.days.map(d => DAYS[d]).join(', ') : ''}${r.last ? ' · zuletzt ' + new Date(r.last).toLocaleDateString(document.documentElement.lang, { day: 'numeric', month: 'short' }) : ''}</small></div><div class="row"><button class="btn sm ghost" data-redit="${r.id}" aria-label="Bearbeiten">✎</button><button class="btn sm pri" data-rstart="${r.id}">▶</button></div></div>`;

/* ---------- Übungen ---------- */
function exercises() {
  const L = filterEx(exState), reha = exState.cat === 'reha';
  let list;
  if (reha) { // nach Teilen der Vorlage gruppiert
    list = Object.keys(RPARTS).map(p => { const items = L.filter(e => e.part === p); return items.length ? `<h3 class="ggrp">Teil ${p}: ${esc(RPARTS[p])} ${phaseTag(items[0])}</h3><div class="gexgrid">${items.map(exCard).join('')}</div>` : ''; }).join('');
  } else list = `<div class="gexgrid">${L.map(exCard).join('')}</div>`;
  return `<section class="pagehead"><div><h1>Übungen</h1><p class="muted">${Object.keys(EX).length} Übungen mit Anleitung · tippen für Details</p></div><button class="btn sm" data-newex>＋ Eigene</button></section>
    <input class="ginput" type="search" placeholder="Übung, Muskel oder Gerät suchen …" data-exq value="${esc(exState.q)}">
    ${catSeg(exState.cat)}${regSeg(exState.region)}
    ${reha ? rehaInfo() : ''}
    ${exState.cat === 'home' ? `<p class="small muted">Passend zu deiner Ausrüstung zuhause: ${(G.settings.equip || HOME_DEFAULT).map(q => EQUIP[q]?.[0]).join(', ')}. <a href="#/gymtools">Ändern</a></p>` : ''}
    ${L.length ? list : '<p class="muted">Keine Übung gefunden.</p>'}`;
}
const exCard = e => `<button class="gexcard" data-exinfo="${e.id}">${thumb(e)}<b>${exLine(e)}</b><small>${esc(muscLine(e))}</small>${G.favs.includes(e.id) ? '<i class="gfav">★</i>' : ''}</button>`;
function rehaInfo() {
  return `<section class="card greha"><h2>🩹 ${esc(REHA_INFO.title)}</h2><p class="muted">${esc(REHA_INFO.sub)}</p>
    <p><b>Material:</b> ${esc(REHA_INFO.material)}</p>
    <div class="gimp"><b>Wichtig</b><p>${esc(REHA_INFO.important)}</p><ul>${REHA_INFO.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>
    <details><summary>So liest du die Abbildungen</summary><ul class="glegend">${REHA_INFO.legend.map(([c, t]) => `<li><i style="background:${c}"></i>${esc(t)}</li>`).join('')}</ul><p class="small muted">Die Zeichnungen sind schematisch und zeigen den Bewegungsablauf. Bei Übungen mit einer Seite gilt sie für die operierte Schulter, die gesunde Seite wird bei Bedarf spiegelbildlich trainiert. Bei Fragen zur Ausführung gilt die Anleitung von Physio oder Arzt.</p></details>
    <details><summary>Trainingsplan und Warnzeichen</summary><dl class="gdl">${REHA_INFO.plan.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><div class="gwarn"><b>Warnzeichen</b><br>${esc(REHA_INFO.warn)}</div></details>
    <div class="row"><button class="btn sm pri" data-pstart="reha-mid">Plan mittlere Phase</button><button class="btn sm" data-pstart="reha-late">Plan späte Phase</button><button class="btn sm" data-rehapick>Eigene Auswahl</button></div></section>`;
}
async function newCustomEx(prefill = {}) {
  const S = sheet(`<h2>Eigene Übung</h2><label class="gfield">Name <input class="ginput" data-n value="${esc(prefill.n || '')}"></label>
    <label class="gfield">Hauptmuskel <select class="ginput" data-m>${Object.entries(MUSCLES).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
    <label class="gfield">Gerät <select class="ginput" data-eq>${Object.entries(EQUIP).map(([k, [l, i]]) => `<option value="${k}">${i} ${esc(l)}</option>`).join('')}</select></label>
    <label class="gfield">Art <select class="ginput" data-t><option value="w">Gewicht × Wiederholungen</option><option value="r">Wiederholungen</option><option value="t">Zeit</option></select></label>
    <label class="gfield">Anleitung oder Notiz <textarea class="ginput" rows="3" data-h></textarea></label>
    <div class="row end"><button class="btn" data-close>Abbrechen</button><button class="btn pri" data-ok>Anlegen</button></div>`, { cls: 'small' });
  S.el.querySelector('[data-ok]').onclick = () => {
    const n = S.el.querySelector('[data-n]').value.trim(); if (!n) { toast('Bitte einen Namen eingeben'); return; }
    const e = { id: 'c' + uid(), n, m: [S.el.querySelector('[data-m]').value], s: [], eq: [S.el.querySelector('[data-eq]').value], type: S.el.querySelector('[data-t]').value, how: S.el.querySelector('[data-h]').value.trim() ? [S.el.querySelector('[data-h]').value.trim()] : [], dose: '3×10', rest: 90, lvl: 1 };
    G.custom.push(e); EX[e.id] = { ...e, src: 'custom' }; save(); toast('Übung angelegt'); S.close(e.id); draw();
  };
  return S.done;
}

/* ---------- Pläne und Routinen ---------- */
function plans() {
  const act = G.prog && program(G.prog.id);
  const pcard = p => `<button class="gprog${act?.id === p.id ? ' on' : ''}" data-pinfo="${p.id}"><span class="gpi">${p.ico}</span><span class="gpt"><b>${esc(p.n)}</b><small>${p.perWeek}× pro Woche · ${totalWeeks(p)} Wochen · ${'●'.repeat(p.lvl)}${'○'.repeat(3 - p.lvl)}</small></span>${act?.id === p.id ? '<i class="gtag on">aktiv</i>' : ''}</button>`;
  const grp = (t, place) => `<h3 class="ggrp">${t}</h3><div class="gprogs">${PROGRAMS.filter(p => p.place === place).map(pcard).join('')}</div>`;
  return `<section class="pagehead"><div><h1>Pläne</h1><p class="muted">Eigene Routinen und fertige Trainingspläne</p></div></section>
    <section class="card"><div class="row between"><h2>Meine Routinen</h2><button class="btn sm" data-newroutine>＋ Neu</button></div>
      ${G.routines.length ? G.routines.map(routineRow).join('') : '<p class="small muted">Noch keine Routine. Stelle Übungen zusammen, lege Wochentage fest und starte sie mit einem Tipp – zum Beispiel deine Reha-Auswahl wie im Ausfüllbogen.</p>'}
      <div class="row"><button class="btn sm ghost" data-empty>⚡ Freies Training ohne Vorlage</button><button class="btn sm ghost" data-rehapick>🩹 Reha-Auswahl zusammenstellen</button><button class="btn sm ghost" data-assist>🧭 Plan-Assistent</button></div></section>
    ${act ? `<section class="card gcardhi"><div class="row between"><div><small class="gkick">Aktiver Plan</small><h2>${act.ico} ${esc(act.n)}</h2></div><button class="btn sm ghost" data-pstop>Beenden</button></div><div class="gpbar"><i style="width:${Math.round((G.prog.idx || 0) / totalSessions(act) * 100)}%"></i></div><p class="small muted">${G.prog.idx || 0} von ${totalSessions(act)} Einheiten erledigt · gestartet ${new Date(G.prog.start).toLocaleDateString(document.documentElement.lang)}</p></section>` : ''}
    ${grp('🏋️ Studio', 'gym')}${grp('📈 Prozent und Maximalkraft', 'pct')}${grp('🚴 Für Radfahrer', 'bike')}${grp('🏠 Zuhause', 'home')}${grp('🎿 Andere Sportarten und Alltag', 'sport')}${grp('🦵 Reha und Vorbeugung', 'prehab')}${grp('🩹 Schulter-Reha', 'reha')}`;
}
function programSheet(id) {
  const p = program(id), act = G.prog?.id === id;
  const S = sheet(`<div class="gphero"><span>${p.ico}</span><div><h2>${esc(p.n)}</h2><small>${p.perWeek}× pro Woche · ${totalWeeks(p)} Wochen · ${{ gym: 'Studio', home: 'Zuhause', reha: 'Reha', prehab: 'Reha und Vorbeugung', sport: 'Sport und Alltag', bike: 'Für Radfahrer', pct: 'Prozent-Programm' }[p.place]}</small></div></div>
    <p>${esc(p.desc)}</p>${p.reha ? `<p class="gwarn">⚠️ ${esc(REHA_INFO.important)}</p>` : ''}
    ${p.tips?.length ? `<ul class="gtips">${p.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${p.blocks.map(b => `${b.n ? `<h3 class="ggrp">${esc(b.n)}</h3>` : ''}${b.sessions.map(s => `<div class="gsess"><div class="row between"><b>${esc(s.n)}</b><button class="btn xs ghost" data-copy="${esc(s.n)}">Als Routine kopieren</button></div>${s.items.map(([eid, d]) => { const e = ex(eid); return `<button class="gminirow" data-exinfo="${eid}">${thumb(e)}<span class="gmn">${exLine(e)}</span><small>${esc(d)}</small></button>`; }).join('')}</div>`).join('')}`).join('')}
    <div class="row end gstick">${act ? '<button class="btn" data-close>Schließen</button><button class="btn pri" data-go>Nächste Einheit starten</button>' : `<button class="btn" data-close>Schließen</button><button class="btn pri" data-pstart2>Plan starten</button>`}</div>`, { cls: 'tall' });
  S.el.onclick = async e => {
    const c = e.target.closest('[data-copy]'), xi = e.target.closest('[data-exinfo]');
    if (xi) { showExercise(xi.dataset.exinfo); return; }
    if (c) { const s = p.blocks.flatMap(b => b.sessions).find(s => s.n === c.dataset.copy); G.routines.push({ id: uid(), name: s.n, days: [], items: s.items.map(([eid, d, r]) => ({ ex: eid, dose: d, rest: r ?? ex(eid).rest })) }); save(); toast('Als Routine gespeichert – unter Pläne bearbeiten'); return; }
    if (e.target.closest('[data-pstart2]')) { if (await startProgram(id)) { S.close(); draw(); } }
    if (e.target.closest('[data-go]')) { S.close(); startNext(); }
  };
}
async function startProgram(id) {
  const p = program(id);
  if (G.prog && G.prog.id !== id && !(await ask('Plan wechseln?', `${program(G.prog.id)?.n}: Plan wird beendet. Dein Verlauf bleibt erhalten.`, 'Wechseln'))) return false;
  G.prog = { id, idx: 0, start: new Date().toISOString() }; save(); toast(`${p.ico} Plan gestartet: ${p.n}`); return true;
}
function startNext() {
  const nx = C.nextProgramSession(); if (!nx || nx.done) return;
  const items = nx.p.reha && nx.p.place === 'prehab' ? nx.s.items.map(([id, d, r]) => [id, d, r, { pain: 0 }]) : nx.s.items;
  startWorkout(C.buildWorkout({ name: nx.s.n, items, pid: nx.p.id, pidx: nx.idx }), refresh);
}
function startRoutine(id) { const r = G.routines.find(r => r.id === id); if (r) startWorkout(C.buildWorkout({ name: r.name, items: r.items.map(it => [it.ex, it.dose, it.rest, { ss: it.ss, tempo: it.tempo }]), rid: r.id }), refresh); }
function routineEditor(r0, tpl) {
  const r = r0 ? JSON.parse(JSON.stringify(r0)) : tpl || { id: uid(), name: 'Neue Routine', days: [], items: [] };
  const S = sheet('<div data-ed></div>', { cls: 'tall' });
  const drawEd = () => {
    S.el.querySelector('[data-ed]').innerHTML = `<h2>${r0 ? 'Routine bearbeiten' : 'Neue Routine'}</h2>
      <label class="gfield">Name <input class="ginput" data-rn value="${esc(r.name)}"></label>
      <div class="gfield">Wochentage<div class="gchips">${DAYS.map((d, i) => `<button class="gchipb${r.days.includes(i) ? ' on' : ''}" data-day="${i}">${d}</button>`).join('')}</div></div>
      <div class="gritems">${r.items.map((it, i) => { const e = ex(it.ex); return `<div class="grit" data-k="${i}">${thumb(e)}<div class="gritn"><b>${exLine(e)}</b><div class="row"><input class="ginput sm" data-dose value="${esc(it.dose || e.dose || '3×10')}" aria-label="Sätze × Wiederholungen"><select class="ginput sm" data-rest>${[30, 45, 60, 90, 120, 150, 180, 240].map(s => `<option value="${s}" ${+it.rest === s ? 'selected' : ''}>${fmtSec(s)} Pause</option>`).join('')}</select></div></div><div class="gritb"><button class="btn xs ghost" data-up ${i ? '' : 'disabled'}>↑</button><button class="btn xs ghost" data-dn ${i < r.items.length - 1 ? '' : 'disabled'}>↓</button><button class="btn xs ghost danger" data-rm>✕</button></div></div>`; }).join('') || '<p class="small muted">Noch keine Übungen.</p>'}</div>
      <p class="small muted">Dosierung als „Sätze×Wiederholungen“, z. B. 3×8–12, 3×15 oder 3×30 s.</p>
      <div class="row"><button class="btn" data-addx>＋ Übungen hinzufügen</button></div>
      <div class="row end gstick">${r0 ? '<button class="btn danger ghost" data-rdel>Löschen</button><button class="btn ghost" data-rdup>Kopieren</button>' : ''}<button class="btn" data-close>Abbrechen</button><button class="btn pri" data-rsave>Speichern</button></div>`;
  };
  drawEd();
  S.el.addEventListener('input', e => { const k = e.target.closest('[data-k]'); if (e.target.dataset.rn != null) r.name = e.target.value; else if (k && e.target.dataset.dose != null) r.items[+k.dataset.k].dose = e.target.value; else if (k && e.target.dataset.rest != null) r.items[+k.dataset.k].rest = +e.target.value; });
  S.el.addEventListener('click', async e => {
    const k = e.target.closest('[data-k]'), i = k ? +k.dataset.k : -1, d = e.target.closest('[data-day]');
    if (d) { const n = +d.dataset.day; r.days = r.days.includes(n) ? r.days.filter(x => x !== n) : [...r.days, n].sort(); drawEd(); }
    else if (e.target.closest('[data-up]')) { [r.items[i - 1], r.items[i]] = [r.items[i], r.items[i - 1]]; drawEd(); }
    else if (e.target.closest('[data-dn]')) { [r.items[i + 1], r.items[i]] = [r.items[i], r.items[i + 1]]; drawEd(); }
    else if (e.target.closest('[data-rm]')) { r.items.splice(i, 1); drawEd(); }
    else if (e.target.closest('[data-addx]')) { const ids = await pickExercises(); if (ids?.length) { r.items.push(...ids.map(id => ({ ex: id, dose: ex(id).dose || '3×10', rest: ex(id).rest || G.settings.rest }))); drawEd(); } }
    else if (e.target.closest('[data-rsave]')) { if (!r.items.length) { toast('Bitte mindestens eine Übung hinzufügen'); return; } const j = G.routines.findIndex(x => x.id === r.id); if (j >= 0) G.routines[j] = r; else G.routines.push(r); save(); toast('Routine gespeichert'); S.close(); draw(); }
    else if (e.target.closest('[data-rdel]')) { if (await ask('Routine löschen?', r.name, 'Löschen', true)) { G.routines = G.routines.filter(x => x.id !== r.id); C.forget('r:' + r.id); save(); S.close(); draw(); } }
    else if (e.target.closest('[data-rdup]')) { G.routines.push({ ...JSON.parse(JSON.stringify(r)), id: uid(), name: r.name + ' (Kopie)' }); save(); toast('Kopie angelegt'); S.close(); draw(); }
  });
}
async function rehaPick() {
  const ids = await pickExercises({ title: 'Reha-Übungen auswählen (6–8)', cat: 'reha' }); if (!ids?.length) return;
  if (ids.length > 8) toast('Tipp: 6–8 Übungen pro Einheit, alle 2–3 Wochen einige austauschen', 5000);
  routineEditor(null, { id: uid(), name: 'Meine Reha-Auswahl', days: [0, 2, 4], items: ids.map(id => ({ ex: id, dose: ex(id).dose || '3×12', rest: 60 })) });
}

/* ---------- Verlauf, Statistik, Körper ---------- */
function logPage() {
  const seg = `<div class="seg sm gseg">${[['list', 'Trainings'], ['stats', 'Statistik'], ['body', 'Körper']].map(([k, l]) => `<button aria-pressed="${logView === k}" data-lv="${k}">${l}</button>`).join('')}</div>`;
  return `<section class="pagehead"><div><h1>Verlauf</h1><p class="muted">${G.logs.length} Trainings gespeichert</p></div></section>${seg}${logView === 'list' ? logList() : logView === 'stats' ? stats() : body()}`;
}
function logList() {
  if (!G.logs.length) return '<section class="card"><p class="muted">Noch keine Trainings. Starte unter „Heute“ dein erstes!</p></section>';
  const days = new Set(G.logs.map(l => C.dayKey(l.start))), now = new Date(), first = new Date(now.getFullYear(), now.getMonth(), 1), off = (first.getDay() + 6) % 7, n = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const cal = `<div class="gcal">${DAYS.map(d => `<small>${d}</small>`).join('')}${'<span></span>'.repeat(off)}${Array.from({ length: n }, (_, i) => { const k = C.dayKey(new Date(now.getFullYear(), now.getMonth(), i + 1)); return `<span class="${days.has(k) ? 'on' : ''}${i + 1 === now.getDate() ? ' now' : ''}">${i + 1}</span>`; }).join('')}</div>`;
  return `<section class="card"><h2>${now.toLocaleDateString(document.documentElement.lang, { month: 'long', year: 'numeric' })}</h2>${cal}</section>
    <div class="glogs">${[...G.logs].sort((a, b) => a.start < b.start ? 1 : -1).map(l => `<button class="glog" data-log="${l.id}"><span class="gld"><b>${new Date(l.start).getDate()}</b><small>${new Date(l.start).toLocaleDateString(document.documentElement.lang, { month: 'short' })}</small></span><span class="glt"><b>${esc(l.name)}</b><small>${C.durMin(l)} min · ${C.workSets(l)} Sätze${C.volume(l) ? ' · ' + fmtKg(Math.round(C.volume(l))) + ' kg' : ''}${l.feel ? ' · ' + ['', '😫', '😮‍💨', '🙂', '💪', '🔥'][l.feel] : ''}</small></span>${l.prs?.length ? `<i class="gtag pr">🏅 ${l.prs.length}</i>` : ''}</button>`).join('')}</div>
    <div class="row"><button class="btn sm ghost" data-csv>⬇ Als CSV exportieren</button></div>`;
}
function logSheet(id) {
  const l = G.logs.find(x => x.id === id); if (!l) return;
  const S = sheet(`<h2>${esc(l.name)}</h2><p class="muted">${fmtDate(l.start)} · ${C.durMin(l)} min</p>
    <div class="gstats"><div><b class="num">${C.workSets(l)}</b><small>Sätze</small></div><div><b class="num">${fmtKg(Math.round(C.volume(l)))}</b><small>kg bewegt</small></div><div><b class="num">${l.items.length}</b><small>Übungen</small></div></div>
    ${l.prs?.length ? `<div class="gprs"><h3>🏅 Bestwerte</h3>${l.prs.map(t => `<div>${esc(t)}</div>`).join('')}</div>` : ''}
    ${l.items.map(it => { const e = ex(it.ex); return `<div class="glogex"><button class="gminirow" data-exinfo="${it.ex}">${thumb(e)}<span class="gmn">${exLine(e)}</span></button><div class="glsets">${it.sets.map((s, j) => `<span class="${s.t !== 'n' ? 'st-' + s.t : ''}">${j + 1}. ${setTxt(s, e)}${s.rpe ? ' @' + s.rpe : ''}</span>`).join('')}</div>${it.pain != null ? `<small>Schmerz: ${it.pain}/10</small>` : ''}${it.note ? `<small>📝 ${esc(it.note)}</small>` : ''}</div>`; }).join('')}
    ${l.note ? `<p>📝 ${esc(l.note)}</p>` : ''}
    <div class="row end gstick"><button class="btn danger ghost" data-ldel>Löschen</button><button class="btn" data-lroutine>Als Routine</button><button class="btn pri" data-lagain>Wiederholen</button></div>`, { cls: 'tall' });
  S.el.onclick = async e => {
    const xi = e.target.closest('[data-exinfo]'); if (xi) { showExercise(xi.dataset.exinfo); return; }
    if (e.target.closest('[data-ldel]')) { if (await ask('Training löschen?', l.name, 'Löschen', true)) { G.logs = G.logs.filter(x => x.id !== id); C.forget('l:' + id); save(); S.close(); draw(); } }
    if (e.target.closest('[data-lagain]')) { S.close(); startWorkout(C.buildWorkout({ name: l.name, items: l.items.map(it => [it.ex, `${it.sets.filter(s => s.t !== 'w').length || it.sets.length}×${ex(it.ex).type === 't' ? (it.sets[0]?.sec || 30) + ' s' : it.sets.at(-1)?.reps || 10}`, it.rest]) }), refresh); }
    if (e.target.closest('[data-lroutine]')) { G.routines.push({ id: uid(), name: l.name, days: [], items: l.items.map(it => ({ ex: it.ex, dose: `${it.sets.filter(s => s.t !== 'w').length || it.sets.length}×${ex(it.ex).type === 't' ? (it.sets[0]?.sec || 30) + ' s' : it.sets.at(-1)?.reps || 10}`, rest: it.rest })) }); save(); toast('Als Routine gespeichert'); }
  };
}
function stats() {
  const used = [...new Set(G.logs.flatMap(l => l.items.map(it => it.ex)))].map(ex).filter(e => e.type === 'w' || C.history(e.id).length > 1);
  if (!statEx && used.length) statEx = used[0].id;
  const e = statEx && ex(statEx), h = statEx ? C.history(statEx).slice().reverse() : [];
  const pts = !e ? [] : h.map(x => ({ t: x.date, v: e.type === 'w' ? Math.max(0, ...x.sets.filter(C.isWork).map(s => C.e1rm(+s.kg, +s.reps))) : e.type === 't' ? Math.max(...x.sets.map(s => +s.sec || 0)) : Math.max(...x.sets.map(s => +s.reps || 0)) })).filter(p => p.v);
  const b = e ? C.bests(statEx) : null, reg = C.regionSets(30);
  return `<section class="card"><h2>Trainings pro Woche</h2><canvas class="gchart" data-ch="weeks"></canvas></section>
    <section class="card"><h2>Volumen pro Woche (kg)</h2><canvas class="gchart" data-ch="vol"></canvas></section>
    <section class="card"><div class="row between"><h2>Muskeln · 30 Tage</h2><span class="small muted">Sätze</span></div>${regionBars(Object.fromEntries(Object.entries(reg).map(([k, v]) => [k, v / 4])))}<p class="small muted">Durchschnitt pro Woche.</p></section>
    <section class="card"><h2>Fortschritt je Übung</h2>${used.length ? `<select class="ginput" data-statex>${used.map(x => `<option value="${x.id}" ${x.id === statEx ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select>
      ${e.type === 'w' ? `<div class="gstats"><div><b class="num">${fmtKg(b.kg)}</b><small>Max kg</small></div><div><b class="num">${fmtKg(Math.round(b.e1rm * 2) / 2)}</b><small>1RM geschätzt</small></div><div><b class="num">${fmtKg(Math.round(b.sessVol))}</b><small>Bestes Volumen</small></div></div>` : ''}
      <p class="small muted">${e.type === 'w' ? 'Geschätztes Maximalgewicht (1RM) je Training' : e.type === 't' ? 'Längste Zeit je Training' : 'Meiste Wiederholungen je Training'}</p>${lineSvg(pts, e.type === 't' ? { fmt: fmtSec } : e.type === 'r' ? { fmt: v => v } : { unit: ' kg' })}` : '<p class="small muted">Sobald du trainiert hast, siehst du hier deine Fortschritte.</p>'}</section>
    ${recordsTable()}`;
}
function recordsTable() {
  const rows = [...new Set(G.logs.flatMap(l => l.items.map(it => it.ex)))].map(id => ({ e: ex(id), b: C.bests(id) })).filter(r => r.e.type === 'w' && r.b.kg).sort((a, b) => b.b.e1rm - a.b.e1rm).slice(0, 12);
  if (!rows.length) return '';
  return `<section class="card"><h2>🏅 Bestwerte</h2><div class="grec">${rows.map(({ e, b }) => `<button data-exinfo="${e.id}"><span>${esc(e.n)}</span><b class="num">${fmtKg(b.kg)} kg</b><small>1RM ≈ ${fmtKg(Math.round(b.e1rm * 2) / 2)}</small></button>`).join('')}</div></section>`;
}
function drawCharts() {
  const cw = host?.querySelector('[data-ch="weeks"]'), cv = host?.querySelector('[data-ch="vol"]'); if (!cw) return;
  const ws = C.weekStart(), weeks = Array.from({ length: 12 }, (_, i) => new Date(ws.getTime() - (11 - i) * 7 * 864e5));
  const inW = (l, w) => { const d = new Date(l.start); return d >= w && d < new Date(w.getTime() + 7 * 864e5); };
  const lbl = w => `${w.getDate()}.${w.getMonth() + 1}.`;
  barChart(cw, weeks.map((w, i) => ({ l: lbl(w), v: G.logs.filter(l => inW(l, w)).length, hl: i === 11 })));
  barChart(cv, weeks.map((w, i) => ({ l: lbl(w), v: Math.round(G.logs.filter(l => inW(l, w)).reduce((a, l) => a + C.volume(l), 0)), hl: i === 11 })), { color: '#3fa7f5', fmt: v => v >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + 't' : v });
}
const BODY = [['kg', 'Gewicht', 'kg'], ['bf', 'Körperfett', '%'], ['chest', 'Brust', 'cm'], ['waist', 'Taille', 'cm'], ['hips', 'Hüfte', 'cm'], ['arm', 'Oberarm', 'cm'], ['thigh', 'Oberschenkel', 'cm']];
function body() {
  const B = [...G.body].sort((a, b) => a.d < b.d ? -1 : 1), last = B.at(-1), first = B[0];
  const diff = k => last && first && last[k] != null && first[k] != null && B.length > 1 ? (last[k] - first[k]) : null;
  return `<section class="card"><div class="row between"><h2>Körpermaße</h2><button class="btn sm pri" data-bodyadd>＋ Eintragen</button></div>
    ${last ? `<div class="gstats">${BODY.filter(([k]) => last[k] != null).map(([k, l, u]) => { const d = diff(k); return `<div><b class="num">${fmtKg(last[k])}</b><small>${l} (${u})${d ? ` <span class="${d < 0 ? 'dn' : 'up'}">${d > 0 ? '+' : ''}${fmtKg(Math.round(d * 10) / 10)}</span>` : ''}</small></div>`; }).join('')}</div>` : '<p class="small muted">Trage regelmäßig Gewicht und Umfänge ein, um Veränderungen zu sehen.</p>'}
    ${B.filter(b => b.kg).length > 1 ? `<h3>Gewicht</h3>${lineSvg(B.filter(b => b.kg).map(b => ({ t: b.d, v: b.kg })), { unit: ' kg' })}` : ''}
    ${B.filter(b => b.waist).length > 1 ? `<h3>Taille</h3>${lineSvg(B.filter(b => b.waist).map(b => ({ t: b.d, v: b.waist })), { unit: ' cm' })}` : ''}</section>
    ${B.length ? `<section class="card"><h2>Einträge</h2><div class="gbodyl">${B.slice().reverse().map(b => `<div><span>${new Date(b.d).toLocaleDateString(document.documentElement.lang, { dateStyle: 'medium' })}</span><small>${BODY.filter(([k]) => b[k] != null).map(([k, l, u]) => `${l} ${fmtKg(b[k])} ${u}`).join(' · ')}</small><button class="btn xs ghost" data-bdel="${b.d}">✕</button></div>`).join('')}</div></section>` : ''}`;
}
function bodySheet() {
  const last = [...G.body].sort((a, b) => a.d < b.d ? -1 : 1).at(-1) || {};
  const S = sheet(`<h2>Körpermaße eintragen</h2><label class="gfield">Datum <input class="ginput" type="date" data-d value="${C.dayKey()}"></label>
    <div class="gbodyf">${BODY.map(([k, l, u]) => `<label class="gfield">${l} (${u}) <input class="ginput num" inputmode="decimal" data-b="${k}" placeholder="${last[k] != null ? fmtKg(last[k]) : ''}" value="${k === 'kg' && !last.kg ? profile.kg || '' : ''}"></label>`).join('')}</div>
    <label class="check"><input type="checkbox" data-prof checked> Gewicht auch ins Fahrerprofil übernehmen (für Watt/kg)</label>
    <div class="row end"><button class="btn" data-close>Abbrechen</button><button class="btn pri" data-ok>Speichern</button></div>`, { cls: 'small' });
  S.el.querySelector('[data-ok]').onclick = () => {
    const d = S.el.querySelector('[data-d]').value || C.dayKey(), e = { d };
    for (const [k] of BODY) { const v = S.el.querySelector(`[data-b="${k}"]`).value.replace(',', '.'); if (v !== '' && !isNaN(+v)) e[k] = +v; }
    if (Object.keys(e).length < 2) { toast('Bitte mindestens einen Wert eintragen'); return; }
    G.body = G.body.filter(b => b.d !== d); G.body.push(e); save();
    if (e.kg && S.el.querySelector('[data-prof]').checked && e.kg >= 20 && e.kg <= 250) { profile.kg = e.kg; saveProfile(); }
    toast('Gespeichert'); S.close(); if (sec === 'log') draw();
  };
}

/* ---------- Werkzeuge ---------- */
const TPRE = { tabata: ['Tabata', 20, 10, 8], emom: ['EMOM 10', 60, 0, 10], t3030: ['30/30', 30, 30, 10], t4020: ['40/20', 40, 20, 8], rest: ['Nur Pause', 0, 90, 1] };
let T = { work: 20, rest: 10, rounds: 8, prep: 10 };
function tools() {
  const st = G.settings, have = st.equip || HOME_DEFAULT;
  return `<section class="pagehead"><div><h1>Werkzeuge</h1><p class="muted">Timer, Rechner und Einstellungen</p></div></section>
    <section class="card gtimer"><h2>⏱️ Intervall-Timer</h2><div class="gchips">${Object.entries(TPRE).map(([k, [l]]) => `<button class="gchipb" data-tpre="${k}">${l}</button>`).join('')}</div>
      <div class="gtset"><label class="gfield">Belastung (s)<input class="ginput num" inputmode="numeric" data-tv="work" value="${T.work}"></label><label class="gfield">Pause (s)<input class="ginput num" inputmode="numeric" data-tv="rest" value="${T.rest}"></label><label class="gfield">Runden<input class="ginput num" inputmode="numeric" data-tv="rounds" value="${T.rounds}"></label><label class="gfield">Vorlauf (s)<input class="ginput num" inputmode="numeric" data-tv="prep" value="${T.prep}"></label></div>
      <div class="gtdisp" data-tdisp><small>Bereit</small><b class="num">${fmtClock(T.work)}</b><span>Runde 0/${T.rounds}</span></div>
      <div class="row"><button class="btn pri big" data-tgo>▶ Start</button><button class="btn" data-treset>Zurücksetzen</button></div></section>
    <section class="card"><h2>🏋️ 1RM-Rechner</h2><p class="small muted">Schätzt dein Maximalgewicht für eine Wiederholung aus einem schweren Satz.</p><div class="row"><label class="gfield">Gewicht (kg)<input class="ginput num" inputmode="decimal" data-rm="kg" value="80"></label><label class="gfield">Wiederholungen<input class="ginput num" inputmode="numeric" data-rm="reps" value="5"></label></div><div data-rmout>${rmTable(80, 5)}</div></section>
    <section class="card"><h2>🧮 Scheibenrechner</h2><div class="row"><label class="gfield">Gesamtgewicht (kg)<input class="ginput num" inputmode="decimal" data-pl="kg" value="100"></label><label class="gfield">Stange (kg)<input class="ginput num" inputmode="decimal" data-pl="bar" value="${st.bar}"></label></div><div data-plout>${platesHtml(100, st.bar)}</div></section>
    <section class="card"><h2>🔥 Aufwärmrechner</h2><label class="gfield">Arbeitsgewicht Langhantel (kg)<input class="ginput num" inputmode="decimal" data-wu value="100"></label><div data-wuout>${wuHtml(100)}</div></section>
    <section class="card"><h2>⚙️ Einstellungen</h2>
      <label class="gfield">Standard-Pause<select class="ginput" data-set="rest">${[45, 60, 90, 120, 150, 180].map(s => `<option value="${s}" ${st.rest === s ? 'selected' : ''}>${fmtSec(s)}</option>`).join('')}</select></label>
      ${[['autoRest', 'Pausentimer nach jedem Satz automatisch starten'], ['sound', '🔊 Töne'], ['vib', '📳 Vibration'], ['wake', '☀️ Bildschirm während des Trainings anlassen'], ['restNotif', '🔔 Pause im Sperrbildschirm anzeigen (Meldung mit Endzeit, Ton am Ende)'], ['loadPmc', '🚴 Krafttraining in Fitness und Form der Radfahrten einrechnen'], ['autoWarm', '🔥 Vor jedem Training automatisch passend aufwärmen (ca. 5 min)']].map(([k, l]) => `<label class="check"><input type="checkbox" data-setb="${k}" ${(k === 'autoWarm' ? st[k] !== false : st[k]) ? 'checked' : ''}> ${l}</label>`).join('')}
      <label class="gfield">Anstrengung je Satz erfassen<select class="ginput" data-set="effort">${[['', 'Aus'], ['rir', 'RIR – Wiederholungen im Tank (empfohlen)'], ['rpe', 'RPE – gefühlte Anstrengung 6–10']].map(([v, l]) => `<option value="${v}" ${K.effMode() === v ? 'selected' : ''}>${l}</option>`).join('')}</select><small>Mit RIR oder RPE passt die App das Gewicht der nächsten Sätze und des nächsten Trainings automatisch an.</small></label>
      <label class="gfield">Langhantel-Stange (kg)<input class="ginput num" inputmode="decimal" data-set="bar" value="${st.bar}"></label>
      <div class="gfield">Verfügbare Scheiben (kg)<div class="gchips">${[25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5].map(p => `<button class="gchipb${st.plates.includes(p) ? ' on' : ''}" data-plate="${p}">${fmtKg(p)}</button>`).join('')}</div></div>
      <div class="gfield">Meine Ausrüstung zuhause<div class="gchips">${Object.entries(EQUIP).filter(([k]) => !['none', 'machine', 'cable'].includes(k)).map(([k, [l, i]]) => `<button class="gchipb${have.includes(k) ? ' on' : ''}" data-equip="${k}">${i} ${l}</button>`).join('')}</div></div>
      <label class="gfield">Operierte Schulter (Reha)<select class="ginput" data-set="side"><option value="r" ${st.side === 'r' ? 'selected' : ''}>Rechts</option><option value="l" ${st.side === 'l' ? 'selected' : ''}>Links</option></select></label>
      <p class="small muted">Die Reha-Abbildungen zeigen die operierte Schulter rechts. Ist es bei dir die linke, gelten die Bewegungen spiegelbildlich.</p></section>
    <section class="card"><h2>📄 Bericht für Trainer oder Physio</h2><p class="small muted">Übersicht, Fortschritt je Übung, Schmerzverlauf, Körperwerte und alle Einheiten – zum Drucken oder als PDF speichern.</p><div class="row"><select class="ginput" data-repd aria-label="Zeitraum" style="max-width:180px">${[[28, '4 Wochen'], [42, '6 Wochen'], [84, '12 Wochen'], [365, '1 Jahr']].map(([v, l]) => `<option value="${v}" ${v === 42 ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn" data-report>📄 Bericht öffnen</button></div>
      <p class="small muted">❤️ Pulsgurt: unter <a href="#/devices">Geräte</a> verbinden – im Training werden Puls und Kalorien dann mitgeschrieben.</p></section>
    <section class="card"><h2>💾 Daten</h2><p class="small muted">Deine Gym-Daten liegen auf diesem Gerät und sind in der normalen IndooRado-Sicherung und im Cloud-Abgleich enthalten.</p>
      <div class="row"><button class="btn sm" data-csv>⬇ CSV (Tabellenkalkulation)</button><button class="btn sm" data-jsonout>⬇ JSON-Sicherung</button><label class="btn sm">⬆ JSON laden<input type="file" accept=".json,application/json" data-jsonin hidden></label></div></section>`;
}
const fmtClock = s => `${Math.floor(s / 60)}:${String(Math.max(0, Math.round(s % 60))).padStart(2, '0')}`;
function rmTable(kg, reps) {
  const ep = C.e1rm(kg, reps), br = reps < 37 ? kg * 36 / (37 - reps) : ep, rm = (ep + br) / 2;
  if (!kg || !reps) return '';
  return `<div class="gybig num">≈ ${fmtKg(Math.round(rm * 2) / 2)} kg</div><div class="grmt">${[[100, 1], [95, 2], [90, 4], [85, 6], [80, 8], [75, 10], [70, 12], [65, 15], [60, 20]].map(([p, r]) => `<span><b>${p} %</b>${fmtKg(Math.round(rm * p / 100 * 2) / 2)} kg<small>≈ ${r} Wdh.</small></span>`).join('')}</div>`;
}
const wuHtml = kg => { const w = C.warmup(kg, { eq: ['bb'] }); return w.length ? `<div class="glsets">${w.map((s, i) => `<span>${i + 1}. ${fmtKg(s.kg)} kg × ${s.reps}</span>`).join('')}<span><b>Arbeitssätze: ${fmtKg(kg)} kg</b></span></div>` : '<p class="small muted">Leicht genug – kein Aufwärmen mit Gewicht nötig.</p>'; };
// Intervall-Timer
let TS = null;
function stopTimer() { if (TS) { clearInterval(TS.iv); TS.wake?.release?.(); } TS = null; }
async function timerGo() {
  if (TS) { TS.paused = !TS.paused; if (TS.paused) TS.pauseAt = Date.now(); else TS.t0 += Date.now() - TS.pauseAt; updTimer(); return; }
  const plan = []; if (T.prep) plan.push(['prep', T.prep, 0]);
  for (let r = 1; r <= T.rounds; r++) { if (T.work) plan.push(['work', T.work, r]); if (T.rest && (r < T.rounds || !T.work)) plan.push(['rest', T.rest, r]); }
  if (!plan.length) return;
  TS = { plan, t0: Date.now(), paused: false, last: -1, beeped: -1 }; try { TS.wake = await navigator.wakeLock?.request('screen'); } catch (e) { }
  TS.iv = setInterval(updTimer, 200); updTimer();
}
function updTimer() {
  const d = host?.querySelector('[data-tdisp]'), go = host?.querySelector('[data-tgo]'); if (!TS) return;
  if (!d) { stopTimer(); return; }
  const el = ((TS.paused ? TS.pauseAt : Date.now()) - TS.t0) / 1000; let acc = 0, i = 0;
  while (i < TS.plan.length && el >= acc + TS.plan[i][1]) acc += TS.plan[i++][1];
  if (i >= TS.plan.length) { C.beep(1320, 500); C.vib([300, 100, 300, 100, 300]); d.className = 'gtdisp done'; d.innerHTML = '<small>Geschafft!</small><b class="num">🎉</b><span>Alle Runden fertig</span>'; go.textContent = '▶ Start'; stopTimer(); return; }
  const [k, len, r] = TS.plan[i], left = Math.ceil(acc + len - el);
  if (i !== TS.last) { TS.last = i; if (k === 'work') { C.beep(1000, 280); C.vib(200); } else if (k === 'rest') { C.beep(500, 280); C.vib([100, 60, 100]); } }
  if (left <= 3 && left > 0 && TS.beeped !== i * 10 + left) { TS.beeped = i * 10 + left; C.beep(700, 90); }
  d.className = 'gtdisp ' + k; d.innerHTML = `<small>${{ prep: 'Gleich geht’s los', work: 'Belastung', rest: 'Pause' }[k]}${TS.paused ? ' · pausiert' : ''}</small><b class="num">${fmtClock(left)}</b><span>Runde ${r}/${T.rounds}</span>`;
  go.textContent = TS.paused ? '▶ Weiter' : '⏸ Pause';
}

/* ---------- Ereignisse ---------- */
async function onClick(e) {
  const t = e.target, q = s => t.closest(s);
  if (q('[data-resume]')) { sessionStorage.removeItem('gymOpen'); openRun(refresh); return; }
  if (q('[data-exinfo]')) { const r = await showExercise(q('[data-exinfo]').dataset.exinfo); if (r === 'deleted') draw(); return; }
  if (q('[data-startnext]')) { startNext(); return; }
  if (q('[data-bmode]')) { bodyMode = q('[data-bmode]').dataset.bmode; draw(); return; }
  if (q('[data-deload]')) { const v = q('[data-deload]').dataset.deload; if (v === '1') { K.startDeload(); toast('🌿 Entlastungswoche gestartet'); } else if (v === '0') K.stopDeload(); else sessionStorage.setItem('gymDlLater', '1'); draw(); return; }
  if (q('[data-skipnext]')) { if (await ask('Einheit überspringen?', 'Der Plan springt zur nächsten Einheit.', 'Überspringen')) { G.prog.idx = (G.prog.idx || 0) + 1; save(); draw(); } return; }
  if (q('[data-empty]')) { startWorkout({ ...C.buildWorkout({ name: 'Freies Training', items: [] }) }, refresh); return; }
  if (q('[data-newroutine]')) { routineEditor(null); return; }
  if (q('[data-redit]')) { routineEditor(G.routines.find(r => r.id === q('[data-redit]').dataset.redit)); return; }
  if (q('[data-rstart]')) { startRoutine(q('[data-rstart]').dataset.rstart); return; }
  if (q('[data-bodyadd]')) { bodySheet(); return; }
  if (q('[data-bdel]')) { G.body = G.body.filter(b => b.d !== q('[data-bdel]').dataset.bdel); C.forget('b:' + q('[data-bdel]').dataset.bdel); save(); draw(); return; }
  if (q('[data-cat]')) { exState.cat = q('[data-cat]').dataset.cat; draw(); return; }
  if (q('[data-reg]')) { exState.region = q('[data-reg]').dataset.reg; draw(); return; }
  if (q('[data-newex]')) { newCustomEx(); return; }
  if (q('[data-pinfo]')) { programSheet(q('[data-pinfo]').dataset.pinfo); return; }
  if (q('[data-pstart]')) { const id = q('[data-pstart]').dataset.pstart; if (G.prog?.id === id) { programSheet(id); return; } if (await startProgram(id)) location.hash = '#/gym'; return; }
  if (q('[data-prestart]')) { G.prog = { id: q('[data-prestart]').dataset.prestart, idx: 0, start: new Date().toISOString() }; save(); draw(); return; }
  if (q('[data-pstop]')) { if (await ask('Plan beenden?', 'Dein Verlauf bleibt erhalten.', 'Beenden', true)) { G.prog = null; save(); draw(); } return; }
  if (q('[data-rehapick]')) { rehaPick(); return; }
  if (q('[data-assist]')) { import('../gym/assist.js').then(m => m.planAssistant(refresh)); return; }
  if (q('[data-report]')) { import('../gym/assist.js').then(m => m.report(+(host.querySelector('[data-repd]')?.value || 42))); return; }
  if (q('[data-lv]')) { logView = q('[data-lv]').dataset.lv; draw(); return; }
  if (q('[data-log]')) { logSheet(q('[data-log]').dataset.log); return; }
  if (q('[data-csv]')) { download(`indoorado-gym-${C.dayKey()}.csv`, C.csv(), 'text/csv'); return; }
  if (q('[data-jsonout]')) { download(`indoorado-gym-${C.dayKey()}.json`, JSON.stringify({ format: 'indoorado-gym', ...G }, null, 1), 'application/json'); return; }
  if (q('[data-tpre]')) { const [, w, r, n] = TPRE[q('[data-tpre]').dataset.tpre]; T = { ...T, work: w, rest: r, rounds: n }; stopTimer(); draw(); return; }
  if (q('[data-tgo]')) { timerGo(); return; }
  if (q('[data-treset]')) { stopTimer(); draw(); return; }
  if (q('[data-plate]')) { const p = +q('[data-plate]').dataset.plate; G.settings.plates = G.settings.plates.includes(p) ? G.settings.plates.filter(x => x !== p) : [...G.settings.plates, p]; save(); q('[data-plate]').classList.toggle('on'); return; }
  if (q('[data-equip]')) { const k = q('[data-equip]').dataset.equip, have = G.settings.equip || HOME_DEFAULT.slice(); G.settings.equip = have.includes(k) ? have.filter(x => x !== k) : [...have, k]; save(); q('[data-equip]').classList.toggle('on'); return; }
}
async function onInput(e) {
  const t = e.target;
  if (t.dataset.exq != null) { exState.q = t.value; const pos = t.selectionStart; await draw(); const n = host.querySelector('[data-exq]'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { } return; }
  if (t.dataset.statex != null && e.type === 'change') { statEx = t.value; draw(); return; }
  if (t.dataset.tv) { T[t.dataset.tv] = Math.max(0, Math.min(3600, +t.value || 0)); return; }
  if (t.dataset.rm) { const kg = +host.querySelector('[data-rm="kg"]').value.replace(',', '.') || 0, r = +host.querySelector('[data-rm="reps"]').value || 0; host.querySelector('[data-rmout]').innerHTML = rmTable(kg, r); return; }
  if (t.dataset.pl) { const kg = +host.querySelector('[data-pl="kg"]').value.replace(',', '.') || 0, b = +host.querySelector('[data-pl="bar"]').value.replace(',', '.') || 0; host.querySelector('[data-plout]').innerHTML = platesHtml(kg, b); return; }
  if (t.dataset.wu != null) { host.querySelector('[data-wuout]').innerHTML = wuHtml(+t.value.replace(',', '.') || 0); return; }
  if (t.dataset.set && e.type === 'change') { const k = t.dataset.set; G.settings[k] = k === 'side' || k === 'effort' ? t.value : +String(t.value).replace(',', '.') || G.settings[k]; save(); return; }
  if (t.dataset.setb) {
    const k = t.dataset.setb; G.settings[k] = t.checked; save();
    if (k === 'restNotif' && t.checked) { const ok = 'Notification' in window && (Notification.permission === 'granted' || (await Notification.requestPermission()) === 'granted'); if (!ok) { G.settings.restNotif = false; t.checked = false; save(); toast('Mitteilungen sind für IndooRado blockiert – in den Browser- bzw. Handy-Einstellungen erlauben', 5000); } else toast('🔔 Pause erscheint jetzt im Sperrbildschirm'); }
    if (k === 'loadPmc') import('../gym/load.js').then(m => m.syncLoads());
    return;
  }
  if (t.dataset.jsonin != null && t.files?.[0]) {
    try { const d = JSON.parse(await t.files[0].text()); if (d.format !== 'indoorado-gym') throw new Error('Keine Gym-Sicherung');
      if (!(await ask('Gym-Daten laden?', `${d.logs?.length || 0} Trainings und ${d.routines?.length || 0} Routinen. Vorhandene Einträge mit gleicher Kennung werden ersetzt.`, 'Laden'))) return;
      const merge = (a = [], b = [], k = 'id') => { const m = new Map(a.map(x => [x[k], x])); for (const x of b) m.set(x[k], x); return [...m.values()]; };
      G.logs = merge(G.logs, d.logs); G.routines = merge(G.routines, d.routines); G.body = merge(G.body, d.body, 'd'); G.custom = merge(G.custom, d.custom); for (const c of G.custom) EX[c.id] = { ...c, src: 'custom' };
      save(true); toast('Gym-Daten geladen'); draw();
    } catch (er) { toast('Datei konnte nicht gelesen werden: ' + er.message, 5000); }
  }
}
