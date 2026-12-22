// Fortschritt: Level, Abzeichen, Summen, Wochen, Fitnessverlauf, Leistungskurve, FTP
import { $, esc, fmtKm, fmtDur, fmtT, fmtDate, toast } from '../util.js';
import { db } from '../db.js';
import { endurance, verdict } from '../endure.js';
import { yearGoalHtml, editYearGoal } from './yearreview.js';
import { profile, progress } from '../state.js';
import { totals, fitness, bestCurve, BADGES, curveLabel, CURVE } from '../analysis.js';
import { barChart, multiChart, curveChart } from '../charts.js';
import { levelBar, statTiles, ICON } from '../components.js';
import { BUILTIN } from '../routes.js';
import { applyFtp } from '../ridesave.js';

export async function render(el) {
  const rides = (await db.all('rides')).sort((a, b) => a.date.localeCompare(b.date));
  const LG = await import('../league.js'), frz = LG.maintainStreak(rides);
  const t = totals(rides), fit = fitness(rides, 90), all = bestCurve(rides), recent = bestCurve(rides, 42), b90 = bestCurve(rides, 90);
  const est = b90[1200] ? Math.round(b90[1200].w * .95) : null;
  const last = fit[fit.length - 1] || { ctl: 0, atl: 0, tsb: 0 };
  // Wochen
  const weeks = []; const now = new Date(); const monday = new Date(now); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  for (let i = 11; i >= 0; i--) { const s = new Date(+monday - i * 7 * 864e5), e = +s + 7 * 864e5; const l = rides.filter(r => +new Date(r.date) >= +s && +new Date(r.date) < e); weeks.push({ l: 'KW' + kw(s), h: l.reduce((a, r) => a + r.sum.dur, 0) / 3600, km: l.reduce((a, r) => a + r.sum.dist, 0) / 1000, tss: l.reduce((a, r) => a + r.sum.tss, 0), hl: i === 0 }); }
  const climbRows = Object.entries(progress.climbBest).map(([k, v]) => { const [rid, cid] = k.split(':'); const r = BUILTIN.find(x => x.id === rid); return { route: r?.name || 'Eigene Strecke', name: r?.climbNames?.[+cid] || 'Anstieg ' + (+cid + 1), ...v }; });
  el.innerHTML = `
  <section class="pagehead"><h1>Fortschritt</h1><div class="row"><a class="btn sm" href="#/report/week/0">📄 Wochenbericht</a><a class="btn sm" href="#/report/month/0">📄 Monatsbericht</a><a class="btn sm" href="#/yearreview">📖 Jahresrückblick</a></div></section>
  <section class="card">${levelBar()}<div style="margin-top:12px">${statTiles([[t.rides, 'Fahrten'], [fmtKm(t.dist), 'km gesamt'], [fmtDur(t.dur), 'Fahrzeit'], [Math.round(t.asc).toLocaleString(document.documentElement.lang), 'Höhenmeter'], [Math.round(t.kj).toLocaleString(document.documentElement.lang), 'kJ'], [t.streak, 'Tage am Stück']])}</div></section>
  <section class="mason">
    <div class="card" id="lgCard"><h2>🏆 Wochenliga</h2><div class="spinner"></div></div>
    <div class="card" id="villageCard" hidden></div>
    <div class="card" id="safariCard" hidden></div>
    <div class="card" id="albumCard" hidden></div>
    <div class="card">${riderType(b90, profile.ftp)}</div>
    <div class="card" id="ygCard">${yearGoalHtml(rides)}</div>
    ${endurTrend(rides)}
    <div class="card"><h2>🔥 Serie</h2><div class="tiles">${[[t.streak, 'Tage am Stück'], ['🧊 ' + frz, 'Serien-Schutz']].map(([v, l]) => `<div class="tile"><b class="num">${v}</b><span>${l}</span></div>`).join('')}</div><p class="small muted">Serien-Schutz überbrückt automatisch einen Tag ohne Fahrt, damit deine Serie (und der XP-Bonus bis +50 %) nicht reißt. Du bekommst einen für jede Woche mit mindestens 3 Fahrtagen, höchstens 2 auf Vorrat.</p></div>
    <div class="card"><div class="row between"><h2>Wochen</h2><div class="seg sm" id="wkSeg"><button data-k="h" aria-pressed="true">Stunden</button><button data-k="km" aria-pressed="false">km</button><button data-k="tss" aria-pressed="false">TSS</button></div></div><canvas id="wk" class="barc"></canvas></div>
    <div class="card"><h2>Form</h2>
      <div class="tiles">${[[Math.round(last.ctl), 'Fitness (CTL)'], [Math.round(last.atl), 'Ermüdung (ATL)'], [(last.tsb > 0 ? '+' : '') + Math.round(last.tsb), 'Frische (TSB)']].map(([v, l]) => `<div class="tile"><b class="num">${v}</b><span>${l}</span></div>`).join('')}</div>
      <canvas id="fit" class="fitc"></canvas><p class="small muted">Fitness ist der 42-Tage-Schnitt deiner Trainingsbelastung (TSS), Ermüdung der 7-Tage-Schnitt. Frische ist die Differenz vom Vortag.</p></div>
    <div class="card"><h2>Leistungskurve</h2><canvas id="curve" class="curvec"></canvas><div class="legend small"><span><i style="background:#ff6a3d"></i>Letzte 6 Wochen</span><span><i style="background:#94a1ad"></i>Bestwerte gesamt</span></div>
      <div class="scroll"><table class="tbl small"><tr><th>Dauer</th>${CURVE.filter(k => all[k]).map(k => `<th class="n">${curveLabel(k)}</th>`).join('')}</tr><tr><td>Watt</td>${CURVE.filter(k => all[k]).map(k => `<td class="n">${all[k].w}</td>`).join('')}</tr><tr><td>W/kg</td>${CURVE.filter(k => all[k]).map(k => `<td class="n">${(all[k].w / profile.kg).toFixed(1).replace('.', ',')}</td>`).join('')}</tr></table></div></div>
    <div class="card"><h2>FTP</h2><div class="tiles"><div class="tile"><b class="num">${profile.ftp}</b><span>aktuell W</span></div><div class="tile"><b class="num">${(profile.ftp / profile.kg).toFixed(2).replace('.', ',')}</b><span>W/kg</span></div><div class="tile"><b class="num">${est ?? '–'}</b><span>Schätzung aus 20 min</span></div></div>
      ${est && est !== profile.ftp ? `<p class="small muted">Deine beste 20-Minuten-Leistung der letzten 90 Tage ergibt ${est} W (× 0,95).</p><button class="btn pri sm" id="ftpEst">${est} W übernehmen</button>` : '<p class="small muted">Für eine Schätzung braucht es eine Fahrt mit mindestens 20 Minuten harter Leistung, zum Beispiel den FTP-Test.</p>'}
      ${(profile.ftpHistory || []).length ? `<h3 class="sub">Verlauf</h3><table class="tbl small">${[...profile.ftpHistory].reverse().slice(0, 8).map(h => `<tr><td>${fmtDate(h.date, { dateStyle: 'medium' })}</td><td>${esc(h.source || '')}</td><td class="n">${h.ftp} W</td></tr>`).join('')}</table>` : ''}
    </div>
  </section>
  <section class="card"><h2>Abzeichen <span class="muted small">${Object.keys(progress.badges).length} von ${BADGES.length}</span></h2><div class="badges">${BADGES.map(b => { const got = progress.badges[b.id]; return `<div class="badge ${got ? 'on' : ''}">${ICON.trophy}<div><b>${esc(b.name)}</b><span class="small">${esc(b.desc)}${got ? ' · ' + fmtDate(got.date, { dateStyle: 'medium' }) : ''}</span></div></div>`; }).join('')}</div></section>
  ${climbRows.length ? `<section class="card"><h2>Bestzeiten an Anstiegen</h2><div class="scroll"><table class="tbl"><tr><th>Anstieg</th><th>Strecke</th><th class="n">Zeit</th><th class="n">Datum</th></tr>${climbRows.map(c => `<tr><td><a href="#/summary/${esc(c.rideId)}">${esc(c.name)}</a></td><td>${esc(c.route)}</td><td class="n">${fmtT(c.time)}</td><td class="n">${fmtDate(c.date, { dateStyle: 'medium' })}</td></tr>`).join('')}</table></div></section>` : ''}`;
  const drawWk = k => barChart($('#wk', el), weeks.map(w => ({ l: w.l, v: w[k], hl: w.hl })), { fmt: v => k === 'h' ? v.toFixed(1).replace('.', ',') : Math.round(v) });
  drawWk('h');
  $('#wkSeg', el).onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; for (const x of $('#wkSeg', el).children) x.setAttribute('aria-pressed', String(x === b)); drawWk(b.dataset.k); };
  { const lb = $('#lgCard', el); if (lb) LG.leagueCard(lb).catch(() => lb.remove()); }
  album($('#albumCard', el)).catch(() => { }); safari($('#safariCard', el)).catch(e => console.warn('Safari', e)); village($('#villageCard', el)).catch(e => console.warn('Dorf', e));
  multiChart($('#fit', el), { x: fit.map((_, i) => i), xFmt: v => { const d = fit[Math.round(v)]; return d ? new Date(d.day).toLocaleDateString(document.documentElement.lang, { day: 'numeric', month: 'short' }) : ''; }, tracks: [{ label: 'CTL / ATL', y: fit.map(f => f.ctl), color: '#3fa7f5', min: 0, max: Math.max(10, ...fit.map(f => Math.max(f.ctl, f.atl))) }, { label: 'TSB', y: fit.map(f => f.tsb), color: '#4fd18b' }] });
  const a = {}, r = {}; for (const k in all) a[k] = all[k].w; for (const k in recent) r[k] = recent[k].w;
  curveChart($('#curve', el), [{ data: a, color: '#94a1ad', dash: true }, { data: r, color: '#ff6a3d' }], curveLabel);
  $('#ygCard', el)?.addEventListener('click', e => { if (e.target.closest('[data-yg]')) editYearGoal(() => render(el)); });
  $('#ftpEst', el)?.addEventListener('click', async () => { await applyFtp(est, 'Schätzung 20 min'); toast('FTP auf ' + est + ' W gesetzt'); render(el); });
}
function kw(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y) / 864e5 + 1) / 7); }

