// Tresor-Verschlüsselung für den Online-Speicher (Ende-zu-Ende): Daten werden im Browser verschlüsselt, bevor sie zu
// Supabase gehen. Der Schlüssel entsteht aus einem eigenen Tresor-Passwort (nicht dem Login-Passwort, das sieht der Server).
// Verfahren: PBKDF2-SHA-256 (600 000 Runden) → AES-256-GCM, je Datei ein zufälliger IV. Alles über die Web Crypto API.
// Online liegt nur „vault.json“ (Salz, Rundenzahl, Prüfwert) – daraus lässt sich der Schlüssel ohne Passwort nicht gewinnen.
// Der Schlüssel bleibt auf jedem Gerät lokal gespeichert (nicht exportierbar) und wird nie hochgeladen.
import { kv } from './db.js';

const MAGIC = new Uint8Array([86, 86, 69, 49]); // "VVE1"
const CHECK = 'indoorado-vault-ok', OLD_CHECKS = ['veloverse-vault-ok']; // ältere Tresore bleiben entsperrbar
const ITER = 600000;
export const vault = { key: null, meta: null, status: 'unknown' }; // status: unknown | off | locked | on
const b64 = u8 => btoa(String.fromCharCode(...u8)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function derive(pass, salt, iter = ITER) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']); // exportierbar nur für den Speicher-Notweg (siehe rememberKey)
}
// Alle Schlüssel, die dieses Gerät je hatte (z. B. nach neu eingerichtetem Tresor): alte Dateien bleiben lesbar
// Schlüssel merken: im Arbeitsspeicher (gilt sofort, auch wenn der Browser nichts speichern darf) und im Gerätespeicher.
// Kann der Browser den Schlüssel selbst nicht ablegen, wird er als JWK gespeichert. Hochgeladen wird er nie.
const MEM = new Map();
async function rememberKey(id, key) {
  MEM.set(id, key);
  try { await kv.set('vaultKey:' + id, key); if (!(await kv.get('vaultKey:' + id, null))) throw new Error('nicht gespeichert'); }
  catch (e) { try { await kv.set('vaultKey:' + id, { jwk: await crypto.subtle.exportKey('jwk', key) }); } catch (e2) { console.warn('Tresor-Schlüssel nur für diese Sitzung', e2); } }
  try { const ids = await kv.get('vaultKeyIds', []); if (!ids.includes(id)) await kv.set('vaultKeyIds', [...ids, id].slice(-8)); } catch (e) { }
}
async function keyFor(id) {
  if (MEM.has(id)) return MEM.get(id);
  const v = await kv.get('vaultKey:' + id, null); if (!v) return null;
  const k = v.jwk ? await crypto.subtle.importKey('jwk', v.jwk, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']).catch(() => null) : v;
  if (k) MEM.set(id, k); return k;
}
export async function decryptAny(u8) {
  // Ohne aktuellen Schlüssel nur dann „gesperrt“ melden, wenn wirklich ein Tresor eingerichtet ist. Ist der Tresor aus
  // (z. B. ausgeschaltet, aber ein anderes Gerät hat noch verschlüsselt hochgeladen), mit alten Schlüsseln probieren, sonst überspringen.
  if (vault.key) { try { return { data: await decrypt(u8), stale: false }; } catch (e) { } }
  else if (vault.status === 'locked') await decrypt(u8);
  for (const id of await kv.get('vaultKeyIds', [])) { if (id === vault.meta?.id) continue; const k = await keyFor(id); if (!k) continue; try { return { data: await decrypt(u8, k), stale: true }; } catch (e) { } }
  return null; // mit keinem bekannten Schlüssel lesbar
}
export const isEncrypted = u8 => u8.length > 16 && MAGIC.every((b, i) => u8[i] === b);
export async function encrypt(data, key = vault.key) {
  const plain = data instanceof Uint8Array ? data : data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : new TextEncoder().encode(String(data));
  const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  const out = new Uint8Array(4 + 12 + ct.length); out.set(MAGIC); out.set(iv, 4); out.set(ct, 16); return out;
}
export async function decrypt(u8, key = vault.key) {
  if (!key) { const e = new Error('Deine Online-Daten sind verschlüsselt. Bitte unter Konto › Tresor das Tresor-Passwort eingeben.'); e.locked = true; throw e; }
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8.slice(4, 16) }, key, u8.slice(16)));
}
// Zustand aus dem Online-Speicher (vault.json) und dem lokal gespeicherten Schlüssel ermitteln
export async function loadVault(io) {
  let meta = null; try { const b = await io.getRaw('vault.json'); if (b) meta = JSON.parse(await b.text()); } catch (e) { if (!/not.?found/i.test(e.message)) throw e; }
  vault.meta = meta; vault.key = meta ? await keyFor(meta.id) : null;
  vault.status = !meta ? 'off' : vault.key ? 'on' : 'locked';
  if (vault.key && !(await kv.get('vaultKeyIds', [])).includes(meta.id)) await rememberKey(meta.id, vault.key); // ältere App-Stände
  return vault.status;
}
// Einschalten: Schlüssel erzeugen, Prüfwert und Salz online ablegen, Schlüssel lokal speichern
export async function enableVault(io, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), key = await derive(pass, salt), id = b64(crypto.getRandomValues(new Uint8Array(9)));
  const meta = { v: 1, id, alg: 'PBKDF2-SHA256/AES-256-GCM', iter: ITER, salt: b64(salt), check: b64(await encrypt(CHECK, key)), created: new Date().toISOString() };
  await rememberKey(id, key);
  vault.key = key; vault.meta = meta; vault.status = 'on';
  await io.putRaw('vault.json', JSON.stringify(meta), 'application/json');
}
// Entsperren auf einem weiteren Gerät: Passwort prüfen (über den Prüfwert), Schlüssel lokal speichern
export async function unlockVault(pass) {
  const m = vault.meta; if (!m) throw new Error('Kein Tresor eingerichtet');
  const key = await derive(pass, unb64(m.salt), m.iter);
  let ok = false; try { ok = new TextDecoder().decode(await decrypt(unb64(m.check), key)) ; ok = ok === CHECK || OLD_CHECKS.includes(ok); } catch (e) { }
  if (!ok) throw new Error('Tresor-Passwort stimmt nicht');
  await rememberKey(m.id, key); vault.key = key; vault.status = 'on';
}
export async function forgetLocalKey() { if (vault.meta) { MEM.delete(vault.meta.id); await kv.del('vaultKey:' + vault.meta.id); } vault.key = null; vault.status = vault.meta ? 'locked' : 'off'; }
export async function disableVaultMeta(io) { const id = vault.meta?.id; await io.delRaw('vault.json'); vault.meta = null; vault.key = null; vault.status = 'off'; }
