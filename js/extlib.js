// Private Bibliothek im eigenen Speicher (NAS, WebDAV, OneDrive, Google Drive, Dropbox): Workout-Dateien liegen dort im
// Ordner „bibliothek/“ (beliebig verschachtelt, z. B. bibliothek/<Sammlung>/<Plan>/Week_01/*.zwo). Die App liest sie ein und
// zeigt sie unter Trainingspläne als „💾 Mein Speicher“. Nichts davon geht an IndooRado Online oder an andere Nutzer.
// Eingelesene Pläne werden auf diesem Gerät zwischengespeichert; neu geladen wird nur, wenn sich die Dateiliste ändert.
import { kv } from './db.js';
import { bus } from './util.js';
import { profile } from './state.js';

export const DIR = 'bibliothek';
const WO = /\.(zwo|xml|json|erg|mrc)$/i, PREF = { zwo: 0, xml: 1, json: 2, erg: 3, mrc: 4 };
export const extLib = { plans: 0, workouts: 0, busy: false, msg: '', at: null };
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };

async function apply(cached) {
  const { setOnlinePlans } = await import('./plans.js');
  setOnlinePlans(cached?.plans || [], 'ext');
  extLib.plans = cached?.plans?.length || 0; extLib.workouts = (cached?.plans || []).reduce((a, p) => a + p.wos.length, 0); extLib.at = cached?.at || null;
  bus.emit('extlib');
}
// Beim Start: zuletzt eingelesene Bibliothek sofort zeigen, danach (höchstens alle 6 h) im Hintergrund prüfen
export async function initExtLib() {
  const c = await kv.get('extLib', null); if (c) await apply(c);
  const S = await import('./sync.js'); if (!S.extReady()) return;
  if (!c || Date.now() - new Date(c.checked || 0) > 6 * 3600e3) setTimeout(() => refreshExtLib().catch(() => { }), 8000);
}

// Alle Dateipfade unter bibliothek/ sammeln (Ordner = Einträge ohne Dateiendung), höchstens 6 Ebenen und 8000 Dateien
async function walk(B, rel, depth, out, onStatus) {
  if (depth > 6 || out.length > 8000) return;
  let names = []; try { names = await B.list(rel); } catch (e) { if (depth === 0) throw e; return; }
  for (const n of names) {
    if (n.startsWith('.')) continue;
    const p = rel + '/' + n;
    if (WO.test(n)) out.push(p);
    else if (!/\.\w{1,5}$/.test(n)) { onStatus?.(`Durchsuche ${p.slice(DIR.length + 1)} …`); await walk(B, p, depth + 1, out, onStatus); }
  }
}

