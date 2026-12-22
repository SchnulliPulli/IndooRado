// Jahresrückblick als Bildergeschichte: tippen zum Blättern, Bilder einzeln oder alle teilen
import { $, esc, toast, fmtNum, fmtDur, download } from '../util.js';
import { db } from '../db.js';
import { profile, progress, saveProfile } from '../state.js';
import { BADGES } from '../analysis.js';
import { t } from '../i18n.js';

/* ---------- Jahresziel ---------- */
export const YG = { km: ['Kilometer', 'km', 2000], h: ['Stunden', 'h', 100], hm: ['Höhenmeter', 'm', 25000], n: ['Fahrten', '', 100] };
export function yearStats(rides, y = new Date().getFullYear()) {
  const R = rides.filter(r => new Date(r.date).getFullYear() === y), s = (f) => R.reduce((a, r) => a + (f(r) || 0), 0);
  return { R, y, n: R.length, km: s(r => r.sum.dist) / 1000, h: s(r => r.sum.dur) / 3600, hm: s(r => r.sum.asc), kj: s(r => r.sum.kj) };
}
export function yearGoalHtml(rides) {
  const y = new Date().getFullYear(), g = profile.yearGoal?.y === y ? profile.yearGoal : null, st = yearStats(rides, y);
  const head = `<div class="row between"><h2>🎯 Jahresziel ${y}</h2><span class="row"><button class="btn xs ghost" data-yg>${g ? 'Ändern' : 'Festlegen'}</button></span></div>`;
  if (!g) return `${head}<p class="small muted">Setz dir ein Ziel für das Jahr, zum Beispiel ${fmtNum(2000)} km. Die App zeigt dir, ob du im Plan liegst.</p>`;
  const [n, u] = YG[g.k], v = st[g.k], f = v / g.v, a = new Date(y, 0, 1), part = (Date.now() - a) / (new Date(y + 1, 0, 1) - a), diff = v - g.v * part, left = Math.max(1, Math.ceil((new Date(y + 1, 0, 1) - Date.now()) / 6048e5)), N = x => Math.round(x).toLocaleString(document.documentElement.lang);
  return `${head}<div class="ygv"><b class="num">${N(v)}</b> <span class="muted num">/ ${N(g.v)} ${u || n}</span></div><div class="bar ygbar"><i style="width:${Math.min(100, f * 100).toFixed(1)}%"></i><em style="left:${(part * 100).toFixed(1)}%" title="Hier solltest du heute sein"></em></div>
    <p class="small muted">${f >= 1 ? '🎉 Ziel erreicht! Alles Weitere ist Zugabe.' : `${diff >= 0 ? `✅ Im Plan: ${N(diff)} ${u || n} voraus.` : `Noch ${N(-diff)} ${u || n} bis zum Plan.`} Ab jetzt pro Woche: ${N(Math.max(0, g.v - v) / left)} ${u || n}.`}</p>`;
}
export function editYearGoal(done) {
  const y = new Date().getFullYear(), g = profile.yearGoal?.y === y ? profile.yearGoal : { k: 'km', v: 2000 }, w = document.createElement('div'); w.className = 'modal on';
  w.innerHTML = `<div class="card dlg form" role="dialog" aria-modal="true" aria-label="Jahresziel"><h2>🎯 Jahresziel ${y}</h2><label class="f">Was zählt?<select class="inp" id="ygK">${Object.entries(YG).map(([k, [n]]) => `<option value="${k}" ${k === g.k ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="f">Zielwert<input class="inp" id="ygV" type="number" min="1" max="1000000" inputmode="numeric" value="${g.v}"></label><div class="row between"><button class="btn sm ghost" data-del>Kein Ziel</button><span class="row"><button class="btn ghost" data-x>Abbrechen</button><button class="btn pri" data-ok>Speichern</button></span></div></div>`;
  $('#ygK', w).onchange = e => { $('#ygV', w).value = YG[e.target.value][2]; };
  w.onclick = e => { if (e.target === w || e.target.closest('[data-x]')) w.remove(); else if (e.target.closest('[data-del]')) { delete profile.yearGoal; saveProfile(); w.remove(); done?.(); } else if (e.target.closest('[data-ok]')) { const v = +$('#ygV', w).value; if (!(v > 0)) return toast('Bitte ein Ziel eintragen'); profile.yearGoal = { y, k: $('#ygK', w).value, v: Math.min(1e6, Math.round(v)) }; saveProfile(); w.remove(); toast('🎯 Ziel gesetzt!'); done?.(); } };
  document.body.appendChild(w);
}

/* ---------- Bilder 1080 × 1920 ---------- */
const W = 1080, H = 1920, PAL = [['#2a1420', '#ff6a3d'], ['#0f2433', '#2f8fc4'], ['#1b1235', '#7a52d9'], ['#0f2a22', '#2fae78'], ['#33200d', '#e0962e'], ['#2b1020', '#d9437f'], ['#141a20', '#ff6a3d']];
const font = (w, s) => `${w} ${s}px "Barlow Condensed", Barlow, Arial`;
function fit(x, s, max, size, w = 800) { x.font = font(w, size); while (size > 30 && x.measureText(s).width > max) x.font = font(w, size -= 4); return size; }
function wrap(x, s, max) { const o = []; let c = ''; for (const w of String(s).split(' ')) { const n = c ? c + ' ' + w : w; if (c && x.measureText(n).width > max) { o.push(c); c = w; } else c = n; } if (c) o.push(c); return o; }
const N = v => Math.round(v).toLocaleString(document.documentElement.lang);
function slides(S) {
  const { R, y } = S, mon = Array(12).fill(0), by = {}, days = new Set(); for (const r of R) { mon[new Date(r.date).getMonth()] += r.sum.dist / 1000; const b = by[r.routeName || r.title] ||= { n: 0, km: 0 }; b.n++; b.km += r.sum.dist / 1000; days.add(new Date(r.date).toDateString()); }
  const best = mon.indexOf(Math.max(...mon)), top = Object.entries(by).sort((a, b) => b[1].n - a[1].n || b[1].km - a[1].km).slice(0, 4), mn = i => new Date(2024, i, 1).toLocaleDateString(document.documentElement.lang, { month: 'long' });
  const long = R.reduce((a, r) => !a || r.sum.dist > a.sum.dist ? r : a, null), mx = k => Math.max(0, ...R.filter(r => !r.est).map(r => r.sum.curve?.[k] || 0)), bad = Object.entries(progress.badges).filter(([, b]) => new Date(b.date).getFullYear() === y).map(([k]) => BADGES.find(b => b.id === k)?.name).filter(Boolean);
  let run = 0, streak = 0; for (let d = new Date(y, 0, 1); d.getFullYear() === y; d.setDate(d.getDate() + 1)) { run = days.has(d.toDateString()) ? run + 1 : 0; streak = Math.max(streak, run); }
  return [
    { k: t('Dein Jahr auf dem Rad'), big: String(y), sub: profile.name || '', em: '🚴', lines: [t(`${S.n} Fahrten an ${days.size} Tagen`)] },
    { k: t('So weit bist du gefahren'), big: N(S.km), unit: 'km', em: '🌍', lines: [S.km >= 1000 ? t(`Das ist wie ${fmtNum(S.km / 1700, 1)}-mal von Hamburg nach Rom.`) : t(`Das ist wie ${fmtNum(S.km / 42.2, 1)} Marathons.`), t(`Längste Fahrt: ${fmtNum(long.sum.dist / 1000, 1)} km`)] },
    { k: t('Zeit im Sattel'), big: N(S.h), unit: t('Stunden'), em: '⏱️', lines: [t(`Im Schnitt ${fmtDur(S.h * 3600 / S.n)} pro Fahrt`), t(`Längste Serie: ${streak} Tage am Stück`)] },
    { k: t('So hoch bist du geklettert'), big: N(S.hm), unit: t('Höhenmeter'), em: '⛰️', lines: [t(`Das sind ${fmtNum(S.hm / 8849, 1)} Mount Everest.`)] },
    { k: t('Dein stärkster Monat'), big: mn(best), em: '📅', bars: mon, lines: [t(`${N(mon[best])} km in einem Monat`)] },
    { k: t('Deine Lieblingsstrecken'), em: '🗺️', list: top.map(([n, b]) => [t(n), `${b.n}×`]), lines: [] },
    { k: t('Deine Höhepunkte'), em: '🏆', list: [...[[60, '1 Minute'], [300, '5 Minuten'], [1200, '20 Minuten']].filter(([k]) => mx(k)).map(([k, l]) => [t(`Beste ${l}`), mx(k) + ' W']), [t('Energie'), `${N(S.kj)} kJ`], [t('Neue Abzeichen'), String(bad.length)]], lines: [t(`Auf ein starkes ${y + 1}!`)] },
  ];
}
function paint(c, s, i, n) {
  c.width = W; c.height = H; const x = c.getContext('2d'), [a, b] = PAL[i % PAL.length], g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, a); g.addColorStop(1, '#0d1116'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const r = x.createRadialGradient(W * .8, H * .24, 40, W * .8, H * .24, 900); r.addColorStop(0, b + 'aa'); r.addColorStop(1, b + '00'); x.fillStyle = r; x.fillRect(0, 0, W, H);
  x.strokeStyle = b + '55'; x.lineWidth = 10; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(W * .9, H * .95, 260 + k * 110, Math.PI, Math.PI * 1.55); x.stroke(); }
  const M = 84; x.textBaseline = 'alphabetic'; x.fillStyle = '#ff8a63'; x.font = '800 36px Barlow, Arial'; x.fillText('INDOORADO', M, 190);
  x.font = '190px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", Arial'; x.fillStyle = '#fff'; x.fillText(s.em, M - 8, 470);
  x.fillStyle = '#fff'; x.font = font(700, 76); let y = 620; for (const l of wrap(x, s.k, W - 2 * M)) { x.fillText(l, M, y); y += 84; }
  if (s.big) { const z = fit(x, s.big, W - 2 * M, 280); y += z * .82; x.fillStyle = '#fff'; x.fillText(s.big, M, y); y += 30; if (s.unit) { x.fillStyle = b; x.font = font(700, 84); y += 70; x.fillText(s.unit, M, y); } if (s.sub) { x.fillStyle = '#ffd9c9'; fit(x, s.sub, W - 2 * M, 84, 700); y += 80; x.fillText(s.sub, M, y); } }
  if (s.bars) { const m = Math.max(1, ...s.bars), bw = (W - 2 * M) / 12, y0 = y + 420; s.bars.forEach((v, k) => { const h = Math.max(6, v / m * 330); x.fillStyle = v === m ? b : 'rgba(255,255,255,.28)'; x.beginPath(); x.roundRect(M + k * bw + 6, y0 - h, bw - 12, h, 10); x.fill(); x.fillStyle = 'rgba(255,255,255,.75)'; x.font = '600 28px Barlow, Arial'; x.textAlign = 'center'; x.fillText(new Date(2024, k, 1).toLocaleDateString(document.documentElement.lang, { month: 'narrow' }), M + k * bw + bw / 2, y0 + 44); x.textAlign = 'left'; }); y = y0 + 60; }
  if (s.list) for (const [l, v] of s.list) { x.fillStyle = 'rgba(255,255,255,.1)'; x.beginPath(); x.roundRect(M, y + 10, W - 2 * M, 128, 24); x.fill(); x.font = font(800, 60); const vw = x.measureText(v).width; x.fillStyle = b; x.fillText(v, W - M - 34 - vw, y + 95); x.fillStyle = '#fff'; fit(x, l, W - 2 * M - vw - 110, 50, 600); x.fillText(l, M + 34, y + 92); y += 152; }
  x.fillStyle = 'rgba(255,255,255,.88)'; x.font = '500 46px Barlow, Arial'; y += 60; for (const L of s.lines) { for (const l of wrap(x, L, W - 2 * M)) { y += 60; x.fillText(l, M, y); } y += 16; }
}
export function leave() { }
export async function render(el, [yy]) {
  const rides = (await db.all('rides')).filter(r => r.sum), years = [...new Set(rides.map(r => new Date(r.date).getFullYear()))].sort((a, b) => b - a), y = years.includes(+yy) ? +yy : years[0], S = y && yearStats(rides, y);
  if (!S?.n) { el.innerHTML = '<section class="pagehead"><h1>📖 Jahresrückblick</h1></section><section class="card"><p class="muted">Noch keine Fahrten gespeichert. Nach deiner ersten Fahrt beginnt hier deine Geschichte.</p></section>'; return; }
  try { await document.fonts?.load('800 100px "Barlow Condensed"'); await document.fonts?.ready; } catch (e) { }
  const L = slides(S); let i = 0;
  el.innerHTML = `<section class="pagehead"><h1>📖 Jahresrückblick</h1><div class="row">${years.length > 1 ? `<div class="seg sm">${years.slice(0, 5).map(v => `<button data-y="${v}" aria-pressed="${v === y}">${v}</button>`).join('')}</div>` : ''}</div></section>
    <section class="yrv"><div class="yrbox"><canvas id="yrC" role="img"></canvas><div class="yrdots">${L.map((_, k) => `<i data-k="${k}"></i>`).join('')}</div><button class="yrn l" data-d="-1" aria-label="Zurück"></button><button class="yrn r" data-d="1" aria-label="Weiter"></button></div>
    <div class="row center yract"><button class="btn" data-d="-1">‹ Zurück</button><button class="btn" data-d="1">Weiter ›</button><button class="btn" data-one>📤 Dieses Bild</button><button class="btn pri" data-all>📤 Alle teilen</button></div></section>`;
  const cv = $('#yrC', el), show = () => { paint(cv, L[i], i, L.length); cv.setAttribute('aria-label', [L[i].k, L[i].big, L[i].unit, ...L[i].lines].filter(Boolean).join(' ')); el.querySelectorAll('.yrdots i').forEach((d, k) => d.classList.toggle('on', k <= i)); }; show();
  const file = async k => { const c = document.createElement('canvas'); paint(c, L[k], k, L.length); return new File([await new Promise(r => c.toBlob(r, 'image/jpeg', .92))], `IndooRado-${y}-${k + 1}.jpg`, { type: 'image/jpeg' }); };
  const share = async f => { if (navigator.canShare?.({ files: f })) { try { await navigator.share({ files: f }); return; } catch (e) { if (e.name === 'AbortError') return; } } for (const x of f) { download(x.name, x, 'image/jpeg'); await new Promise(r => setTimeout(r, 250)); } toast('Bilder gespeichert'); };
  el.onclick = async e => {
    const yb = e.target.closest('[data-y]'); if (yb) { location.hash = '#/yearreview/' + yb.dataset.y; return; }
    const d = e.target.closest('[data-d]'); if (d) { i = Math.max(0, Math.min(L.length - 1, i + +d.dataset.d)); return show(); }
    if (e.target.closest('[data-one]')) return share([await file(i)]); if (e.target.closest('[data-all]')) return share(await Promise.all(L.map((_, k) => file(k))));
  };
  el.tabIndex = -1; el.onkeydown = e => { if (/^Arrow(Left|Right)$/.test(e.key) && $('#yrC', el)) { i = Math.max(0, Math.min(L.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1))); show(); } };
}
