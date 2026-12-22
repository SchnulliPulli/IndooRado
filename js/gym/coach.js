// Gym-Begleiter als Trainer: Anstrengung (RIR/RPE), Live-Anpassung des Gewichts, Entlastungswochen, Erholung je Muskel
// (inkl. Radfahrten), Körperkarte, Trainingsbelastung (fließt in Fitness/Form der App ein) und Planungs-Tipps Rad + Kraft.
import { G, save, ex, parseDose, stepOf, bests, history, isWork, e1rm, fmtKg, fmtSec, durMin, weekStart, regionSets } from './core.js';
import { REGIONS, regionOf, MUSCLES, EX as EXALL_ } from './data.js';

/* ---------- Anstrengung: RIR (Wiederholungen im Tank) oder RPE ---------- */
export const effMode = () => G.settings.effort ?? (G.settings.rpe ? 'rpe' : '');
export const rirOf = s => s.rir !== undefined && s.rir !== '' && s.rir != null ? +s.rir : s.rpe ? Math.max(0, 10 - +s.rpe) : null;
export const rpeOf = s => { const r = rirOf(s); return r == null ? null : Math.min(10, 10 - r); };
export const RIR_OPTS = [[0, '0 · nichts mehr'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5+']];

// Nach einem erledigten Satz: Gewicht der folgenden offenen Sätze anpassen (Autoregulation, Ziel 1–3 im Tank)
export function autoAdjust(it, j) {
  const e = ex(it.ex), s = it.sets[j]; if (e.type !== 'w' || s.t !== 'n' || !s.done) return '';
  const kg = +s.kg || 0, reps = +s.reps || 0, rir = rirOf(s), d = parseDose(it.dose || e.dose), st = stepOf(e); if (!kg || !reps) return '';
  let nk = kg, why = '';
  if (rir != null && rir >= 4 && reps >= (d.lo || 1)) { nk = kg + st * (rir >= 5 ? 2 : 1); why = `noch ${rir >= 5 ? '5+' : rir} im Tank`; }
  else if (rir == null && d.hi && reps >= d.hi + 3) { nk = kg + st; why = `${reps} statt ${d.hi} Wdh.`; }
  else if (rir != null && rir === 0 && d.lo && reps < d.lo) { nk = Math.max(st, kg - st); why = 'Ziel verfehlt, nichts mehr im Tank'; }
  if (nk === kg) return '';
  let n = 0; for (let k = j + 1; k < it.sets.length; k++) { const x = it.sets[k]; if (!x.done && x.t === 'n' && (+x.kg || 0) === kg) { x.kg = Math.round(nk * 100) / 100; n++; } }
  return n ? `${nk > kg ? '📈' : '📉'} Nächster Satz: ${fmtKg(nk)} kg (${why})` : '';
}

/* ---------- Plateau und Entlastung ---------- */
// Gleiches Gewicht in den letzten 3 Trainings ohne mehr Wiederholungen → Plateau
export function plateau(id) {
  const h = history(id).slice(0, 3); if (h.length < 3 || ex(id).type !== 'w') return false;
  const top = h.map(x => { const w = x.sets.filter(s => s.t !== 'w'); const kg = Math.max(...w.map(s => +s.kg || 0)); return { kg, reps: Math.max(...w.filter(s => (+s.kg || 0) === kg).map(s => +s.reps || 0)) }; });
  return top[0].kg > 0 && top.every(t => t.kg === top[0].kg) && top[0].reps <= top[2].reps;
}
export const inDeload = () => !!G.deload && Date.now() < +new Date(G.deload.end);
// Empfehlung: nach 6 Trainingswochen am Stück oder wenn die letzten 10 Tage fast alles bis zum Anschlag ging
export function deloadAdvice() {
  if (inDeload()) return { on: true, left: Math.ceil((+new Date(G.deload.end) - Date.now()) / 864e5) };
  const last = G.deload ? +new Date(G.deload.end) : 0;
  let weeks = 0, w = weekStart(); const has = s => G.logs.some(l => { const d = +new Date(l.start); return d >= +s && d < +s + 7 * 864e5 && d > last; });
  if (!has(w)) w = new Date(+w - 7 * 864e5);
  while (has(w)) { weeks++; w = new Date(+w - 7 * 864e5); }
  const rirs = []; for (const l of G.logs) if (Date.now() - new Date(l.start) < 10 * 864e5) for (const it of l.items) for (const s of it.sets) if (isWork(s) && s.t === 'n') { const r = rirOf(s); if (r != null) rirs.push(r); }
  const hard = rirs.length >= 12 && rirs.reduce((a, b) => a + b, 0) / rirs.length <= 1;
  if (weeks >= 6) return { due: true, why: `${weeks} Wochen am Stück trainiert` };
  if (hard) return { due: true, why: 'Die letzten Sätze gingen fast alle bis zum Anschlag' };
  return { due: false, weeks };
}
export function startDeload(days = 7) { G.deload = { start: new Date().toISOString(), end: new Date(Date.now() + days * 864e5).toISOString() }; save(true); }
export function stopDeload() { G.deload = null; save(true); }
// Training für die Entlastungswoche umbauen: ein Drittel weniger Sätze, 10 % leichter
export function applyDeload(w) {
  for (const it of w.items) {
    const e = ex(it.ex), keep = Math.max(1, Math.round(it.sets.length * .6)); it.sets = it.sets.slice(0, keep);
    if (e.type === 'w') for (const s of it.sets) if (+s.kg) { const st = stepOf(e); s.kg = Math.max(st, Math.round(+s.kg * .9 / st) * st); }
    it.hint = '🌿 Entlastungswoche: weniger Sätze, etwa 10 % leichter, 3 Wiederholungen im Tank';
  }
  w.deload = true; return w;
}

/* ---------- Live-Bestwert im Training ---------- */
// Prüft einen gerade erledigten Satz gegen alle früheren Trainings und die Sätze dieses Trainings
export function livePr(A, i, j) {
  const it = A.items[i], s = it.sets[j], e = ex(it.ex); if (!s.done || s.t === 'w' || !history(it.ex).length) return null;
  const old = bests(it.ex); const cur = it.prSeen || (it.prSeen = {});
  const kg = +s.kg || 0, reps = +s.reps || 0, sec = +s.sec || 0, est = e1rm(kg, reps);
  let r = null;
  if (e.type === 'w' && kg > Math.max(old.kg, cur.kg || 0)) r = { k: 'kg', txt: `${fmtKg(kg)} kg`, sub: `Bisher ${fmtKg(old.kg)} kg` };
  else if (e.type === 'w' && est > Math.max(old.e1rm, cur.e1rm || 0) + .01) r = { k: 'e1rm', txt: `1RM ≈ ${fmtKg(Math.round(est * 2) / 2)} kg`, sub: `${fmtKg(kg)} kg × ${reps}` };
  else if (e.type === 'r' && reps > Math.max(old.reps, cur.reps || 0)) r = { k: 'reps', txt: `${reps} Wiederholungen`, sub: `Bisher ${old.reps}` };
  else if (e.type === 't' && sec > Math.max(old.sec, cur.sec || 0)) r = { k: 'sec', txt: fmtSec(sec), sub: `Bisher ${fmtSec(old.sec)}` };
  cur.kg = Math.max(cur.kg || 0, kg); cur.e1rm = Math.max(cur.e1rm || 0, est); cur.reps = Math.max(cur.reps || 0, reps); cur.sec = Math.max(cur.sec || 0, sec);
  return r && { ...r, name: e.n };
}

/* ---------- Erholung je Muskel (Krafttraining + Radfahrten) ---------- */
const BIG = new Set(['quads', 'hams', 'glutes', 'chest', 'lats', 'lowerback', 'upperback']);
const RIDE_W = { quads: 1 / 12, glutes: 1 / 14, hams: 1 / 20, calves: 1 / 20, hipflex: 1 / 30 };
export const MAP_MUSCLES = ['chest', 'shoulders', 'biceps', 'forearms', 'abs', 'obliques', 'quads', 'adductors', 'hipflex', 'calves', 'traps', 'reardelts', 'upperback', 'lats', 'triceps', 'lowerback', 'glutes', 'hams'];
export function fatigue(rides = [], now = Date.now()) {
  const F = Object.fromEntries(Object.keys(MUSCLES).map(m => [m, 0])), lim = now - 5 * 864e5;
  for (const l of G.logs) { const t = +new Date(l.start); if (t < lim) continue; const h = (now - t) / 36e5;
    for (const it of l.items) { const e = ex(it.ex);
      for (const s of it.sets) { if (!isWork(s)) continue; const r = rirOf(s), k = r == null ? 1 : r <= 1 ? 1.2 : r >= 4 ? .7 : 1;
        for (const m of e.m || []) F[m] = (F[m] || 0) + k * Math.exp(-h / (BIG.has(m) ? 30 : 20));
        for (const m of e.s || []) F[m] = (F[m] || 0) + .5 * k * Math.exp(-h / (BIG.has(m) ? 30 : 20)); } } }
  for (const r of rides) { const t = +new Date(r.date); if (t < lim || !r.sum?.tss) continue; const h = (now - t) / 36e5 - (r.sum.dur || 0) / 3600;
    for (const [m, w] of Object.entries(RIDE_W)) F[m] += r.sum.tss * w * Math.exp(-Math.max(0, h) / 24); }
  return F;
}
export const recovery = F => Object.fromEntries(Object.entries(F).map(([m, f]) => [m, Math.round(100 * Math.exp(-f / 6))]));
export const legRec = R => Math.min(R.quads, R.glutes, R.hams);

/* ---------- Körperkarte (vorne / hinten) ---------- */
// Einfache Flächen je Muskel; Farbe je nach Modus (Erholung in % oder Sätze in 7 Tagen)
const SHAPES = {
  front: {
    shoulders: ['M24 44q-9 1-10 12l8 2q2-8 8-9z', 'M76 44q9 1 10 12l-8 2q-2-8-8-9z'], chest: ['M31 46q9-3 18 1v14q-9 3-18-1q-3-7 0-14z', 'M69 46q-9-3-18 1v14q9 3 18-1q3-7 0-14z'],
    biceps: ['M15 59l7 2-2 17-7-2z', 'M85 59l-7 2 2 17 7-2z'], forearms: ['M12 79l7 2-3 20-6-2z', 'M88 79l-7 2 3 20 6-2z'],
    abs: ['M43 64h14v30q-7 3-14 0z'], obliques: ['M33 64l9 1v28l-8-4q-3-12-1-25z', 'M67 64l-9 1v28l8-4q3-12 1-25z'],
    hipflex: ['M36 95l8 4-3 8-7-4z', 'M64 95l-8 4 3 8 7-4z'], adductors: ['M44 104l5 3-1 26-5-2z', 'M56 104l-5 3 1 26 5-2z'],
    quads: ['M33 104l9 4-1 40-9-2q-4-20 1-42z', 'M67 104l-9 4 1 40 9-2q4-20-1-42z'], calves: ['M33 152l7 1-1 30-5-1z', 'M67 152l-7 1 1 30 5-1z'],
  },
  back: {
    traps: ['M40 36l10 4 10-4 6 10-16 6-16-6z'], reardelts: ['M24 44q-9 1-10 12l8 2q2-8 8-9z', 'M76 44q9 1 10 12l-8 2q-2-8-8-9z'],
    upperback: ['M33 50l15 4v12l-15-2z', 'M67 50l-15 4v12l15-2z'], triceps: ['M15 59l7 2-2 17-7-2z', 'M85 59l-7 2 2 17 7-2z'],
    forearms: ['M12 79l7 2-3 20-6-2z', 'M88 79l-7 2 3 20 6-2z'], lats: ['M32 66l15 2v14l-12 6q-5-10-3-22z', 'M68 66l-15 2v14l12 6q5-10 3-22z'],
    lowerback: ['M42 84h16v12h-16z'], glutes: ['M34 98q8-3 15 2v14q-9 3-16-2q-2-8 1-14z', 'M66 98q-8-3-15 2v14q9 3 16-2q2-8-1-14z'],
    hams: ['M33 118l9 2-1 30-8-1q-3-15 0-31z', 'M67 118l-9 2 1 30 8-1q3-15 0-31z'], calves: ['M33 152l8 1-1 26-6 1q-3-14-1-28z', 'M67 152l-8 1 1 26 6 1q3-14 1-28z'],
  },
};
const SIL = 'M50 8a9 10 0 1 1 0 20a9 10 0 1 1 0-20zM38 32h24l18 9q8 3 9 14l3 46-8 2-6-40-4 0 1 34-4 4 1 46-3 38h-8l-2-40-4-24-4 24-2 40h-8l-3-38 1-46-4-4 1-34-4 0-6 40-8-2 3-46q1-11 9-14z';
export function colRec(v) { return v == null ? 'var(--panel3)' : v < 50 ? '#ef4458' : v < 80 ? '#f5c542' : '#4fd18b'; }
export function colVol(v) { return !v ? 'var(--panel3)' : v < 5 ? 'rgba(255,106,61,.45)' : v < 10 ? '#f5c542' : v <= 20 ? '#4fd18b' : '#ef4458'; }
export function bodyMap(vals, mode = 'rec') {
  const fig = (side, lbl) => `<figure><svg viewBox="0 0 100 196" class="gbm" aria-label="${lbl}"><path class="sil" d="${SIL}"/>${Object.entries(SHAPES[side]).map(([m, ps]) => {
    const v = vals[m], c = mode === 'rec' ? colRec(v) : colVol(v), t = `${MUSCLES[m]}: ${mode === 'rec' ? (v ?? 100) + ' % erholt' : (Math.round((v || 0) * 2) / 2) + ' Sätze'}`;
    return ps.map(d => `<path d="${d}" fill="${c}" data-m="${m}"><title>${t}</title></path>`).join(''); }).join('')}</svg><figcaption>${lbl}</figcaption></figure>`;
  return `<div class="gbody">${fig('front', 'vorne')}${fig('back', 'hinten')}</div>`;
}
// Sätze je Muskel (7 Tage): Hauptmuskel voll, Nebenmuskel halb
export function muscleSets(days = 7) {
  const since = Date.now() - days * 864e5, out = {};
  for (const l of G.logs) if (+new Date(l.start) >= since) for (const it of l.items) { const e = ex(it.ex), n = it.sets.filter(isWork).length; if (!n) continue;
    for (const m of e.m || []) out[m] = (out[m] || 0) + n; for (const m of e.s || []) out[m] = (out[m] || 0) + n / 2; }
  for (const [a, b] of [['shoulders', 'rotator'], ['upperback', 'scapula']]) if (out[b]) out[a] = (out[a] || 0) + out[b] / 2;
  return out;
}

/* ---------- Trainingsbelastung (wie TSS, über Dauer × gefühlte Anstrengung) ---------- */
const FEEL_RPE = { 1: 9, 2: 8, 3: 7, 4: 6.5, 5: 6.5 };
export function sessionRpe(l) {
  const r = []; for (const it of l.items) for (const s of it.sets) if (isWork(s)) { const v = rpeOf(s); if (v != null) r.push(v); }
  if (r.length >= 3) return Math.round(r.reduce((a, b) => a + b, 0) / r.length * 10) / 10;
  return l.srpe || FEEL_RPE[l.feel] || 7;
}
export function gymTss(l) {
  let min = durMin(l); const sets = l.items.reduce((a, it) => a + it.sets.filter(isWork).length, 0);
  if (!min || min > 180) min = Math.min(120, Math.max(10, sets * 2.5));
  const rpe = sessionRpe(l); return Math.round(min / 60 * (rpe / 10) ** 2 * 75);
}
// Tageswerte für Fitness/Form der App
export function dailyLoads(logs = G.logs) {
  const m = new Map(); for (const l of logs) { const k = new Date(l.start).toISOString().slice(0, 10); m.set(k, (m.get(k) || 0) + gymTss(l)); } return m;
}

/* ---------- Planung Rad + Kraft ---------- */
const legShare = items => { let leg = 0, all = 0; for (const [id] of items) { const e = ex(id); if (!e.m?.length) continue; all++; if (e.m.some(m => regionOf(m) === 'legs')) leg++; } return all ? leg / all : 0; };
export function isLegDay(items) { return legShare(items) >= .4; }
// rides: Fahrten (neueste zuerst), bike: nächste Rad-Einheit aus dem Trainingsplan { name, hard }, next: nächste Gym-Einheit { name, items }
export function planTip({ rides = [], bike = null, next = null, R }) {
  const now = Date.now(), dayAgo = rides.filter(r => now - new Date(r.date) < 864e5), ride24 = dayAgo.reduce((a, r) => a + (r.sum?.tss || 0), 0);
  const legs = legRec(R), legDay = next && isLegDay(next.items), tips = [];
  if (legDay && bike?.hard) tips.push(['warn', `Als Nächstes auf dem Rad: „${bike.name}“ (hart). Schwere Beine heute vermeiden – oder Krafttraining am selben Tag direkt nach der Radeinheit.`]);
  if (legDay && legs < 60) tips.push(['warn', `Beine erst zu ${legs} % erholt. Heute lieber Oberkörper und Rumpf, Beine in 1–2 Tagen.`]);
  if (ride24 >= 80) tips.push(['info', `Harte Fahrt in den letzten 24 h (${Math.round(ride24)} TSS): Kraft heute kurz halten, Fokus Oberkörper oder Beweglichkeit.`]);
  if (!tips.length && bike?.hard) tips.push(['ok', `„${bike.name}“ steht als Nächstes an: Beintraining danach am selben Tag oder mit 48 h Abstand davor.`]);
  if (!tips.length) tips.push(['ok', legs >= 85 ? 'Beine gut erholt – perfekt für Kniebeugen, Kreuzheben und Co.' : 'Gute Basis: harte Rad- und Beineinheiten möglichst auf denselben Tag legen, leichte Tage wirklich leicht halten.']);
  return { legs, ride24: Math.round(ride24), tips };
}
export const regionLabel = k => REGIONS.find(r => r[0] === k)?.[1] || k;
export { regionSets };

/* ---------- Automatisches Aufwärmen (5 min) passend zu den Muskeln des Tages ---------- */
const WARM = {
  legs: [['hipcircle', 10], ['ankle', 8], ['bwsquat', 10], ['hip9090', 6]],
  upper: [['armcircle', 10], ['openbook', 6], ['snowangel', 8], ['catcow', 8]],
  core: [['catcow', 8], ['birddog', 6]],
};
export function warmupItems(items) {
  const reg = new Set(); for (const it of items) for (const m of ex(it.ex).m || []) reg.add(regionOf(m));
  if (!reg.size || [...reg].every(r => r === 'mobility' || r === 'cardio')) return [];
  const pick = [['jack', 0, 30]]; // 30 s Hampelmann zum Warmwerden
  if (reg.has('legs')) pick.push(...WARM.legs.slice(0, reg.has('chest') || reg.has('back') || reg.has('shoulders') ? 2 : 4));
  if (reg.has('chest') || reg.has('back') || reg.has('shoulders') || reg.has('arms')) pick.push(...WARM.upper.slice(0, reg.has('legs') ? 2 : 4));
  if (pick.length < 4) pick.push(...WARM.core);
  const seen = new Set();
  return pick.filter(([id]) => EX_OK(id) && !seen.has(id) && seen.add(id)).slice(0, 5).map(([id, reps, sec]) => {
    const e = ex(id), t = e.type === 't' || sec;
    return { ex: id, dose: t ? `1×${sec || 30} s` : `1×${reps}`, rest: 0, warm: true, note: '', hint: '', ss: null, pain: null, tempo: '',
      sets: [{ t: 'w', kg: '', reps: t ? '' : reps, sec: t ? (sec || 30) : '', done: false }] };
  });
}
const EX_OK = id => ex(id).n !== 'Unbekannte Übung';
export function addWarmup(w) {
  if (G.settings.autoWarm === false || w.warmAdded || w.items.length < 2 || w.items.every(it => ex(it.ex).src === 'reha')) return w;
  const add = warmupItems(w.items); if (add.length) { w.items.unshift(...add); w.warmAdded = true; } return w;
}

/* ---------- Übung tauschen: passende Alternativen ---------- */
export function alternatives(id, equipOk = () => true, n = 6) {
  const e = ex(id), m0 = e.m?.[0]; if (!m0) return [];
  const sc = x => (x.m?.[0] === m0 ? 10 : x.m?.includes(m0) ? 6 : 0) + (x.s || []).filter(m => e.s?.includes(m)).length + (x.type === e.type ? 2 : 0) - Math.abs((x.lvl || 1) - (e.lvl || 1)) + (x.pat === e.pat ? 1 : 0);
  return Object.values(EXALL()).filter(x => x.id !== id && x.src !== 'reha' && (x.m?.[0] === m0 || x.m?.includes(m0)) && equipOk(x)).sort((a, b) => sc(b) - sc(a)).slice(0, n);
}
const EXALL = () => EXALL_;

/* ---------- Pulsgurt im Krafttraining ---------- */
// Kalorien aus dem Puls (Keytel et al. 2005), Minuten × kcal/min
export function hrKcal(hrAvg, min, p) {
  if (!hrAvg || !min) return 0; const age = p.age || 40, kg = p.kg || 75;
  const perMin = p.sex === 'f' ? (-20.4022 + .4472 * hrAvg - .1263 * kg + .074 * age) / 4.184 : (-55.0969 + .6309 * hrAvg + .1988 * kg + .2017 * age) / 4.184;
  return Math.max(0, Math.round(perMin * min));
}
