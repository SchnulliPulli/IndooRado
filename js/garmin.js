// Garmin Connect über die Personal API (nur lesend): Fahrten übernehmen, Tagesform-Werte (HRV, Schlaf, Ruhepuls,
// Body Battery), Gewicht. Garmin lässt keine direkten Browser-Aufrufe zu, deshalb geht jede Abfrage über die
// IndooRado-Funktion „garmin“ (Supabase, nur angemeldet). Der persönliche Schlüssel bleibt nur auf diesem Gerät
// (kv „garmin“: nicht im Abgleich, nicht in Sicherungen) und wird von der Funktion nicht gespeichert.
import { kv, db } from './db.js';
import { dialog, toast, esc } from './util.js';

const KEY = 'garmin';
export const cfg = async () => (await kv.get(KEY, null)) || null;
export const configured = async () => !!(await cfg())?.key;
const day = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const ago = n => day(new Date(Date.now() - n * 864e5));

export class GarminError extends Error { constructor(msg, code) { super(msg); this.code = code; } }

async function call(path, query = {}, file = false) {
  const c = await cfg(); if (!c?.key) throw new GarminError('Garmin ist nicht verbunden', 'nokey');
  const O = await import('./online/client.js');
  if (!O.loggedIn()) throw new GarminError('Für Garmin bitte mit deinem IndooRado-Konto anmelden', 'login');
  const sb = await O.client(), { data: { session } } = await sb.auth.getSession();
  // Direkter fetch statt functions.invoke, damit die Originaldatei (ZIP) als Binärdaten ankommt
  const C = O.config();
  let r;
  try { r = await fetch(C.url + '/functions/v1/garmin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session?.access_token, apikey: C.anonKey }, body: JSON.stringify({ key: c.key, path, query }) }); }
  catch (e) { throw new GarminError('Garmin-Weiterleitung nicht erreichbar', 'net'); }
  if (r.status === 404) throw new GarminError('Die Garmin-Funktion ist auf dem Server noch nicht eingerichtet (Supabase › Edge Functions › „garmin“)', 'nofn');
  if (r.status === 403) throw new GarminError('Garmin hat den Schlüssel abgelehnt – abgelaufen oder gelöscht? Unter Verbindungen neu eintragen', 'badkey');
  if (r.status === 429) throw new GarminError('Garmin meldet zu viele Abfragen – bitte später noch einmal', 'rate');
  if (!r.ok) throw new GarminError('Garmin-Abfrage fehlgeschlagen (' + r.status + ')', 'http');
  return file ? r.blob() : r.json();
}

// Verbinden: Schlüssel eintragen und sofort prüfen
export async function setup() {
  const cur = await cfg() || {}; window.__gmKey = '';
  const v = await dialog({ title: 'Garmin Connect verbinden', html: `<p class="small muted">In <b>Garmin Connect</b> (Web) unter <b>Profil &amp; Konto › Einstellungen › Personal API Key</b> einen Schlüssel erstellen und hier einfügen. Garmin zeigt ihn nur einmal an.</p>
    <label class="f">Personal API Key<input class="inp" id="gmKey" type="password" autocomplete="off" placeholder="${cur.key ? '•••••••• (gespeichert – leer lassen zum Behalten)' : ''}"></label>
    <p class="small muted">Der Schlüssel bleibt nur auf diesem Gerät (nicht im Abgleich, nicht in Sicherungen). Abfragen laufen über die IndooRado-Funktion „garmin“ und brauchen ein angemeldetes IndooRado-Konto. Nur lesend: Fahrten, Tagesform-Werte und Gewicht.</p>`,
    buttons: [{ label: 'Abbrechen', value: null }, ...(cur.key ? [{ label: 'Trennen', value: 'off', cls: 'danger' }] : []), { label: 'Speichern und prüfen', value: 'ok', cls: 'pri' }] });
  const key = (window.__gmKey || '').trim(); window.__gmKey = null;
  if (v === 'off') { await kv.set(KEY, null); toast('Garmin getrennt'); return false; }
  if (v !== 'ok') return false;
  if (!key && cur.key) return true;
  if (key.length < 16) { toast('Der Schlüssel scheint unvollständig'); return false; }
  const prev = await cfg(); await kv.set(KEY, { ...(prev || {}), key, since: Date.now() });
  try { await call('/usersummary-service/usersummary/daily', { calendarDate: day() }); toast('✅ Garmin verbunden', 3000); return true; }
  catch (e) { if (e.code === 'badkey') await kv.set(KEY, prev); toast(e.message, 7000); return e.code !== 'badkey'; }
}
document.addEventListener('input', e => { if (e.target.id === 'gmKey') window.__gmKey = e.target.value; });

// Karte unter Einstellungen › Verbindungen
export async function card(box) {
  const c = await cfg();
  box.innerHTML = `<h2>Garmin Connect</h2>
    <p class="small muted">${c?.key ? '✅ Verbunden (Personal API, nur lesend).' : 'Mit deinem persönlichen Garmin-Schlüssel: Outdoor-Fahrten in den Verlauf übernehmen, HRV, Schlaf, Ruhepuls und Body Battery in der Tagesform-Abfrage anzeigen, Gewicht übernehmen.'}
    Hochladen zu Garmin geht über diese Schnittstelle nicht – dafür in der Auswertung „Garmin Connect“ (FIT-Datei importieren).</p>
    ${c?.key ? `<label class="switch"><input type="checkbox" id="gmForm" ${c.form !== false ? 'checked' : ''}><span></span> <div class="swt">Garmin-Werte in der Tagesform-Abfrage<small class="muted">HRV-Status, Schlaf, Ruhepuls und Body Battery der letzten Nacht; schlägt eine passende Tagesform vor</small></div></label>
    <label class="switch"><input type="checkbox" id="gmKg" ${c.weight ? 'checked' : ''}><span></span> <div class="swt">Gewicht aus Garmin übernehmen<small class="muted">neueste Wägung der letzten 30 Tage, beim Öffnen der App höchstens einmal am Tag</small></div></label>` : ''}
    <div class="row"><button class="btn ${c?.key ? '' : 'pri'} sm" id="gmSet">${c?.key ? 'Schlüssel ändern / trennen' : 'Mit Garmin verbinden'}</button>${c?.key ? '<button class="btn sm" id="gmTest">Heutige Werte anzeigen</button><a class="btn sm" href="#/history">Fahrten übernehmen › Verlauf</a>' : ''}</div>`;
  box.querySelector('#gmSet').onclick = async () => { await setup(); card(box); };
  box.onchange = async e => { const k = { gmForm: 'form', gmKg: 'weight' }[e.target.id]; if (!k) return; const x = await cfg(); x[k] = e.target.checked; await kv.set(KEY, x); toast('Gespeichert', 900); if (k === 'weight' && x.weight) syncWeight(true); };
  const t = box.querySelector('#gmTest'); if (t) t.onclick = async () => {
    t.disabled = true; try { const w = await wellness(true); dialog({ title: 'Garmin heute', html: wellnessHtml(w) || '<p class="muted">Für heute liegen noch keine Werte vor.</p>', buttons: [{ label: 'OK', value: 1, cls: 'pri' }] }); }
    catch (e) { toast(e.message, 6000); } finally { t.disabled = false; } };
}

/* ---------- Tagesform: Werte der letzten Nacht ---------- */
let wCache = null;
export async function wellness(force = false) {
  if (!force && wCache && Date.now() - wCache.at < 15 * 60e3) return wCache.w;
  const d = day(), get = (p, q) => call(p, q).catch(() => null);
  const [hrv, sleep, sum, bb] = await Promise.all([get('/hrv-service/hrv/' + d), get('/sleep-service/sleep/dailySleep', { date: d }), get('/usersummary-service/usersummary/daily', { calendarDate: d }), get('/wellness-service/wellness/bodyBattery/reports/daily', { startDate: d, endDate: d })]);
  const hs = hrv?.hrvSummary || hrv, sl = sleep?.dailySleepDTO || sleep, b0 = Array.isArray(bb) ? bb[0] : null;
  const bbVals = (b0?.bodyBatteryValuesArray || []).map(x => Array.isArray(x) ? x[1] : null).filter(x => x != null);
  const w = {
    hrv: hs?.lastNightAvg ?? null, hrvWeek: hs?.weeklyAvg ?? null, hrvStatus: hs?.status || null,
    sleepH: sl?.sleepTimeSeconds ? sl.sleepTimeSeconds / 3600 : null, sleepScore: sl?.sleepScores?.overall?.value ?? null,
    rhr: sum?.restingHeartRate ?? null, rhr7: sum?.lastSevenDaysAvgRestingHeartRate ?? null,
    bb: bbVals.length ? bbVals[bbVals.length - 1] : sum?.bodyBatteryMostRecentValue ?? sum?.bodyBatteryHighestValue ?? null,
    stress: sum?.averageStressLevel > 0 ? sum.averageStressLevel : null,
  };
  wCache = { at: Date.now(), w }; return w;
}
// Vorschlag für die Tagesform aus den Garmin-Werten (nur ein Hinweis; die Wahl bleibt beim Fahrer)
export function suggest(w) {
  if (!w) return null; let s = 0; const why = [];
  const st = String(w.hrvStatus || '').toUpperCase();
  if (st === 'POOR' || st === 'LOW') { s -= 2; why.push('HRV niedrig'); } else if (st === 'UNBALANCED') { s -= 1; why.push('HRV unausgeglichen'); } else if (st === 'BALANCED') s += 1;
  if (w.sleepH != null) { if (w.sleepH < 5.5) { s -= 2; why.push('wenig Schlaf'); } else if (w.sleepH < 6.5) { s -= 1; why.push('kurzer Schlaf'); } else if (w.sleepH >= 7.5) s += 1; }
  if (w.rhr != null && w.rhr7 != null) { if (w.rhr - w.rhr7 >= 5) { s -= 2; why.push('Ruhepuls erhöht'); } else if (w.rhr - w.rhr7 >= 3) { s -= 1; why.push('Ruhepuls leicht erhöht'); } }
  if (w.bb != null) { if (w.bb < 25) { s -= 2; why.push('Body Battery niedrig'); } else if (w.bb < 45) s -= 1; else if (w.bb >= 75) s += 1; }
  return { form: s <= -3 ? 'tired' : s >= 2 ? 'top' : 'ok', why };
}
const HRV_L = { BALANCED: 'ausgeglichen', UNBALANCED: 'unausgeglichen', LOW: 'niedrig', POOR: 'schlecht' };
export function wellnessHtml(w) {
  if (!w) return '';
  const it = [];
  if (w.hrv != null) it.push(['💓', 'HRV', `${Math.round(w.hrv)} ms${w.hrvStatus ? ' · ' + (HRV_L[String(w.hrvStatus).toUpperCase()] || esc(String(w.hrvStatus).toLowerCase())) : ''}`]);
  if (w.sleepH != null) it.push(['😴', 'Schlaf', `${Math.floor(w.sleepH)} h ${String(Math.round(w.sleepH % 1 * 60)).padStart(2, '0')} min${w.sleepScore != null ? ' · ' + w.sleepScore + '/100' : ''}`]);
  if (w.rhr != null) it.push(['❤️', 'Ruhepuls', `${w.rhr}${w.rhr7 != null ? ` (Ø 7 T ${w.rhr7})` : ''}`]);
  if (w.bb != null) it.push(['🔋', 'Body Battery', `${w.bb}`]);
  if (!it.length) return '';
  return `<div class="gmwell">${it.map(([i, l, v]) => `<div><span aria-hidden="true">${i}</span><small class="muted">${l}</small><b class="num">${v}</b></div>`).join('')}</div>`;
}

/* ---------- Gewicht ---------- */
export async function syncWeight(force = false) {
  const c = await cfg(); if (!c?.key || !c.weight) return;
  if (!force && c.wDay === day()) return;
  try {
    const r = await call(`/weight-service/weight/range/${ago(30)}/${day()}`);
    const list = (r?.dailyWeightSummaries || []).map(x => x.latestWeight || x).filter(x => x?.weight);
    const last = list.sort((a, b) => (b.timestampGMT || b.date || 0) - (a.timestampGMT || a.date || 0))[0];
    c.wDay = day(); await kv.set(KEY, c);
    if (!last) { if (force) toast('Garmin: keine Wägung in den letzten 30 Tagen'); return; }
    const kg = Math.round(last.weight / 100) / 10; // Garmin liefert Gramm
    const { profile, saveProfile } = await import('./state.js');
    if (kg > 25 && kg < 300 && Math.abs((profile.kg || 0) - kg) >= .1) { profile.kg = kg; saveProfile(); toast(`⚖️ Gewicht aus Garmin: ${String(kg).replace('.', ',')} kg`, 3500); }
  } catch (e) { if (force) toast(e.message, 5000); }
}

/* ---------- Fahrten übernehmen ---------- */
const BIKE = /cycling|biking|bmx|gravel|mountain|road_biking|virtual_ride|indoor_cycling|e_bike/i;
export async function listRides(days = 30) {
  const out = [];
  for (let start = 0; start < 400; start += 100) {
    const r = await call('/activitylist-service/activities/search/activities', { start, limit: 100, startDate: ago(days), endDate: day() });
    if (!Array.isArray(r) || !r.length) break;
    out.push(...r.filter(a => BIKE.test(a.activityType?.typeKey || '')));
    if (r.length < 100) break;
  }
  return out;
}
export async function importRides(days, onStatus = () => { }) {
  onStatus('Lade Liste von Garmin …');
  const acts = await listRides(days), have = new Set((await db.all('rides')).map(r => r.start?.slice(0, 16)));
  const I = await import('./importer.js'); let n = 0, skip = 0, err = 0;
  for (let i = 0; i < acts.length; i++) {
    const a = acts[i], st = a.startTimeGMT ? new Date(a.startTimeGMT.replace(' ', 'T') + 'Z').toISOString().slice(0, 16) : null;
    if (st && have.has(st)) { skip++; continue; }
    onStatus(`Fahrt ${i + 1} von ${acts.length} …`);
    try {
      const zip = await call('/download-service/files/activity/' + a.activityId, {}, true);
      const name = (a.activityName || 'Garmin-Fahrt').replace(/[\\/:*?"<>|]/g, ' ').slice(0, 80);
      const fits = (await I.unzipBinary(zip)).filter(f => /\.fit$/i.test(f.name));
      if (!fits.length) { err++; continue; } // z. B. nur GPX/TCX hochgeladen
      const r = await I.importFitFiles([new File([fits[0]], name + '.fit')]);
      n += r.n; skip += r.skip; err += r.err;
      if (r.n) await markGarmin(a);
    } catch (e) { if (e.code === 'rate' || e.code === 'badkey' || e.code === 'login' || e.code === 'nofn') throw e; err++; }
  }
  return { n, skip, err, total: acts.length };
}
async function markGarmin(a) { // Herkunft vermerken (Anzeige „übernommen aus Garmin“)
  const rides = await db.all('rides'), st = a.startTimeGMT ? new Date(a.startTimeGMT.replace(' ', 'T') + 'Z').toISOString().slice(0, 16) : null;
  const r = st && rides.find(x => x.start?.slice(0, 16) === st); if (r) { r.imported = 'garmin'; r.garminId = a.activityId; await db.put('rides', r); }
}
