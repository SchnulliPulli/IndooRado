// Gym-Begleiter: Datenhaltung und Berechnungen (Rekorde, geschätztes Maximalgewicht, Steigerung, Hantelscheiben, Aufwärmen).
// Alles liegt lokal im Schlüssel „gym“ (wandert mit Datei-Sicherung und Cloud-Abgleich mit); das laufende Training
// zusätzlich in „gymActive“, damit es ein Neuladen oder Absturz übersteht.
import { kv } from '../db.js';
import { EX, MUSCLES, REGIONS, regionOf } from './data.js';
import { program, sessionAt } from './programs.js';

const DEF = () => ({ v: 1, routines: [], logs: [], body: [], custom: [], favs: [], prog: null, settings: { rest: 90, sound: true, vib: true, wake: true, rpe: false, restNotif: false, loadPmc: true, bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25], equip: null, side: 'r', autoRest: true, prevFill: true } });
export let G = DEF();
let loaded = false;
export async function load() {
  if (loaded) return G;
  const d = await kv.get('gym', null); G = { ...DEF(), ...(d || {}) }; G.settings = { ...DEF().settings, ...(d?.settings || {}) };
  for (const c of G.custom) EX[c.id] = { ...c, src: 'custom' };
  loaded = true; return G;
}
let saveT = 0;
export function save(now = false) { clearTimeout(saveT); const run = () => kv.set('gym', G); if (now) return run(); saveT = setTimeout(run, 250); }
export const getActive = () => kv.get('gymActive', null);
export const setActive = a => a ? kv.set('gymActive', a) : kv.del ? kv.del('gymActive') : kv.set('gymActive', null);
// Gelöschte Einträge merken, damit der Abgleich sie auf anderen Geräten nicht zurückholt (l: Training, r: Routine, b: Körperwert, c: eigene Übung)
export const forget = key => { G.gone = [...new Set([...(G.gone || []), key])].slice(-2000); };
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const ex = id => EX[id] || { id, n: 'Unbekannte Übung', m: [], s: [], eq: [], type: 'w', how: [] };
export const muscleName = m => MUSCLES[m] || m;
export const dayKey = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const fmtKg = v => v == null || v === '' ? '–' : (Math.round(v * 100) / 100).toString().replace('.', ',');
export const fmtSec = s => s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : `${Math.round(s)} s`;

// „3×8–12“, „3 × 12–15“, „5×5“, „3×30–60 s“, „6×10 s“
export function parseDose(str = '') {
  const m = String(str).replace(/\s/g, '').match(/^(\d+)[×x](\d+)(?:[–-](\d+))?(s|min)?/);
  if (!m) return { sets: 3, lo: 10, hi: 12, sec: 0 };
  const sets = +m[1], lo = +m[2], hi = +(m[3] || m[2]), mul = m[4] === 'min' ? 60 : 1;
  // „@75%“: Gewicht in Prozent vom Trainingsmaximum, „5+“: letzter Satz so viele wie möglich
  const pm = String(str).match(/@\s*(\d+(?:[.,]\d+)?)\s*%/), pct = pm ? +pm[1].replace(',', '.') / 100 : 0, plus = /^\d+[×x]\d+(?:[–-]\d+)?\+/.test(String(str).replace(/\s/g, ''));
  return m[4] ? { sets, lo: 0, hi: 0, sec: lo * mul, secHi: hi * mul } : { sets, lo, hi, sec: 0, pct, plus };
}
export const e1rm = (kg, reps) => !kg || !reps ? 0 : reps === 1 ? kg : kg * (1 + Math.min(reps, 15) / 30); // Epley
export const isWork = s => s.done && s.t !== 'w';
// Trainingsmaximum für Prozent-Programme: 90 % des besten geschätzten 1RM (oder eigener Wert)
export const trainingMax = id => G.tm?.[id] || Math.round((bests(id).e1rm || 0) * .9 * 2) / 2;
// Gewichtssprung je nach Gerät
export const stepOf = e => e.eq?.includes('bb') ? 2.5 : e.eq?.includes('machine') || e.eq?.includes('cable') ? 2.5 : e.eq?.includes('kb') ? 4 : 1;
const round = (v, step) => Math.round(v / step) * step;

