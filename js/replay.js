// Sieger-Replay: zeichnet die letzten Sekunden jedes Bildes auf und spielt sie nach Sprint oder Zieleinlauf
// in Zeitlupe aus mehreren Kameras ab, mit Zielfoto in dem Moment, in dem die Linie überfahren wird.
import { profile } from './state.js';
const KEEP = 14; // Sekunden Aufzeichnung
export function makeReplay() { return { buf: [], t: 0, on: null }; }
export function recFrame(P, w, dt) {
  P.t += dt; const L = P.buf.at(-1); if (L && P.t - L.t < 1 / 32) return;
  P.buf.push({ t: P.t, dist: w.dist, lat: w.lat, v: w.v, crank: w.crank, sprint: w.sprint, power: w.power, npcs: w.npcs?.map(n => ({ ...n })) || null }); while (P.buf.length && P.t - P.buf[0].t > KEEP) P.buf.shift();
}
export const replayOk = kind => { const m = profile.replay ?? 'all'; return m !== 'off' && (m === 'all' || kind === 'finish') && !(profile.reduceMotion === true || (profile.reduceMotion !== false && matchMedia('(prefers-reduced-motion: reduce)').matches)) && !document.documentElement.classList.contains('calm'); };
// Spielt [Linie − before, Linie + after] Sekunden; Kameras: Rückblick, Seite, erhöht von hinten, zum Schluss von vorn mit Zielbogen
export function playReplay(P, { el, lineD, before = 3.2, after = 1.1, speed = .4, title, onPhoto }) {
  return new Promise(res => {
    const B = P.buf; if (B.length < 40 || P.on) return res(false);
    let k = B.length - 1; for (let i = 0; i < B.length; i++) if (Math.abs(B[i].dist - lineD) < Math.abs(B[k].dist - lineD)) k = i;
    const tl = B[k].t, a = Math.max(B[0].t, tl - before), b = Math.min(B.at(-1).t, tl + after); if (b - a < 1) return res(false);
    const o = document.createElement('div'); o.className = 'rpl'; o.innerHTML = '<div class="rpl-b"></div><div class="rpl-t"><i></i><b>REPLAY</b><span></span></div><div class="rpl-b"></div><button class="btn sm" type="button">Überspringen ›</button>'; o.querySelector('span').textContent = title || ''; el.appendChild(o); el.classList.add('replaying');
    const end = ok => { if (!P.on) return; P.on = null; o.remove(); el.classList.remove('replaying'); res(ok); };
    P.on = { frames: B.slice(), a, b, tl, t: a, hold: 0, speed, onPhoto, end, i: 0, cut: -1, wall: 0 }; o.querySelector('button').onclick = () => end(true);
  });
}
// Ein Replay-Bild; liefert den Zustand für world.update oder null, wenn nichts läuft
export function replayFrame(P, world, dt) {
  const R = P.on; if (!R) return null; R.wall += dt; if (R.wall > 25) { R.end(true); return null; }
  const near = Math.abs(R.t - R.tl) < .45, sp = near ? R.speed * .45 : R.speed; // kurz vor der Linie noch langsamer
  if (!R.shot && R.t >= Math.min(R.tl, R.b - .02)) { R.shot = true; R.photo = true; R.hold = 1.1; }
  if (R.hold > 0) R.hold -= dt; else R.t += dt * sp;
  if (R.t >= R.b) { R.t = R.b; if ((R.tail = (R.tail || 0) + dt) > .5) { R.end(true); return null; } }
  const F = R.frames; while (R.i < F.length - 2 && F[R.i + 1].t <= R.t) R.i++; const A = F[R.i], C = F[R.i + 1] || A, k = Math.max(0, Math.min(1, (R.t - A.t) / Math.max(.001, C.t - A.t))), mixD = (a, b) => Math.abs(b - a) > 30 ? b : a + (b - a) * k, L = (a, b) => a + (b - a) * k;
  const u = (R.t - R.a) / (R.b - R.a), cut = R.t >= R.tl - .5 ? 3 : u < .3 ? 0 : u < .55 ? 1 : 2, view = [6, 2, 1, 5][cut];
  if (cut !== R.cut) { R.cut = cut; world.camInit = false; } world.cine = { until: performance.now() + 400, view };
  const n = world.npcs?.length || 0; return { dist: mixD(A.dist, C.dist), lat: L(A.lat, C.lat), v: A.v, crank: L(A.crank, C.crank), sprint: A.sprint, power: A.power, npcs: A.npcs && A.npcs.length === n ? A.npcs.map((q, i) => { const w = C.npcs?.[i] || q; return { d: mixD(q.d, w.d), lat: L(q.lat, w.lat), v: q.v, crank: L(q.crank, w.crank) }; }) : null };
}
// Nach dem Zeichnen: im Moment der Linie das Zielfoto schießen
export function replayAfter(P) { const R = P.on; if (R?.photo) { R.photo = false; try { R.onPhoto?.(); } catch (e) { console.warn('Zielfoto', e); } } }
