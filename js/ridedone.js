// Fahrt-Fazit direkt nach dem Speichern, noch über der Fahrt: die wichtigsten Zahlen, Fakten und Erfolge auf einen Blick.
// „Weiter zur Auswertung“ öffnet danach die ausführliche Auswertung.
import { esc, fmtT, fmtKm, fitCanvas, zoneColor } from './util.js';
import { BADGES } from './analysis.js';
import { Q_NAME } from './framepace.js';

// Wie flüssig lief die 3D-Welt? Dazu ein Vorschlag für die passende Grafikstufe (framepace.js)
function perfHtml(p) {
  if (!p) return ''; const n = Q_NAME[p.q] || p.q;
  return `<h3>🎮 Grafik</h3><div class="rdrow rdperf"><span class="rdi">${p.ok ? '✅' : '🐢'}</span><div><b>${p.fps} Bilder pro Sekunde</b><small>Stufe „${n}“ · ${p.slow.toLocaleString('de-DE')} % Ruckler${p.res < 97 ? ` · Auflösung im Schnitt ${p.res} %` : ''}</small>
    ${p.to ? `<small>${p.up ? 'Dein Gerät hat vermutlich noch Luft.' : 'Eine Stufe niedriger läuft es flüssiger und schärfer.'}</small><button class="btn sm" data-setq="${p.to}">Grafik auf „${Q_NAME[p.to]}“ stellen</button>` : ''}</div></div>`;
}

export function rideDoneHtml(r) {
  const s = r.sum || {}, kmh = s.dur ? s.dist / s.dur * 3.6 : 0;
  const big = [['🛣️', fmtKm(s.dist || 0), 'km'], ['⏱️', fmtT(s.dur || 0), 'Zeit'], ['⚡', s.avgP + ' W', 'Ø Leistung'], ['⛰️', (s.asc || 0) + ' m', 'Höhenmeter']];
  const small = [
    ['NP', s.np + ' W'], ['W/kg', String(s.wkg).replace('.', ',')], ['Ø km/h', kmh.toFixed(1).replace('.', ',')], ['Max W', s.maxP],
    ['TSS', s.tss], ['kcal', s.kcal], s.avgHr ? ['Ø Puls', s.avgHr] : null, s.avgCad ? ['Ø rpm', s.avgCad] : null,
  ].filter(Boolean);
  // Erfolge: Level, Abzeichen, Bestwerte, Missionen, Saison, Strecke, Plan, Test
  const ach = [];
  if (r.lvAfter > r.lvBefore) ach.push(['🆙', `Level ${r.lvAfter} erreicht`, `vorher Level ${r.lvBefore}`]);
  for (const id of r.newBadges || []) { const b = BADGES.find(x => x.id === id); if (b) ach.push(['🏅', b.name, b.desc]); }
  if (r.routeBadge) ach.push(['🗺️', 'Routen-Abzeichen', r.routeBadge]);
  if (r.prs?.length) ach.push(['📈', `${r.prs.length} neue Leistungs-Bestwerte`, r.prs.slice(0, 5).map(d => d < 60 ? d + ' s' : Math.round(d / 60) + ' min').join(' · ') + (r.prs.length > 5 ? ' …' : '')]);
  for (const c of (r.climbs || []).filter(c => c.pr)) ach.push(['⛰️', `Bestzeit ${c.name}`, fmtT(c.time)]);
  for (const c of (r.sprints || []).filter(c => c.pr)) ach.push(['🏁', `Sprint-Bestzeit ${c.name}`, fmtT(c.time)]);
  if (r.routePr?.pr) ach.push(['🏆', 'Streckenrekord', fmtT(r.routePr.time) + (r.routePr.best ? ` (vorher ${fmtT(r.routePr.best)})` : '')]);
  for (const m of r.missionsDone || []) ach.push(['🎯', 'Mission erfüllt', m]);
  if (r.season?.got?.length) ach.push(['🎁', 'Saison-Belohnung', r.season.got.join(', ')]);
  if (r.plan?.finished) ach.push(['🎓', 'Trainingsplan abgeschlossen', r.plan.name]);
  if (r.test?.ftp) ach.push(['🧪', `FTP-Schätzung ${r.test.ftp} W`, r.test.type]);
  if (r.race) ach.push(['🥇', `Rennen: Platz ${r.race.place} von ${r.race.of}`, '']);
  // Fakten
  const facts = [];
  if (r.workoutName) { const ok = (r.intervals || []).filter(v => v.a != null && v.dur >= 30), hit = ok.filter(v => { const t = (v.a + v.b) / 2 * r.ftpUsed; return Math.abs(v.avg - t) / t < .06; }).length; facts.push(['🏋️', r.workoutDone ? 'Workout komplett' : 'Workout begonnen', ok.length ? `${hit} von ${ok.length} Intervallen im Ziel` : r.workoutName]); }
  if (r.climbs?.length) facts.push(['⛰️', `${r.climbs.length} Anstieg${r.climbs.length > 1 ? 'e' : ''}`, r.climbs.slice(0, 3).map(c => `${c.name} ${fmtT(c.time)}`).join(' · ')]);
  if (r.overtakes) facts.push(['💨', `${r.overtakes}× überholt`, '']);
  if (r.rideOns?.got || r.rideOns?.given) facts.push(['👍', `Ride Ons: ${r.rideOns.got} bekommen, ${r.rideOns.given} gegeben`, '']);
  if (r.mp?.riders?.length) facts.push(['👥', `Mit ${r.mp.riders.length} anderen gefahren`, r.mp.riders.slice(0, 4).join(', ')]);
  if (r.shots) facts.push(['📷', `${r.shots} Foto${r.shots > 1 ? 's' : ''}`, '']);
  const zoneTop = s.zones ? s.zones.indexOf(Math.max(...s.zones)) : -1; if (zoneTop >= 0 && s.dur > 300) facts.push(['🎨', `Meiste Zeit in Zone ${zoneTop + 1}`, Math.round(s.zones[zoneTop] / Math.max(1, s.dur) * 100) + ' % der Fahrt']);
  const row = ([i, t, sub]) => `<div class="rdrow"><span class="rdi">${i}</span><div><b>${esc(t)}</b>${sub ? `<small>${esc(String(sub))}</small>` : ''}</div></div>`;
  return `<div class="ridedone${r.pending ? ' pending' : ''}"><div class="rdcol">
    <div class="rdhero"><div class="rdtitle">${esc(r.routeName || '')}${r.workoutName ? ' · ' + esc(r.workoutName) : ''}</div>
      <div class="rdxp"><b class="num">${r.pending ? '…' : '+' + (r.xp || 0)}</b><span>XP</span></div></div>
    <div class="rdbig">${big.map(([i, v, l]) => `<div><span>${i}</span><b class="num">${esc(String(v))}</b><small>${l}</small></div>`).join('')}</div>
    <div class="rdsmall">${small.map(([l, v]) => `<div><b class="num">${esc(String(v ?? '–'))}</b><small>${l}</small></div>`).join('')}</div>
    ${(r.samples?.length || 0) > 20 ? '<div class="rdchart"><canvas></canvas><small>⚡ Leistung (Farbe = Zone) · ⛰️ Höhe</small></div>' : ''}</div><div class="rdcol rdscroll">
    ${r.pending ? '<div class="rdwait"><div class="spinner"></div><span>Erfolge, Bestwerte und XP werden berechnet …</span></div>' : ''}
    ${ach.length ? `<h3>🏆 Erfolge</h3><div class="rdlist ach">${ach.map(row).join('')}</div>` : ''}
    ${perfHtml(r.perf)}
    ${facts.length ? `<h3>📋 Fakten</h3><div class="rdlist">${facts.map(row).join('')}</div>` : ''}
  </div></div>`;
}