// Speicher durchsuchen und neu einlesen (nur wenn sich etwas geändert hat oder force)
export async function refreshExtLib({ force = false, onStatus = () => { } } = {}) {
  if (extLib.busy) return extLib; extLib.busy = true; bus.emit('extlib');
  try {
    const S = await import('./sync.js'), B = await S.extStore(); if (!B) throw new Error('Kein eigener Speicher eingerichtet (Einstellungen › Verbindungen)');
    onStatus('Durchsuche deinen Speicher …');
    const paths = []; await walk(B, DIR, 0, paths, onStatus);
    // .zwo und .mrc desselben Workouts nur einmal laden
    const best = new Map(); for (const p of paths) { const k = p.replace(/\.\w+$/, ''), e = p.match(/\.(\w+)$/)[1].toLowerCase(), c = best.get(k); if (!c || PREF[e] < PREF[c.e]) best.set(k, { p, e }); }
    const files = [...best.values()].map(x => x.p).sort(), sig = hash(files.join('\n'));
    const old = await kv.get('extLib', null);
    if (!force && old?.sig === sig) { await kv.set('extLib', { ...old, checked: new Date().toISOString() }); extLib.msg = 'Keine Änderungen'; return extLib; }
    // Dateien laden (6 gleichzeitig)
    const entries = []; let i = 0, done = 0;
    const worker = async () => { while (i < files.length) { const p = files[i++]; try { const b = await B.get(p); if (b && b.size < 2e6) entries.push({ name: p.slice(DIR.length + 1), text: await b.text() }); } catch (e) { } done++; if (done % 10 === 0 || done === files.length) onStatus(`Lade ${done} / ${files.length} Dateien …`); } };
    await Promise.all(Array.from({ length: Math.min(6, files.length) }, worker));
    // In Pläne aufteilen: wie beim Ordner-Import (Unterordner = Plan, Week_XX = Wochen), Sammlung = oberster Ordner
    const F = await import('./fileio.js'), res = { plans: [], errors: [] }, plans = [];
    for (const g of F.treeGroups(entries, 'Mein Speicher')) {
      const z = F.groupWorkouts(g, profile.ftp, res); if (!z) continue;
      const top = (g.files[0]?.name || '').split('/')[0], coll = (g.files[0]?.name.includes('/') ? top : 'Mein Speicher').replace(/_/g, ' ');
      plans.push({ id: 'ext' + hash(g.name + '|' + g.files[0]?.name), name: z.name, collection: coll === z.name ? 'Mein Speicher' : coll, perWeek: z.perWeek, weeksLayout: z.weeksLayout, wos: z.wos });
    }
    for (const p of res.plans) plans.push({ ...p, id: 'ext' + hash('plan|' + p.name), collection: 'Mein Speicher' });
    const c = { sig, plans, at: new Date().toISOString(), checked: new Date().toISOString() };
    await kv.set('extLib', c); await apply(c);
    extLib.msg = `${plans.length} Pläne mit ${extLib.workouts} Workouts eingelesen`;
    return extLib;
  } finally { extLib.busy = false; bus.emit('extlib'); }
}

// Ordner (Ordner-Auswahl) in bibliothek/ hochladen: nur Workout-Dateien, .zwo statt .mrc, Ordnerstruktur bleibt erhalten
export async function uploadFolder(fileList, onStatus = () => { }) {
  const S = await import('./sync.js'), B = await S.extStore(); if (!B) throw new Error('Kein eigener Speicher eingerichtet (Einstellungen › Verbindungen)');
  const all = [...fileList].filter(f => WO.test(f.name) && f.size < 2e6), best = new Map();
  for (const f of all) { const rp = (f.webkitRelativePath || f.name).replace(/^\/+/, ''), k = rp.replace(/\.\w+$/, ''), e = rp.match(/\.(\w+)$/)[1].toLowerCase(), c = best.get(k); if (!c || PREF[e] < PREF[c.e]) best.set(k, { f, rp, e }); }
  const list = [...best.values()]; if (!list.length) throw new Error('Keine Workout-Dateien (.zwo, .erg, .mrc, .json) gefunden');
  // Ordner anlegen (Ebene für Ebene; manche Speicher brauchen das vor dem Hochladen)
  const dirs = new Set([DIR]); for (const x of list) { const parts = x.rp.split('/'); parts.pop(); let acc = DIR; for (const p of parts) { acc += '/' + p; dirs.add(acc); } }
  let n = 0; for (const d of [...dirs].sort((a, b) => a.split('/').length - b.split('/').length)) { try { await B.mkdir(d); } catch (e) { } if (++n % 5 === 0) onStatus(`Lege Ordner an (${n} / ${dirs.size}) …`); }
  let i = 0, done = 0, fail = 0;
  const worker = async () => { while (i < list.length) { const x = list[i++]; try { await B.put(DIR + '/' + x.rp, await x.f.text(), 'application/xml'); } catch (e) { fail++; } done++; if (done % 5 === 0 || done === list.length) onStatus(`Lade hoch: ${done} / ${list.length} …`); } };
  await Promise.all(Array.from({ length: Math.min(4, list.length) }, worker));
  return { uploaded: done - fail, failed: fail };
}
