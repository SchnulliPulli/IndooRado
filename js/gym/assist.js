// Gym-Begleiter: Plan-Assistent (Ziel, Tage, Ort, Zeit → fertige Routinen) und Bericht für Trainer/Physio
import { esc, toast } from '../util.js';
import { EX } from './data.js';
import { G, save, ex, uid, fmtKg, durMin, workSets, volume, bests, muscleName } from './core.js';
import { sheet } from './ui.js';
import { profile } from '../state.js';

const GOALS = {
  strength: { n: 'Kraft', ico: '🏋️', dose: '4×4–6', rest: 150, acc: '3×6–8', accRest: 90 },
  muscle: { n: 'Muskelaufbau', ico: '💪', dose: '3×8–12', rest: 90, acc: '3×10–15', accRest: 60 },
  bike: { n: 'Für Radfahrer', ico: '🚴', dose: '3×5–8', rest: 120, acc: '3×10', accRest: 60 },
  fit: { n: 'Fit und gesund', ico: '🌿', dose: '3×10–15', rest: 60, acc: '2×12–15', accRest: 45 },
};
// Slots je Einheitstyp: Hauptmuskel, bevorzugte Bewegung (Figur-Muster) als Rangfolge
const SLOTS = {
  full: [['quads', ['squat', 'goblet', 'legpress', 'frontsquat', 'bwsquat']], ['chest', ['bench', 'dbbench', 'pushup', 'incline']], ['lats', ['pulldown', 'pullup', 'row', 'seatedrow', 'invrow']], ['hams', ['rdl', 'deadlift', 'bridge', 'hipthrust']], ['shoulders', ['ohp', 'dbpress', 'latraise']], ['abs', ['deadbug', 'plank', 'pallof']]],
  full2: [['glutes', ['hipthrust', 'bridge', 'lunge', 'splitsquat']], ['upperback', ['row', 'dbrow', 'seatedrow']], ['chest', ['incline', 'dbbench', 'pushup']], ['quads', ['lunge', 'splitsquat', 'stepup', 'legpress']], ['reardelts', ['facepull', 'rearfly']], ['obliques', ['sideplank', 'pallof', 'twist']]],
  full3: [['hams', ['deadlift', 'rdl', 'goodmorning']], ['shoulders', ['ohp', 'dbpress']], ['lats', ['pullup', 'pulldown']], ['quads', ['frontsquat', 'goblet', 'squat']], ['triceps', ['dip', 'pushdown', 'skull']], ['abs', ['hollow', 'legraise', 'abwheel']]],
  upper: [['chest', ['bench', 'dbbench', 'pushup']], ['lats', ['row', 'pulldown', 'pullup']], ['shoulders', ['ohp', 'dbpress']], ['upperback', ['seatedrow', 'dbrow']], ['biceps', ['curl', 'bbcurl']], ['triceps', ['pushdown', 'skull', 'ohext']]],
  lower: [['quads', ['squat', 'legpress', 'goblet']], ['hams', ['rdl', 'deadlift']], ['glutes', ['hipthrust', 'bridge']], ['quads', ['lunge', 'splitsquat', 'legext']], ['calves', ['calf']], ['abs', ['plank', 'deadbug', 'pallof']]],
  push: [['chest', ['bench', 'dbbench']], ['shoulders', ['ohp', 'dbpress']], ['chest', ['incline', 'fly', 'cablefly']], ['shoulders', ['latraise']], ['triceps', ['pushdown', 'skull', 'dip']], ['abs', ['crunch', 'legraise']]],
  pull: [['lats', ['pullup', 'pulldown']], ['upperback', ['row', 'seatedrow', 'dbrow']], ['reardelts', ['facepull', 'rearfly']], ['biceps', ['curl', 'bbcurl']], ['traps', ['shrug']], ['lowerback', ['backext', 'superman']]],
};
const SPLITS = {
  2: [['Ganzkörper A', 'full'], ['Ganzkörper B', 'full2']],
  3: [['Ganzkörper A', 'full'], ['Ganzkörper B', 'full2'], ['Ganzkörper C', 'full3']],
  4: [['Oberkörper A', 'upper'], ['Unterkörper A', 'lower'], ['Oberkörper B', 'upper'], ['Unterkörper B', 'lower']],
  5: [['Drücken', 'push'], ['Ziehen', 'pull'], ['Beine', 'lower'], ['Oberkörper', 'upper'], ['Ganzkörper', 'full2']],
};
const DAYSETS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5] };
const BIKE_EXTRA = [['adductors', ['sideplank']], ['glutes', ['sideplank', 'lunge']]]; // Copenhagen, Seitstütz, Hüfte

