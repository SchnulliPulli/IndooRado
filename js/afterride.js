// Nach dem Speichern einer Fahrt: Weltreise, Begleittier, Verschleiß, gemeinsame Vorhaben, Gebiete und Neuigkeiten für Freunde
import { profile, progress } from './state.js';
import { toast, bus } from './util.js';
import { kv } from './db.js';
import { BADGES, curveLabel } from './analysis.js';

// Teil 1 (vor der XP-Summe): alles, was auf diesem Gerät liegt. Liefert Zeilen für die XP-Liste.
export async function afterLocal(ride, S) {
  const km = ride.sum.dist / 1000, out = [];
  const pk = profile.pet?.show !== false && profile.pet?.kind;
  if (pk && km > .05) { const { petStage } = await import('./worldpet.js'), P = progress.petKm ||= {}, a = petStage(P[pk] || 0); P[pk] = +((P[pk] || 0) + km).toFixed(2); const b = petStage(P[pk]); if (b > a) ride.petUp = { kind: pk, stage: b }; }
  const T = await import('./trip.js'), tr = T.addTripKm(km, ride.date);
  if (tr) { ride.trip = tr; if (tr.cities.length) out.push(['🌍 Weltreise: neue Stempel', tr.cities.length * 40]); if (tr.done) out.push(['🌍 Weltreise geschafft', 300]); }
  if (profile.wearOn !== false) (await import('./care.js')).addWear(km, /rain|storm|snow/.test(S.env?.weather || '') || /gravel|dirt|trail/.test(S.route.surface || ''), ride.sum.asc);
  if (S.elimRes) ride.elim = S.elimRes; if (S.tttRes) ride.ttt = S.tttRes; if (S.boss?.done) ride.boss = { kind: S.boss.kind, name: S.boss.name, lv: S.boss.lv, won: S.boss.hp <= 0 };
  return out;
}

/* ---------- Teil 2: Online (nur angemeldet). Aufträge warten bei fehlendem Netz und werden später nachgeholt; doppelt zählt der Server nicht ---------- */
const add = async j => { const q = await kv.get('afterQ', []); q.push(...j.map(x => ({ ...x, at: Date.now() }))); await kv.set('afterQ', q.slice(-60)); };
export async function afterOnline(ride) {
  const O = await import('./online/client.js'); if (!O.hasStoredSession() || ride.demoDevices || ride.beamed) return;
  const km = +(ride.sum.dist / 1000).toFixed(2), jobs = [], F = profile.feedShare || {}, uid = O.online.user?.id || null;
  if (km >= .5) {
    jobs.push({ k: 'quests', ride: ride.id, km, legs: legTimes(ride) });
    const { turfField } = await import('./turf.js'), f = turfField(ride.routeId); if (f) jobs.push({ k: 'turf', ride: ride.id, km, field: f });
    if (F.ride) jobs.push({ k: 'feed', kind: 'ride', ref: ride.id, data: { title: ride.routeName, txt: ride.workoutName || '', km, dur: ride.sum.dur, hm: ride.sum.asc } });
  }
  if (F.record) { const pr = (ride.prs || []).filter(k => [60, 300, 1200, 3600].includes(+k)).slice(-1)[0], cl = (ride.climbs || []).find(c => c.pr);
    if (pr) jobs.push({ k: 'feed', kind: 'record', ref: ride.id, data: { title: `Neuer Bestwert über ${curveLabel(pr)}`, txt: ride.routeName } });
    else if (cl) jobs.push({ k: 'feed', kind: 'record', ref: ride.id, data: { title: `Bestzeit: ${cl.name}`, txt: ride.routeName } }); }
  if (F.badge) for (const b of (ride.newBadges || []).slice(0, 3)) { const B = BADGES.find(x => x.id === b); if (B) jobs.push({ k: 'feed', kind: 'badge', ref: b, data: { title: B.name, txt: B.desc } }); }
  if (F.trip && ride.trip?.cities.length) jobs.push({ k: 'feed', kind: 'trip', ref: `${ride.trip.id}-${ride.trip.idx.at(-1)}-${ride.id}`, data: { title: ride.trip.cities.at(-1), txt: (await import('./trip.js')).trip(ride.trip.id)?.name } });
  if (jobs.length) { await add(jobs.map(j => ({ ...j, uid }))); await flush(); }
}
// Zeit bis zu jedem vollen Kilometer (Staffel: eine Etappe zählt ab dem Start der Fahrt)
const legTimes = ride => { const out = []; let k = 1; for (let i = 0; i < ride.samples.length && k <= 200; i++) while (ride.samples[i].d >= k * 1000 && k <= 200) { out.push(i + 1); k++; } return out; };
let busy = false;
export async function flush() {
  if (busy) return; const q = await kv.get('afterQ', []); if (!q.length) return;
  const O = await import('./online/client.js'); if (!O.loggedIn() || !O.access().ok) return;
  busy = true; const left = [];
  try {
    const sb = await O.client();
    for (const j of q) {
      if (Date.now() - j.at > 6 * 864e5) continue; if (j.uid && j.uid !== O.online.user.id) { left.push(j); continue; }
      let r; try { r = await run(sb, j); } catch (e) { r = { error: e }; }
      if (r?.error && /fetch|network|timeout|load failed/i.test(r.error.message || '')) left.push(j);
    }
    const now = await kv.get('afterQ', []); await kv.set('afterQ', [...left, ...now.slice(q.length)]);
  } finally { busy = false; }
}
async function run(sb, j) {
  if (j.k === 'feed') return sb.rpc('feed_post', { p_kind: j.kind, p_ref: j.ref, p_data: j.data });
  if (j.k === 'turf') { const r = await sb.rpc('turf_add', { p_field: j.field, p_ride: j.ride, p_km: j.km }); if (r.data?.taken) toast('🗺️ Dein Team hat ein Gebiet erobert!', 5000); return r; }
  const L = await sb.rpc('quest_list'); if (L.error) return L;
  for (const q of L.data || []) {
    if (q.done_at || !q.joined || Date.parse(q.created_at) > j.at) continue; let t = null;
    if (q.kind === 'relay') { const g = Math.ceil(q.goal_km); if (!q.my_turn || j.km < q.goal_km) continue; t = j.legs?.[g - 1]; if (!t) continue; }
    const r = await sb.rpc('quest_add', { p_id: q.id, p_ride: j.ride, p_km: j.km, p_time: t }); if (r.error) return r;
    if (!r.data?.ok) continue; bus.emit('quests');
    if (r.data.done) toast(q.kind === 'relay' ? `🏁 Staffel „${q.title}“ ist im Ziel!` : `🌍 Gemeinsam am Ziel: ${q.title}`, 6000);
    else if (q.kind === 'relay') { toast(`🏃 Etappe geschafft! Der Stab in „${q.title}“ geht weiter`, 5000); if (r.data.next) import('./push.js').then(P => P.pushTo(r.data.next, 'relay', null, { k: 'turn', title: q.title })).catch(() => { }); }
  }
  return {};
}
export function initAfter() { bus.on('online', () => setTimeout(() => flush().catch(() => { }), 1500)); addEventListener('online', () => setTimeout(() => flush().catch(() => { }), 3000)); }
