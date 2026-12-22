// Online › Gebiete: Team gegen Team. 19 Felder, jede Woche neu, jedes Feld gehört zu einer Strecke.
import { $, esc, fmtNum } from '../util.js';
import { sel, saveSel } from '../state.js';
import * as O from '../online/client.js';
import { gate } from './online.js';
import { missing } from './quests.js';
import { turfFields } from '../turf.js';
import { quickStats } from '../routes.js';

let timer = null; export function leave() { clearInterval(timer); }
const ROWS = [3, 4, 5, 4, 3], S = 46, HX = S * Math.sqrt(3), POS = []; ROWS.forEach((n, r) => { for (let i = 0; i < n; i++) POS.push([(i - (n - 1) / 2) * HX, (r - 2) * S * 1.5]); });
const hex = (x, y, s) => [0, 1, 2, 3, 4, 5].map(k => { const a = Math.PI / 3 * k + Math.PI / 6; return (x + Math.cos(a) * s).toFixed(1) + ',' + (y + Math.sin(a) * s).toFixed(1); }).join(' ');
const col = c => /^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '#94a1ad';
export async function render(el) {
  leave(); if (!(await gate(el))) return; const sb = await O.client(), F = turfFields(); let pick = null, data = [];
  el.innerHTML = `<section class="card turf"><div class="row between"><h2>🗺️ Gebiete: Team gegen Team</h2><span class="small muted">Jede Woche neu, ab Montag</span></div><p class="small muted">Jedes Feld gehört zu einer Strecke. Fahr sie, dann zählen deine Kilometer für dein Team. Das Team mit den meisten Kilometern besitzt das Feld.</p><div id="tfBox"><div class="pageload"><div class="spinner"></div></div></div></section>`;
  const own = f => data.filter(d => d.field === f).sort((a, b) => b.km - a.km);
  const draw = () => {
    const teams = {}; for (const f of F) { const o = own(f.field)[0]; if (o) { const t = teams[o.tag] ||= { ...o, n: 0 }; t.n++; } } const P = pick && F.find(f => f.field === pick), L = pick ? own(pick) : [];
    $('#tfBox', el).innerHTML = `<div class="turfgrid"><svg class="turfmap" viewBox="-222 -200 444 400" role="group" aria-label="Karte der Gebiete">${F.map((f, i) => { const [x, y] = POS[i], o = own(f.field)[0]; return `<g data-f="${f.field}" tabindex="0" role="button" aria-label="${esc(f.route.name)}" class="${pick === f.field ? 'on' : ''}"><polygon points="${hex(x, y, S - 2.5)}" fill="${o ? col(o.color) : 'var(--panel3)'}" ${o ? '' : 'class="free"'}/><text x="${x.toFixed(1)}" y="${(y + (o ? -2 : 5)).toFixed(1)}">${o ? esc(o.tag) : f.field}</text>${o ? `<text x="${x.toFixed(1)}" y="${(y + 15).toFixed(1)}" class="k">${fmtNum(+o.km, 0)} km</text>` : ''}${o?.mine ? `<text x="${x.toFixed(1)}" y="${(y - 20).toFixed(1)}" class="k">★</text>` : ''}</g>`; }).join('')}</svg>
      <div class="turfside">${P ? `<h3>${esc(P.route.name)}</h3><p class="small muted num">${fmtNum(quickStats(P.route).dist / 1000, 1)} km · ${Math.round(quickStats(P.route).asc)} hm</p>${L.length ? `<ol class="turfl">${L.slice(0, 5).map(t => `<li><span class="cltag" style="background:${col(t.color)}">${esc(t.tag)}</span> ${esc(t.name)} <b class="num">${fmtNum(+t.km, 1)} km</b></li>`).join('')}</ol>` : '<p class="small">Noch frei: Die ersten Kilometer holen das Feld.</p>'}<button class="btn pri" data-ride="${esc(P.route.id)}">🚴 Hier fahren</button>` : `<h3>Stand dieser Woche</h3>${Object.values(teams).length ? `<ol class="turfl">${Object.values(teams).sort((a, b) => b.n - a.n).map(t => `<li><span class="cltag" style="background:${col(t.color)}">${esc(t.tag)}</span> ${esc(t.name)} <b class="num">${t.n} ${t.n === 1 ? 'Feld' : 'Felder'}</b></li>`).join('')}</ol>` : '<p class="small muted">Noch hat kein Team ein Feld erobert.</p>'}<p class="small muted">Tippe auf ein Feld, um die Strecke zu sehen. Mitmachen können alle, die in einem Team sind.</p>`}</div></div>`;
  };
  const load = async () => { const r = await sb.rpc('turf_map'); if (!el.isConnected) return leave(); if (r.error) { $('#tfBox', el).innerHTML = `<p class="muted">${esc(missing(r.error))}</p>`; return; } data = r.data || []; draw(); };
  load(); timer = setInterval(load, 90e3);
  const tap = e => { const g = e.target.closest('[data-f]'); if (g) { pick = pick === +g.dataset.f ? null : +g.dataset.f; draw(); return true; } };
  el.onclick = e => { if (tap(e)) return; const b = e.target.closest('[data-ride]'); if (b) { sel.routeId = b.dataset.ride; saveSel(); location.hash = '#/ride'; } };
  el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') if (tap(e)) e.preventDefault(); };
}
