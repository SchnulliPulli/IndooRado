// Streckenübersicht mit Karte, Höhenprofil, Anstiegen und Bestzeiten
import { $, esc, fmtKm, fmtT, fmtNum, toast, dialog } from '../util.js';
import { sel, saveSel, progress } from '../state.js';
import { listRoutes, quickStats, parseGpx, saveRoute, deleteRoute, getRoute, THEMES, loadDem } from '../routes.js';
import { profileChart, trackMap } from '../charts.js';
import { routeMapSvg, routeSvg } from './start.js';
import { routePreview, cachedPreview } from '../preview.js';
import { GROUP_OF, CATS, catOf } from '../routegroups.js';
import { connected as stravaConnected, listRoutes as listStravaRoutes, routeGpx } from '../strava.js';

// Höhenmodell laden mit Fortschrittsanzeige
async function terrain(r) {
  const box = document.createElement('div'); box.className = 'toast show'; box.textContent = 'Echtes Gelände wird geladen …'; $('#toasts').appendChild(box);
  try { await loadDem(r, f => box.textContent = `Echtes Gelände wird geladen … ${Math.round(f * 100)} %`); }
  finally { box.remove(); }
}
export const THEME_N = { medieval: 'Mittelalter', rome: 'Altes Rom', viking: 'Wikinger', pirate: 'Piraten', jungle: 'Dschungel', egypt: 'Ägypten', clouds: 'Wolken', lava: 'Lava-Insel', mushroom: 'Riesenpilze', autumn: 'Herbstwald', winter: 'Winter', lavender: 'Lavendelfelder', sakura: 'Kirschblüte', savanna: 'Savanne', space: 'Weltall', deepsea: 'Tiefsee', dino: 'Urzeit (Dinos)', candy: 'Zuckerland', toykitchen: 'Riesenküche (winzig klein)', toyroom: 'Kinderzimmer (winzig klein)', toygarden: 'Riesengarten (winzig klein)', meadow: 'Hügel und Wiesen', lake: 'Bergsee', alpine: 'Hochgebirge', coast: 'Küste', forest: 'Wald', plains: 'Flachland', tropical: 'Tropen', himalaya: 'Himalaya', desert: 'Wüste', fjord: 'Fjord', tuscany: 'Toskana', ridge: 'Gipfelgrat', farm: 'Bauernhof', moon: 'Mond', wonders: 'Weltwunder', peaks: 'Berühmte Berge', auto: 'Automatisch' };
// Gleiche Strecke neu zeichnen (z. B. nach „Gelände laden“): Scrollposition behalten, statt nach oben zu springen
let lastRid = null;
export async function render(el, params = []) {
  const rid = params[0], same = rid && rid === lastRid, y = scrollY, ly = el.querySelector('.rlist')?.scrollTop;
  lastRid = rid;
  if (same) el.style.minHeight = el.offsetHeight + 'px'; // während des Neuaufbaus nicht zusammenfallen
  try { await renderPage(el, params); }
  finally { if (same) { const l = el.querySelector('.rlist'); if (l && ly != null) l.scrollTop = ly; requestAnimationFrame(() => { scrollTo(0, y); el.style.minHeight = ''; }); } }
}
async function renderPage(el, [rid]) {
  const routes = await listRoutes();
  const cur = routes.find(r => r.id === (rid || sel.routeId)) || routes[0];
  // Gruppen: ähnliche Strecken als eine Karte; sie öffnet die zuletzt angesehene (oder gewählte) Variante
  const gv = (() => { try { return JSON.parse(localStorage.getItem('vvGroupVar') || '{}'); } catch (e) { return {}; } })();
  if (GROUP_OF[cur.id] && cur.builtin) { gv[GROUP_OF[cur.id].g.id] = cur.id; try { localStorage.setItem('vvGroupVar', JSON.stringify(gv)); } catch (e) { } }
  let cat = ''; try { cat = localStorage.getItem('vvRouteCat') || ''; } catch (e) { }
  const items = [], seen = new Set();
  for (const r of routes) {
    const G = r.builtin && GROUP_OF[r.id]; if (!G) { items.push({ r }); continue; }
    if (seen.has(G.g.id)) continue; seen.add(G.g.id);
    const ids = G.g.v.map(v => v[0]), pickId = ids.includes(cur.id) ? cur.id : ids.includes(sel.routeId) ? sel.routeId : ids.includes(gv[G.g.id]) ? gv[G.g.id] : ids[0];
    items.push({ r: routes.find(x => x.id === pickId) || r, g: G.g });
  }
  // Kommt man von der Workout-Auswahl: Hinweis oben, „Mit Workout fahren“ bei der Strecke
  const RP = await import('../routepick.js'), pick = RP.picking() && sel.workoutId;
  const pw = pick ? await (await import('../workouts.js')).getWorkout(sel.workoutId).catch(() => null) : null;
  let rnd = false; try { rnd = !!pw && sessionStorage.getItem('vvRand') === cur.id; sessionStorage.removeItem('vvRand'); } catch (e) { }
  const pickBanner = pw ? `<section class="card pickbanner"><div><div class="small muted">Schritt 2 von 2 · Strecke wählen</div><b>🏋️ ${esc(pw.name)}</b><div class="small muted">${rnd ? `🎲 Ausgelost: <b class="rndn">${esc(cur.name)}</b>` : 'Wähle links eine Strecke und tippe auf „Mit Workout fahren“.'}</div></div><div class="row"><button class="btn sm ${rnd ? '' : 'pri'}" id="rRand" title="Lost eine Strecke aus, passend zur Länge des Workouts und zur gewählten Kategorie">🎲 ${rnd ? 'Neu auslosen' : 'Zufällige Strecke'}</button>${rnd ? '<a class="btn sm pri" href="#/ride" id="rRndGo">🏋️ Mit Workout fahren</a>' : ''}<button class="btn sm ghost" id="rPickX" title="Workout abwählen">✕ Ohne Workout</button></div></section>` : '';
  el.innerHTML = `
  <section class="pagehead"><h1>Strecken</h1><span class="row"><a class="btn pri" href="#/osmplan">🗺️ Routenplaner</a><a class="btn" href="#/builder">🧱 Baukasten</a><button class="btn" id="rVideo" title="Eigene Aufnahme (GoPro, Handy) mit GPX: das Video läuft passend zu deinem Tempo">🎬 Videofahrt</button><button class="btn" id="rStrava">Von Strava laden</button><label class="btn">GPX importieren<input type="file" id="rFile" accept=".gpx,.xml" multiple hidden></label></span></section>
  ${pickBanner}
  <div class="routes-layout">
    <div class="rlistwrap"><input class="inp sm" id="rQ" type="search" placeholder="🔍 Strecke suchen … (${routes.length})">
    <div class="seg sm rcats" role="group" aria-label="Kategorie">${[['', 'Alle'], ...CATS].map(([k, l]) => `<button data-cat="${k}" aria-pressed="${k === cat}">${l}</button>`).join('')}</div>
    <div class="rlist">${items.map(it => { const r = it.r, s = quickStats(r); if (it.g) { const ks = it.g.v.map(([id]) => routes.find(x => x.id === id)).filter(Boolean), km = ks.map(x => quickStats(x).dist), on = ks.some(x => x.id === cur.id);
      return `<a class="ritem rgroup ${on ? 'on' : ''}" data-cats="${[...new Set(ks.map(catOf))].join(' ')}" data-q="${esc((it.g.name + ' ' + ks.map(x => x.name + ' ' + (x.desc || '') + ' ' + (THEME_N[x.theme] || '')).join(' ')).toLowerCase())}" href="#/routes/${esc(r.id)}" data-id="${esc(r.id)}"><span class="rthumb">${routeMapSvg(r, 48)}</span><div style="flex:1;min-width:0"><div class="t">${it.g.icon} ${esc(it.g.name)}</div><div class="small muted num">${ks.length} Varianten · ${fmtKm(Math.min(...km))}–${fmtKm(Math.max(...km))} km</div></div><span class="rgn">${ks.length}</span></a>`; }
      return `<a class="ritem ${r.id === cur.id ? 'on' : ''}" data-cats="${catOf(r)}" data-q="${esc((r.name + ' ' + (r.desc || '') + ' ' + (THEME_N[r.theme] || '')).toLowerCase())}" href="#/routes/${esc(r.id)}" data-id="${esc(r.id)}" title="Doppelt antippen: sofort losfahren"><span class="rthumb">${routeMapSvg(r, 48)}</span><div style="flex:1;min-width:0"><div class="t">${progress.routeBadges?.[r.id] ? '🏅 ' : ''}${esc(r.name)}</div><div class="small muted num">${fmtKm(s.dist)} km · ${Math.round(s.asc)} hm${r.builtin ? '' : ' · eigene'}</div></div></a>`; }).join('')}</div>
    </div>
    <div class="card rdetail" id="rd"><div class="spinner"></div></div>
  </div>`;
  // Suche und ausgewählte Strecke in der scrollbaren Liste sichtbar machen
  const filt = () => { const q = $('#rQ', el).value.trim().toLowerCase(); for (const a of el.querySelectorAll('.ritem')) a.hidden = (!!q && !a.dataset.q.includes(q)) || (!!cat && !a.dataset.cats.split(' ').includes(cat)); };
  $('#rQ', el).oninput = filt;
  for (const b of el.querySelectorAll('.rcats button')) b.onclick = () => { cat = b.dataset.cat; try { localStorage.setItem('vvRouteCat', cat); } catch (e) { } for (const x of el.querySelectorAll('.rcats button')) x.setAttribute('aria-pressed', x === b); filt(); };
  filt();
  if ($('#rRand', el)) $('#rRand', el).onclick = () => RP.pickRandomFor(sel.workoutId, cat);
  if ($('#rRndGo', el)) $('#rRndGo', el).onclick = () => { sel.routeId = cur.id; saveSel(); RP.donePicking(); };
  el.querySelector('.ritem.on')?.scrollIntoView({ block: 'nearest' });
  const load = async files => {
    let n = 0;
    for (const f of files) {
      try {
        const r = parseGpx(await f.text(), f.name.replace(/\.\w+$/, ''));
        // Echtes Gelände gleich mitladen
        try { await terrain(r); } catch (e) { toast('Gelände konnte nicht geladen werden, die Landschaft wird erzeugt: ' + e.message, 6000); }
        await saveRoute(r); n++; location.hash = '#/routes/' + r.id;
      } catch (e) { toast(f.name + ': ' + e.message, 5000); }
    }
    if (n) toast(n + ' Strecke' + (n > 1 ? 'n' : '') + ' importiert');
  };
  $('#rFile', el).onchange = e => load(e.target.files);
  $('#rVideo', el).onclick = () => videoWizard();
  $('#rStrava', el).onclick = async () => {
    if (!stravaConnected()) { toast('Erst unter Einstellungen › Verbindungen mit Strava verbinden'); location.hash = '#/connect'; return; }
    let list;
    try { list = (await listStravaRoutes()).filter(r => r.type === 1 || r.type == null); } catch (err) { toast(err.message, 6000); return; }
    if (!list.length) { toast('Keine Rad-Routen in deinem Strava-Konto gefunden'); return; }
    // eigene Auswahlliste
    const w = document.createElement('div'); w.className = 'modal on';
    w.innerHTML = `<div class="card dlg"><h2>Strava-Route laden</h2><div class="srlist">${list.map(r => `<button class="srow" data-id="${esc(r.id)}"><b>${esc(r.name)}</b><span class="small muted num">${fmtKm(r.dist)} km · ${Math.round(r.asc || 0)} hm</span></button>`).join('')}</div><div class="row end"><button class="btn" data-x>Abbrechen</button></div></div>`;
    document.body.appendChild(w);
    w.onclick = async e => {
      if (e.target === w || e.target.closest('[data-x]')) { w.remove(); return; }
      const b = e.target.closest('[data-id]'); if (!b) return;
      w.remove();
      try {
        const r = list.find(x => x.id === b.dataset.id), gpx = await routeGpx(r.id), raw = parseGpx(gpx, r.name);
        raw.name = r.name; raw.source = 'strava';
        try { await terrain(raw); } catch (err) { toast('Gelände nicht geladen, die Landschaft wird erzeugt', 5000); }
        await saveRoute(raw); toast('Strava-Route „' + r.name + '“ geladen'); location.hash = '#/routes/' + raw.id;
      } catch (err) { toast(err.message, 6000); }
    };
  };
  el.ondragover = e => e.preventDefault(); el.ondrop = e => { e.preventDefault(); load(e.dataTransfer.files); };
  // Details
  const R = await getRoute(cur.id), s = quickStats(cur), best = progress.routeBest[cur.id];
  const dist = [], ele = []; for (let i = 0; i <= R.N; i += Math.max(1, Math.floor(R.N / 600))) { dist.push(i * R.step); ele.push(R.e[i]); }
  const GR = cur.builtin && GROUP_OF[cur.id];
  $('#rd', el).innerHTML = `
    ${GR ? `<div class="rvars"><span class="small muted">${GR.g.icon} ${esc(GR.g.name)} · Variante wählen</span><div class="chips-row">${GR.g.v.map(([id, label]) => { const x = routes.find(y => y.id === id); if (!x) return ''; const q = quickStats(x); return `<a class="rvar ${id === cur.id ? 'on' : ''}" href="#/routes/${esc(id)}">${progress.routeBadges?.[id] ? '🏅 ' : ''}${esc(label)}<small class="num">${fmtKm(q.dist)} km · ${Math.round(q.asc)} hm</small></a>`; }).join('')}</div></div>` : ''}
    <div class="row between"><div><h2>${esc(cur.name)}</h2><div class="small muted">${esc(cur.desc || (cur.loop ? 'Rundkurs' : 'Einzelstrecke'))}</div></div>
      <div class="row"><button class="btn ${cur.id === sel.routeId ? '' : 'pri'}" id="rSel">${cur.id === sel.routeId ? 'Ausgewählt' : 'Auswählen'}</button><a class="btn ${pw ? 'pri' : ''}" href="#/ride" id="rGo">${pw ? '🏋️ Mit Workout fahren' : 'Jetzt fahren'}</a><a class="btn" href="#/ride" id="rRace">🏁 Rennen gegen Bots</a><button class="btn" id="rTT">🎮 Spielmodi</button>${cur.kit ? `<a class="btn" href="#/builder/${esc(cur.id)}">🧱 Im Baukasten bearbeiten</a>` : ''}</div>${progress.routeBadges?.[cur.id] ? `<div class="small muted">🏅 Routen-Abzeichen seit ${new Date(progress.routeBadges[cur.id].date).toLocaleDateString(document.documentElement.lang)}</div>` : '<div class="small muted">🏅 Abzeichen: einmal die ganze Strecke fahren (+100 XP)</div>'}<div class="small muted">🔔 Goldene Glocken: ${(progress.bells?.[cur.id] || []).length} von 3 gefunden${progress.ttBest?.[cur.id] ? ' · ⏱️ Zeitfahr-Bestzeit ' + fmtT(progress.ttBest[cur.id].time) : ''}</div></div>
    <div class="tiles">${[[fmtKm(R.total), 'km'], [Math.round(R.asc), 'Höhenmeter'], [Math.round(R.minE) + '–' + Math.round(R.maxE), 'm ü. NN'], [R.climbs.length, 'Anstiege'], [best ? fmtT(best.time) : '–', 'Bestzeit']].map(([v, l]) => `<div class="tile"><b class="num">${v}</b><span>${l}</span></div>`).join('')}</div>
    ${cur.video ? `<div class="vinfo row between"><span class="small">🎬 Video: <b>${esc(cur.video.name)}</b> · ${Math.round(cur.video.dur / 60)} min · Versatz ${cur.video.offset} s</span><button class="btn sm ghost" id="rVidRe">Video neu verknüpfen / Versatz</button></div>` : ''}
    <div class="rprev" id="rPrev"><div class="rprevwait"><div class="spinner"></div><span class="small muted">Vorschau wird gerendert …</span></div></div>
    <canvas id="rMap" class="mapc"></canvas>
    <h3 class="sub">Höhenprofil</h3><canvas id="rProf" class="profc"></canvas>
    ${R.climbs.length ? `<h3 class="sub">Anstiege</h3><div class="scroll"><table class="tbl"><tr><th>Name</th><th class="n">ab km</th><th class="n">Länge</th><th class="n">Höhe</th><th class="n">Ø</th><th class="n">max.</th><th class="n">Bestzeit</th></tr>${R.climbs.map(c => { const b = progress.climbBest[R.id + ':' + c.id]; return `<tr><td>${esc(c.name)}</td><td class="n">${fmtKm(c.from)}</td><td class="n">${fmtKm(c.len)} km</td><td class="n">${Math.round(c.gain)} m</td><td class="n">${fmtNum(c.avg, 1)} %</td><td class="n">${fmtNum(c.max, 1)} %</td><td class="n">${b ? fmtT(b.time) : '–'}</td></tr>`; }).join('')}</table></div>` : ''}
    ${cur.builtin ? '' : `<div class="row" style="margin-top:12px"><label class="small muted row">Landschaft <select class="inp sm" id="rTheme">${Object.keys(THEME_N).map(k => `<option value="${k}" ${k === (cur.theme || 'auto') ? 'selected' : ''}>${THEME_N[k]}</option>`).join('')}</select></label>${(await import('../osm.js')).osmPossible(cur) ? `<label class="small muted row">Karte <select class="inp sm" id="rMapSt">${[['', 'Wie in den Fahrt-Einstellungen'], ['osm', 'Echte Karte (OSM)'], ['cyclosm', 'Echte Radkarte'], ['topo', 'Echte Topo-Karte'], ['terrain', 'Gezeichnet']].map(([v, l]) => `<option value="${v}" ${v === (cur.mapStyle || '') ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}<button class="btn sm" id="rDem">${cur.realTerrain ? 'Gelände neu laden' : 'Echtes Gelände laden'}</button>${cur.realTerrain ? '<button class="btn sm ghost" id="rDemOff">Erzeugte Landschaft nutzen</button>' : ''}<button class="btn sm ghost danger" id="rDel">Strecke löschen</button></div>
      <p class="small muted">${cur.realTerrain ? `⛰ Echtes Gelände aktiv: Berge und Täler rund um die Strecke stammen aus einem Höhenmodell (${cur.dem ? Math.round(cur.dem.min) + '–' + Math.round(cur.dem.max) + ' m, Raster ' + cur.dem.cell + ' m' : 'wird beim Fahren geladen'}). Wälder, Häuser und Orte werden passend dazu erzeugt.` : 'Die Landschaft wird passend zur Höhe erzeugt. Mit „Echtes Gelände laden“ werden die echten Berge und Täler rund um die Strecke geladen (Höhendaten von AWS Open Data, dazu wird der Kartenausschnitt der Strecke dort abgefragt).'}</p>
      ${(await import('../osm.js')).osmPossible(cur) ? `<div class="osmbox"><b>🏙️ Echte Gebäude</b> ${cur.osm?.n ? `<span class="small muted">${cur.osm.n.toLocaleString(document.documentElement.lang)} Gebäude geladen · ${(await import('../osm.js')).OSM_ATTR}</span> <button class="btn xs ghost" id="rOsmOff">entfernen</button>` : (await import('../online/client.js')).loggedIn() ? '<button class="btn sm" id="rOsm">Gebäude aus OpenStreetMap laden</button><span class="small muted"> Häuser, Kirchen, Hallen entlang der Strecke in echter Form und Höhe</span>' : '<span class="small muted">Nur mit Anmeldung verfügbar (ohne Konto schickt die App nichts ins Internet).</span>'}</div>` : ''}
      ${(await import('../osm.js')).osmPossible(cur) && (await import('../online/client.js')).loggedIn() ? `<div class="osmbox"><b>🌲 Wald, Wasser und Felder</b> ${cur.land?.n ? `<span class="small muted">${cur.land.n.toLocaleString(document.documentElement.lang)} Flächen geladen${cur.land.mix ? ' · entlang der Strecke ' + [['forest', 'Wald'], ['field', 'Felder'], ['open', 'Wiesen'], ['water', 'Wasser'], ['built', 'Orte']].filter(([k]) => cur.land.mix[k] >= .05).map(([k, l]) => Math.round(cur.land.mix[k] * 100) + ' % ' + l).join(', ') : ''}${cur.land.r ? '' : ' · <b>neu laden</b> für Hintergrund und Landschaftswahl'} · ${(await import('../osm.js')).OSM_ATTR}</span> <button class="btn xs ghost" id="rLandOff">entfernen</button>` : '<button class="btn sm" id="rLand">Aus OpenStreetMap laden</button><span class="small muted"> Echte Wälder, Lichtungen, Seen, Felder und Ortsflächen entlang der Strecke und im Hintergrund (1,2 km zu beiden Seiten). Die Landschaft „Automatisch“ richtet sich danach</span>'}${(await (await import('../streetimg.js')).token()) ? `<div class="row" style="margin-top:6px"><button class="btn sm" id="rMly">📷 ${cur.mly ? 'Straßenbilder neu auswerten' : 'Straßenbilder auswerten'}</button><span class="small muted">${cur.mly ? cur.mly.s.length + ' Stellen erkannt · ' : ''}Wo OpenStreetMap keine Flächen kennt, schätzt die App aus Mapillary-Fotos, ob neben der Straße Wald, Feld, Wiese oder Bebauung ist.</span></div>` : ''}</div>` : ''}
      ${cur.noEle ? '<p class="warn small">Diese GPX-Datei enthält keine Höhendaten. Mit „Echtes Gelände laden“ werden die Höhen aus dem Gelände übernommen.</p>' : ''}`}`;
  trackMap($('#rMap', el), cur.pts.map(p => [p[0], p[1]]), { width: 5 });
  // Vorschaubild der 3D-Welt (einmal gerendert, danach sofort aus dem Speicher)
  const tok = window.__routeTok, showPrev = url => { const b = $('#rPrev', el); if (b && url) b.innerHTML = `<img src="${url}" alt="Vorschau ${esc(cur.name)}">`; else if (b) b.remove(); };
  routePreview(cur).then(url => { if (tok === window.__routeTok) { showPrev(url); thumbs(); } });
  // Liste: vorhandene Vorschaubilder sofort, fehlende nacheinander im Hintergrund erzeugen, solange die Seite offen ist
  const thumbs = async () => {
    for (const a of el.querySelectorAll('.ritem[data-id]')) {
      if (tok !== window.__routeTok) return;
      const r = routes.find(x => x.id === a.dataset.id); if (!r || a.querySelector('.rthumb img')) continue;
      let url = await cachedPreview(r);
      if (!url) { await new Promise(f => (window.requestIdleCallback || setTimeout)(f, { timeout: 1500 })); if (tok !== window.__routeTok) return; url = await routePreview(r); }
      if (url && tok === window.__routeTok) a.querySelector('.rthumb').innerHTML = `<img src="${url}" alt="">`;
    }
  };
  profileChart($('#rProf', el), dist, ele, { climbs: R.climbs });
  $('#rSel', el).onclick = () => { sel.routeId = cur.id; saveSel(); render(el, [cur.id]); };
  $('#rVidRe', el)?.addEventListener('click', () => videoWizard(cur));
  $('#rGo', el).onclick = () => { sel.routeId = cur.id; saveSel(); RP.donePicking(); };
  if ($('#rPickX', el)) $('#rPickX', el).onclick = () => { sel.workoutId = null; saveSel(); RP.donePicking(); render(el, [cur.id]); };
  $('#rTT', el).onclick = () => import('../ridemodes.js').then(m => m.openModes(cur.id));
  $('#rRace', el).onclick = () => { sel.routeId = cur.id; saveSel(); sessionStorage.setItem('raceNext', '1'); };
  $('#rTheme', el)?.addEventListener('change', async e => { cur.theme = e.target.value; await saveRoute(cur); toast('Landschaft geändert'); });
  $('#rMapSt', el)?.addEventListener('change', async e => { const v = e.target.value; if (v && v !== 'terrain') { const T = await import('../osmtiles.js'); if (!(await T.allowTiles())) { e.target.value = cur.mapStyle || ''; return toast('Echte Karten nur mit Anmeldung und Einwilligung', 3000); } } if (v) cur.mapStyle = v; else delete cur.mapStyle; await saveRoute(cur); toast('Karte für diese Strecke gespeichert', 1800); });
  $('#rDem', el)?.addEventListener('click', async () => { try { await terrain(cur); await saveRoute(cur); toast('Echtes Gelände geladen'); render(el, [cur.id]); } catch (e) { toast('Gelände: ' + e.message, 6000); } });
  // Fortschritt als eigene kleine Zeile unter dem Knopf (lange Meldungen passen nicht in den Knopf)
  const progOf = b => { b.textContent = '⏳ Lädt …'; let st = b.parentElement.querySelector('.osmprog'); if (!st) { st = document.createElement('div'); st.className = 'small muted osmprog'; b.parentElement.append(st); } return t => { st.textContent = t; }; };
  $('#rLand', el)?.addEventListener('click', async e => {
    const T = await import('../osmtiles.js'); if (!(await T.allowTiles())) return;
    const b = e.target; b.disabled = true; const old = b.textContent;
    try { const { loadLand } = await import('../osm.js'); const n = await loadLand(cur, progOf(b)); await saveRoute(cur); toast(n ? `🌲 ${n.toLocaleString(document.documentElement.lang)} Flächen geladen` : 'Entlang dieser Strecke sind keine Flächen eingetragen'); render(el, [cur.id]); }
    catch (er) { b.disabled = false; b.textContent = old; toast('Wald und Wasser: ' + er.message, 6000); }
  });
  $('#rMly', el)?.addEventListener('click', async e => {
    const SI = await import('../streetimg.js'); if (!(await SI.askConsent(true))) return;
    const b = e.target; b.disabled = true; const old = b.textContent;
    try { const n = await SI.analyzeLand(cur, progOf(b)); await saveRoute(cur); toast(n ? `📷 ${n} Stellen aus Straßenbildern erkannt` : 'Entlang der Strecke gibt es keine passenden Straßenbilder'); render(el, [cur.id]); }
    catch (er) { b.disabled = false; b.textContent = old; toast('Straßenbilder: ' + er.message, 6000); }
  });
  $('#rLandOff', el)?.addEventListener('click', async () => { delete cur.land; await saveRoute(cur); render(el, [cur.id]); });
  $('#rOsm', el)?.addEventListener('click', async e => {
    const { consent } = await import('../consent.js');
    if (!(await consent('osm', 2, { title: 'Echte Gebäude laden', html: `<p>Für die Gebäude fragt IndooRado die <b>Overpass-API</b> von OpenStreetMap ab (Server der FOSSGIS e.V., Deutschland; bei Überlastung die öffentlichen Spiegelserver overpass.private.coffee und overpass.kumi.systems). Dabei werden der <b>Verlauf dieser Strecke</b> (Korridor von 150 m) und – technisch bedingt – deine <b>IP-Adresse</b> übertragen. Keine Konto-, Fahrt- oder Gesundheitsdaten.</p><p class="small muted">Die Gebäude werden nur auf diesem Gerät an der Strecke gespeichert. Kartendaten © OpenStreetMap-Mitwirkende, Lizenz ODbL.</p>` }))) return;
    const b = e.target; b.disabled = true; const old = b.textContent;
    try { const { loadBuildings } = await import('../osm.js'); const n = await loadBuildings(cur, progOf(b)); await saveRoute(cur); toast(n ? `🏙️ ${n.toLocaleString(document.documentElement.lang)} Gebäude geladen` : 'Entlang dieser Strecke sind in OpenStreetMap keine Gebäude eingetragen'); render(el, [cur.id]); }
    catch (er) { b.disabled = false; b.textContent = old; toast('Gebäude: ' + er.message, 6000); }
  });
  $('#rOsmOff', el)?.addEventListener('click', async () => { delete cur.osm; await saveRoute(cur); render(el, [cur.id]); });
  $('#rDemOff', el)?.addEventListener('click', async () => { delete cur.dem; cur.realTerrain = false; await saveRoute(cur); render(el, [cur.id]); });
  $('#rDel', el)?.addEventListener('click', async () => { if (await dialog({ title: 'Strecke löschen?', buttons: [{ label: 'Abbrechen', value: false }, { label: 'Löschen', value: true, cls: 'danger' }] })) { await deleteRoute(cur.id); if (sel.routeId === cur.id) { sel.routeId = 'b-hills'; saveSel(); } toast('Strecke gelöscht', 1800);
    // sofort neu zeichnen (bei gleicher Adresse löst das Ändern des Hashs kein Neuladen aus)
    if (location.hash !== '#/routes') history.replaceState(null, '', location.pathname + location.search + '#/routes'); render(el, []); } });
}

/* ---------- Videofahrt anlegen: GPX + Video ---------- */
async function videoWizard(existing) {
  const V = await import('../video.js');
  const w = document.createElement('div'); w.className = 'modal on';
  const st = { raw: existing || null, file: null, handle: null, meta: null, off: existing?.video?.offset || 0 };
  const draw = () => {
    w.innerHTML = `<div class="card dlg" role="dialog" aria-modal="true"><h2>🎬 ${existing ? 'Video verknüpfen' : 'Videofahrt anlegen'}</h2><div class="dlg-body">
      <p class="small muted">Deine eigene Aufnahme einer Ausfahrt (GoPro, Handy, Actioncam) und die passende GPX-Datei (z. B. vom Radcomputer oder aus Strava). Das Video läuft dann so schnell, wie du trittst, der Widerstand folgt dem Anstieg. <b>Das Video bleibt auf deinem Gerät</b> und wird nirgends hochgeladen.</p>
      ${existing ? '' : `<label class="f">1. GPX-Datei der Ausfahrt<input class="inp" type="file" id="vGpx" accept=".gpx,.xml"></label>
      <p class="small ${st.raw ? '' : 'muted'}">${st.raw ? `✓ ${esc(st.raw.name)} · ${fmtKm(st.raw.stats.dist)} km${st.raw.tm ? ' · mit Zeitstempeln' : ' · <span style="color:var(--warn)">ohne Zeitstempel: Video wird gleichmäßig verteilt</span>'}` : ''}</p>`}
      <div class="row"><button class="btn ${st.file ? '' : 'pri'}" id="vPick">${existing ? '' : '2. '}Video wählen</button><span class="small">${st.file ? `✓ ${esc(st.file.name)} · ${Math.round(st.meta.dur / 60)} min${st.meta.w ? ' · ' + st.meta.w + '×' + st.meta.h : ''}` : ''}</span></div>
      ${st.file ? `<label class="f">Versatz: Videozeit beim Start der GPX-Aufnahme (Sekunden)<input class="inp" id="vOff" type="number" step="1" value="${st.off}"><small class="muted">Startet das Video vor der GPX-Aufnahme, ist der Wert positiv. Die App schätzt ihn aus Datei- und GPX-Zeit, prüfe ihn kurz in der Vorschau.</small></label>
      <video id="vPrev" muted playsinline style="width:100%;max-height:220px;border-radius:10px;background:#000"></video>` : ''}
      ${V.canKeepHandle ? '<p class="small muted">Die App merkt sich, wo die Datei liegt. Verschiebst du sie, verknüpfst du sie einfach neu.</p>' : '<p class="small muted">In diesem Browser wählst du das Video vor jeder Fahrt kurz neu aus (Chrome/Edge am Computer merken es sich).</p>'}
      </div><div class="row end"><button class="btn ghost" data-x>Abbrechen</button><button class="btn pri" id="vSave" ${st.raw && st.file ? '' : 'disabled'}>Speichern</button></div></div>`;
    const g = w.querySelector('#vGpx'); if (g) g.onchange = async () => { const f = g.files[0]; if (!f) return; try { st.raw = parseGpx(await f.text(), f.name.replace(/\.\w+$/, '')); if (st.file) st.off = V.guessOffset(st.raw, st.file, st.meta.dur); } catch (e) { toast(e.message, 5000); } draw(); };
    w.querySelector('#vPick').onclick = async () => {
      const r = await V.pickVideo(); if (!r) return; const m = await V.probe(r.file);
      if (!m.ok) { toast('Dieses Video kann der Browser nicht abspielen. Tipp: als MP4 (H.264) speichern.', 7000); return; }
      Object.assign(st, { file: r.file, handle: r.handle, meta: m }); if (st.raw && !existing) st.off = V.guessOffset(st.raw, r.file, m.dur); draw();
    };
    const pv = w.querySelector('#vPrev'), off = w.querySelector('#vOff');
    if (pv && st.file) { pv.src = URL.createObjectURL(st.file); pv.onloadedmetadata = () => { pv.currentTime = Math.max(0, st.off); }; off.oninput = () => { st.off = +off.value || 0; pv.currentTime = Math.max(0, st.off); }; }
    w.querySelector('#vSave').onclick = async () => {
      const r = st.raw; r.video = { name: st.file.name, size: st.file.size, dur: Math.round(st.meta.dur * 10) / 10, offset: st.off, w: st.meta.w, h: st.meta.h };
      if (!existing) { r.name = '🎬 ' + r.name.replace(/^🎬 /, ''); try { await terrain(r); } catch (e) { } }
      r.updated = Date.now(); await saveRoute(r); await V.rememberHandle(r.id, st.handle);
      w.remove(); toast('Videofahrt gespeichert'); location.hash = '#/routes/' + r.id; if (existing) location.reload();
    };
  };
  w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) { w.querySelectorAll('video').forEach(v => { URL.revokeObjectURL(v.src); }); w.remove(); } });
  document.body.appendChild(w); draw();
}
