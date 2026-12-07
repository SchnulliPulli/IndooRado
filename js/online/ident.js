// Bestätigte Identität bei Live-Nachrichten (Lobby, Live-Fahrt, Einladungen).
// Realtime-Nachrichten stellt jedes Gerät selbst zusammen – ein veränderter Client könnte darin jeden Namen eintragen.
// Darum: je Sitzung ein Schlüsselpaar (ECDSA P-256), den öffentlichen Schlüssel meldet der Server fest dem angemeldeten
// Konto zu (live_register). Jede Nachricht wird signiert; Empfänger prüfen die Signatur und nehmen Konto und Namen
// ausschließlich vom Server (live_who), nie aus der Nachricht.
import { online, client } from './client.js';

const ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };
const enc = new TextEncoder();
const b64 = buf => { let s = ''; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const UNVERIFIED = 'Unbestätigt';

// 'on': Server kennt die Funktion, alles wird geprüft. 'off': alte Datenbank – Namen wie bisher aus der Nachricht.
export const ID = { mode: 'pending', registered: false, sid: null, uid: null };
let keys = null, regFor = '', regP = null;

async function register(sid) {
  if (!keys) keys = await crypto.subtle.generateKey(ALG, false, ['sign', 'verify']);
  const pub = b64(await crypto.subtle.exportKey('spki', keys.publicKey));
  // mit Zeitlimit: eine hängende Anfrage bliebe sonst als gemerktes Versprechen für immer offen (Lobby verbindet nie mehr)
  const { data, error } = await Promise.race([(await client()).rpc('live_register', { p_sid: sid, p_pub: pub }), new Promise((_, j) => setTimeout(() => j(new Error('Sitzungsanmeldung: keine Antwort')), 10000))]);
  if (error) { if (error.code === 'PGRST202' || /could not find the function|schema cache/i.test(error.message || '')) return 'missing'; throw error; }
  return data;
}
// Sitzung anmelden (einmal je Sitzungs-ID und Konto). newSid: neue Sitzungs-ID, falls die alte einem anderen Konto gehört.
export function init(sid, newSid) {
  const k = sid + '|' + (online.user?.id || '');
  if (regFor === k && regP) return regP;
  regFor = k;
  regP = (async () => {
    try {
      let s = sid, r = await register(s);
      for (let i = 0; r === 'taken' && i < 3; i++) { s = newSid(); r = await register(s); } // z. B. Kontowechsel im selben Tab
      if (r === 'missing') { ID.mode = 'off'; ID.registered = false; return ID; } // Datenbank noch ohne diese Funktion
      if (r !== 'ok') throw new Error('Sitzung nicht angemeldet');
      Object.assign(ID, { mode: 'on', registered: true, sid: s, uid: online.user?.id || null }); return ID;
    } catch (e) {
      // Kurzer Fehler: weiter streng prüfen, selbst vorerst unsigniert senden (andere sehen „Unbestätigt“), beim nächsten Mal erneut anmelden
      regP = null; regFor = ''; console.warn('Ident:', e.message); ID.mode = 'on'; ID.registered = false; return ID;
    }
  })();
  return regP;
}

// Nachricht versiegeln: { f: Absender-Sitzung, j: Inhalt als Text, sg: Signatur }. Zeit und Absender stecken im signierten Inhalt.
export async function seal(obj, sid) {
  const j = JSON.stringify({ ...obj, _s: sid, _t: Date.now() });
  if (ID.mode !== 'on' || !ID.registered || !keys) return { f: sid, j, sg: null };
  return { f: sid, j, sg: b64(await crypto.subtle.sign(SIG, keys.privateKey, enc.encode(j))) };
}

/* ---------- Schlüssel der anderen: gesammelt beim Server nachfragen ---------- */
const who = new Map(); // sid -> { uid, name, key, at } | { none: true, at }
let want = new Map(), wantT = 0;
function lookup(sid) {
  const c = who.get(sid);
  if (c && !c.none && Date.now() - c.at < 600e3) return Promise.resolve(c); // Namen alle 10 min frisch (Umbenennung)
  if (c?.none && Date.now() - c.at < 15000) return Promise.resolve(null);
  return new Promise(res => { (want.get(sid) || want.set(sid, []).get(sid)).push(res); if (!wantT) wantT = setTimeout(flush, 120); });
}
async function flush() {
  const batch = want; want = new Map(); wantT = 0;
  const sids = [...batch.keys()].slice(0, 60);
  let rows = [];
  try { const { data, error } = await Promise.race([(await client()).rpc('live_who', { p_sids: sids }), new Promise((_, j) => setTimeout(() => j(new Error('timeout')), 10000))]); if (!error) rows = data || []; } catch (e) { }
  for (const r of rows) {
    try { who.set(r.sid, { uid: r.user_id, name: String(r.name ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 30) || 'Fahrer', key: await crypto.subtle.importKey('spki', unb64(r.pubkey), ALG, false, ['verify']), at: Date.now() }); } catch (e) { }
  }
  for (const [s, rs] of batch) { if (!who.has(s) || who.get(s).none) who.set(s, { none: true, at: Date.now() }); const v = who.get(s); rs.forEach(f => f(v.none ? null : v)); }
  if (who.size > 400) for (const k of [...who.keys()].slice(0, 100)) who.delete(k);
}
// Bekannter Name/Konto einer Sitzung (nur bestätigte), sonst null
export const known = sid => { const c = who.get(sid); return c && !c.none ? { uid: c.uid, name: c.name } : null; };
// Name aktuell halten (z. B. nach Umbenennung): beim nächsten Bedarf neu holen
export const forget = sid => who.delete(sid);

/* ---------- Öffnen und prüfen ---------- */
// Ergebnis: { data, sid, uid, name, ok } – ok = Signatur stimmt und Konto/Name kommen vom Server.
// null = gefälscht, kaputt oder zu alt (maxAge in ms, nur für Einzelnachrichten wie Einladungen).
// claimed: Sitzungs-ID, unter der die Nachricht ankam (Anwesenheits-Schlüssel); muss zum signierten Absender passen.
export async function open(env, { claimed = null, maxAge = 0 } = {}) {
  if (!env || typeof env !== 'object') return null;
  // Nachricht einer alten App-Version (unsigniert): Inhalt brauchbar, Name aber nie vertrauenswürdig
  if (typeof env.j !== 'string') {
    const s = String(env.id || env.from || claimed || '');
    if (!s || (claimed && s !== claimed && env.id == null && env.from == null)) return null;
    return { data: env, sid: s, uid: null, name: ID.mode === 'on' ? UNVERIFIED : null, ok: false, legacy: true };
  }
  if (env.j.length > 30000) return null;
  let d; try { d = JSON.parse(env.j); } catch (e) { return null; }
  if (!d || typeof d !== 'object' || typeof d._s !== 'string' || d._s.length > 40) return null;
  if (env.f !== d._s || (claimed && claimed !== d._s)) return null; // fremde Nachricht unter eigener Sitzung weitergereicht
  if (maxAge && !(Math.abs(Date.now() - (+d._t || 0)) < maxAge)) return null; // wiederholte alte Einladung
  if (ID.mode !== 'on') return { data: d, sid: d._s, uid: null, name: null, ok: false };
  if (!env.sg) return { data: d, sid: d._s, uid: null, name: UNVERIFIED, ok: false };
  let sig; try { sig = unb64(env.sg); } catch (e) { return null; }
  const check = async c => !!c && crypto.subtle.verify(SIG, c.key, sig, enc.encode(env.j)).catch(() => false);
  let c = await lookup(d._s);
  if (!(await check(c))) {
    // Schlüssel evtl. erneuert (Seite neu geladen): einmal frisch holen, dann endgültig
    if (c && Date.now() - c.at > 4000) { who.delete(d._s); c = await lookup(d._s); if (await check(c)) return { data: d, sid: d._s, uid: c.uid, name: c.name, ok: true }; }
    if (c) reportForgery(d._s); // Sitzung existiert, Signatur passt trotz frischem Schlüssel nicht: jemand gibt sich als sie aus
    return null;
  }
  return { data: d, sid: d._s, uid: c.uid, name: c.name, ok: true };
}

// Fälschung an den Server melden (Admins sehen gehäufte Meldungen als Verdachtsfall). Je Sitzung höchstens alle 10 Minuten.
const forged = new Map();
function reportForgery(s) {
  if (Date.now() - (forged.get(s) || 0) < 600e3) return; forged.set(s, Date.now());
  client().then(sb => sb.rpc('abuse_forgery', { p_sid: s, p_where: location.hash.slice(2, 20) })).catch(() => { });
}

// Für Listen, die oft synchron neu aufgebaut werden (Lobby): Ergebnis zwischenspeichern, nach der Prüfung Rückruf
const cache = new Map(); // sg/j -> Ergebnis | 'pending'
export function openCached(env, claimed, onDone) {
  const k = claimed + '|' + (env?.sg || env?.j || JSON.stringify(env || null));
  const v = cache.get(k);
  if (v === 'pending') return undefined;
  if (v !== undefined) return v;
  cache.set(k, 'pending');
  // Nicht bestätigt (evtl. nur kurz keine Antwort vom Server): nach 20 s erneut prüfen, statt den Fahrer dauerhaft auszublenden
  open(env, { claimed }).catch(() => null).then(r => { cache.set(k, r); if (!r) setTimeout(() => { if (cache.get(k) === null) { cache.delete(k); onDone?.(); } }, 20000); if (cache.size > 600) for (const x of [...cache.keys()].slice(0, 200)) cache.delete(x); onDone?.(); });
  return undefined;
}
export const clearCache = () => cache.clear();
