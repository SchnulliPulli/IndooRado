// Trainingspläne: auswählen, Woche für Woche verfolgen
import { $, esc, fmtDur, dialog, toast, download } from '../util.js';
import { readFiles, planToJson, parsePlanText, toFitWorkout, zipStore } from '../fileio.js';
import { profile, sel, saveSel, progress } from '../state.js';
import { PLANS, CUSTOM, ONLINE_P, getPlan, plan, startPlan, stopPlan, planProgress, skip, unskip, addCustomPlan, deleteCustomPlan } from '../plans.js';
import { stats, drawWorkout, parseZwo } from '../workouts.js';

export async function render(el) {
  const pr = planProgress();
  const pcard = p => `
    <article class="pcard ${pr?.p.id === p.id ? 'on' : ''}" style="--pc:${p.color}" data-q="${esc(qnorm([p.name, p.desc, p.level, p.collection, ...p.all.map(w => w.name)].join(' ')))}">
      <div class="row between"><span class="tag">${esc(p.level)}</span><span class="small muted num">${p.weeks.length} Wochen · ${p.perWeek}× pro Woche</span></div>
      <h3>${esc(p.name)}</h3>
      <p class="small muted">${esc(p.desc)}</p>
      <div class="pweeks">${p.weeks.map((w, i) => `<i style="height:${Math.round(18 + 42 * w.reduce((s, x) => s + stats(x).tss, 0) / Math.max(...p.weeks.map(ww => ww.reduce((s, x) => s + stats(x).tss, 0))))}px" title="Woche ${i + 1}"></i>`).join('')}</div>
      <div class="row between small muted num"><span>${fmtDur(p.dur)} gesamt</span><span>${p.all.length} Einheiten · TSS ${p.tss}</span></div>
      <details class="pwlist" data-plan="${esc(p.id)}"><summary class="small">📋 Workouts ansehen</summary><div class="pwbody"></div></details>
      <div class="row end">${p.online ? '<span class="small muted">📚 nur online</span>' : `<a class="btn sm ghost" href="#/planner/${p.id}">${p.custom ? 'Bearbeiten' : 'Anpassen'}</a><button class="btn sm ghost" data-expplan="${p.id}" title="Plan als Datei speichern">Export</button>`}${plan.active?.id === p.id ? `<button class="btn sm ghost" data-ics="${p.id}" title="Einheiten als Termine in deinen Kalender (Google, Apple, Outlook)">📅 Kalender</button>` : ``}${p.custom ? `<button class="btn sm ghost danger" data-delplan="${p.id}">Löschen</button>` : ''}${pr?.p.id === p.id ? '<span class="small" style="color:var(--ok)">Aktiv</span>' : `<button class="btn sm pri" data-start="${p.id}">Plan starten</button>`}</div>
    </article>`;
  el.innerHTML = `
  <section class="pagehead"><h1>Trainingspläne</h1><span class="row"><label class="btn">Plan-Datei importieren<input type="file" id="cpPlanFile" accept=".json,.zip,.txt,.html,.htm,.xml,.md" multiple hidden></label><button class="btn pri" id="pbGoal">🎯 Plan für mein Ziel</button><a class="btn" href="#/planner">+ Neuer Plan</a></span></section>
  <p class="muted">Jeder Plan ist eine Folge von Workouts, Woche für Woche. Alle Ziele hängen an deiner FTP (${profile.ftp} W) und passen sich automatisch an, wenn sie sich ändert. Eine Einheit zählt als erledigt, wenn du mindestens 90 % davon fährst.</p>
  ${pr ? active(pr) : ''}
  <details class="card form" id="cpImport" ${localStorage.getItem('vvPlanImpOpen') === '1' ? 'open' : ''}><summary><b>📥 Plan importieren</b> <span class="small muted">Dateien, ZIP, Ordner oder Text</span></summary>
    <p class="small muted">Mehrere Workout-Dateien (.zwo, .erg, .mrc) oder ein ZIP-Archiv damit wählen: daraus wird ein Plan, Reihenfolge nach Dateiname (am besten nummeriert: 01_…, 02_…). Plan-Dateien (IndooRado-Plan <code>.json</code>, z. B. <code>…indoorado-plan.json</code>, oder eine Textdatei mit kopierter Plan-Übersicht) werden direkt als Plan übernommen, auch oben über „Plan-Datei importieren“. Die Ziele werden aus deiner FTP berechnet. <a href="#/help">Anleitung</a></p>
    <div class="grid2 tight"><label class="f">Name des Plans<input class="inp" id="cpName" placeholder="z. B. Mein Gran Fondo"></label><label class="f">Einheiten pro Woche<input class="inp" id="cpPer" type="number" min="1" max="7" value="3"></label></div>
    <div class="row"><label class="btn pri">Dateien wählen und Plan anlegen<input type="file" id="cpFiles" accept=".zwo,.erg,.mrc,.json,.zip,.xml,.txt,.html,.htm" multiple hidden></label><label class="btn" title="Ordner mit Workout-Dateien wählen: jeder Unterordner wird ein Plan, Ordner wie „Week_01“ werden Wochen">📁 Ordner importieren<input type="file" id="cpDir" webkitdirectory multiple hidden></label></div>
    <details class="f"><summary><b>Plan aus Text einfügen</b> <span class="small muted">(z. B. kopierte Wochenübersicht einer Workout-Sammlung)</span></summary>
      <p class="small muted">Markiere auf der Seite des Plans alle Wochen samt Workouts, kopiere sie und füge sie hier ein. Erkannt werden Wochen, Workout-Namen und Schritte wie „5min @ 196W“, „10min from 76 to 196W“, „3min @ 55rpm, 257W“, „2min free ride“ und Wiederholungen wie „10x 3min @ 271W,“. Watt werden über die angegebene FTP in Prozent umgerechnet, damit sich alles an deine FTP anpasst. Der Plan bleibt nur in deinem Browser.</p>
      <textarea class="inp" id="cpText" rows="6" placeholder="Text hier einfügen …"></textarea>
      <div class="row"><button class="btn sm" id="cpTextCheck">Prüfen</button><button class="btn sm pri" id="cpTextGo">Plan anlegen</button><span class="small muted" id="cpTextInfo"></span></div>
    </details>
  </details>
  <div class="wsearch"><input class="inp" id="pSearch" type="search" placeholder="🔍 Alle Trainingspläne durchsuchen – Name, Sammlung, enthaltene Workouts …" autocomplete="off" value="${esc(sessionStorage.getItem('vvPSearch') || '')}"><p class="small muted" id="pSearchInfo" hidden></p></div>
  ${await extLibCard()}
  ${ONLINE_P.length ? `<details class="card libfold" ${localStorage.getItem('vvLibOpenP') === '0' ? '' : 'open'} id="libP"><summary><b>📚 Deine Bibliothek</b> <span class="small muted">${ONLINE_P.length} Trainingspläne${ONLINE_P.some(p => p.src === 'online') ? ' · vom Admin für dich freigeschaltet' : ''}${ONLINE_P.some(p => p.src === 'ext') ? ' · 💾 aus deinem Speicher' : ''}</span></summary>
    ${Object.entries(ONLINE_P.reduce((m, p) => ((m[p.collection || String(p.level || '').replace(/^📚\s*/, '') || 'Bibliothek'] ||= []).push(p), m), {})).map(([c, l]) => `<details class="libsub" open><summary>${esc(c)} <span class="small muted">(${l.length})</span></summary><section class="pgrid">${l.map(pcard).join('')}</section></details>`).join('')}</details>` : ''}
  <section class="pgrid">${[...PLANS, ...CUSTOM].map(pcard).join('')}</section>`;

  const fromText = () => { const t = $('#cpText', el).value; if (!t.trim()) throw new Error('Bitte zuerst Text einfügen'); return parsePlanText(t); };
  $('#cpTextCheck', el).onclick = () => { try { const p = fromText(), dur = p.wos.reduce((a, w) => a + w.segs.reduce((x, g) => x + g.dur, 0), 0); $('#cpTextInfo', el).textContent = `„${p.name}“: ${p.weeksLayout.length} Wochen, ${p.wos.length} Workouts, ${fmtDur(dur)} gesamt`; } catch (err) { $('#cpTextInfo', el).textContent = '⚠ ' + err.message; } };
  $('#cpTextGo', el).onclick = async () => {
    try {
      const p = fromText(), id = await addCustomPlan($('#cpName', el).value.trim() || p.name, p.perWeek, p.wos, p.weeksLayout);
      toast(`Plan „${p.name}“ mit ${p.wos.length} Workouts angelegt`);
      if (!plan.active && await dialog({ title: 'Plan gleich starten?', buttons: [{ label: 'Später', value: false }, { label: 'Starten', value: true, cls: 'pri' }] })) startPlan(id);
      render(el);
    } catch (err) { toast(err.message, 5000); }
  };
  // Fertige Plan-Dateien direkt übernehmen
  $('#cpPlanFile', el).onchange = async e => {
    const r = await readFiles([...e.target.files], profile.ftp); r.errors.forEach(m => toast(m, 5000));
    if (!r.plans.length) { if (r.workouts.length || r.zips.length) toast('Das sind Workout-Dateien. Unten unter „Plan importieren“ wird daraus ein Plan, oder unter Workouts einzeln importieren.', 6000); return; }
    let id = null; for (const p of r.plans) id = await addCustomPlan(p.name, p.perWeek, p.wos, p.weeksLayout);
    toast(r.plans.length > 1 ? `${r.plans.length} Pläne importiert` : `Plan „${r.plans[0].name}“ mit ${r.plans[0].wos.length} Workouts importiert`, 4000);
    if (!plan.active && await dialog({ title: 'Plan gleich starten?', buttons: [{ label: 'Später', value: false }, { label: 'Starten', value: true, cls: 'pri' }] })) startPlan(id);
    render(el);
  };
  wireExtLib(el);
  // Suche über alle Pläne (eingebaute, eigene, Bibliothek); passende Bibliotheks-Gruppen werden aufgeklappt
  const psearch = () => {
    const raw = $('#pSearch', el).value.trim(), q = qnorm(raw), terms = q.split(/\s+/).filter(Boolean), info = $('#pSearchInfo', el); try { sessionStorage.setItem('vvPSearch', raw); } catch (e) { }
    let n = 0; el.querySelectorAll('.pcard').forEach(c => { const ok = !terms.length || terms.every(t => c.dataset.q.includes(t)); c.hidden = !ok; if (ok) n++; });
    el.querySelectorAll('#libP .libsub').forEach(d => { const any = [...d.querySelectorAll('.pcard')].some(c => !c.hidden); d.hidden = !any; if (terms.length && any) d.open = true; });
    const lib = $('#libP', el); if (lib) { const any = [...lib.querySelectorAll('.pcard')].some(c => !c.hidden); lib.hidden = !any; if (terms.length && any) lib.open = true; }
    info.hidden = !terms.length; info.textContent = n ? `${n} passende Pläne` : 'Keine passenden Pläne';
  };
  let psT = 0; $('#pSearch', el).oninput = () => { clearTimeout(psT); psT = setTimeout(psearch, 150); }; if ($('#pSearch', el).value) psearch();
  if (!el._pwl) { el._pwl = 1; el.addEventListener('toggle', e => { const d = e.target; if (!d.matches?.('.pwlist') || !d.open || d.dataset.filled) return; d.dataset.filled = 1; const pl = getPlan(d.dataset.plan); if (!pl) return;
    d.querySelector('.pwbody').innerHTML = pl.weeks.map((w, i) => `<div class="pwk"><div class="small muted">Woche ${i + 1}</div>${w.map(x => `<div class="wkit" data-wv="${esc(pl.id)}|${esc(x.id)}" role="button" tabindex="0" title="Details"><span class="dot"></span><span class="nm">${esc(x.name)}</span><span class="small muted num">${Math.round(stats(x).dur / 60)}′ · TSS ${stats(x).tss}</span></div>`).join('')}</div>`).join(''); }, true);
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('[data-wv]')) e.target.click(); }); } // nur einmal je Seitenbereich
  $('#cpImport', el)?.addEventListener('toggle', e => { try { localStorage.setItem('vvPlanImpOpen', e.target.open ? '1' : '0'); } catch (er) { } });
  $('#cpDir', el).onchange = e => $('#cpFiles', el).onchange(e); // Ordner: gleiche Verarbeitung, Aufteilung nach Unterordnern
  $('#cpFiles', el).onchange = async e => {
    const files = [...e.target.files].sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
    const r = await readFiles(files, profile.ftp); r.errors.forEach(m => toast(m, 5000));
    const per = +$('#cpPer', el).value || 3, nm = $('#cpName', el).value.trim();
    let id = null, n = 0;
    for (const p of r.plans) { id = await addCustomPlan(nm || p.name, p.perWeek, p.wos, p.weeksLayout); n++; }
    for (const z of r.zips) { id = await addCustomPlan(r.zips.length > 1 ? z.name : nm || z.name, z.weeksLayout ? z.perWeek : per, z.wos, z.weeksLayout); n++; }
    if (r.workouts.length) { id = await addCustomPlan(nm || 'Eigener Plan', per, r.workouts); n++; }
    if (!id) return;
    toast(n > 1 ? `${n} Pläne angelegt` : 'Plan angelegt');
    if (!plan.active && await dialog({ title: 'Plan gleich starten?', buttons: [{ label: 'Später', value: false }, { label: 'Starten', value: true, cls: 'pri' }] })) startPlan(id);
    render(el);
  };
  el.querySelectorAll('canvas.pwc').forEach(c => { const w = pr.p.all.find(x => x.id === c.dataset.id); drawWorkout(c, w); });
  $('#pbGoal', el).onclick = () => goalDialog(el);
  el.onclick = async e => {
    const wv = !e.target.closest('button') && e.target.closest('[data-wv]');
    if (wv) { const [pid, wid] = wv.dataset.wv.split('|'), pl = getPlan(pid), w = pl?.all.find(x => x.id === wid); if (w) showWorkout(w, pl); return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.start) {
      if (plan.active && !(await dialog({ title: 'Plan wechseln?', html: `<p class="muted">Der aktuelle Plan „${esc(getPlan(plan.active.id).name)}“ wird beendet. Erledigte Einheiten bleiben im Verlauf.</p>`, buttons: [{ label: 'Abbrechen', value: false }, { label: 'Wechseln', value: true, cls: 'pri' }] }))) return;
      if (plan.active) stopPlan();
      await startPlan(b.dataset.start); toast('Plan gestartet. Viel Erfolg!'); render(el); window.scrollTo(0, 0);
    }
    if (b.dataset.ics) { const C = await import('../comfort.js'); C.downloadPlanIcs(getPlan(b.dataset.ics), plan.active?.done || {}); toast('Kalenderdatei gespeichert – öffnen, um die Termine in deinen Kalender zu übernehmen', 5000); return; }
    if (b.dataset.expplan) {
      const p = getPlan(b.dataset.expplan), base = p.name.replace(/[^\wäöüÄÖÜß -]+/g, '').trim() || 'plan';
      const fmt = await dialog({ title: 'Plan exportieren', html: '<p class="muted"><b>FIT (ZIP)</b>: jedes Workout des Plans als FIT-Datei für deinen Radcomputer, nummeriert in Reihenfolge.</p><p class="muted"><b>IndooRado-Datei</b>: der ganze Plan zum Importieren in IndooRado auf einem anderen Gerät.</p>', buttons: [{ label: 'Abbrechen', value: null }, { label: 'IndooRado-Datei', value: 'json' }, { label: 'FIT (ZIP)', value: 'fit', cls: 'pri' }] });
      if (fmt === 'json') download(base + '.indoorado-plan.json', planToJson(p), 'application/json');
      if (fmt === 'fit') { const files = p.all.map((w, i) => ({ name: String(i + 1).padStart(2, '0') + ' ' + (w.name.replace(/[^\wäöüÄÖÜß -]+/g, '').trim() || 'Workout') + '.fit', data: toFitWorkout(w) })); download(base + ' (FIT).zip', zipStore(files), 'application/zip'); }
      return;
    }
    if (b.dataset.delplan) { if (await dialog({ title: 'Eigenen Plan löschen?', buttons: [{ label: 'Abbrechen', value: false }, { label: 'Löschen', value: true, cls: 'danger' }] })) { await deleteCustomPlan(b.dataset.delplan); render(el); } return; }
    if (b.dataset.rnd) { (await import('../routepick.js')).pickRandomFor(b.dataset.rnd); return; }
    if (b.dataset.go || b.dataset.pick) { (await import('../routepick.js')).pickRouteFor(b.dataset.go || b.dataset.pick); return; }
    if (b.dataset.skip) { skip(b.dataset.skip); render(el); }
    if (b.dataset.unskip) { unskip(b.dataset.unskip); render(el); }
    if (b.dataset.stop != null) { if (await dialog({ title: 'Plan beenden?', buttons: [{ label: 'Abbrechen', value: false }, { label: 'Beenden', value: true, cls: 'danger' }] })) { stopPlan(); render(el); } }
  };
}

