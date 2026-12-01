// Routenplaner auf echter OpenStreetMap-Karte: Wegpunkte antippen, BRouter berechnet die Radroute (mit Höhen),
// Wegpunkte verschieben, Rundkurs schließen, als Strecke speichern (mit echtem Gelände, Gebäuden, Wald und Wasser).
// Zweiter Reiter: offizielle Radrouten aus OpenStreetMap (Relationen) finden, Abschnitt wählen und übernehmen.
import { $, esc, toast, fmtKm, clamp, download, fitCanvas, bus } from '../util.js';
import { sel, saveSel } from '../state.js';
import * as T from '../osmtiles.js';
import * as OR from '../osmroute.js';

const VIEW_KEY = 'vvPlanView';
const MAPOPTS = [['osm', 'Echte Karte (OpenStreetMap)'], ['cyclosm', 'Echte Radkarte (CyclOSM)'], ['topo', 'Echte Topo-Karte (OpenTopoMap)'], ['terrain', 'Gezeichnet, passend zur 3D-Landschaft'], ['', 'Wie in den Fahrt-Einstellungen']];
let M = null; // Kartenzustand der offenen Seite

const clearState = () => { try { sessionStorage.removeItem('vvPlanState'); } catch (e) { } };
export function leave() { M?.abort?.abort(); M = null; }