// Verlauf einer Übung: [{ date, sets, log }]
export function history(id) {
  const out = [];
  for (const l of G.logs) for (const it of l.items) if (it.ex === id) { const sets = it.sets.filter(s => s.done); if (sets.length) out.push({ date: l.start, sets, log: l, it }); }
  return out.sort((a, b) => a.date < b.date ? 1 : -1);
}
export const lastOf = id => history(id)[0] || null;
// Bestwerte
export function bests(id, logs = G.logs) {
  const b = { kg: 0, e1rm: 0, reps: 0, vol: 0, sec: 0, sessVol: 0 };
  for (const l of logs) for (const it of l.items) if (it.ex === id) {
    let sv = 0;
    for (const s of it.sets) if (isWork(s)) {
      const kg = +s.kg || 0, r = +s.reps || 0; sv += kg * r;
      b.kg = Math.max(b.kg, kg); b.e1rm = Math.max(b.e1rm, e1rm(kg, r)); b.reps = Math.max(b.reps, r); b.vol = Math.max(b.vol, kg * r); b.sec = Math.max(b.sec, +s.sec || 0);
    }
    b.sessVol = Math.max(b.sessVol, sv);
  }
  return b;
}
// Neue Rekorde eines Trainings gegenüber allen früheren
export function prsOf(log) {
  const before = G.logs.filter(l => l.id !== log.id && l.start < log.start), out = [];
  for (const it of log.items) {
    const e = ex(it.ex), old = bests(it.ex, before), now = bests(it.ex, [log]); if (!history(it.ex).some(h => h.log.start < log.start)) continue; // erstes Mal: noch kein Rekord
    if (e.type === 'w' && now.kg > old.kg) out.push({ ex: it.ex, k: 'kg', v: now.kg, txt: `${e.n}: ${fmtKg(now.kg)} kg` });
    else if (e.type === 'w' && now.e1rm > old.e1rm + .01) out.push({ ex: it.ex, k: 'e1rm', v: now.e1rm, txt: `${e.n}: 1RM ≈ ${fmtKg(Math.round(now.e1rm * 2) / 2)} kg` });
    if (e.type === 'r' && now.reps > old.reps) out.push({ ex: it.ex, k: 'reps', v: now.reps, txt: `${e.n}: ${now.reps} Wdh.` });
    if (e.type === 't' && now.sec > old.sec) out.push({ ex: it.ex, k: 'sec', v: now.sec, txt: `${e.n}: ${fmtSec(now.sec)}` });
  }
  return out;
}
// Vorschlag für die nächsten Sätze (doppelte Progression: erst Wiederholungen, dann Gewicht)
export function suggest(id, dose) {
  const e = ex(id), d = parseDose(dose || e.dose), last = lastOf(id);
  const base = { kg: '', reps: d.hi || d.lo || '', sec: d.sec || '', why: '' };
  if (!last) return base;
  const work = last.sets.filter(s => s.t !== 'w');
  if (e.type === 't') { const best = Math.max(...work.map(s => +s.sec || 0)); return { ...base, sec: best ? Math.max(d.sec || 0, best) : d.sec, why: best >= (d.secHi || d.sec) ? 'Zeit geschafft – nächstes Mal 5 s länger' : '' }; }
  const kg = Math.max(...work.map(s => +s.kg || 0)), top = work.filter(s => (+s.kg || 0) === kg);
  const allHi = d.hi && top.length >= d.sets && top.every(s => (+s.reps || 0) >= d.hi);
  if (e.type === 'r') { const r = Math.max(...work.map(s => +s.reps || 0)); return { ...base, kg: kg || '', reps: allHi ? r + 1 : (d.lo ? Math.max(d.lo, r) : r), why: allHi ? 'Alle Sätze geschafft – eine Wiederholung mehr' : '' }; }
  // Wiederholungen im Tank (RIR, aus RPE umgerechnet) der Top-Sätze
  const rirs = top.map(s => s.rir !== undefined && s.rir !== '' && s.rir != null ? +s.rir : s.rpe ? 10 - +s.rpe : null).filter(v => v != null), rirAvg = rirs.length ? rirs.reduce((a, b) => a + b, 0) / rirs.length : null;
  if (allHi && kg && rirAvg != null && rirAvg >= 3) { const st = Math.min(stepOf(e) * 2, Math.max(stepOf(e), Math.round(kg * .1 / stepOf(e)) * stepOf(e))); return { ...base, kg: round(kg + st, stepOf(e) < 2 ? 1 : 1.25), reps: d.lo, why: `Alle Sätze locker geschafft (≈${Math.round(rirAvg)} im Tank) – +${fmtKg(st)} kg` }; }
  if (allHi && kg) return { ...base, kg: round(kg + stepOf(e), stepOf(e) < 2 ? 1 : 1.25), reps: d.lo, why: `Alle Sätze geschafft – +${fmtKg(stepOf(e))} kg` };
  // Ziel deutlich verfehlt und nichts mehr im Tank: etwas leichter, sauber neu aufbauen
  if (kg && d.lo && rirAvg != null && rirAvg <= .5 && top.every(s => (+s.reps || 0) < d.lo)) { const nk = Math.max(stepOf(e), round(kg * .92, stepOf(e))); return { ...base, kg: nk, reps: d.lo, why: `Letztes Mal zu schwer – ${fmtKg(nk)} kg und sauber wieder steigern` }; }
  // Plateau: dreimal dasselbe Gewicht ohne mehr Wiederholungen
  const h3 = history(id).slice(0, 3).map(x => { const w = x.sets.filter(s => s.t !== 'w'), k = Math.max(...w.map(s => +s.kg || 0)); return { k, r: Math.max(...w.filter(s => (+s.kg || 0) === k).map(s => +s.reps || 0)) }; });
  if (kg && h3.length === 3 && h3.every(x => x.k === kg) && h3[0].r <= h3[2].r) { const nk = Math.max(stepOf(e), round(kg * .9, stepOf(e))); return { ...base, kg: nk, reps: d.hi || d.lo, why: `Plateau bei ${fmtKg(kg)} kg – mit ${fmtKg(nk)} kg und mehr Wiederholungen neu Anlauf nehmen` }; }
  return { ...base, kg: kg || '', reps: d.lo ? Math.min(d.hi, Math.max(d.lo, (Math.min(...top.map(s => +s.reps || 0)) || d.lo) + 1)) : '', why: kg ? 'Gleiches Gewicht, eine Wiederholung mehr' : '' };
}
// Hantelscheiben pro Seite
export function plates(total, bar = G.settings.bar, avail = G.settings.plates) {
  let side = (total - bar) / 2; const out = []; if (side <= 0) return { out, rest: 0 };
  for (const p of [...avail].sort((a, b) => b - a)) while (side >= p - 1e-6) { out.push(p); side -= p; }
  return { out, rest: Math.round(side * 2 * 100) / 100 };
}
// Aufwärmsätze zum Arbeitsgewicht
export function warmup(work, e) {
  const bar = e?.eq?.includes('bb') ? G.settings.bar : 0, st = stepOf(e || {}), out = [];
  if (!work || work <= bar + st) return out;
  if (bar) out.push({ kg: bar, reps: 10 });
  for (const [p, r] of [[.4, 8], [.6, 5], [.8, 3], [.9, 1]]) { const kg = Math.max(bar, round(work * p, st)); if (kg < work && !out.some(o => o.kg === kg)) out.push({ kg, reps: r }); }
  return out;
}
// Aus einer Vorlage (Routine oder Plan-Einheit) ein Training bauen
export function buildWorkout({ name, items, rid = null, pid = null, pidx = null }) {
  return {
    id: uid(), name, rid, pid, pidx, start: new Date().toISOString(), note: '',
    items: items.map(([id, dose, rest, extra]) => {
      const e = ex(id), d = parseDose(dose || e.dose), sg = suggest(id, dose), n = d.sets || 3;
      if (d.pct && e.type === 'w') { const tm = trainingMax(id), st = stepOf(e); sg.kg = tm ? Math.max(st, round(tm * d.pct, st)) : ''; sg.reps = d.lo; sg.why = tm ? `${Math.round(d.pct * 100)} % vom Trainingsmaximum (${fmtKg(tm)} kg)${d.plus ? ' · letzter Satz: so viele wie möglich' : ''}` : 'Prozent-Plan: erst einen schweren Satz (3–5 Wdh.) eintragen, dann rechnet die App die Gewichte aus'; }
      const sets = Array.from({ length: n }, () => ({ t: 'n', kg: e.type === 'w' ? sg.kg : '', reps: e.type === 't' ? '' : sg.reps, sec: e.type === 't' ? (sg.sec || d.sec || 30) : '', done: false }));
      if (d.plus && sets.length) sets.at(-1).t = 'a';
      return { ex: id, dose: dose || e.dose || '', rest: rest ?? e.rest ?? G.settings.rest, sets, note: '', hint: sg.why, ss: extra?.ss || null, pain: extra?.pain ?? null, tempo: extra?.tempo || '' };
    }),
  };
}
// Nächste Einheit des aktiven Plans
export function nextProgramSession() {
  if (!G.prog) return null; const p = program(G.prog.id); if (!p) return null;
  const at = sessionAt(p, G.prog.idx || 0); return at ? { p, ...at, idx: G.prog.idx || 0 } : { p, done: true };
}
// Statistik
export const workSets = l => l.items.reduce((a, it) => a + it.sets.filter(isWork).length, 0);
export const volume = l => l.items.reduce((a, it) => a + it.sets.filter(isWork).reduce((b, s) => b + (+s.kg || 0) * (+s.reps || 0), 0), 0);
export const durMin = l => l.end ? Math.round((new Date(l.end) - new Date(l.start)) / 60000) : 0;
// Sätze je Körperregion (Hauptmuskel zählt voll, Nebenmuskeln halb) in den letzten n Tagen
export function regionSets(days = 7, logs = G.logs) {
  const since = Date.now() - days * 864e5, out = Object.fromEntries(REGIONS.map(r => [r[0], 0]));
  for (const l of logs) if (new Date(l.start) >= since) for (const it of l.items) {
    const e = ex(it.ex), n = it.sets.filter(isWork).length; if (!n) continue;
    const got = new Set(); for (const m of e.m) { const r = regionOf(m); if (!got.has(r)) { out[r] += n; got.add(r); } }
    for (const m of e.s || []) { const r = regionOf(m); if (!got.has(r)) { out[r] += n / 2; got.add(r); } }
  }
  return out;
}
// Woche beginnt am Montag
export const weekStart = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
export function weekStreak() {
  let n = 0, w = weekStart(); const has = s => G.logs.some(l => { const d = new Date(l.start); return d >= s && d < new Date(s.getTime() + 7 * 864e5); });
  if (!has(w)) w = new Date(w.getTime() - 7 * 864e5); // laufende Woche zählt noch nicht dagegen
  while (has(w)) { n++; w = new Date(w.getTime() - 7 * 864e5); }
  return n;
}
// Ton und Vibration
let ac = null;
export function beep(f = 880, ms = 140, vol = .25) {
  if (!G.settings.sound) return;
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.type = 'sine'; g.gain.value = vol; o.connect(g); g.connect(ac.destination); const t = ac.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + ms / 1000); o.start(t); o.stop(t + ms / 1000 + .02); } catch (e) { }
}
export const vib = p => { if (G.settings.vib) try { navigator.vibrate?.(p); } catch (e) { } };
// Export als CSV (eine Zeile pro Satz)
export function csv() {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, rows = [['Datum', 'Training', 'Übung', 'Satz', 'Art', 'kg', 'Wdh', 'Sekunden', 'RPE', 'Schmerz', 'Notiz'].map(q).join(';')];
  for (const l of [...G.logs].sort((a, b) => a.start < b.start ? -1 : 1)) for (const it of l.items) it.sets.forEach((s, i) => { if (s.done) rows.push([l.start.slice(0, 16).replace('T', ' '), l.name, ex(it.ex).n, i + 1, { w: 'Aufwärmen', d: 'Drop', f: 'Bis Versagen', n: 'Normal', m: 'Myo-Reps', r: 'Rest-Pause', c: 'Cluster', a: 'AMRAP' }[s.t] || 'Normal', s.kg, s.reps, s.sec, s.rpe, it.pain, it.note].map(q).join(';')); });
  return '﻿' + rows.join('\n');
}