// Kalenderdaten: Woche 1 beginnt am Montag der Startwoche des Plans
const startMon = () => { const d = new Date(plan.active?.start || Date.now()); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
const fmtD = d => d.toLocaleDateString(document.documentElement.lang, { day: '2-digit', month: '2-digit' });
function wkDates(i) { const a = new Date(+startMon() + i * 7 * 864e5), b = new Date(+a + 6 * 864e5); return fmtD(a) + '–' + fmtD(b); }
function isNow(i) { const a = +startMon() + i * 7 * 864e5; return Date.now() >= a && Date.now() < a + 7 * 864e5; }
function active(pr) {
  const { p, next } = pr, d = plan.active.done;
  return `<section class="card planbox" style="--pc:${p.color}">
    <div class="row between"><div><div class="small muted">Aktiver Plan</div><h2 style="margin:0">${esc(p.name)}</h2></div>
      <div class="planring" style="--f:${(pr.frac * 100).toFixed(1)}"><b class="num">${Math.round(pr.frac * 100)} %</b></div></div>
    <div class="small muted">${pr.done} von ${pr.total} Einheiten · ${pr.finished ? 'Plan abgeschlossen 🎉' : 'Woche ' + pr.week + ' von ' + p.weeks.length}</div>
    <div class="small" title="Gut getroffene Einheiten heben die Intensität um 2 %, abgebrochene oder gedrosselte senken sie um 3 %">📈 Plan passt sich an: Intensität <b>${100 + (progress.planAdapt || 0)} %</b>${progress.planAdapt ? '' : ' (noch keine Anpassung)'}</div>
    ${next ? `<div class="nextwo"><div><div class="small muted">Als Nächstes</div><b>${esc(next.name)}</b> <span class="small muted num">· ${fmtDur(stats(next).dur)} · TSS ${stats(next).tss}</span></div><canvas class="pwc" data-id="${next.id}"></canvas>
      <div class="row end"><button class="btn sm ghost" data-skip="${next.id}">Überspringen</button><button class="btn sm" data-rnd="${next.id}" title="Mit zufälliger Strecke" aria-label="Mit zufälliger Strecke">🎲</button><button class="btn sm pri" data-go="${next.id}">Auswählen · Strecke ›</button></div></div>` : ''}
    <div class="weeks">${p.weeks.map((w, i) => `<div class="wk ${next?.week === i + 1 ? 'cur' : ''}"><div class="small muted">Woche ${i + 1} · ${wkDates(i)}${isNow(i) ? ' · <b style="color:var(--acc)">diese Woche</b>' : ''}</div>${w.map(x => {
      const st = d[x.id] ? (d[x.id].skipped ? 'skip' : 'done') : x.id === next?.id ? 'next' : '';
      return `<div class="wkit ${st}" title="${esc(x.name)} – antippen für Details" data-wv="${esc(p.id)}|${esc(x.id)}" role="button" tabindex="0"><span class="dot"></span><span class="nm">${esc(x.name)}</span><span class="small muted num">${Math.round(stats(x).dur / 60)}′</span>${st === 'skip' ? `<button class="btn xs ghost" data-unskip="${x.id}">↺</button>` : st === '' || st === 'next' ? `<button class="btn xs ghost" data-go="${x.id}" title="Auswählen und Strecke wählen">Wählen ›</button>` : ''}</div>`;
    }).join('')}</div>`).join('')}</div>
    <div class="row end"><button class="btn sm ghost danger" data-stop>Plan beenden</button></div>
  </section>`;
}

/* ---------- Planbauer mit Zieldatum ---------- */
async function goalDialog(el) {
  const PB = await import('../planbuilder.js');
  const d0 = new Date(Date.now() + 10 * 7 * 864e5).toISOString().slice(0, 10);
  const w = document.createElement('div'); w.className = 'modal on';
  w.innerHTML = `<div class="card dlg" role="dialog" aria-modal="true"><h2>🎯 Plan für mein Ziel</h2><div class="dlg-body form">
    <label class="f">Dein Ziel<input class="inp" id="gName" maxlength="40" placeholder="z. B. Alpenmarathon, 100 km am Stück, Bergzeitfahren"></label>
    <div class="grid2 tight"><label class="f">Datum<input class="inp" id="gDate" type="date" value="${d0}" min="${new Date(Date.now() + 28 * 864e5).toISOString().slice(0, 10)}"></label>
    <label class="f">Schwerpunkt<select class="inp" id="gFocus">${Object.entries(PB.FOCUS).map(([k, f]) => `<option value="${k}">${f.n}</option>`).join('')}</select></label></div>
    <div class="grid2 tight"><label class="f">Stunden pro Woche<input class="inp" id="gHours" type="number" min="2" max="20" step="0.5" value="6"></label>
    <label class="f">Einheiten pro Woche<input class="inp" id="gPer" type="number" min="2" max="7" value="4"></label></div>
    <p class="small muted" id="gInfo"></p></div>
    <div class="row end"><button class="btn ghost" data-x>Abbrechen</button><button class="btn pri" id="gGo">Plan erstellen</button></div></div>`;
  document.body.appendChild(w);
  const read = () => ({ goal: w.querySelector('#gName').value.trim(), date: w.querySelector('#gDate').value, hours: +w.querySelector('#gHours').value || 6, perWeek: +w.querySelector('#gPer').value || 4, focus: w.querySelector('#gFocus').value });
  const info = () => { const o = read(), p = PB.buildPlan(o); w.querySelector('#gInfo').textContent = `${p.weeks} Wochen: ${p.phases.base} Grundlage, ${p.phases.build} Aufbau, ${p.phases.peak} Spitze, 1 Woche Formaufbau. Jede 4. Woche ist eine Erholungswoche. Die lange Ausfahrt liegt jeweils am Ende der Woche.`; };
  w.addEventListener('input', info); info();
  w.addEventListener('click', async e => {
    if (e.target === w || e.target.closest('[data-x]')) { w.remove(); return; }
    if (e.target.closest('#gGo')) {
      const o = read(); if (!o.date) return toast('Bitte ein Datum wählen');
      const p = PB.buildPlan(o), id = await addCustomPlan(p.name, p.perWeek, p.wos, p.layout);
      w.remove();
      if (!plan.active || await dialog({ title: 'Plan gleich starten?', html: '<p class="muted">Dein aktueller Plan wird dann beendet.</p>', buttons: [{ label: 'Später', value: false }, { label: 'Starten', value: true, cls: 'pri' }] })) { if (plan.active) stopPlan(); startPlan(id); }
      toast(`Plan „${p.name}“ erstellt: ${p.weeks} Wochen bis zum Ziel`, 4000); render(el);
    }
  });
}

// ---------- 💾 Bibliothek im eigenen Speicher (NAS / Cloud), siehe extlib.js ----------
async function extLibCard() {
  const S = await import('../sync.js'), E = await import('../extlib.js'), ok = S.extReady();
  const where = S.sync.cfg?.mode === 'dsm' ? `${esc(S.sync.cfg.folder)}/${E.DIR}` : S.sync.cfg?.mode === 'webdav' ? `…/${E.DIR}` : `IndooRado/${E.DIR}`;
  return `<details class="card" id="extLib" ${localStorage.getItem('vvExtLibOpen') === '1' ? 'open' : ''}><summary><b>💾 Bibliothek im eigenen Speicher</b> <span class="small muted">${ok ? (E.extLib.plans ? `${E.extLib.plans} Pläne · ${E.extLib.workouts} Workouts` : 'noch leer') + ` · ${esc(S.providerName(S.sync.cfg?.mode))}` : 'kein NAS/Cloud-Speicher verbunden'}</span></summary>
    ${ok ? `<p class="small muted">Workout-Dateien liegen nur in deinem Speicher im Ordner <code>${where}</code> – nicht bei IndooRado Online, nicht bei anderen Nutzern. Jeder Unterordner wird ein Plan, Ordner wie „Week_01“ werden Wochen; .zwo wird gegenüber .mrc bevorzugt.</p>
      <div class="row wrap"><label class="btn pri">📁 Ordner in meinen Speicher hochladen<input type="file" id="xlDir" webkitdirectory multiple hidden></label><button class="btn" id="xlScan">↻ Neu einlesen</button></div>
      <p class="small muted">Du kannst die Dateien auch direkt auf dem NAS bzw. in der Cloud in diesen Ordner kopieren und dann „Neu einlesen“ tippen. Am Handy gibt es meist keine Ordner-Auswahl – dort einfach „Neu einlesen“.</p>
      <div class="small" id="xlSt">${E.extLib.busy ? 'Wird gerade eingelesen …' : E.extLib.at ? 'Zuletzt eingelesen: ' + new Date(E.extLib.at).toLocaleString() : ''}</div>`
    : `<p class="small muted">Verbinde zuerst unter <a href="#/connect">Einstellungen › Verbindungen</a> dein NAS oder deinen Cloud-Speicher (OneDrive, Google Drive, Dropbox, WebDAV). Dann liegen deine Workout-Sammlungen dort und nur dort.</p>`}
  </details>`;
}
function wireExtLib(el) {
  const box = $('#extLib', el); if (!box) return;
  box.addEventListener('toggle', () => { try { localStorage.setItem('vvExtLibOpen', box.open ? '1' : '0'); } catch (e) { } });
  const st = t => { const x = $('#xlSt', el); if (x) x.textContent = t; };
  const run = async fn => { const E = await import('../extlib.js'); try { await fn(E); } catch (e) { st('⚠ ' + e.message); toast(e.message, 6000); } };
  $('#xlScan', el)?.addEventListener('click', () => run(async E => { const r = await E.refreshExtLib({ force: true, onStatus: st }); st(r.msg); toast('💾 ' + r.msg, 4000); render(el); }));
  $('#xlDir', el)?.addEventListener('change', e => run(async E => {
    const files = [...e.target.files]; if (!files.length) return;
    if (!files.some(f => (f.webkitRelativePath || '').includes('/'))) toast('Dein Browser liefert keine Ordnerstruktur – die Dateien landen direkt im Bibliotheksordner', 5000);
    st(`${files.length} Dateien gewählt …`);
    const u = await E.uploadFolder(files, st);
    st(`${u.uploaded} Dateien hochgeladen${u.failed ? `, ${u.failed} fehlgeschlagen` : ''}. Lese ein …`);
    const r = await E.refreshExtLib({ force: true, onStatus: st }); toast(`💾 ${u.uploaded} Dateien in deinem Speicher · ${r.msg}`, 6000); render(el);
  }));
}

// ---------- Workout-Vorschau (aus jeder Woche eines Plans) ----------
function segText(g) {
  const W = v => Math.round(v * profile.ftp), P = v => Math.round(v * 100);
  const m = Math.floor(g.dur / 60), sec = g.dur % 60, d = (m ? m + ' min' : '') + (sec ? ' ' + sec + ' s' : '');
  if (g.a == null) return `${d.trim()} · frei fahren`;
  const z = Math.abs(g.a - g.b) < .005 ? `${W(g.a)} W (${P(g.a)} %)` : `${W(g.a)} → ${W(g.b)} W (${P(g.a)}–${P(g.b)} %)`;
  return `${d.trim()} · ${z}${g.cad ? ` · ${g.cad} U/min` : ''}${g.text ? ` · „${esc(g.text)}“` : ''}`;
}
async function showWorkout(w, pl) {
  const st = stats(w), segs = w.segs || [];
  // aufeinanderfolgende gleiche Abschnitte zusammenfassen (z. B. 6× 1 min an / 1 min aus bleibt lesbar)
  const rows = []; for (const g of segs) { const t = segText(g), last = rows.at(-1); if (last && last.t === t) last.n++; else rows.push({ t, n: 1 }); }
  const html = `<p class="small muted">${pl ? esc(pl.name) + ' · Woche ' + (w.week || '?') + ' · ' : ''}${fmtDur(st.dur)} · TSS ${st.tss} · bei FTP ${profile.ftp} W</p>
    <canvas class="pwc wvprev" id="wvCv"></canvas>
    ${w.desc ? `<p class="small">${esc(w.desc)}</p>` : ''}
    <details class="small"><summary>Ablauf (${segs.length} Abschnitte)</summary><ol class="wvsteps">${rows.map(r => `<li>${r.n > 1 ? r.n + '× ' : ''}${r.t}</li>`).join('')}</ol></details>`;
  const pr = dialog({ title: w.name, html, buttons: [{ label: 'Schließen', value: null }, { label: '🎲 Zufällige Strecke', value: 'rnd' }, { label: 'Auswählen · Strecke ›', value: 'go', cls: 'pri' }] });
  const cv = document.querySelector('#wvCv'); if (cv) requestAnimationFrame(() => drawWorkout(cv, w));
  const a = await pr; if (a) { const P = await import('../routepick.js'); if (a === 'rnd') P.pickRandomFor(w.id); else P.pickRouteFor(w.id); }
}

const qnorm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