export async function render(el) {
  const O = await import('../online/client.js').catch(() => null);
  if (!O?.loggedIn()) {
    el.innerHTML = `<section class="pagehead"><h1>🗺️ Routenplaner</h1></section><section class="card"><p>Der Routenplaner nutzt echte OpenStreetMap-Karten und die Routenberechnung von BRouter. Ohne Konto schickt IndooRado nichts ins Internet – bitte <a href="#/account">anmelden</a>.</p><p class="small muted">Alternativ: GPX-Datei unter <a href="#/routes">Strecken</a> importieren.</p></section>`;
    return;
  }
  if (!(await T.allowTiles())) {
    el.innerHTML = `<section class="pagehead"><h1>🗺️ Routenplaner</h1></section><section class="card"><p>Ohne Einwilligung kann der Planer keine Karten laden.</p><button class="btn pri" id="opAsk">Einwilligung erteilen</button> <a class="btn" href="#/routes">Zurück zu den Strecken</a></section>`;
    $('#opAsk', el).onclick = async () => { if (await T.allowTiles(true)) render(el); };
    return;
  }
  let v0 = null; try { v0 = JSON.parse(localStorage.getItem(VIEW_KEY) || 'null'); } catch (e) { }
  let st0 = null; try { st0 = JSON.parse(sessionStorage.getItem('vvPlanState') || 'null'); } catch (e) { }
  M = { lat: v0?.lat ?? 51.2, lon: v0?.lon ?? 10.4, z: v0?.z ?? 6, style: v0?.style || 'cyclosm', profile: v0?.profile || 'trekking', tab: 'plan',
    wps: [], legs: [], track: null, rel: null, relPart: 0, relFrom: 0, relTo: 0, results: [], busy: false };
  el.innerHTML = `<section class="pagehead"><h1>🗺️ Routenplaner</h1><span class="row"><a class="btn sm ghost" href="#/routes">← Strecken</a></span></section>
  <div class="seg optabs" id="opTabs"><button data-t="plan" aria-pressed="true">✏️ Route planen</button><button data-t="rel" aria-pressed="false">🚲 Offizielle Radrouten</button></div>
  <div class="oplayout">
    <div class="opmapwrap"><canvas id="opMap" class="opmap" aria-label="Karte"></canvas>
      <div class="opsearch"><input class="inp sm" id="opQ" type="search" placeholder="🔍 Ort suchen …" enterkeyhint="search"><button class="btn sm" id="opGo">Suchen</button><select class="inp sm opstyle" id="opStyle">${Object.entries(T.STYLES).map(([k, s]) => `<option value="${k}" ${k === M.style ? 'selected' : ''}>${esc(s.n)}</option>`).join('')}</select><div class="opres" id="opRes" hidden></div></div>
      <div class="opzoom"><button class="btn sm" data-zm="1" aria-label="Hineinzoomen">＋</button><button class="btn sm" data-zm="-1" aria-label="Herauszoomen">－</button></div>
      <div class="opattr" id="opAttr"></div><div class="ophint" id="opHint"></div>
    </div>
    <div class="card oppanel" id="opPanel"></div>
  </div>`;
  if (st0?.wps?.length) { M.wps = st0.wps; M.legs = st0.wps.slice(1).map(() => null); if (st0.profile) M.profile = st0.profile; }
  const cv = $('#opMap', el);
  // ---------- Karte ----------
  const geo = () => { const { w, h, d } = fitCanvas(cv); return { w, h, d, cx: T.lon2x(M.lon, M.z) * 256, cy: T.lat2y(M.lat, M.z) * 256 }; };
  const toPx = (lat, lon, G) => [(T.lon2x(lon, M.z) * 256 - G.cx) * G.d + G.w / 2, (T.lat2y(lat, M.z) * 256 - G.cy) * G.d + G.h / 2];
  const toLL = (px, py, G) => { const wx = (px - G.w / 2) / G.d + G.cx, wy = (py - G.h / 2) / G.d + G.cy; return [T.y2lat(wy / 256, M.z), T.x2lon(wx / 256, M.z)]; };
  let rq = 0;
  const draw = () => { if (rq) return; rq = requestAnimationFrame(() => { rq = 0; if (M) paint(); }); };
  const paint = () => {
    const G = geo(), c = cv.getContext('2d'), tz = clamp(Math.round(M.z), 1, T.STYLES[M.style].max), sc = 2 ** (M.z - tz), ts = 256 * sc * G.d;
    c.fillStyle = '#e9e5dd'; c.fillRect(0, 0, G.w, G.h);
    const fx = T.lon2x(M.lon, tz) - G.w / 2 / ts, fy = T.lat2y(M.lat, tz) - G.h / 2 / ts, n = 2 ** tz;
    const sub = (st, tx, ty, X, Y) => {
      for (let d = 1; d <= 6 && tz - d >= 0; d++) { const k = 2 ** d, nn = 2 ** (tz - d), px = Math.floor(tx / k), py = Math.floor(ty / k), b = T.ready(st, tz - d, ((px % nn) + nn) % nn, py); if (b) { const q = 256 / k; c.drawImage(b, (tx - px * k) * q, (ty - py * k) * q, q, q, X, Y, ts + .5, ts + .5); return true; } }
      let any = false; const n2 = 2 * n;
      for (const [a2, b2] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const ch = T.ready(st, tz + 1, (((2 * tx + a2) % n2) + n2) % n2, 2 * ty + b2); if (ch) { c.drawImage(ch, X + a2 * ts / 2, Y + b2 * ts / 2, ts / 2 + .5, ts / 2 + .5); any = true; } }
      return any;
    };
    for (let ty = Math.floor(fy); ty < fy + G.h / ts; ty++) for (let tx = Math.floor(fx); tx < fx + G.w / ts; tx++) {
      if (ty < 0 || ty >= n) continue;
      const X = (tx - fx) * ts, Y = (ty - fy) * ts, bm = T.ready(M.style, tz, ((tx % n) + n) % n, ty);
      if (bm) { c.drawImage(bm, X, Y, ts + .5, ts + .5); continue; }
      // Ersatz, bis die richtige Kachel da ist: gröbere oder feinere Stufe, sonst der vorige Kartenstil
      if (!sub(M.style, tx, ty, X, Y) && M.prevStyle) { const pb = T.ready(M.prevStyle, tz, ((tx % n) + n) % n, ty); if (pb) c.drawImage(pb, X, Y, ts + .5, ts + .5); else sub(M.prevStyle, tx, ty, X, Y); }
      T.tile(M.style, tz, tx, ty).then(b => b && draw());
    }
    const line = (pts, col, wd, dash) => { if (!pts?.length) return; c.strokeStyle = col; c.lineWidth = wd * G.d; c.setLineDash(dash ? dash.map(x => x * G.d) : []); c.beginPath(); pts.forEach((p, i) => { const [x, y] = toPx(p[0], p[1], G); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); c.setLineDash([]); };
    c.lineJoin = c.lineCap = 'round';
    // offizielle Route (alle Teile), gewählter Abschnitt kräftig
    if (M.rel) { for (const p of M.rel.parts) line(p.pts, 'rgba(120,60,200,.55)', 4); const sec = relSection(); line(sec, '#ffffff', 8); line(sec, '#7b3fe4', 5); }
    if (M.track && M.tab === 'plan') { line(M.track, '#ffffff', 8); line(M.track, '#ff5a1f', 5); }
    M.legs.forEach((l, i) => { if (l?.straight) line([M.wps[i], M.wps[i + 1]], '#ff5a1f', 3, [6, 5]); });
    // Wegpunkte
    M.wps.forEach((w, i) => { const [x, y] = toPx(w[0], w[1], G), r = 9 * G.d; c.fillStyle = i === 0 ? '#2fa866' : i === M.wps.length - 1 ? '#d93a3a' : '#ffffff'; c.strokeStyle = '#333'; c.lineWidth = 2 * G.d; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); c.fillStyle = i === 0 || i === M.wps.length - 1 ? '#fff' : '#333'; c.font = `700 ${10 * G.d}px Barlow, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i + 1, x, y + .5); });
    $('#opAttr', el).textContent = T.STYLES[M.style].attr + (M.tab === 'plan' ? ' · Routing: BRouter' : ' · Overpass');
  };
  const saveView = () => { try { localStorage.setItem(VIEW_KEY, JSON.stringify({ lat: M.lat, lon: M.lon, z: M.z, style: M.style, profile: M.profile })); } catch (e) { } };
  const zoomAt = (dz, px, py) => { const G = geo(), ll = toLL(px, py, G); M.z = clamp(M.z + dz, 2, T.STYLES[M.style].max); const G2 = geo(), [nx, ny] = toPx(ll[0], ll[1], G2); const [la, lo] = toLL(G2.w / 2 + (nx - px), G2.h / 2 + (ny - py), G2); M.lat = la; M.lon = lo; draw(); saveView(); };
  const fit = (pts) => { if (!pts?.length) return; let a = 90, b = -90, cc = 180, d = -180; for (const p of pts) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); cc = Math.min(cc, p[1]); d = Math.max(d, p[1]); }
    M.lat = (a + b) / 2; M.lon = (cc + d) / 2; const G = geo(); let z = 17; for (; z > 2; z--) { const w = (T.lon2x(d, z) - T.lon2x(cc, z)) * 256 * G.d, h = (T.lat2y(a, z) - T.lat2y(b, z)) * 256 * G.d; if (w < G.w * .85 && h < G.h * .85) break; } M.z = z; draw(); saveView(); };
  // Bedienung: ziehen = verschieben, zwei Finger = zoomen, Mausrad = zoomen, tippen = Wegpunkt, Wegpunkt ziehen = verschieben
  const ptrs = new Map(); let drag = null;
  const pos = e => { const r = cv.getBoundingClientRect(), d = cv.width / r.width; return [(e.clientX - r.left) * d, (e.clientY - r.top) * d]; };
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); const p = pos(e); ptrs.set(e.pointerId, p);
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; drag = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), z0: M.z, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return; }
    const G = geo(), wi = M.tab === 'plan' ? M.wps.findIndex(w => { const [x, y] = toPx(w[0], w[1], G); return Math.hypot(x - p[0], y - p[1]) < 16 * G.d; }) : -1;
    drag = { start: p, last: p, moved: 0, wp: wi, t: performance.now() };
  });
  cv.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId) || !drag) return; const p = pos(e); ptrs.set(e.pointerId, p);
    if (drag.pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], dd = Math.hypot(a[0] - b[0], a[1] - b[1]); const target = clamp(drag.z0 + Math.log2(dd / drag.pinch), 2, T.STYLES[M.style].max); zoomAt(target - M.z, drag.mid[0], drag.mid[1]); return; }
    if (drag.pinch) return;
    const G = geo(), dx = p[0] - drag.last[0], dy = p[1] - drag.last[1]; drag.moved += Math.hypot(dx, dy); drag.last = p;
    if (drag.wp >= 0 && drag.moved > 6) { M.wps[drag.wp] = toLL(p[0], p[1], G); drag.wpMoved = true; draw(); return; }
    if (drag.moved > 4 * G.d) { const [la, lo] = toLL(G.w / 2 - dx, G.h / 2 - dy, G); M.lat = clamp(la, -85, 85); M.lon = lo; draw(); }
  });
  const up = e => {
    ptrs.delete(e.pointerId); if (!drag) return;
    const dr = drag; if (ptrs.size === 0) drag = null; else return;
    if (dr.pinch) { saveView(); return; }
    if (dr.wpMoved) { const i = dr.wp; M.legs[i - 1] = null; M.legs[i] = null; reroute(); return; }
    if (dr.wp >= 0 && dr.moved < 8 * geo().d) { const i = dr.wp, old = M.legs; M.wps.splice(i, 1); M.legs = M.wps.slice(1).map((_, k) => k < i - 1 ? old[k] : k === i - 1 ? null : old[k + 1]); rebuildTrack(); draw(); reroute(); return; }
    if (dr.moved < 8 * (geo().d) && performance.now() - dr.t < 500 && M.tab === 'plan') { const G = geo(); addWp(toLL(dr.start[0], dr.start[1], G)); return; }
    saveView();
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); const p = pos(e), dz = clamp(-e.deltaY * (e.deltaMode === 1 ? .08 : e.ctrlKey ? .01 : .0028), -.75, .75); if (dz) zoomAt(dz, p[0], p[1]); }, { passive: false });
  el.querySelector('.opzoom').onclick = e => { const b = e.target.closest('[data-zm]'); if (!b) return; const G = geo(); zoomAt(+b.dataset.zm, G.w / 2, G.h / 2); };
  $('#opStyle', el).onchange = e => { M.prevStyle = M.style; M.style = e.target.value; M.z = Math.min(M.z, T.STYLES[M.style].max); saveView(); draw(); };
  const ro = new ResizeObserver(() => draw()); ro.observe(cv);
  // ---------- Ortssuche ----------
  const search = async () => {
    const q = $('#opQ', el).value.trim(), box = $('#opRes', el); if (!q) return;
    box.hidden = false; box.innerHTML = '<div class="small muted">Suche …</div>';
    try { const r = await OR.geocode(q); box.innerHTML = r.length ? r.map((x, i) => `<button class="oprow" data-i="${i}">${esc(x.name)}</button>`).join('') : '<div class="small muted">Nichts gefunden</div>';
      box.onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; const x = r[+b.dataset.i]; box.hidden = true; if (x.bb) fit([[x.bb[0], x.bb[2]], [x.bb[1], x.bb[3]]]); else { M.lat = x.lat; M.lon = x.lon; M.z = 13; draw(); } }; }
    catch (e) { box.innerHTML = `<div class="small warn">${esc(e.message)}</div>`; }
  };
  $('#opGo', el).onclick = search; $('#opQ', el).onkeydown = e => { if (e.key === 'Enter') search(); };
  // ---------- Planen ----------
  const rebuildTrack = () => {
    const out = []; for (let i = 0; i < M.wps.length - 1; i++) { const l = M.legs[i]; const seg = l?.pts || [M.wps[i], M.wps[i + 1]]; out.push(...(out.length ? seg.slice(1) : seg)); }
    M.track = out.length > 1 ? out : null;
  };
  let rt = 0;
  const reroute = async () => {
    const my = ++rt; M.busy = true; panel();
    for (let i = 0; i < M.wps.length - 1; i++) {
      if (M.legs[i]) continue;
      try { M.legs[i] = { pts: await OR.routeLeg(M.wps[i], M.wps[i + 1], M.profile) }; }
      catch (e) { M.legs[i] = { pts: [M.wps[i], M.wps[i + 1]], straight: true }; toast(e.message, 4000); }
      if (my !== rt) return; rebuildTrack(); draw();
    }
    rebuildTrack(); M.busy = false; draw(); panel(); keepState();
  };
  const keepState = () => { try { sessionStorage.setItem('vvPlanState', JSON.stringify({ wps: M.wps, profile: M.profile })); } catch (e) { } };
  const addWp = ll => { M.wps.push(ll); M.legs.length = Math.max(0, M.wps.length - 1); if (M.wps.length > 1) M.legs[M.wps.length - 2] = null; draw(); reroute(); };
  const stats = pts => { let d = 0, up = 0, hasE = false; for (let i = 1; i < (pts?.length || 0); i++) { d += OR.hav(pts[i - 1], pts[i]); const a = pts[i - 1][2], b = pts[i][2]; if (!isNaN(a) && !isNaN(b) && a != null && b != null) { hasE = true; if (b > a) up += b - a; } } return { d, up: hasE ? up : null }; };
  const relSection = () => { if (!M.rel) return null; const p = M.rel.parts[M.relPart]; return p ? OR.section(p.pts, M.relFrom, M.relTo) : null; };
  const eleChart = pts => {
    const cvs = $('#opEle', el); if (!cvs || !pts?.length || pts.every(p => p[2] == null || isNaN(p[2]))) { if (cvs) cvs.hidden = true; return; }
    cvs.hidden = false; const { w, h, d } = fitCanvas(cvs), c = cvs.getContext('2d'); c.clearRect(0, 0, w, h);
    const dist = [0]; for (let i = 1; i < pts.length; i++) dist.push(dist[i - 1] + OR.hav(pts[i - 1], pts[i]));
    let lo = Infinity, hi = -Infinity; for (const p of pts) if (!isNaN(p[2])) { lo = Math.min(lo, p[2]); hi = Math.max(hi, p[2]); } hi = Math.max(hi, lo + 20);
    const X = i => dist[i] / dist.at(-1) * w, Y = e => h - 4 * d - (e - lo) / (hi - lo) * (h - 18 * d);
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,106,61,.55)'); gr.addColorStop(1, 'rgba(255,106,61,.05)');
    c.beginPath(); c.moveTo(0, h); pts.forEach((p, i) => c.lineTo(X(i), Y(isNaN(p[2]) ? lo : p[2]))); c.lineTo(w, h); c.fillStyle = gr; c.fill();
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(X(i), Y(p[2])) : c.moveTo(X(i), Y(p[2]))); c.strokeStyle = '#ff6a3d'; c.lineWidth = 2 * d; c.stroke();
    c.fillStyle = getComputedStyle(el).color; c.font = `${10 * d}px Barlow, sans-serif`; c.fillText(Math.round(hi) + ' m', 4 * d, 11 * d); c.fillText(Math.round(lo) + ' m', 4 * d, h - 6 * d);
  };
  const saveBox = (def) => `<label class="f">Name<input class="inp" id="opName" maxlength="60" value="${esc(def)}"></label>
      <label class="f">Karte bei der Fahrt (Minikarte und große Karte)<select class="inp sm" id="opMapSt">${MAPOPTS.map(([v, l]) => `<option value="${v}" ${v === (localStorage.getItem('vvPlanMap') ?? 'osm') ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="opchecks"><label class="check"><input type="checkbox" id="opDem" checked> ⛰️ Echtes Gelände (Höhenmodell)</label><label class="check"><input type="checkbox" id="opBld" checked> 🏙️ Echte Gebäude</label><label class="check"><input type="checkbox" id="opLand" checked> 🌲 Wald, Wasser und Felder aus OSM</label></div>
      <div class="row"><button class="btn pri" id="opSave">💾 Speichern und fahren</button><button class="btn ghost" id="opGpx">⬇ GPX</button></div><div class="small" id="opSt"></div>`;
  const panel = () => {
    const P = $('#opPanel', el); if (!P || !M) return;
    if (M.tab === 'plan') {
      const st = stats(M.track);
      P.innerHTML = `<h2>✏️ Route planen</h2>
        <p class="small muted">Tippe auf die Karte, um Wegpunkte zu setzen. Wegpunkte lassen sich verschieben. Die Route folgt Radwegen und ruhigen Straßen aus OpenStreetMap.</p>
        <div class="seg sm" id="opProf">${OR.PROFILES.map(([k, l]) => `<button data-p="${k}" aria-pressed="${k === M.profile}">${l}</button>`).join('')}</div>
        <div class="opstats"><div><b class="num">${M.track ? fmtKm(st.d) : '–'}</b><small>km</small></div><div><b class="num">${st.up != null ? Math.round(st.up) : '–'}</b><small>Hm ↑</small></div><div><b class="num">${M.wps.length}</b><small>Wegpunkte</small></div>${M.busy ? '<div><span class="spinner sm"></span><small>rechnet …</small></div>' : ''}</div>
        <canvas id="opEle" class="opele" hidden></canvas>
        <div class="row wrap"><button class="btn sm" id="opUndo" ${M.wps.length ? '' : 'disabled'}>↶ Letzten entfernen</button><button class="btn sm" id="opLoop" ${M.wps.length > 1 ? '' : 'disabled'}>⟲ Rundkurs schließen</button><button class="btn sm" id="opRev" ${M.wps.length > 1 ? '' : 'disabled'}>⇄ Umkehren</button><button class="btn sm ghost danger" id="opClr" ${M.wps.length ? '' : 'disabled'}>Leeren</button></div>
        ${M.track && st.d > 500 ? saveBox('Geplante Strecke ' + new Date().toLocaleDateString(document.documentElement.lang)) : '<p class="small muted">Mindestens zwei Wegpunkte und 500 m Strecke zum Speichern.</p>'}`;
      eleChart(M.track);
      $('#opProf', el).onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; M.profile = b.dataset.p; saveView(); M.legs = M.legs.map(() => null); reroute(); };
      $('#opUndo', el).onclick = () => { M.wps.pop(); M.legs.length = Math.max(0, M.wps.length - 1); rebuildTrack(); draw(); panel(); keepState(); };
      $('#opLoop', el).onclick = () => { M.wps.push([...M.wps[0]]); M.legs.push(null); reroute(); };
      $('#opRev', el).onclick = () => { M.wps.reverse(); M.legs = M.legs.reverse().map(l => l && { ...l, pts: [...l.pts].reverse() }); rebuildTrack(); draw(); panel(); };
      $('#opClr', el).onclick = () => { M.wps = []; M.legs = []; M.track = null; draw(); panel(); clearState(); };
      bindSave(() => M.track, { planned: { wps: M.wps, profile: M.profile } });
    } else {
      const p = M.rel?.parts[M.relPart], sec = relSection(), st = stats(sec);
      P.innerHTML = `<h2>🚲 Offizielle Radrouten</h2>
        <p class="small muted">Ausgeschilderte Rad- und MTB-Routen aus OpenStreetMap, z. B. Fernradwege und regionale Routen.</p>
        <div class="row"><button class="btn sm pri" id="opFind" ${M.z < 7 ? 'disabled' : ''}>Im Kartenausschnitt suchen</button></div>
        <div class="row"><input class="inp sm" id="opRN" placeholder="Name, z. B. Donauradweg"><button class="btn sm" id="opRNGo">Nach Name suchen</button></div>
        ${M.z < 7 ? '<p class="small muted">Für die Suche im Ausschnitt weiter hineinzoomen.</p>' : ''}
        <div class="oprels" id="opRels">${M.results.map((r, i) => { const [ic, nl] = OR.netInfo(r.tags); return `<button class="oprel ${M.rel?.id === r.id ? 'on' : ''}" data-r="${i}"><span>${ic}</span><span><b>${esc(r.name)}</b><small>${esc(nl)}${r.ref && r.ref !== r.name ? ' · ' + esc(r.ref) : ''}${r.dist ? ' · ' + r.dist + ' km' : ''}</small></span></button>`; }).join('') || (M.searched ? '<p class="small muted">Keine Radrouten gefunden.</p>' : '')}</div>
        ${M.rel ? `<div class="opsec"><b>${esc(M.rel.name)}</b> <span class="small muted">${M.rel.parts.length > 1 ? M.rel.parts.length + ' Teile · ' : ''}${fmtKm(p.len)} km</span>
          ${M.rel.parts.length > 1 ? `<label class="f">Teil<select class="inp sm" id="opPart">${M.rel.parts.map((q, i) => `<option value="${i}" ${i === M.relPart ? 'selected' : ''}>Teil ${i + 1} · ${fmtKm(q.len)} km</option>`).join('')}</select></label>` : ''}
          <label class="f">Start: <b class="num" id="opFv">${fmtKm(M.relFrom)} km</b><input type="range" id="opFrom" min="0" max="${Math.round(p.len)}" step="100" value="${Math.round(M.relFrom)}"></label>
          <label class="f">Ende: <b class="num" id="opTv">${fmtKm(M.relTo)} km</b><input type="range" id="opTo" min="0" max="${Math.round(p.len)}" step="100" value="${Math.round(M.relTo)}"></label>
          <p class="small muted">Abschnitt: <b class="num">${fmtKm(st.d)} km</b> (höchstens 300 km). Höhen kommen beim Speichern aus dem echten Gelände.</p>
          <button class="btn sm" id="opToPlan">✏️ In den Planer übernehmen</button></div>${sec?.length > 1 && st.d > 500 ? saveBox(M.rel.name + (M.relFrom > 0 || M.relTo < p.len - 1 ? ` (km ${Math.round(M.relFrom / 1000)}–${Math.round(M.relTo / 1000)})` : '')) : ''}` : ''}`;
      const find = async name => {
        const box = $('#opRels', el); box.innerHTML = '<p class="small muted"><span class="spinner sm"></span> Suche in OpenStreetMap …</p>';
        const G = geo(), [n, w] = toLL(0, 0, G), [s, e] = toLL(G.w, G.h, G);
        M.abort?.abort(); M.abort = new AbortController();
        try { M.results = await OR.findRoutes(name ? { name, bbox: M.z >= 5 ? [s, w, n, e].map(x => +x.toFixed(4)) : null } : { bbox: [s, w, n, e].map(x => +x.toFixed(4)) }, M.abort.signal); M.searched = true; panel(); }
        catch (er) { if (er.name !== 'AbortError') box.innerHTML = `<p class="small warn">${esc(er.message)}</p>`; }
      };
      $('#opFind', el).onclick = () => find(); $('#opRNGo', el).onclick = () => { const n = $('#opRN', el).value.trim(); if (n.length >= 3) find(n); else toast('Mindestens 3 Buchstaben'); };
      $('#opRN', el).onkeydown = e => { if (e.key === 'Enter') $('#opRNGo', el).click(); };
      $('#opRels', el).onclick = async e => {
        const b = e.target.closest('[data-r]'); if (!b) return; const r = M.results[+b.dataset.r];
        b.innerHTML += ' <span class="spinner sm"></span>';
        try { M.rel = { id: r.id, ...(await OR.routeGeometry(r.id)) }; M.relPart = 0; M.relFrom = 0; M.relTo = Math.min(M.rel.parts[0].len, 300000); fit(relSection()); panel(); }
        catch (er) { toast(er.message, 5000); panel(); }
      };
      if (M.rel) {
        $('#opPart', el)?.addEventListener('change', e => { M.relPart = +e.target.value; M.relFrom = 0; M.relTo = Math.min(M.rel.parts[M.relPart].len, 300000); fit(relSection()); panel(); });
        const rf = $('#opFrom', el), rto = $('#opTo', el);
        const upd = which => { let f = +rf.value, t = +rto.value; if (which === 'f') { if (t < f + 1000) t = f + 1000; if (t - f > 300000) t = f + 300000; } else { if (f > t - 1000) f = t - 1000; if (t - f > 300000) f = t - 300000; }
          f = Math.max(0, f); t = Math.min(p.len, t); rf.value = M.relFrom = f; rto.value = M.relTo = t; $('#opFv', el).textContent = fmtKm(f) + ' km'; $('#opTv', el).textContent = fmtKm(t) + ' km'; draw(); };
        rf.oninput = () => upd('f'); rto.oninput = () => upd('t'); rf.onchange = rto.onchange = () => panel();
        $('#opToPlan', el).onclick = () => { const s = relSection(); M.tab = 'plan'; tabs(); M.wps = [s[0], s.at(-1)]; M.legs = [{ pts: s }]; rebuildTrack(); fit(s); panel(); toast('Abschnitt im Planer: Wegpunkte setzen oder verschieben berechnet die Route neu', 3500); };
        bindSave(() => relSection(), { osmRel: M.rel.id, src: 'osm-route' }, true);
      }
    }
  };
  // Speichern: Strecke anlegen, dann Gelände, Gebäude, Wald/Wasser laden (jeweils optional), auswählen und zur Strecke
  const bindSave = (getPts, extra, needDem) => {
    $('#opGpx', el)?.addEventListener('click', () => { const pts = getPts(); download(($('#opName', el).value || 'Strecke') + '.gpx', OR.gpx($('#opName', el).value, pts), 'application/gpx+xml'); });
    const b = $('#opSave', el); if (!b) return;
    if (needDem) { const d = $('#opDem', el); d.checked = true; d.disabled = true; d.closest('label').title = 'Die Route hat keine Höhen, sie kommen aus dem Gelände'; }
    b.onclick = async () => {
      const pts = getPts(); if (!pts || pts.length < 2) return;
      // Einstellungen jetzt lesen: während des Ladens kann die Seite neu aufgebaut oder verlassen werden
      const q = id => $(id, el), opt = { name: (q('#opName')?.value || '').trim(), dem: !!q('#opDem')?.checked, bld: !!q('#opBld')?.checked, land: !!q('#opLand')?.checked, map: q('#opMapSt')?.value ?? 'osm' };
      try { localStorage.setItem('vvPlanMap', opt.map); } catch (e) { }
      document.body.dataset.busy = '1'; const done = () => { delete document.body.dataset.busy; bus.emit('notBusy'); };
      b.disabled = true; const say = t => { const st = q('#opSt'); if (st) st.textContent = t; };
      try {
        const R = await import('../routes.js'), raw = OR.toRaw(pts, opt.name, extra); if (opt.map) raw.mapStyle = opt.map;
        if (opt.dem || raw.noEle) { say('⛰️ Echtes Gelände wird geladen …'); try { await R.loadDem(raw, f => say(`⛰️ Echtes Gelände … ${Math.round(f * 100)} %`)); } catch (e) { if (raw.noEle) throw e; toast('Gelände: ' + e.message, 4000); } }
        raw.stats = null; raw.stats = R.quickStats(raw);
        await R.saveRoute(raw); // schon jetzt sichern, Gebäude und Flächen kommen danach dazu
        const OS = await import('../osm.js'), miss = [];
        if (opt.bld) { try { await OS.loadBuildings(raw, say); } catch (e) { miss.push('Gebäude'); } }
        if (opt.land) { try { await OS.loadLand(raw, say); } catch (e) { miss.push('Wald und Wasser'); } }
        await R.saveRoute(raw); sel.routeId = raw.id; saveSel(); clearState();
        toast('🗺️ Strecke gespeichert: ' + raw.name + (miss.length ? ` · ${miss.join(' und ')} gerade nicht ladbar (Server ausgelastet) – später bei der Strecke nachladen` : ''), miss.length ? 7000 : 3000);
        done(); location.hash = '#/routes/' + raw.id;
      } catch (e) { done(); if (b.isConnected) b.disabled = false; say(''); toast('Speichern fehlgeschlagen: ' + e.message, 6000); }
    };
  };
  const tabs = () => { for (const b of el.querySelectorAll('#opTabs [data-t]')) b.setAttribute('aria-pressed', String(b.dataset.t === M.tab)); $('#opHint', el).textContent = M.tab === 'plan' ? 'Tippen: Wegpunkt · Punkt antippen: entfernen · ziehen: verschieben' : ''; };
  $('#opTabs', el).onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; M.tab = b.dataset.t; tabs(); panel(); draw(); };
  tabs(); panel(); draw(); if (M.wps.length > 1) reroute();
  // Zoomstufe ändert, ob die Ausschnitt-Suche möglich ist
  let zLast = M.z; const zi = setInterval(() => { if (!M) return clearInterval(zi); if (M.tab === 'rel' && (zLast < 7) !== (M.z < 7)) panel(); zLast = M.z; }, 600);
}