export function buildPlan({ goal, days, place, min, lvl }) {
  const have = place === 'gym' ? null : new Set(['none', 'mat', ...(G.settings.equip || ['db', 'band', 'ball'])]);
  const pool = Object.values(EX);
  const ok = e => e.src === 'lib' && e.m[0] !== 'mobility' && e.m[0] !== 'cardio' && (!have || (e.eq || []).every(q => have.has(q))) && (e.lvl || 1) <= lvl + 1;
  const n = min <= 30 ? 4 : min <= 45 ? 5 : 6, G0 = GOALS[goal], used = new Set(), before = new Set();
  const pick = ([m, pats], first) => {
    const c = pool.filter(e => ok(e) && e.m[0] === m && !used.has(e.id));
    const sc = e => (pats.indexOf(e.pat) >= 0 ? 20 - pats.indexOf(e.pat) * 2 : 0) + (first && e.type === 'w' ? 3 : 0) + (place === 'gym' && e.eq.some(q => ['bb', 'machine', 'cable'].includes(q)) ? 2 : 0) - Math.abs((e.lvl || 1) - lvl) * 2 + (goal === 'bike' && ['splitsquat', 'lunge', 'stepup', 'rdl'].includes(e.pat) ? 3 : 0) - (before.has(e.id) ? 7 : 0);
    const e = c.sort((a, b) => sc(b) - sc(a))[0]; if (e) { used.add(e.id); before.add(e.id); } return e;
  };
  const split = SPLITS[days];
  return split.map(([name, typ], k) => {
    used.clear(); let slots = SLOTS[typ].slice(0, n); if (goal === 'bike') slots = [...slots.slice(0, n - 1), ...BIKE_EXTRA.slice(k % 2, k % 2 + 1)];
    const items = slots.map((sl, i) => { const e = pick(sl, i < 2); if (!e) return null; const main = i < 2 && e.type !== 't';
      return { ex: e.id, dose: e.type === 't' ? (e.dose || '3×30 s') : main ? G0.dose : G0.acc, rest: main ? G0.rest : G0.accRest }; }).filter(Boolean);
    return { id: uid(), name: `${GOALS[goal].ico} ${name}`, days: [DAYSETS[days][k]], items, gen: goal };
  });
}

