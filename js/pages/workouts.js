// Workout-Bibliothek mit Import, Export und Vorschau
import { $, esc, fmtDur, toast, dialog, download } from '../util.js';
import { profile, sel, saveSel, saveProfile } from '../state.js';
import { listWorkouts, stats, drawWorkout, saveWorkout, deleteWorkout, fitInfo, fitToTime } from '../workouts.js';
import { readFiles, toZwo, toFitWorkout } from '../fileio.js';
import { addCustomPlan, ONLINE_P, CUSTOM } from '../plans.js';

export async function render(el) {
  const all = await listWorkouts(), cats = [...new Set(all.map(w => w.cat))];
  // Verfügbare Zeit: passende Workouts zuerst, längere/kürzere sinnvoll angepasst (siehe fitToTime)
  const T = +profile.woTime || 0, showAll = !!profile.woTimeAll;
  const fitList = list => !T ? list : list.map(w => { const i = fitInfo(w, T * 60); return { w, i }; })
    .filter(x => x.i.fits || x.i.adaptable || showAll)
    .sort((a, b) => (b.i.fits - a.i.fits) || Math.abs(Math.log(a.i.ratio)) - Math.abs(Math.log(b.i.ratio)))
    .map(({ w, i }) => i.fits || !i.adaptable ? { ...w, _orig: w, _fit: i.fits ? 'fits' : 'no' } : { ...fitToTime(w, T * 60), id: w.id, _orig: w, _fit: 'adapted', _from: Math.round(i.t / 60) });
  const wos = fitList(all);
  // Workouts aus Trainingsplänen der Bibliothek (Online und eigener Speicher) und aus eigenen importierten Plänen:
  // je Plan aufklappbar, Karten erst beim Aufklappen zeichnen (auch tausende Workouts bleiben flüssig)
  const planGroups = [...ONLINE_P, ...CUSTOM].map(p => ({ p, coll: p.custom ? 'Eigene Pläne' : String(p.level || '').replace(/^\S+\s*/, '') || 'Bibliothek', src: p.custom ? '📅' : p.src === 'ext' ? '💾' : '📚',
    list: fitList(p.all.map(w => ({ ...w, cat: (p.custom ? '📅 ' : p.src === 'ext' ? '💾 ' : '📚 ') + p.name, online: !p.custom && p.src !== 'ext' ? true : w.online, _lib: true }))) })).filter(g => g.list.length);
  const byId = new Map([...wos, ...planGroups.flatMap(g => g.list)].map(w => [w.id, w]));
  const hidden = T ? all.length - wos.length : 0;
  const card = w => { const s = stats(w); return `
    <article class="wcard ${(w._fit === 'adapted' ? `fit:${w.id}:${T}` : w.id) === sel.workoutId ? 'on' : ''}" data-cat="${esc(w.cat)}" data-id="${esc(w.id)}">
      <div class="row between"><span class="tag">${esc(w.cat)}</span><span class="small muted num">${fmtDur(s.dur)} · TSS ${s.tss}</span></div>
      ${w._fit === 'fits' ? '<span class="fitb ok">✓ passt</span>' : w._fit === 'adapted' ? `<span class="fitb">⏱️ angepasst: ${w._from} → ${T} min</span>` : w._fit === 'no' ? '<span class="fitb no">passt nicht</span>' : ''}
      <h3>${esc(w.name)}</h3><canvas class="wc"></canvas><p class="small muted">${esc(w.desc || '')}</p>
      <div class="row end">${w.online || w._lib ? `<span class="small muted">${w._lib ? '' : '📚 nur online'}</span>` : `<a class="btn sm ghost" href="#/editor/${esc(w.id)}" title="${w.builtin ? 'Als Vorlage für ein eigenes Workout' : 'Bearbeiten'}">${w.builtin ? 'Anpassen' : 'Bearbeiten'}</a><button class="btn sm ghost" data-exp title="Als Datei speichern: .fit für Garmin/Wahoo oder .zwo">Export</button>`}${w.builtin ? '' : '<button class="btn sm ghost danger" data-del>Löschen</button>'}${w._fit === 'adapted' ? '<button class="btn sm ghost" data-keep title="Angepasste Fassung als eigenes Workout speichern">💾 Behalten</button>' : ''}<button class="btn sm" data-rnd title="Mit zufälliger Strecke" aria-label="Mit zufälliger Strecke">🎲</button><button class="btn sm pri" data-go>${(w._fit === 'adapted' ? `fit:${w.id}:${T}` : w.id) === sel.workoutId ? '✓ Ausgewählt · Strecke ›' : 'Auswählen · Strecke ›'}</button></div>
    </article>`; };
  const libW = wos.filter(w => w.online), rest = wos.filter(w => !w.online); // freigeschaltete Bibliothek oben, aufklappbar
  el.innerHTML = `
  <section class="pagehead"><h1>Workouts</h1><span class="row"><a class="btn" href="#/editor">+ Neues Workout</a><label class="btn pri" title="Workout-Dateien (.zwo, .erg, .mrc, .json) und Plan-Dateien (.json, .zip, .txt)">Workouts oder Pläne importieren<input type="file" id="wFile" accept=".zwo,.erg,.mrc,.json,.zip,.xml,.txt,.html,.htm" multiple hidden></label><button class="btn" id="wUrl" title="Workout, Plan oder ZIP über eine Internetadresse laden (z. B. GitHub)">🔗 Aus Link</button></span></section>
  <details class="impinfo small"><summary>Welche Dateien kann ich importieren?</summary><p class="muted">Import: .zwo-Workouts, .erg und .mrc, IndooRado-Dateien (.json) und ZIP-Archive mit solchen Dateien. Ziele werden aus deiner FTP von ${profile.ftp} W berechnet. Dateien auch per Drag & Drop auf diese Seite ziehen. Alles bleibt im Browser gespeichert. <a href="#/help">Anleitung</a></p></details>
  <div class="timebar card"><div class="row between"><b>⏱️ Wie viel Zeit hast du?</b>${T ? `<span class="small muted">${wos.filter(w => w._fit === 'fits').length} passen genau, ${wos.filter(w => w._fit === 'adapted').length} angepasst${hidden ? ` · ${hidden} ausgeblendet` : ''}</span>` : ''}</div>
    <div class="row wrap" id="wTime">${[0, 20, 30, 45, 60, 75, 90, 120].map(m => `<button class="chipb ${T === m ? 'on' : ''}" data-t="${m}">${m ? m + ' min' : 'Beliebig'}</button>`).join('')}<label class="small row" style="gap:6px">oder <input class="inp sm" id="wTnum" type="number" min="15" max="240" step="5" inputmode="numeric" value="${T && ![20, 30, 45, 60, 75, 90, 120].includes(T) ? T : ''}" placeholder="min" style="width:80px"></label></div>
    ${T ? `<p class="small muted">Längere Workouts werden gekürzt, kürzere verlängert: Ein- und Ausfahren bleiben, im Hauptteil fallen ganze Wiederholungen weg oder kommen dazu, die Intervalle selbst bleiben gleich hart. Tests werden nicht verändert.</p><label class="switch small"><input type="checkbox" id="wTall" ${showAll ? 'checked' : ''}><span></span> <div class="swt">Auch unpassende zeigen</div></label>` : ''}</div>
  <div class="wsearch"><input class="inp" id="wSearch" type="search" placeholder="🔍 Alle Workouts durchsuchen – Name, Beschreibung, Plan, Sammlung …" autocomplete="off" value="${esc(sessionStorage.getItem('vvWSearch') || '')}"></div>
  <div id="wRes" hidden></div>
  <div class="chips-row" id="cats"><button class="chipb on" data-c="">Alle</button>${cats.map(c => `<button class="chipb" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
  ${libW.length || planGroups.length ? `<details class="card libfold" ${localStorage.getItem('vvLibOpenW') === '0' ? '' : 'open'} id="libW"><summary><b>📚 Deine Bibliothek</b> <span class="small muted">${libW.length + planGroups.reduce((a, g) => a + g.list.length, 0)} Workouts${libW.length ? ' · vom Admin freigeschaltet' : ''}${planGroups.length ? ` · aus ${planGroups.length} Trainingsplänen` : ''}</span></summary>
    ${Object.entries(libW.reduce((m, w) => ((m[w.cat] ||= []).push(w), m), {})).map(([c, l]) => `<details class="libsub" open><summary>${esc(c.replace(/^📚\s*/, ''))} <span class="small muted">(${l.length})</span></summary><div class="wgrid">${l.map(card).join('')}</div></details>`).join('')}
    ${Object.entries(planGroups.reduce((m, g) => ((m[g.src + ' ' + g.coll] ||= []).push(g), m), {})).map(([c, gs]) => `<details class="libsub"><summary>${esc(c)} <span class="small muted">(${gs.length} Pläne · ${gs.reduce((a, g) => a + g.list.length, 0)} Workouts)</span></summary>
      ${gs.map(g => `<details class="libsub wplan" data-plan="${esc(g.p.id)}"><summary>${esc(g.p.name)} <span class="small muted">(${g.list.length})</span></summary><div class="wgrid"></div></details>`).join('')}</details>`).join('')}</details>` : ''}
  <div class="wgrid" id="wList">${rest.map(card).join('')}</div>`;
  const draw = root => root.querySelectorAll('.wcard').forEach(c => { if (c.dataset.drawn) return; c.dataset.drawn = 1; drawWorkout(c.querySelector('canvas'), byId.get(c.dataset.id)); });
  draw(el);
  el.querySelectorAll('.wplan').forEach(d => d.addEventListener('toggle', () => { if (!d.open || d.dataset.filled) return; d.dataset.filled = 1; const g = planGroups.find(x => x.p.id === d.dataset.plan); d.querySelector('.wgrid').innerHTML = g.list.map(card).join(''); draw(d); }));
  // Suche über alle Workouts: eingebaute, eigene, freigeschaltete und alle aus Trainingsplänen (Bibliothek und eigene Pläne)
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const hay = new Map([...byId.values()].map(w => [w.id, norm([w.name, w.desc, w.cat, ...(w.segs || []).map(g => g.text || '')].join(' '))]));
  const search = () => {
    const q = norm($('#wSearch', el).value.trim()), res = $('#wRes', el); try { sessionStorage.setItem('vvWSearch', $('#wSearch', el).value); } catch (e) { }
    const others = [$('#cats', el), $('#libW', el), $('#wList', el)].filter(Boolean);
    if (!q) { res.hidden = true; res.innerHTML = ''; others.forEach(x => x.hidden = false); return; }
    const terms = q.split(/\s+/), hits = [...byId.values()].filter(w => terms.every(t => hay.get(w.id).includes(t)));
    hits.sort((a, b) => (norm(b.name).includes(terms[0]) - norm(a.name).includes(terms[0])) || a.name.localeCompare(b.name, 'de', { numeric: true }));
    others.forEach(x => x.hidden = true); res.hidden = false;
    res.innerHTML = `<p class="small muted">${hits.length ? `${hits.length} Treffer${hits.length > 60 ? ' – die ersten 60, Suche genauer eingrenzen' : ''}` : 'Keine Treffer'}</p><div class="wgrid">${hits.slice(0, 60).map(card).join('')}</div>`;
    draw(res);
  };
  let sT = 0; $('#wSearch', el).oninput = () => { clearTimeout(sT); sT = setTimeout(search, 180); }; if ($('#wSearch', el).value) search();
  // Bibliothek: Klicks wie in der normalen Liste, Auf-/Zuklappen merken
  $('#wRes', el).addEventListener('click', e => { if (e.target.closest('.wcard')) $('#wList', el).onclick?.(e); });
  const lb = $('#libW', el); if (lb) { lb.addEventListener('click', e => { if (e.target.closest('.wcard')) $('#wList', el).onclick?.(e); }); lb.addEventListener('toggle', e => { if (e.target === lb) try { localStorage.setItem('vvLibOpenW', lb.open ? '1' : '0'); } catch (er) { } }); }
  $('#wTime', el).onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; profile.woTime = +b.dataset.t; saveProfile(); render(el); };
  $('#wTnum', el).onchange = e => { const v = Math.round(+e.target.value / 5) * 5; profile.woTime = v ? Math.min(240, Math.max(15, v)) : 0; saveProfile(); render(el); };
  $('#wTall', el)?.addEventListener('change', e => { profile.woTimeAll = e.target.checked; saveProfile(); render(el); });
  $('#cats', el).onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; for (const x of $('#cats', el).children) x.classList.toggle('on', x === b); el.querySelectorAll('.wcard').forEach(c => c.hidden = b.dataset.c && c.dataset.cat !== b.dataset.c); };
  $('#wList', el).onclick = async e => {
    const card = e.target.closest('.wcard'); if (!card) return; const id = card.dataset.id, w = byId.get(id); if (!w) return;
    if (e.target.closest('[data-sel]')) { const wid = w._fit === 'adapted' ? `fit:${id}:${T}` : id; sel.workoutId = sel.workoutId === wid ? null : wid; saveSel(); render(el); }
    const wid = w._fit === 'adapted' ? `fit:${id}:${T}` : id; // angepasste Fassung (wird beim Laden neu berechnet)
    if (e.target.closest('[data-rnd]')) { (await import('../routepick.js')).pickRandomFor(wid); return; }
    if (e.target.closest('[data-go]')) { (await import('../routepick.js')).pickRouteFor(wid); return; }
    if (e.target.closest('[data-keep]')) { const { _orig, _fit, _from, fittedFrom, fitted, ...clean } = w; await saveWorkout({ ...clean, id: 'u-' + Date.now().toString(36), builtin: false, created: new Date().toISOString(), cat: w.cat }); toast(`„${w.name}“ als eigenes Workout gespeichert`); render(el); return; }
    if (e.target.closest('[data-exp]')) {
      const fmt = await dialog({ title: 'Workout exportieren', html: '<p class="muted"><b>FIT</b> für Radcomputer (Garmin Edge, Wahoo ELEMNT, Hammerhead …): Leistung in % FTP, dein Gerät rechnet mit seiner eigenen FTP. Datei per Garmin Express/Connect oder USB in den Ordner <code>NewFiles</code> bzw. über die Wahoo-App übertragen.</p><p class="muted"><b>ZWO</b> für andere Trainings-Apps und Plattformen (TrainingPeaks, intervals.icu …).</p>', buttons: [{ label: 'Abbrechen', value: null }, { label: '.zwo', value: 'zwo' }, { label: '.fit (Radcomputer)', value: 'fit', cls: 'pri' }] });
      const base = w.name.replace(/[^\wäöüÄÖÜß -]+/g, '').trim() || 'workout';
      if (fmt === 'fit') download(base + '.fit', toFitWorkout(w)); else if (fmt === 'zwo') download(base + '.zwo', toZwo(w), 'application/xml');
    }
    if (e.target.closest('[data-del]')) { if (await dialog({ title: 'Workout löschen?', buttons: [{ label: 'Abbrechen', value: false }, { label: 'Löschen', value: true, cls: 'danger' }] })) { await deleteWorkout(id); if (sel.workoutId === id) { sel.workoutId = null; saveSel(); } render(el); } }
  };
  const load = async files => {
    const r = await readFiles([...files], profile.ftp);
    for (const w of r.workouts) await saveWorkout(w);
    let plans = 0;
    for (const p of r.plans) { await addCustomPlan(p.name, p.perWeek, p.wos, p.weeksLayout); plans++; }
    let all = null; // mehrere Ordner/Pläne: einmal für alle fragen
    if (r.zips.length > 1) all = await dialog({ title: `${r.zips.length} Sammlungen mit zusammen ${r.zips.reduce((a, z) => a + z.wos.length, 0)} Workouts`, html: '<p>Jede Sammlung als eigenen Trainingsplan anlegen (Wochen aus Ordnern wie „Week_01“) oder alle Workouts einzeln übernehmen?</p>', buttons: [{ label: 'Einzeln', value: false }, { label: 'Als Pläne', value: true, cls: 'pri' }] });
    for (const z of r.zips) {
      const asPlan = all != null ? all : await dialog({ title: `${z.name}: ${z.wos.length} Workouts`, html: '<p>Als Trainingsplan anlegen (Reihenfolge nach Dateiname, 3 pro Woche) oder einzeln in die Bibliothek übernehmen?</p>', buttons: [{ label: 'Einzeln', value: false }, { label: 'Als Plan', value: true, cls: 'pri' }] });
      if (asPlan) { await addCustomPlan(z.name, z.perWeek || 3, z.wos, z.weeksLayout); plans++; } else for (const w of z.wos) { await saveWorkout(w); r.workouts.push(w); }
    }
    for (const m of r.errors) toast(m, 5000);
    if (r.workouts.length || plans) { toast(`${r.workouts.length} Workout${r.workouts.length === 1 ? '' : 's'}${plans ? ` und ${plans} Plan${plans > 1 ? 'pläne' : ''}` : ''} importiert`); render(el); }
  };
  $('#wFile', el).onchange = e => load(e.target.files);
  $('#wUrl', el).onclick = async () => {
    let url = '';
    const P = dialog({ title: '🔗 Workout oder Plan aus Link', html: `<label class="f">Adresse (https://…)<input class="inp" id="uIn" type="url" placeholder="https://github.com/…/workout.zwo" autocomplete="off" spellcheck="false"></label>
      <p class="small muted">Geht mit direkten Links auf .zwo, .erg, .mrc, .json, .zip oder .txt sowie mit Seiten, die solche Dateien verlinken. GitHub- und Gist-Links werden automatisch umgewandelt. Die Datei wird direkt von dieser Adresse geladen; manche Seiten erlauben das nicht – dann die Datei herunterladen und über „Importieren“ wählen.</p>`,
      buttons: [{ label: 'Abbrechen', value: false }, { label: 'Laden', value: true, cls: 'pri' }] });
    const inp = document.querySelector('.modal.on #uIn'); if (inp) { inp.oninput = () => { url = inp.value; }; inp.focus(); }
    if (!(await P) || !url.trim()) return;
    try { const { filesFromUrl } = await import('../urlimport.js'); await load(await filesFromUrl(url, t => toast(t, 1500))); }
    catch (e) { toast(e.message, 7000); }
  };
  el.ondragover = e => e.preventDefault(); el.ondrop = e => { e.preventDefault(); load(e.dataTransfer.files); };
}