/* ---------- Fahrertyp (wie Wahoo 4DP): Stärken aus den Bestwerten der letzten 90 Tage ----------
   Verglichen wird jeweils mit einem typischen Verhältnis zur FTP: 5 s ≈ 3,0×, 1 min ≈ 1,6×, 5 min ≈ 1,18×, 20 min ≈ 1,05×. */
function riderType(best, ftp) {
  const D = [[5, 3.0, '⚡ Sprint', 'Sprinter', 'w-sprint', 'Sprints'], [60, 1.6, '💥 Attacke (1 min)', 'Puncheur', 'w-3030', '30/30 Intervalle'], [300, 1.18, '🏔️ VO2max (5 min)', 'Kletterer', 'w-vo5', 'VO2max 5×3'], [1200, 1.05, '⏱️ Schwelle (20 min)', 'Zeitfahrer', 'w-thr2', 'Schwelle 2×15']];
  const have = D.filter(d => best[d[0]]?.w);
  if (have.length < 3 || !ftp) return '<h2>🧬 Dein Fahrertyp</h2><p class="small muted">Fahre ein paar Einheiten mit vollen Antritten und längeren harten Abschnitten (oder einen FTP-Test), dann zeigt die App hier deine Stärken und Schwächen.</p>';
  const sc = have.map(d => ({ d, v: best[d[0]].w, r: best[d[0]].w / ftp / d[1] }));
  const max = Math.max(...sc.map(x => x.r)), strong = sc.find(x => x.r === max), weak = sc.reduce((a, x) => x.r < a.r ? x : a);
  const type = max - Math.min(...sc.map(x => x.r)) < .08 ? 'Allrounder' : strong.d[3];
  return `<h2>🧬 Dein Fahrertyp: ${type}</h2>
    <div class="rtype">${sc.map(x => `<div class="rtrow"><span>${x.d[2]}</span><div class="bar thin"><i style="width:${Math.min(100, Math.round(x.r / 1.3 * 100))}%"></i></div><b class="num">${Math.round(x.v)} W</b></div>`).join('')}</div>
    <p class="small muted">Stärke: ${strong.d[2]}. Ausbaufähig: ${weak.d[2]} – passendes Workout: <a href="#/workouts">${weak.d[5]}</a>. Grundlage: Bestwerte der letzten 90 Tage im Verhältnis zu deiner FTP (${ftp} W).</p>`;
}