// Leistung (in Zonenfarben, geglättet) und Höhenprofil der Fahrt als kleines Diagramm im Fazit
export function drawRideDone(root, r) {
  const cv = root?.querySelector('.rdchart canvas'), S = r.samples || []; if (!cv || S.length < 20) return;
  const { w, h, d } = fitCanvas(cv), c = cv.getContext('2d'); c.clearRect(0, 0, w, h);
  const n = S.length, step = Math.max(1, Math.floor(n / Math.min(n, w / d / 1.5))), pts = [];
  for (let i = 0; i < n; i += step) { let sp = 0, k = 0; for (let j = Math.max(0, i - 5); j < Math.min(n, i + 5); j++) if (S[j].p != null) { sp += S[j].p; k++; } pts.push({ p: k ? sp / k : 0, e: S[i].e ?? 0 }); }
  const maxP = Math.max(50, ...pts.map(x => x.p)) * 1.08, eMin = Math.min(...pts.map(x => x.e)), eMax = Math.max(eMin + 20, ...pts.map(x => x.e)), X = i => i / (pts.length - 1) * w;
  // Höhe als graue Fläche im Hintergrund
  c.beginPath(); c.moveTo(0, h); pts.forEach((q, i) => c.lineTo(X(i), h - (q.e - eMin) / (eMax - eMin) * h * .55)); c.lineTo(w, h); c.closePath(); c.fillStyle = 'rgba(160,170,180,.18)'; c.fill();
  // Leistung als Säulen in Zonenfarben
  const bw = Math.max(1, w / pts.length + .5), ftp = r.ftpUsed || 200;
  pts.forEach((q, i) => { const y = h - q.p / maxP * h; c.fillStyle = zoneColor(q.p / ftp); c.globalAlpha = .9; c.fillRect(X(i) - bw / 2, y, bw, h - y); });
  c.globalAlpha = 1;
  // FTP-Linie
  const fy = h - ftp / maxP * h; if (fy > 4) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.setLineDash([4 * d, 4 * d]); c.lineWidth = d; c.beginPath(); c.moveTo(0, fy); c.lineTo(w, fy); c.stroke(); c.setLineDash([]); c.fillStyle = 'rgba(255,255,255,.75)'; c.font = `${10 * d}px Barlow, sans-serif`; c.fillText('FTP ' + ftp + ' W', 4 * d, fy - 3 * d); }
}
