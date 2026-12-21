// Duo-Fahrt: zwei Fahrer nebeneinander auf einem Bildschirm (geteilte Ansicht), jeder mit eigener Rolle.
// Fahrer 1 nutzt wahlweise die Geräte der App, Fahrer 2 verbindet eigene Geräte. Je Fahrer eine Leistungsquelle:
// Wattmessung (Standard), ≈ aus Puls oder ≈ aus Trittfrequenz – die Schätzungen sind ausdrücklich zu wählen.
// Gespeichert wird je Fahrer in ein Profil auf diesem Gerät (dieses Profil oder ein Familienprofil) oder gar nicht.
import { $, esc, fmtT, toast, dialog } from '../util.js';
import { profile, live } from '../state.js';
import { status, setGrade } from '../ble.js';
import { listRoutes, getRoute } from '../routes.js';
import { db, kv } from '../db.js';
import { summarize } from '../analysis.js';
import { wattFromHr, wattFromCad, cadFromWatt } from '../estimate.js';
import { makeDevs } from '../duodev.js';
import { family } from '../family.js';

const COLORS = ['#ff6a3d', '#2f8cff', '#21c07a', '#f2c230', '#b45cff', '#ff4f8b'], CNAMES = ['Orange', 'Blau', 'Grün', 'Gelb', 'Lila', 'Pink'];
const MODES = { power: 'Wattmessung (Trainer/Wattmesser)', hr: '≈ Watt aus Puls schätzen', cad: '≈ Watt aus Trittfrequenz schätzen' };
let D = null; // laufende Duo-Fahrt

const defRider = i => i === 0
  ? { name: profile.name || 'Fahrer 1', kg: profile.kg, ftp: profile.ftp, hrMax: profile.hrMax, hrRest: profile.hrRest, jersey: profile.jersey || COLORS[0], src: 'app', mode: 'power', w90: 150, cadEst: false, save: 'main' }
  : { name: 'Fahrer 2', kg: 75, ftp: 200, hrMax: 185, hrRest: 60, jersey: COLORS[1], src: 'own', mode: 'power', w90: 150, cadEst: false, save: 'none' };

