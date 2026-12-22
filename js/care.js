// Rad-Werkstatt: Verschleiß am virtuellen Rad (kleiner Einfluss aufs Tempo) und Pflege-Erinnerungen für das echte Rad
import { profile, progress, saveProfile, saveProgress } from './state.js';
import { clamp } from './util.js';

export const WEAR = { // Haltbarkeit in km, Werkzeug, Wirkung bei voller Abnutzung
  chain: { i: '⛓️', n: 'Kette', max: 300, act: 'Putzen und ölen', done: 'Kette läuft wieder leise', crr: .10 },
  tires: { i: '🛞', n: 'Reifen', max: 1200, act: 'Neue Reifen aufziehen', done: 'Frische Reifen montiert', crr: .10 },
  brakes: { i: '🛑', n: 'Bremsen', max: 800, act: 'Beläge wechseln', done: 'Bremsen greifen wieder', crr: .04 },
};
export const wearOf = k => clamp((progress.wear?.[k] || 0) / WEAR[k].max, 0, 1);
export function addWear(km, bad = false, asc = 0) { // Regen, Schnee und Schotter setzen der Kette zu, Abfahrten den Bremsen
  const w = progress.wear ||= {}; w.chain = (w.chain || 0) + km * (bad ? 1.8 : 1); w.tires = (w.tires || 0) + km; w.brakes = (w.brakes || 0) + km * .5 + asc / 25;
}
// Rollwiderstand steigt erst ab halber Abnutzung, höchstens um knapp ein Viertel
export const wearCrr = () => profile.wearOn === false ? 1 : 1 + Object.keys(WEAR).reduce((a, k) => a + Math.max(0, wearOf(k) - .5) * 2 * WEAR[k].crr, 0);
export function service(k) { const had = wearOf(k); (progress.wear ||= {})[k] = 0; const xp = had >= .5 ? 15 : 0; progress.xp += xp; saveProgress(); return xp; }

/* ---------- Echtes Rad: Kilometer seit der letzten Pflege aus allen Fahrten (auch importierten) ---------- */
export const REAL = {
  clean: { i: '🧴', n: 'Kette reinigen und ölen', km: 250 }, chain: { i: '📏', n: 'Kette auf Verschleiß messen', km: 1500 }, tires: { i: '🛞', n: 'Reifen prüfen und aufpumpen', km: 500 },
  brakes: { i: '🛑', n: 'Bremsbeläge prüfen', km: 1500 }, bolts: { i: '🔩', n: 'Schrauben und Schaltung prüfen', km: 3000 },
};
export const realOn = () => profile.realBike?.on === true;
export function realSet(on) { const b = profile.realBike ||= { at: {}, km: {} }; b.on = on; b.at ||= {}; b.km ||= {}; const now = new Date().toISOString(); if (on) for (const k in REAL) b.at[k] ||= now; saveProfile(); }
export const realEvery = k => profile.realBike?.km?.[k] || REAL[k].km;
export const realKm = (k, rides) => { const at = profile.realBike?.at?.[k]; return at ? rides.filter(r => r.date > at && !r.demoDevices).reduce((a, r) => a + (r.sum?.dist || 0), 0) / 1000 : 0; };
export function realDone(k) { (profile.realBike.at ||= {})[k] = new Date().toISOString(); saveProfile(); }
export const realDue = rides => realOn() ? Object.keys(REAL).filter(k => realKm(k, rides) >= realEvery(k)) : [];