// Ausdauer-Check im Verlauf: Puls-Drift der letzten passenden Fahrten
function endurTrend(rides) {
  const L = []; for (const r of [...rides].sort((a, b) => b.date.localeCompare(a.date))) { if (r.demoDevices || (r.sum?.dur || 0) < 1300 || !r.sum.avgHr) continue; const e = endurance(r.samples); if (e?.steady) L.push({ r, e }); if (L.length >= 8) break; }
  if (!L.length) return '<div class="card"><h2>🫀 Ausdauer-Check</h2><p class="small muted">Fahr mit Pulsgurt mindestens 25 Minuten gleichmäßig. Dann siehst du hier, ob dein Puls bei gleicher Leistung stabil bleibt.</p></div>';
  const last = L[0].e, avg = L.reduce((a, x) => a + x.e.drift, 0) / L.length, f = v => v.toFixed(1).replace('.', ',').replace('-', '−'), mx = Math.max(10, ...L.map(x => Math.abs(x.e.drift)));
  return `<div class="card"><div class="row between"><h2>🫀 Ausdauer-Check</h2><span class="small muted">${verdict(last.drift)[1]}</span></div><div class="edl">${L.map(({ r, e }) => `<a class="edr ${verdict(e.drift)[0]}" href="#/summary/${esc(r.id)}"><span class="small muted">${fmtDate(r.date, { day: '2-digit', month: '2-digit' })}</span><span class="edb"><i style="width:${Math.max(3, Math.max(0, e.drift) / mx * 100).toFixed(0)}%"></i></span><b class="num">${f(e.drift)} %</b></a>`).join('')}</div>
    <p class="small muted">Puls-Drift bei gleichmäßigen Fahrten, im Schnitt ${f(avg)} %. Unter 5 % ist sehr stabil, über 10 % war die Fahrt für deine Grundlage noch lang oder hart.</p></div>`;
}
// Mein Dorf: was schon steht und was als Nächstes kommt
async function village(box) {
  const M = await import('../worldvillage.js'), km = await M.totalKm(), n = M.stageOf(km), nx = M.VILLAGE[n], pv = M.VILLAGE[n - 1][0]; if (profile.village === false) return; box.hidden = false;
  box.innerHTML = `<h2>🏘️ Mein Dorf</h2><p class="small muted">Es steht kurz nach dem Start an jeder Strecke und wächst mit jedem Kilometer, den du fährst.</p><p><b class="num">${n}</b>/${M.VILLAGE.length} · <span class="num">${M.folks(km, n)}</span> <span>Einwohner</span></p><div class="vilrow">${M.VILLAGE.map((v, i) => `<div class="vil ${i < n ? 'on' : ''}"><i>${i < n ? v[1] : '🔒'}</i><span>${esc(v[2])}</span><small class="num">${v[0]} km</small></div>`).join('')}</div>${nx ? `<div class="vilbar"><i style="width:${Math.round((km - pv) / (nx[0] - pv) * 100)}%"></i></div><p class="small muted">Noch ${Math.ceil(nx[0] - km)} km bis:<b> ${esc(nx[2])}</b></p>` : ''}`;
}
// Foto-Safari: Sammelalbum der seltenen Tiere (nur auf diesem Gerät)
async function safari(box) {
  const M = await import('../worldsafari.js'), A = await M.album(), all = Object.entries(M.SPECIES), have = all.filter(([id]) => A[id]).length; if (profile.safari === false && !have) return; box.hidden = false;
  box.innerHTML = `<h2>📸 Foto-Safari</h2><p class="small muted">Seltene Tiere entdeckt: ${have} von ${all.length}. Jede Welt hat ihre eigenen Arten; drei Sterne gibt es nur aus nächster Nähe.</p><div class="safgrid">${all.map(([id, s]) => { const a = A[id]; return `<div class="saf ${a ? 'on' : ''} r${s[3]}">${a?.img ? `<img src="${a.img}" alt="" loading="lazy">` : `<i>${a ? s[1] : '❔'}</i>`}<b>${a ? esc(s[2]) : '???'}</b><small>${a ? '⭐'.repeat(a.stars) : ['', 'häufig', 'selten', 'sehr selten'][s[3]]}</small></div>`; }).join('')}</div>`;
}
// Fotoalbum: Bilder von den Fotospots, je Strecke gesammelt (nur auf diesem Gerät)
async function album(box) {
  if (!box) return; const { kv } = await import('../db.js'), A = await kv.get('photoAlbum', {}), list = Object.entries(A);
  if (!list.length) return;
  const by = {}; for (const [id, p] of list) (by[p.route] ||= { name: p.name, n: p.n, ps: [] }).ps.push({ id, ...p });
  box.hidden = false;
  box.innerHTML = `<h2>📸 Fotoalbum</h2><p class="small muted">Fotospots gesammelt: ${list.length}. Fahr durch die Kamera-Symbole an den schönsten Stellen jeder Strecke.</p>` +
    Object.values(by).map(r => `<h3 style="margin:10px 0 6px">${esc(r.name || '')} <span class="small muted">${r.ps.length}/${r.n || r.ps.length}</span></h3><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:6px">${r.ps.sort((a, b) => a.spot - b.spot).map(p => `<button class="albumImg" data-id="${esc(p.id)}" style="padding:0;border:0;border-radius:8px;overflow:hidden;cursor:zoom-in;background:none"><img src="${p.img}" alt="${esc(r.name || '')} ${p.spot + 1}" loading="lazy" style="width:100%;display:block;aspect-ratio:16/10;object-fit:cover"></button>`).join('')}</div>`).join('');
  box.onclick = async e => { const b = e.target.closest('.albumImg'); if (!b) return; const p = A[b.dataset.id]; if (!p) return;
    const { dialog } = await import('../util.js');
    const r = await dialog({ title: '📸 Fotospot ' + (p.spot + 1), html: `<img src="${p.img}" alt="" style="width:100%;border-radius:10px"><p class="small muted">${esc(p.name || '')} · ${fmtDate(p.date)}</p>`, buttons: [{ label: 'Speichern', value: 'dl' }, { label: 'Löschen', value: 'del' }, { label: 'Schließen', value: 'ok', cls: 'primary' }] });
    if (r === 'dl') { const a = document.createElement('a'); a.href = p.img; a.download = `indoorado-${p.route}-${p.spot + 1}.jpg`; a.click(); }
    if (r === 'del') { delete A[b.dataset.id]; await kv.set('photoAlbum', A); album(box); }
  };
}
