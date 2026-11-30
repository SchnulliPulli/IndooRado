// Party-Items (aktivierbare Erweiterung): Spaß-Gegenstände aus Geschenkboxen auf der Strecke, die man gegen echte
// Mitspieler einsetzt. Nur aktiv, wenn man es in den Einstellungen (bzw. der Gastgeber in der Gruppenfahrt) einschaltet,
// nie bei Workouts. Wirkung beim Getroffenen: kurz weniger Vortrieb, Bildwackeln – nur wenn er Party-Items selbst an hat.
import { profile } from './state.js';
import { gapOf } from './npc.js';

export const PARTY = {
  banana: { icon: '🍌', name: 'Bananenschale', txt: 'Wer hinter dir fährt, rutscht kurz aus', hit: { f: .55, dur: 3.5, msg: 'hat dir eine Bananenschale hingelegt – rutsch!' } },
  cloud: { icon: '⛈️', name: 'Gewitterwolke', txt: 'Regnet 6 s über dem Führenden ab', hit: { f: .75, dur: 6, msg: 'schickt dir eine Gewitterwolke!' } },
  tire: { icon: '🎯', name: 'Zielreifen', txt: 'Trifft den nächsten Fahrer vor dir', hit: { f: .4, dur: 2.5, msg: 'hat dich mit einem Zielreifen erwischt!' } },
  shield: { icon: '🛡️', name: 'Schutzschild', txt: '12 s sicher vor allen Items' },
  tail: { icon: '🌪️', name: 'Rückenwind', txt: '6 s +15 % Vortrieb' },
};
export const PARTY_KEYS = Object.keys(PARTY);
export const partyOn = S => !S.gameOff && !S.wo && (S.group ? S.group.settings?.party === true : profile.partyItems === true);
const remotes = S => (S.field || []).filter(n => n.remote && S.live?.peers.has(n.id));

// Item einsetzen; false = Item bleibt (kein Ziel in Reichweite)
export function partyUse(S, H, k) {
  const it = PARTY[k]; if (!it) return false;
  if (k === 'shield') { S.partyShield = S.t + 12; H.flash(`🛡️ Schutzschild an: 12 s`, 1800); return true; }
  if (k === 'tail') { S.partyBoost = S.t + 6; H.flash(`🌪️ Rückenwind! 6 s +15 %`, 1800); return true; }
  const rs = remotes(S).map(n => ({ n, g: gapOf(S.route, n.d, S.dist) }));
  let t = null;
  if (k === 'banana') t = rs.filter(x => x.g < -2 && x.g > -150).sort((a, b) => b.g - a.g)[0];
  if (k === 'tire') t = rs.filter(x => x.g > 2 && x.g < 400).sort((a, b) => a.g - b.g)[0];
  if (k === 'cloud') t = rs.filter(x => x.g > 2).sort((a, b) => b.g - a.g)[0];
  if (!t) { H.flash(`${it.icon} Kein Mitspieler in Reichweite – ${it.name} bleibt für später`, 2200); return false; }
  S.live.emit('item', t.n.id, { kind: k });
  S.partySent = (S.partySent || 0) + 1;
  H.flash(`${it.icon} ${it.name} → ${t.n.name}`, 2000); H.emoFly?.(it.icon);
  return true;
}
// Ein Mitspieler trifft mich
export function partyRecv(S, H, m) {
  if (!partyOn(S)) return;
  const it = PARTY[m.kind]; if (!it?.hit) return;
  if (S.partyShield && S.t < S.partyShield) { H.flash(`🛡️ Schild hält: ${it.icon} von ${m.name} abgeprallt`, 2000); return; }
  S.partyHit = { f: it.hit.f, until: S.t + it.hit.dur, k: m.kind };
  S.partyGot = (S.partyGot || 0) + 1;
  H.flash(`${it.icon} ${m.name} ${it.hit.msg}`, 2600); H.emoFly?.(it.icon); H.sound?.pass?.();
  if (S.world) S.world.shake = m.kind === 'tire' ? 1.6 : 1;
  try { navigator.vibrate?.(m.kind === 'tire' ? [60, 30, 60] : 40); } catch (e) { }
}
// Faktor für den Vortrieb (Physik)
export function partyFactor(S) {
  let f = 1;
  if (S.partyHit && S.t < S.partyHit.until) f *= S.partyHit.f;
  if (S.partyBoost && S.t < S.partyBoost) f *= 1.15;
  return f;
}
