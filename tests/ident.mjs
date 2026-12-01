// Test der Signaturlogik (js/online/ident.js) mit nachgebautem Server: zwei Konten, ein Angreifer
// Aufruf: node tests/ident.mjs  (ohne Browser, ohne Server)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ident-')) + '/';
const src = fs.readFileSync(new URL('../js/online/ident.js', import.meta.url), 'utf8').replace("import { online, client } from './client.js';", "import { online, client } from './stub.js';");
fs.writeFileSync(dir + 'ident_a.mjs', src); fs.writeFileSync(dir + 'ident_b.mjs', src); fs.writeFileSync(dir + 'ident_c.mjs', src);
// gemeinsamer „Server“
globalThis.__srv = { keys: new Map(), names: { A: 'Lena', B: 'Max', C: 'Böse' } };
fs.writeFileSync(dir + 'stub.mjs', '');
fs.writeFileSync(dir + 'stub.js', `
export const online = { user: null };
export async function client() { return { rpc: async (fn, a) => {
  const S = globalThis.__srv, me = globalThis.__me;
  if (fn === 'live_register') { const o = S.keys.get(a.p_sid); if (o && o.uid !== me) return { data: 'taken' }; S.keys.set(a.p_sid, { uid: me, pub: a.p_pub }); return { data: 'ok' }; }
  if (fn === 'live_who') return { data: a.p_sids.filter(s => S.keys.has(s)).map(s => ({ sid: s, user_id: S.keys.get(s).uid, name: S.names[S.keys.get(s).uid], pubkey: S.keys.get(s).pub })) };
} }; }`);
const as = async (uid, file) => { globalThis.__me = uid; const m = await import(dir + file + '?' + uid); return m; };
let fail = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FEHL ') + t); if (!c) fail++; };

// Jede Instanz hat eigenen Zustand (eigene Schlüssel); „online.user“ kommt aus dem gemeinsamen Stub, darum __me je Aufruf setzen
const A = await as('A', 'ident_a.mjs'); globalThis.__me = 'A'; await A.init('1-1', () => '1-9');
const B = await as('B', 'ident_b.mjs'); globalThis.__me = 'B'; await B.init('2-2', () => '2-9');
const C = await as('C', 'ident_c.mjs'); globalThis.__me = 'C'; await C.init('3-3', () => '3-9');
ok(A.ID.mode === 'on' && A.ID.registered, 'Sitzung A angemeldet');

// 1. echte Nachricht von A, B prüft
const m1 = await A.seal({ d: 100, name: 'Fake-Name im Inhalt' }, '1-1');
const r1 = await B.open(m1);
ok(r1?.ok && r1.uid === 'A' && r1.name === 'Lena', 'echte Nachricht: Konto und Name vom Server (Lena), nicht aus dem Inhalt');

// 2. Angreifer C trägt A's Sitzung als Absender ein, signiert mit eigenem Schlüssel
const fake = await C.seal({ d: 5 }, '1-1');
ok((await B.open(fake)) === null, 'fremde Sitzungs-ID mit eigenem Schlüssel: verworfen');

// 3. Angreifer verändert A's Nachricht (Inhalt)
const tam = { ...m1, j: m1.j.replace('100', '999') };
ok((await B.open(tam)) === null, 'veränderter Inhalt: verworfen');

// 4. unsigniert mit fremdem Namen
const r4 = await B.open({ f: '3-3', j: JSON.stringify({ _s: '3-3', _t: Date.now(), name: 'Lena' }), sg: null });
ok(r4 && !r4.ok && r4.name === 'Unbestätigt' && r4.uid == null, 'unsigniert: als „Unbestätigt“, ohne Konto');

// 5. alte App (ganz ohne Hülle)
const r5 = await B.open({ id: '3-3', name: 'Lena', d: 1 });
ok(r5 && !r5.ok && r5.name === 'Unbestätigt', 'alte App: Name nicht übernommen');

// 6. Weitergereicht unter anderem Anwesenheits-Schlüssel (Presence-Key ≠ signierter Absender)
ok((await B.open(m1, { claimed: '3-3' })) === null, 'A-Meldung unter Sitzung des Angreifers: verworfen');
ok((await B.open(m1, { claimed: '1-1' }))?.ok, 'A-Meldung unter eigener Sitzung: gültig');

// 7. Wiederholung einer alten Einladung
const old = await A.seal({ to: '2-2', kind: 'lobby' }, '1-1'); const j = JSON.parse(old.j); j._t -= 5 * 60e3;
ok((await B.open({ ...old, j: JSON.stringify(j) }, { maxAge: 120e3 })) === null, 'alte Einladung: verworfen (Signatur passt nicht mehr bzw. zu alt)');
ok((await B.open(old, { maxAge: 120e3 }))?.ok, 'frische Einladung: gültig');

// 8. Angreifer will A's Sitzungs-ID beim Server übernehmen
globalThis.__me = 'C'; const r8 = await (await (await import(dir + 'stub.js')).client()).rpc('live_register', { p_sid: '1-1', p_pub: 'x' });
ok(r8.data === 'taken', 'fremde Sitzung beim Server übernehmen: abgelehnt');

// 9. A lädt neu (neuer Schlüssel, gleiche Sitzung): B hat alten Schlüssel im Speicher und holt neu
globalThis.__me = 'A';
const A2m = await import(dir + 'ident_a.mjs?reload2'); await A2m.init('1-1', () => '1-9');
await new Promise(r => setTimeout(r, 4200));
const m9 = await A2m.seal({ d: 1 }, '1-1');
ok((await B.open(m9))?.ok, 'neuer Schlüssel nach Neuladen: wird nachgeladen und akzeptiert');

console.log(fail ? `\n${fail} FEHLER` : '\nALLE IDENT-TESTS OK'); process.exit(fail ? 1 : 0);
