// Live-Mitfahrer: ein privater Realtime-Kanal je Strecke (nur angemeldete Nutzer, siehe Regeln in Datenbankschema).
// Jeder sendet einmal pro Sekunde Position, Tempo, W/kg und Aussehen. Keine Nutzer-ID, kein Puls, keine E-Mail.
// Alles Empfangene wird streng geprüft, bevor es angezeigt wird (fremde Daten sind nie vertrauenswürdig).
import { online, client, loggedIn, access, realtimeAuth, withTimeout } from './client.js';
import { bus } from '../util.js';

import { sid, identReady, NET, noteFail, noteOk } from './presence.js'; // dieselbe zufällige Sitzungs-ID wie in der Lobby (Gastgeber erkennbar)
import * as ID from './ident.js';
const COLOR = /^#[0-9a-f]{6}$/i;
const col = (c, d) => COLOR.test(c || '') ? c : d;
const num = (v, a, b, d = 0) => { v = +v; return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
const txt = (s, n) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const PICK = { pattern: ['plain', 'band', 'stripes', 'hoops', 'split', 'dots', 'chevron'], helmetStyle: ['road', 'aero', 'cap'], glasses: ['none', 'sport', 'round'], extra: ['none', 'crown', 'antlers', 'horn'], bike: ['road', 'city', 'gravel', 'mtb', 'cargo', 'tt'], head: ['human', 'cat', 'fox', 'panda', 'bear', 'penguin', 'frog'] };
function cleanLook(l = {}) {
  const a = l.av || {}, av = {};
  for (const k of ['jersey2', 'shorts', 'socks', 'shoes', 'hair', 'lens', 'bottleColor']) if (COLOR.test(a[k] || '')) av[k] = a[k];
  for (const k in PICK) if (PICK[k].includes(a[k])) av[k] = a[k];
  for (const k of ['beard', 'ponytail', 'bottle']) if (typeof a[k] === 'boolean') av[k] = a[k];
  return { jersey: col(l.jersey, '#ffffff'), bikeColor: col(l.bikeColor, '#e9eef2'), helmet: col(l.helmet, '#f2f4f6'), skin: col(l.skin, '#e3b18c'), av };
}
export function clean(m) {
  if (!m || typeof m !== 'object' || typeof m.id !== 'string' || m.id.length > 40) return null;
  const T = ['dawn', 'morning', 'day', 'afternoon', 'evening', 'dusk', 'night'], W = ['clear', 'cloudy', 'rain', 'fog', 'storm', 'snow'];
  const env = m.env && T.includes(m.env.time) && W.includes(m.env.weather) ? { time: m.env.time, weather: m.env.weather } : null;
  return { id: m.id, name: txt(m.name, 30) || 'Fahrer', d: num(m.d, 0, 1e6), v: num(m.v, 0, 30), p: num(m.p, 0, 2500), wkg: num(m.wkg, 0, 25), cad: num(m.cad, 0, 200, 0), look: cleanLook(m.look), env, pause: m.pause === true, odo: num(m.odo, 0, 1e7), lat: m.lat == null ? null : num(m.lat, -4, 4), gid: m.gid ? txt(m.gid, 24) : null };
}

// Immer nur EIN Fahrt-Kanal je Gerät: Liefen zwei (z. B. alte Fahrt nicht sauber beendet, Fahrt schnell neu gestartet),
// räumte jeder beim Neuverbinden den gleichnamigen Kanal des anderen ab – beide flogen dann alle 12 s im Wechsel raus.
let current = null;
export function joinRoute(routeId, me) {
  // Der alte Kanal muss beim Server ganz abgemeldet sein, bevor der neue beitritt (die Abmeldung gilt sonst dem neuen)
  let prevGone = Promise.resolve(); try { if (current) prevGone = current.leave() || prevGone; } catch (e) { }
  const peers = new Map(); let ch = null, timer = null, sweep = null, closed = false, offSb = null, restart = null;
  const api = { peers, status: 'off', sent: 0, recv: 0, sendNow() { }, onChange: null, onEnv: null, onStatus: null, // Gezielte Nachrichten an einen Mitspieler (Ride On, Duell-Herausforderung)
    async emit(t, to, data = {}) { try { ch?.send({ type: 'broadcast', event: 'mp', payload: await ID.seal({ ...data, t, to }, sid) }); } catch (e) { } },
    onMp: null,
    async sendEnv(gid, env) { try { ch?.send({ type: 'broadcast', event: 'env', payload: await ID.seal({ gid, env }, sid) }); } catch (e) { } }, leave() { closed = true; if (current === api) current = null; offSb?.(); clearInterval(timer); clearInterval(sweep); const c = ch; ch = null; peers.clear(); return c ? client().then(sb => withTimeout(sb.removeChannel(c), 5000)).catch(() => { }) : Promise.resolve(); } };
  current = api;
  if (!loggedIn() || !access().ok) { api.status = 'nologin'; return api; }
  if (online.profile?.public_profile === false || online.profile?.stealth) { api.status = 'private'; return api; } // privat bzw. unsichtbar: nicht senden
  let tries = 0;
  const boot = async () => {
    await prevGone; if (closed) return;
    if (NET.standby) { api.status = 'standby'; api.onStatus?.('standby'); return; }
    let sb; try { sb = await client(); await Promise.all([withTimeout(realtimeAuth(), 10000, 'Anmeldung'), withTimeout(identReady(), 15000, 'Sitzung')]); } // gleichzeitig: schneller verfügbar nach dem Start
    catch (e) { if (closed) return; console.warn('Live:', e.message); noteFail('Fahrt'); api.status = NET.standby ? 'standby' : 'error'; api.onStatus?.(api.status); if (!NET.standby) setTimeout(() => { if (!closed && !ch) boot(); }, [3000, 6000, 12000][Math.min(2, tries++)]); return; }
    if (closed) return;
    const topic = 'ride:' + String(routeId).replace(/[^\w:-]/g, '').slice(0, 60);
    // Die Bibliothek gibt einen noch offenen (oder gerade schließenden) Kanal gleichen Namens zurück, statt einen neuen anzulegen.
    // Darum einen alten Kanal dieser Strecke erst vollständig entfernen, sonst scheitert das Beitreten still.
    const purge = async () => { for (const c of sb.getChannels().filter(c => c.topic === 'realtime:' + topic)) { try { await sb.removeChannel(c); } catch (e) { } } };
    const mk = () => { const c = sb.channel(topic, { config: { private: true, broadcast: { self: false, ack: false }, presence: { key: sid } } }); bind(c); return c; };
    const bind = ch => {
    ch.on('broadcast', { event: 'pos' }, async ({ payload }) => {
      if (payload?.f === sid || payload?.id === sid) return;
      const r = await ID.open(payload, { maxAge: 120e3 }); if (!r || closed) return;
      const m = clean({ ...r.data, id: r.sid }); if (!m || m.id === sid) return; api.recv++;
      if (r.name != null) m.name = r.name; m.uid = r.uid; m.verified = r.ok; // Name nur vom Server (bzw. „Unbestätigt“)
      const known = peers.has(m.id);
      if (!known && peers.size >= 40) return; // Obergrenze gegen Fluten
      peers.set(m.id, { ...m, t: performance.now() });
      if (!known) api.onChange?.();
    });
    ch.on('presence', { event: 'leave' }, ({ key }) => { if (peers.delete(key)) api.onChange?.(); });
    ch.on('presence', { event: 'join' }, ({ key }) => { if (key !== sid) setTimeout(() => api.sendNow?.(), 300); }); // neuer Mitfahrer sieht einen sofort
    ch.on('broadcast', { event: 'mp' }, async ({ payload: env }) => {
      const r = await ID.open(env, { maxAge: 120e3 }); if (!r || (ID.ID.mode === 'on' && !r.ok)) return;
      const m = { ...r.data, from: r.sid, name: r.name ?? r.data.name };
      if ((m.to !== sid && !(['emo', 'elim'].includes(m.t) && m.to === '*')) || typeof m.from !== 'string' || m.from.length > 40 || !['rideon', 'ch', 'emo', 'item', 'elim'].includes(m.t)) return; // emo: Geste an alle auf der Strecke
      const kind = (m.t === 'item' ? ['banana', 'cloud', 'tire'] : ['chase', 'defend', 'sprint']).includes(m.kind) ? m.kind : null;
      api.onMp?.({ t: m.t, from: m.from, name: txt(m.name, 30) || 'Fahrer', kind, id: txt(m.id, 16), e: txt(m.e, 8), sid: txt(m.sid, 40) });
    });
    // Gruppenfahrt: Tageszeit/Wetter vom Gastgeber
    ch.on('broadcast', { event: 'env' }, async ({ payload: env }) => {
      const r = await ID.open(env, { maxAge: 120e3 }); if (!r || (ID.ID.mode === 'on' && !r.ok)) return;
      const m = { ...r.data, from: r.sid }; const T = ['dawn', 'morning', 'day', 'afternoon', 'evening', 'dusk', 'night'], W = ['clear', 'cloudy', 'rain', 'fog', 'storm', 'snow'];
      if (!m || typeof m.gid !== 'string' || typeof m.from !== 'string' || !T.includes(m.env?.time) || !W.includes(m.env?.weather)) return;
      api.onEnv?.(m.gid, { time: m.env.time, weather: m.env.weather }, m.from);
    });
    };
    // Standby (zu viele Fehlversuche): Kanal schließen und warten; beim Fortsetzen (Tipp auf den grauen Punkt) frisch beitreten
    restart = async () => { if (closed) return; clearInterval(timer); await purge(); await withTimeout(realtimeAuth(), 10000).catch(() => { }); if (closed || NET.standby) return; ch = mk(); setSt('connecting'); sub(); };
    await purge(); if (closed) return;
    ch = mk();
    const setSt = st => { api.status = st; api.onStatus?.(st); };
    setSt('connecting');
    // Bei Fehlern oder Verbindungsabbruch nach kurzer Pause neu beitreten
    const sub = () => { const c = ch; let failed = false; try { c.subscribe(async (st, err) => {
      if (closed || c !== ch) return; // veralteter Kanal (nach Neuaufbau) oder Fahrt beendet
      if (st === 'SUBSCRIBED') {
        setSt('on'); api.wasOn = true; tries = 0; clearInterval(timer); failed = false; setTimeout(() => { if (!closed && c === ch && c.state === 'joined') noteOk(); }, 20000); // erst nach 20 s stabil zählt der Aufbau als geglückt import('./connlog.js').then(L => L.log('ok', 'Fahrt', 'Fahrt-Kanal verbunden'));
        try { await ch.track({ since: Date.now() }); } catch (e) { }
        // Allein auf der Strecke: nur alle 10 s senden (spart Echtzeit-Nachrichten), sobald jemand dazukommt: jede Sekunde
        let n = 0; const others = () => { try { return Object.keys(ch.presenceState?.() || {}).some(k => k !== sid); } catch (e) { return true; } };
        const tx = async force => { const s = me(); if (!s) return; if (force !== true && !others() && (n++ % 10)) return; api.sent++; try { ch.send({ type: 'broadcast', event: 'pos', payload: await ID.seal(s, sid) }); } catch (e) { } };
        api.sendNow = () => tx(true); // z. B. direkt nach dem Beamen, damit die anderen einen sofort an der neuen Stelle sehen
        tx(true); timer = setInterval(tx, 1000);
      } else if ((st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') && !failed) {
        failed = true; clearInterval(timer); setSt('error'); import('./connlog.js').then(L => L.log('bad', 'Fahrt', 'Fahrt-Kanal: ' + st + (err ? ' – ' + err.message : ''))); if (err) console.warn('Live:', st, err.message);
        // Erst abwarten: meist verbindet die Bibliothek den Kanal selbst wieder. Nur einen weiterhin toten Kanal ersetzen.
        setTimeout(async () => { if (closed || c !== ch) return; if (c.state === 'joined') { failed = false; return; } noteFail('Fahrt'); if (NET.standby) return; await purge(); await realtimeAuth().catch(() => { }); if (closed) return; ch = mk(); sub(); }, api.wasOn ? 12000 : 6000);
      }
    }); } catch (e) { setSt('error'); console.warn('Live:', e.message); setTimeout(async () => { if (closed || NET.standby) return; noteFail('Fahrt'); await purge(); ch = mk(); sub(); }, 5000); } };
    sub();
    sweep = setInterval(() => { let c = false; for (const [k, p] of peers) if (performance.now() - p.t > 30000) { peers.delete(k); c = true; } if (c) api.onChange?.(); }, 3000);
  };
  boot().catch(e => console.warn('Live:', e.message));
  offSb = bus.on('netstandby', async on => {
    if (closed) return;
    if (on) { clearInterval(timer); const c = ch; ch = null; api.status = 'standby'; api.onStatus?.('standby'); if (c) client().then(sb => withTimeout(sb.removeChannel(c), 4000)).catch(() => { }); }
    else if (restart) restart(); else boot().catch(() => { });
  });
  return api;
}