export function planAssistant(onDone) {
  const st = { goal: 'muscle', days: 3, place: 'gym', min: 45, lvl: G.logs.length > 30 ? 2 : 1 };
  const seg = (k, opts) => `<div class="gchips" data-k="${k}">${opts.map(([v, l]) => `<button class="gchipb${st[k] == v ? ' on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const S = sheet(`<h2>🧭 Plan-Assistent</h2><p class="small muted">Vier Fragen – daraus baut die App passende Routinen mit Wochentagen. Du kannst sie danach frei anpassen.</p>
    <h3>Ziel</h3>${seg('goal', Object.entries(GOALS).map(([k, g]) => [k, `${g.ico} ${g.n}`]))}
    <h3>Tage pro Woche</h3>${seg('days', [[2, '2'], [3, '3'], [4, '4'], [5, '5']])}
    <h3>Wo trainierst du?</h3>${seg('place', [['gym', '🏋️ Studio'], ['home', '🏠 Zuhause']])}
    <h3>Zeit pro Einheit</h3>${seg('min', [[30, '30 min'], [45, '45 min'], [60, '60 min']])}
    <h3>Erfahrung</h3>${seg('lvl', [[1, 'Einsteiger'], [2, 'Fortgeschritten'], [3, 'Erfahren']])}
    <div data-prev></div><div class="row end gstick"><button class="btn pri" data-make>Routinen anlegen</button></div>`);
  const prev = () => { const R = buildPlan(st); S.el.querySelector('[data-prev]').innerHTML = `<h3>Vorschau</h3>${R.map(r => `<div class="gapre"><b>${esc(r.name)}</b> <small>${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][r.days[0]]}</small><small>${r.items.map(i => esc(ex(i.ex).n) + ' ' + esc(i.dose)).join(' · ')}</small></div>`).join('')}${st.place === 'home' ? '<p class="small muted">Zuhause zählt deine Ausrüstung aus den Werkzeugen.</p>' : ''}`; };
  S.el.onclick = e => {
    const b = e.target.closest('[data-v]'); if (b) { const k = b.parentElement.dataset.k; st[k] = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v; b.parentElement.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x === b)); prev(); return; }
    if (e.target.closest('[data-make]')) { const R = buildPlan(st); G.routines.push(...R); save(); S.close(); toast(`✅ ${R.length} Routinen angelegt – unter „Meine Routinen“`, 4000); onDone?.(); }
  };
  prev();
}

/* ---------- Bericht für Trainer/Physio (druckbar, als PDF speicherbar) ---------- */
export function report(days = 42) {
  const since = Date.now() - days * 864e5, logs = G.logs.filter(l => +new Date(l.start) >= since).sort((a, b) => a.start < b.start ? -1 : 1);
  const date = d => new Date(d).toLocaleDateString(document.documentElement.lang, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const exIds = [...new Set(logs.flatMap(l => l.items.map(i => i.ex)))];
  const pain = logs.flatMap(l => l.items.filter(i => i.pain != null).map(i => ({ d: l.start, n: ex(i.ex).n, p: i.pain })));
  const body = (G.body || []).filter(b => +new Date(b.d) >= since);
  const rows = exIds.map(id => { const e = ex(id), h = logs.filter(l => l.items.some(i => i.ex === id)), first = h[0], last = h.at(-1), f = first.items.find(i => i.ex === id), l = last.items.find(i => i.ex === id), top = it => it.sets.filter(s => s.t !== 'w').reduce((a, s) => (+s.kg || 0) > (+a.kg || 0) ? s : a, it.sets[0] || {});
    const fmt = s => e.type === 't' ? `${s.sec || 0} s` : `${+s.kg ? fmtKg(+s.kg) + ' kg × ' : ''}${s.reps || 0}`;
    return `<tr><td>${esc(e.n)}</td><td>${h.length}</td><td>${fmt(top(f))}</td><td>${fmt(top(l))}</td><td>${bests(id).e1rm ? fmtKg(Math.round(bests(id).e1rm)) + ' kg' : '–'}</td></tr>`; }).join('');
  const html = `<!doctype html><html lang="${document.documentElement.lang}"><head><meta charset="utf-8"><title>Trainingsbericht ${esc(profile.name)}</title><style>
    body{font:14px/1.45 system-ui,sans-serif;color:#111;margin:28px;max-width:900px}h1{margin:0 0 4px}h2{margin:26px 0 8px;border-bottom:2px solid #ff6a3d;padding-bottom:4px}
    table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ddd;padding:5px 6px;text-align:left;vertical-align:top}th{background:#f4f4f4}.m{color:#666}.p{font-weight:700}
    .hi{color:#c0392b}.mid{color:#b9770e}.lo{color:#1e8449}@media print{button{display:none}body{margin:10mm}}</style></head><body>
    <button onclick="print()" style="float:right;padding:8px 14px">🖨️ Drucken / als PDF speichern</button>
    <h1>Trainingsbericht</h1><div class="m">${esc(profile.name)} · ${date(since)} – ${date(Date.now())} · ${logs.length} Einheiten · erstellt mit IndooRado</div>
    <h2>Übersicht</h2><table><tr><th>Einheiten</th><th>Arbeitssätze</th><th>Bewegtes Gewicht</th><th>Trainingszeit</th></tr><tr><td>${logs.length}</td><td>${logs.reduce((a, l) => a + workSets(l), 0)}</td><td>${fmtKg(Math.round(logs.reduce((a, l) => a + volume(l), 0)))} kg</td><td>${logs.reduce((a, l) => a + durMin(l), 0)} min</td></tr></table>
    ${pain.length ? `<h2>Schmerzverlauf (0–10)</h2><table><tr><th>Datum</th><th>Übung</th><th>Schmerz</th></tr>${pain.map(p => `<tr><td>${date(p.d)}</td><td>${esc(p.n)}</td><td class="p ${p.p >= 6 ? 'hi' : p.p >= 3 ? 'mid' : 'lo'}">${p.p}</td></tr>`).join('')}</table>` : ''}
    <h2>Fortschritt je Übung</h2>${rows ? `<table><tr><th>Übung</th><th>Einheiten</th><th>Anfang</th><th>Zuletzt</th><th>Geschätztes Maximum</th></tr>${rows}</table>` : '<p class="m">Keine Einheiten im Zeitraum.</p>'}
    ${body.length ? `<h2>Körperwerte</h2><table><tr><th>Datum</th><th>Gewicht</th><th>Körperfett</th><th>Taille</th></tr>${body.map(b => `<tr><td>${date(b.d)}</td><td>${b.kg ?? '–'}</td><td>${b.bf ?? '–'}</td><td>${b.waist ?? '–'}</td></tr>`).join('')}</table>` : ''}
    <h2>Einheiten im Detail</h2>${logs.map(l => `<p><b>${date(l.start)} · ${esc(l.name)}</b> <span class="m">${durMin(l)} min${l.hrAvg ? ` · Puls Ø ${l.hrAvg}` : ''}${l.feel ? ` · Gefühl ${l.feel}/5` : ''}</span><br>${l.items.map(i => `${esc(ex(i.ex).n)}: ${i.sets.filter(s => s.t !== 'w').map(s => ex(i.ex).type === 't' ? `${s.sec || 0} s` : `${+s.kg ? fmtKg(+s.kg) + '×' : ''}${s.reps || 0}`).join(', ')}${i.pain != null ? ` <span class="${i.pain >= 6 ? 'hi' : ''}">(Schmerz ${i.pain})</span>` : ''}${i.note ? ` <i class="m">– ${esc(i.note)}</i>` : ''}`).join('<br>')}${l.note ? `<br><i class="m">Notiz: ${esc(l.note)}</i>` : ''}</p>`).join('')}
    </body></html>`;
  const w = window.open('', '_blank'); if (!w) { toast('Bitte Pop-ups für den Bericht erlauben'); return; }
  w.document.write(html); w.document.close();
}
export { muscleName };