export async function render(el) {
  if (D) stop();
  const cfg = await kv.get('duoCfg', null);
  const R = [0, 1].map(i => ({ ...defRider(i), ...(cfg?.riders?.[i] || {}) }));
  if (R[0].src === 'app') Object.assign(R[0], { kg: profile.kg, ftp: profile.ftp });
  const routes = (await listRoutes()).filter(r => !r.video);
  const devs = [makeDevs(), makeDevs()];
  const fam = family();
  const saveOpts = r => [['main', 'In dieses Profil'], ...fam.map(m => ['fam:' + m.id, 'Familienprofil ' + m.name]), ['none', 'Nicht speichern']].map(([v, l]) => `<option value="${v}" ${r.save === v ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const card = (r, i) => `<div class="card form duocard" data-i="${i}" style="border-top:4px solid ${esc(r.jersey)}">
    <h2>${i ? '🚴 Fahrer 2' : '🚴 Fahrer 1'}</h2>
    <div class="grid2 tight"><label class="f">Name<input class="inp" data-k="name" maxlength="24" value="${esc(r.name)}"></label>
      <label class="f">Trikot<select class="inp" data-k="jersey">${COLORS.map((c, k) => `<option value="${c}" ${c === r.jersey ? 'selected' : ''}>${CNAMES[k]}</option>`).join('')}${COLORS.includes(r.jersey) ? '' : `<option value="${esc(r.jersey)}" selected>Eigene Farbe</option>`}</select></label></div>
    <div class="grid2 tight"><label class="f">Gewicht (kg)<input class="inp" data-k="kg" type="number" min="20" max="200" inputmode="numeric" value="${r.kg}"></label>
      <label class="f">FTP (W)<input class="inp" data-k="ftp" type="number" min="40" max="700" inputmode="numeric" value="${r.ftp}"></label></div>
    <label class="f">Geräte<select class="inp" data-k="src"><option value="app" ${r.src === 'app' ? 'selected' : ''}>Geräte der App (unter „Geräte“ verbunden)</option><option value="own" ${r.src === 'own' ? 'selected' : ''}>Eigene Geräte für diesen Fahrer</option></select></label>
    <div class="row duodevs" ${r.src === 'own' ? '' : 'hidden'}><button class="btn sm" data-con="power">⚡ Trainer/Wattmesser</button><button class="btn sm" data-con="hr">❤️ Puls</button><button class="btn sm" data-con="cad">🔄 Trittfrequenz</button></div>
    <p class="small muted duostat"></p>
    <label class="f">Leistungsquelle<select class="inp" data-k="mode">${Object.entries(MODES).map(([k, l]) => `<option value="${k}" ${r.mode === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <small class="muted">Schätzungen nur für Fahrer ohne Wattmesser – sie sind ungenauer und werden in der Fahrt mit „≈“ markiert.</small></label>
    <div class="grid2 tight duohr" ${r.mode === 'hr' ? '' : 'hidden'}><label class="f">Ruhepuls<input class="inp" data-k="hrRest" type="number" min="30" max="120" inputmode="numeric" value="${r.hrRest}"></label><label class="f">Maximalpuls<input class="inp" data-k="hrMax" type="number" min="120" max="230" inputmode="numeric" value="${r.hrMax}"></label></div>
    <label class="f duocad" ${r.mode === 'cad' ? '' : 'hidden'}>Watt bei 90 U/min (feste Widerstandsstufe)<input class="inp" data-k="w90" type="number" min="30" max="600" step="5" inputmode="numeric" value="${r.w90}"></label>
    <label class="chk duopw" ${r.mode === 'power' ? '' : 'hidden'}><input type="checkbox" data-k="cadEst" ${r.cadEst ? 'checked' : ''}><span><b>Nur Watt</b><small class="muted">Trittfrequenz aus den Watt schätzen, falls kein Sensor sie liefert</small></span></label>
    <label class="f">Fahrt speichern<select class="inp" data-k="save">${saveOpts(r)}</select></label>
  </div>`;
  el.innerHTML = `<section class="pagehead"><h1>👥 Duo-Fahrt</h1></section>
    <section class="card"><p class="small muted">Zwei Fahrer, ein Bildschirm: jeder fährt auf seiner eigenen Rolle, beide sehen sich nebeneinander auf derselben Strecke. Am besten auf einem Tablet oder Laptop im Querformat mit Chrome oder Edge (Bluetooth). Jeder Trainer kann nur mit einer App gleichzeitig verbunden sein.</p>
      <div class="grid2 tight"><label class="f">Strecke<select class="inp" id="duoRoute">${routes.map(r => `<option value="${esc(r.id)}" ${r.id === (cfg?.route || 'b-hills') ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
      <label class="f">Grafik<select class="inp" id="duoQ"><option value="low" ${cfg?.q === 'low' ? 'selected' : ''}>Schnell (empfohlen für Tablets)</option><option value="medium" ${cfg?.q !== 'low' ? 'selected' : ''}>Mittel</option></select></label></div></section>
    <section class="grid2">${R.map(card).join('')}</section>
    <section class="card"><div class="row"><button class="btn pri" id="duoGo">▶️ Duo-Fahrt starten</button><a class="btn ghost" href="#/devices">Geräte der App</a></div></section>`;
  const stat = () => el.querySelectorAll('.duocard').forEach(c => {
    const i = +c.dataset.i, r = R[i], m = devs[i], s = c.querySelector('.duostat');
    const src = r.src === 'app' ? `App-Geräte: Trainer ${status.trainer === 'on' ? '✓' : '–'} · Puls ${status.hr === 'on' ? '✓' : '–'} · Trittfrequenz ${status.cad === 'on' ? '✓' : '–'}${live.fresh ? ` · ${live.power} W` : ''}`
      : ['power', 'hr', 'cad'].map(k => `${{ power: 'Watt', hr: 'Puls', cad: 'Kadenz' }[k]}: ${m.state[k] === 'on' ? '✓ ' + esc(m.names[k]) : m.state[k] === 'connecting' ? '…' : '–'}`).join(' · ');
    s.innerHTML = src;
  });
  devs.forEach(m => { m.onChange = stat; }); stat(); const st = setInterval(() => { if (!el.isConnected || D) return clearInterval(st); stat(); }, 1000);
  const save = () => kv.set('duoCfg', { route: $('#duoRoute', el).value, q: $('#duoQ', el).value, riders: R.map(({ name, kg, ftp, hrMax, hrRest, jersey, src, mode, w90, cadEst, save }) => ({ name, kg, ftp, hrMax, hrRest, jersey, src, mode, w90, cadEst, save })) });
  el.oninput = el.onchange = e => {
    const c = e.target.closest('.duocard'), k = e.target.dataset?.k; if (!c || !k) { if (e.type === 'change') save(); return; }
    const r = R[+c.dataset.i]; r[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'number' ? +e.target.value : e.target.value;
    if (k === 'jersey') c.style.borderTopColor = r.jersey;
    c.querySelector('.duodevs').hidden = r.src !== 'own'; c.querySelector('.duohr').hidden = r.mode !== 'hr'; c.querySelector('.duocad').hidden = r.mode !== 'cad'; c.querySelector('.duopw').hidden = r.mode !== 'power';
    stat(); if (e.type === 'change') save();
  };
  el.onclick = async e => {
    const b = e.target.closest('[data-con]');
    if (b) { const i = +b.closest('.duocard').dataset.i; try { await devs[i].connect(b.dataset.con); toast('Verbunden', 1000); } catch (er) { if (er?.name !== 'NotFoundError') toast(er.message || 'Verbindung fehlgeschlagen', 4000); devs[i].state[b.dataset.con] = 'off'; } stat(); return; }
    if (e.target.closest('#duoGo')) {
      if (R[0].src === 'app' && R[1].src === 'app') return toast('Nur ein Fahrer kann die Geräte der App nutzen – für den zweiten „Eigene Geräte“ wählen', 4500);
      await save();
      D = { riders: R.map((r, i) => ({ ...r, kg: Math.max(20, +r.kg || 75), ftp: Math.max(40, +r.ftp || 200), devs: devs[i], d: 0, v: 0, p: 0, cad: null, hr: null, crank: 0, ema: null, samples: [], est: r.mode !== 'power' })), routeId: $('#duoRoute', el).value, q: $('#duoQ', el).value };
      rideView(el);
    }
  };
}

/* ---------- Fahrt ---------- */
async function rideView(el) {
  const { World } = await import('../world.js');
  const route = await getRoute(D.routeId);
  D.route = route;
  el.innerHTML = `<div class="duo" id="duo">${D.riders.map((r, i) => `<div class="duoh" data-i="${i}"><canvas></canvas>
      <div class="duohud" style="--c:${esc(r.jersey)}"><b class="dn">${esc(r.name)}</b><div class="dw"><span class="num dpw">0</span><small>W${r.est ? ' ≈' : ''}</small></div>
      <div class="dm num"><span class="dcad">–</span> U/min · <span class="dhr">–</span> bpm · <span class="dv">0,0</span> km/h</div><div class="dm num"><span class="dd">0,00</span> km · <span class="dgap"></span></div></div></div>`).join('')}
    <div class="duobar"><span class="num" id="duoT">0:00</span><button class="btn sm" id="duoPause">⏸ Pause</button><button class="btn sm danger" id="duoEnd">⏹ Beenden</button></div></div>`;
  document.body.classList.add('duoon');
  D.worlds = D.riders.map((r, i) => {
    const cv = el.querySelectorAll('.duoh canvas')[i];
    const w = new World(cv, route, { ...profile, jersey: r.jersey, quality: D.q || 'medium', living: true }, {});
    w.resize(); w.setEnv({ time: 'day', weather: 'clear' });
    const o = D.riders[1 - i]; w.setRiders([{ ...profile, name: o.name, jersey: o.jersey, remote: true }]);
    w.preload(0); return w;
  });
  D.t = 0; D.paused = false; D.alive = true; D.last = performance.now(); D.secAcc = 0; D.gradeT = 0;
  const ro = new ResizeObserver(() => D?.worlds.forEach(w => w.resize())); ro.observe($('#duo', el)); D.ro = ro;
  import('../rideguard.js').then(G => G.guardRide(() => !!D && D.t > 0, t => toast(t, 1800))).catch(() => { });
  $('#duoPause', el).onclick = () => { D.paused = !D.paused; $('#duoPause', el).textContent = D.paused ? '▶️ Weiter' : '⏸ Pause'; };
  $('#duoEnd', el).onclick = () => finish(el);
  D.key = e => { if (e.key === ' ' && !e.target.closest('input,textarea,select')) { e.preventDefault(); $('#duoPause', el).click(); } };
  document.addEventListener('keydown', D.key);
  const frame = now => {
    if (!D?.alive) return;
    const dt = Math.min(.1, (now - D.last) / 1000); D.last = now;
    step(dt); draw(el, dt);
    D.raf = requestAnimationFrame(frame);
  };
  D.raf = requestAnimationFrame(frame);
}

function readRider(r) {
  const now = performance.now(), m = r.devs;
  let pw, cad, hr;
  if (r.src === 'app') { pw = live.fresh && !live.est ? live.power : null; cad = live.cadence; hr = live.heart; }
  else { pw = m.fresh(m.powerT) ? m.power : null; cad = m.fresh(m.cadT, 4000) ? m.cad : null; hr = m.fresh(m.hrT, 5000) ? m.hr : null; }
  let p = 0;
  if (r.mode === 'power') { p = pw ?? 0; if (r.cadEst && cad == null && p > 0) cad = cadFromWatt(p); }
  else if (r.mode === 'hr') { const w = hr ? wattFromHr(hr, r) : 0; r.ema = r.ema == null ? w : r.ema + (w - r.ema) * .03; p = cad === 0 ? 0 : r.ema; }
  else { const w = cad ? wattFromCad(cad, { estW90: r.w90 }) : 0; r.ema = r.ema == null ? w : r.ema + (w - r.ema) * .15; p = r.ema; }
  r.p = Math.max(0, Math.round(p)); r.cad = cad == null ? null : Math.round(cad); r.hr = hr; void now;
}
function step(dt) {
  const R = D.route;
  for (const r of D.riders) {
    readRider(r);
    if (D.paused) { r.v = Math.max(0, r.v - 3 * dt); continue; }
    const dm = R.loop ? ((r.d % R.total) + R.total) % R.total : Math.min(r.d, R.total), g = R.gradeAt(dm) || 0, m = r.kg + 9.5;
    const F = m * 9.81 * (.004 + g / 100) + .5 * 1.225 * .32 * r.v * r.v, a = (r.p * .97 / Math.max(r.v, .6) - F) / (m * 1.04);
    r.v = Math.min(25, Math.max(0, r.v + a * dt)); if (r.p < 5 && r.v < .3 && g >= 0) r.v = 0;
    r.d += r.v * dt; if (!R.loop) r.d = Math.min(r.d, R.total);
    r.crank += (r.cad || (r.p > 5 ? 80 : 0)) / 60 * Math.PI * 2 * dt; r.grade = g;
  }
  if (!D.paused && D.riders.some(r => r.v > .5 || r.p > 10)) {
    D.t += dt; D.secAcc += dt;
    if (D.secAcc >= 1) { D.secAcc -= 1; const ts = Math.round(D.t); for (const r of D.riders) r.samples.push({ ts, p: r.p, hr: r.hr || null, cad: r.cad ?? null, v: +r.v.toFixed(2), d: +r.d.toFixed(1), e: +(R.eleAt?.(R.loop ? r.d % R.total : r.d) || 0).toFixed(1), la: null, lo: null, g: +(r.grade || 0).toFixed(1), tg: null, wt: null, gr: null, rd: null }); }
  }
  // Steigung an die Trainer (nur bei Wattmessung, alle 2 s)
  D.gradeT += dt;
  if (D.gradeT > 2) { D.gradeT = 0; for (const r of D.riders) { if (r.mode !== 'power') continue; const g = (r.grade || 0) * (profile.simDiff ?? 60) / 100; if (r.src === 'app') { if (status.trainer === 'on' && Math.abs(g - (r.gSent ?? 99)) >= .3) { setGrade(g); r.gSent = g; } } else r.devs.setGrade(g); } }
  if (!D.route.loop && D.riders.every(r => r.d >= D.route.total - 1) && !D.doneAsked) { D.doneAsked = true; setTimeout(() => D && finish(document.querySelector('#duo')?.parentElement), 600); }
}
const f1 = n => n.toFixed(1).replace('.', ','), f2 = n => n.toFixed(2).replace('.', ',');
function draw(el, dt) {
  D.riders.forEach((r, i) => {
    const o = D.riders[1 - i], R = D.route, w = D.worlds[i];
    try { w.update({ dist: r.d, lat: 1.2, v: r.v, crank: r.crank, power: r.p, ftp: r.ftp, odo: r.d, npcs: [{ d: o.d, lat: 2.1, v: o.v, crank: o.crank }] }, dt); } catch (e) { console.warn('Duo-Welt', e); }
    const h = el.querySelector(`.duoh[data-i="${i}"]`); if (!h) return;
    h.querySelector('.dpw').textContent = r.p; h.querySelector('.dcad').textContent = r.cad ?? '–'; h.querySelector('.dhr').textContent = r.hr ?? '–';
    h.querySelector('.dv').textContent = f1(r.v * 3.6); h.querySelector('.dd').textContent = f2(r.d / 1000);
    let gap = r.d - o.d; if (R.loop) { gap = ((gap % R.total) + R.total * 1.5) % R.total - R.total / 2; }
    h.querySelector('.dgap').textContent = Math.abs(gap) < 2 ? 'gleichauf' : gap > 0 ? `${Math.round(gap)} m vor ${o.name}` : `${Math.round(-gap)} m hinter ${o.name}`;
  });
  const t = $('#duoT', el); if (t) t.textContent = fmtT(D.t);
}

async function finish(el) {
  if (!D) return; D.paused = true;
  const sec = Math.round(D.t);
  const rows = D.riders.map(r => { const n = r.samples.length, avg = n ? Math.round(r.samples.reduce((a, s) => a + s.p, 0) / n) : 0; return `<tr><td><b style="color:${esc(r.jersey)}">${esc(r.name)}</b></td><td class="num">${f2(r.d / 1000)} km</td><td class="num">${avg} W${r.est ? ' ≈' : ''}</td></tr>`; }).join('');
  const v = await dialog({ title: '🏁 Duo-Fahrt beenden?', html: `<p class="muted">${fmtT(sec)} gefahren.</p><table class="tbl">${rows}</table>`, buttons: [{ label: 'Weiterfahren', value: null }, { label: 'Verwerfen', value: 'drop', cls: 'danger' }, { label: 'Speichern', value: 'save', cls: 'pri' }] });
  if (!v) { D.paused = false; const b = document.querySelector('#duoPause'); if (b) b.textContent = '⏸ Pause'; return; }
  let saved = 0;
  if (v === 'save' && sec >= 30) for (const r of D.riders) { if (r.save === 'none' || r.samples.length < 10) continue; try { await storeRide(r); saved++; } catch (e) { console.warn(e); toast('Speichern fehlgeschlagen: ' + r.name, 4000); } }
  stop(); toast(v === 'save' ? (saved ? `Gespeichert (${saved} ${saved === 1 ? 'Fahrt' : 'Fahrten'})` : 'Zu kurz oder kein Speicherziel – nichts gespeichert') : 'Verworfen', 3000);
  location.hash = '#/history';
}
async function storeRide(r) {
  const start = new Date(Date.now() - D.t * 1000).toISOString(), id = 'r-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const sum = summarize(r.samples, { ftp: r.ftp, kg: r.kg, hrMax: r.hrMax });
  const ride = { id, date: start, start, title: D.route.name + ' · Duo', routeId: D.route.id, routeName: D.route.name, loop: !!D.route.loop, workoutId: null, workoutName: null, workout: null, workoutDone: false,
    mode: 'duo', duoWith: D.riders.find(x => x !== r)?.name, est: r.est ? r.mode : undefined, sum, samples: r.samples, climbs: [], sprints: [], intervals: [], prs: [], laps: 0, test: null, routePr: null, overtakes: 0,
    xp: 0, xpParts: [], lvBefore: null, lvAfter: null, ftpUsed: r.ftp, shots: 0, newBadges: [], missionsDone: [] };
  if (r.save === 'main') return db.put('rides', ride);
  const m = family().find(x => 'fam:' + x.id === r.save); if (!m) return;
  const idb = await new Promise((res, rej) => { const q = indexedDB.open(m.db, 1); q.onupgradeneeded = () => { const d = q.result; for (const [s, k] of [['kv'], ['rides', 'id'], ['shots', 'id'], ['routes', 'id'], ['workouts', 'id']]) if (!d.objectStoreNames.contains(s)) { const os = k ? d.createObjectStore(s, { keyPath: k }) : d.createObjectStore(s); if (s === 'rides') os.createIndex('date', 'date'); if (s === 'shots') os.createIndex('ride', 'rideId'); } }; q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  await new Promise((res, rej) => { const t = idb.transaction('rides', 'readwrite'); t.objectStore('rides').put(ride); t.oncomplete = res; t.onerror = () => rej(t.error); }); idb.close();
}
function stop() {
  if (!D) return; D.alive = false; cancelAnimationFrame(D.raf); D.ro?.disconnect(); document.removeEventListener('keydown', D.key);
  for (const w of D.worlds || []) try { w.dispose(); } catch (e) { }
  for (const r of D.riders) if (r.src === 'own') r.devs.disconnectAll();
  import('../rideguard.js').then(G => G.unguardRide()).catch(() => { });
  document.body.classList.remove('duoon'); D = null;
}
export function leave() { stop(); }
