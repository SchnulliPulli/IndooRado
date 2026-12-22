// Abenteuer während der Fahrt: Flow-Leiste, Actionszenen, Portale und Etappenwahl, Zufallsereignisse, Foto-Safari.
// ride.js ruft advInit (Start), advTick (je Rechenschritt), advErg (Zielwatt bei ERG) und advHud (Anzeige) auf.
// Alles ist Zugabe: Strecke, Physik, Zeit und Wertung bleiben unverändert, nur XP kommen dazu.
import { $, clamp } from './util.js';
import { tr } from './i18n.js';
import { profile, progress, saveProgress } from './state.js';
import { sound, music } from './sound.js';

const xp = (S, n) => { S.bonusXp = (S.bonusXp || 0) + n; };
const pAvg = (S, n = 8) => { const a = S.p3.slice(-n); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; };
const at = (S, d) => S.route.loop ? ((d % S.route.total) + S.route.total) % S.route.total : d;
const rnd = (a, b) => (a + Math.random() * (b - a)) * (profile.playRate || 1); // Abstände in Metern; „Verrückt“ halbiert sie
// Nur in freien Fahrten ohne Wettbewerb
const freeRide = S => !S.wo && !S.group && !S.race && !S.tt && !S.boss && !S.elim && !S.ttt && !S.videoOn && !S.tour && !S.daily;
const N = t => tr(t) || t;

export function advInit(S, H) {
  const A = S.adv = { H, flow: { v: 0, on: false, m: 0, q: 0, c: 0, cq: 0, t: 0, n: 0 }, ema: 0 };
  const indoor = S.route.theme?.indoor, o = S.odo || 0;
  A.actAt = o + rnd(2000, 3000); A.evAt = o + rnd(900, 1700); A.safAt = o + rnd(600, 1300);
  A.portRoute = S.route.id === 'b-portal' && freeRide(S); A.seen = [S.route.themeKey];
  if (A.portRoute) { A.legs = Array.from({ length: Math.round(S.route.total / 4000) - 1 }, (_, i) => (i + 1) * 4000); A.leg = A.legs.findIndex(d => d > S.dist + 50); if (A.leg < 0) A.leg = A.legs.length; }
  else A.portAt = o + rnd(3200, 5200);
  A.okPortal = !indoor && S.route.builtin && !S.route.zones && !S.route.video; A.indoor = indoor;
  const pb = $('#portBar', S.el), sb = $('#safBtn', S.el);
  if (pb) pb.onclick = e => { const b = e.target.closest('[data-po]'); if (b && A.port?.two) choose(S, +b.dataset.po); };
  if (sb) sb.onclick = () => snap(S);
  const key = e => { if ((e.key === 'f' || e.key === 'F') && A.saf && !e.target.closest?.('input,textarea')) snap(S); };
  document.addEventListener('keydown', key); S.offs.push(() => { document.removeEventListener('keydown', key); music.flow = false; });
}

export function advTick(S, pw, cad, dt, first) {
  const A = S.adv; if (!A || !S.world || S.swapping) return;
  A.ema += (pw - A.ema) * Math.min(1, dt / (A.ema ? 240 : 1)); // Durchschnitt der letzten Minuten
  flowTick(S, pw, cad, dt);
  if (S.finished || S.world.photo) return;
  const free = freeRide(S) && !profile.kidSafe;
  if (A.port || (free && A.okPortal)) portalTick(S);
  if (A.scene) sceneTick(S, dt); else if (free && profile.actionScenes !== false && !A.indoor && S.odo > A.actAt && calm(S, 900)) sceneStart(S);
  if (profile.events !== false && !S.race && !S.tt && !A.indoor && !S.videoOn) eventTick(S);
  if (profile.safari !== false && !S.gameOff && !S.race && !S.tt && !A.indoor && !S.videoOn) safariTick(S);
}
// Gerade nichts anderes los? (Abzweig, Portal, Ziel, Tunnel)
const calm = (S, need) => { const A = S.adv, R = S.route; return !S.onFork && !S.forkCur && !A.scene && !S.chase && !(A.port && A.port.rem < need) && !(A.portRoute && A.legs[A.leg] - S.dist < need) && (R.loop || R.total - S.dist > need + 200) && !R.tunnelAt(at(S, S.dist), 60) && !(A.portAt && S.world && profile.portals !== false && A.okPortal && A.portAt - S.odo > 0 && A.portAt - S.odo < need * .7); };

/* ---------- Flow: gleichmäßiges Treten lädt die Leiste ---------- */
function flowTick(S, pw, cad, dt) {
  const F = S.adv.flow; if (profile.flow === false || profile.kid) { if (F.on) flowSet(S, false); F.v = 0; return; }
  const seg = S.lastSeg; if (seg !== F.seg) { F.seg = seg; F.m = 0; } // neues Intervall: neu einpendeln
  const p = pAvg(S, 3), k = Math.min(1, dt / 9); if (!F.m) { F.m = p; F.q = 0; F.c = cad || 0; F.cq = 0; }
  F.q += ((p - F.m) ** 2 - F.q) * k; F.m += (p - F.m) * k; F.cq += (((cad || 0) - F.c) ** 2 - F.cq) * k; F.c += ((cad || 0) - F.c) * k;
  const cv = Math.sqrt(F.q) / Math.max(40, F.m), sd = Math.sqrt(F.cq), good = S.v > 1 && F.m > profile.ftp * .35 && F.c > 55 && cv < .13 && sd < 5.5, q = good ? clamp(1.5 - cv * 6 - sd * .08, .35, 1) : 0;
  F.v = clamp(F.v + (good ? q / 95 : -1 / (F.on ? 14 : 26)) * dt, 0, 1); if (F.on) F.t += dt;
  if (!F.on && F.v >= 1) flowSet(S, true); else if (F.on && F.v < .4) flowSet(S, false);
}
function flowSet(S, on) {
  const F = S.adv.flow, H = S.adv.H; F.on = on; music.flow = on;
  if (on) { F.n++; S.flows = (S.flows || 0) + 1; sound.flowUp?.(); if (F.n <= 5) { xp(S, 15); H.xpPop('+15 XP Flow'); } H.flash('🌊 Flow! Du trittst wie ein Uhrwerk', 2600); }
}

/* ---------- Actionszenen ---------- */
export const advErg = S => S.adv?.scene && !S.adv.scene.end ? S.adv.scene.target : null;
async function sceneStart(S, force) {
  const A = S.adv, ftp = profile.ftp || 200; A.actAt = S.odo + rnd(4200, 6500); if (!A.starting && pAvg(S, 20) < ftp * .3 && !force) { A.actAt = S.odo + 400; return; } if (A.starting) return; A.starting = true;
  try {
    const M = await import('./worldchase.js'), W = S.world; if (A.scene || !W || S.swapping) return;
    const catchIt = force === 'hare' || (!force && (A.scN || 0) % 3 === 2), [kind, ic, name] = catchIt ? ['hare', '🐇', 'Goldhase'] : force?.length === 3 ? force : M.sceneFor(W.route.themeKey, W.winterly); A.scN = (A.scN || 0) + 1;
    const base = clamp(A.ema || ftp * .7, ftp * .55, ftp * .92), target = Math.round(base * 1.07 / 5) * 5;
    W.chase?.dispose(); const C = W.chase = M.makeChaser(W, kind); A.scene = { kind, ic, name, target, t: 0, dur: catchIt ? 75 : 50, gap: catchIt ? -32 : 34, hare: catchIt, W, warnT: 0 }; C.gap = A.scene.gap; C.show(true);
    A.H.flash(catchIt ? `🐇 ${N('Fang den Goldhasen!')} ${target} W` : `${ic} ${N(name)}: ${N('Weg hier!')} ${target} W`, 3200); A.H.cine(2.4, catchIt ? 0 : 6); if (kind === 'dino') sound.roar?.(1, Math.PI); else if (kind === 'avalanche' || kind === 'rock') sound.thunder?.(.8); else sound.warn?.();
    const b = $('#chaseBar', S.el); if (b) { b.hidden = false; $('.cb-ic', b).textContent = ic; }
  } finally { A.starting = false; }
}
function sceneTick(S, dt) {
  const A = S.adv, C = A.scene, W = S.world, ch = W?.chase, b = $('#chaseBar', S.el); if (!ch || C.W !== W || S.onFork) return sceneOff(S);
  C.t += dt; const rel = pAvg(S) / C.target;
  if (!C.end) {
    if (C.t > 3.5) C.gap += C.hare ? clamp((rel - .93) * 11, -2.5, 1.5) * dt : clamp((rel - .95) * 22, -3.2, 2.6) * dt; // Hase: näher kommen, sonst: Abstand halten
    if (C.hare) { C.gap = Math.max(-60, C.gap); if (C.gap > -2.5) finish(S, true); else if (C.t > C.dur) finish(S, false); }
    else { C.gap = Math.min(60, C.gap); if (C.gap <= 0) finish(S, false); else if (C.t > C.dur) finish(S, true);
      const th = [22, 10].find(x => C.gap < x && !(C.looked ||= {})[x]); if (th) { C.looked[th] = true; A.H.cine(1.7, 6); }
      if (C.gap < 14) { W.shake = Math.max(W.shake || 0, .35 * (1 - C.gap / 14)); if (C.t - C.warnT > 3) { C.warnT = C.t; C.kind === 'dino' ? sound.roar?.(.9, Math.PI) : sound.warn?.(); } } }
  } else { C.gap += C.v * dt; if (performance.now() > C.end) return sceneOff(S); }
  ch.gap = C.gap;
  if (b && !C.end) { const k = C.hare ? clamp(1 + C.gap / 45, 0, 1) : clamp(C.gap / 45, 0, 1); $('.cb-fill', b).style.width = (k * 100).toFixed(1) + '%'; $('.cb-m', b).textContent = `${C.target} W · ${Math.max(0, Math.ceil(C.dur - C.t))} s`; b.classList.toggle('close', !C.hare && C.gap < 12); }
}
function finish(S, won) {
  const A = S.adv, C = A.scene, H = A.H; C.end = performance.now() + 2600; const b = $('#chaseBar', S.el); if (b) b.hidden = true;
  if (won) { const n = C.hare ? 30 : 25; xp(S, n); S.actWon = (S.actWon || 0) + 1; progress.actWins = (progress.actWins || 0) + 1; saveProgress(); H.xpPop(`+${n} XP`); sound.fanfare?.();
    H.flash(C.hare ? `🐇 Goldhase gefangen! +${n} XP` : `🏃 ${N('Entkommen!')} ${C.ic} ${N(C.name)} · +${n} XP`, 3000); C.v = C.hare ? 0 : -9; if (C.hare) { S.world.chase.show(false); S.world.highlight?.('summit', { dist: S.dist }); } else { C.v = 14; H.cine(2.2, 6); } }
  else { H.flash(C.hare ? '🐇 Der Goldhase ist weg. Nächstes Mal!' : `${C.ic} ${N(C.name)}: ${N('Überrollt! Weiterfahren, nichts passiert.')}`, 2800); C.v = C.hare ? -16 : -14; if (!C.hare) { S.world.shake = Math.max(S.world.shake || 0, 1.3); sound.thunder?.(1); } }
}
function sceneOff(S) { const A = S.adv; A.scene?.W?.chase?.show(false); A.scene = null; A.actAt = Math.max(A.actAt, S.odo + 2500); const b = $('#chaseBar', S.el); if (b && !S.chase) b.hidden = true; }

/* ---------- Portale und Etappenwahl ---------- */
function choose(S, i) { const P = S.adv.port; if (!P) return; P.sel = i; S.world.portal?.select(i); sound.shift?.(true); portBar(S); }
function portBar(S) { const P = S.adv.port, b = $('#portBar', S.el); if (!b) return; if (!P?.two || P.rem > 650) { b.hidden = true; return; } b.hidden = false; const m = String(Math.max(0, Math.round(P.rem / 10) * 10)); if ($('.num', b).textContent !== m) $('.num', b).textContent = m;
  b.querySelectorAll('[data-po]').forEach((x, i) => { const w = P.W[P.keys[i]], t = `${i ? '' : '⬅ '}${w[0]} ${N(w[1])}${i ? ' ➡' : ''}`; if (x.textContent !== t) x.textContent = t; x.setAttribute('aria-pressed', String(P.sel === i)); }); }
// Nächste Welt vorbereiten, sobald das Portal in Sicht ist: Strecke im Leerlauf umrechnen, bei zwei Portalen nacheinander
function preload(S, P) {
  P.pre = {}; import('./worldseason.js').catch(() => { }); const idle = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 3000 }) : setTimeout(f, 200), L = [...P.keys];
  const next = () => { const k = L.shift(); if (!k || S.adv?.port !== P) return; P.pre[k] = P.M.routeAs(S.route.id, k).catch(() => null); P.pre[k].then(() => idle(next)); }; idle(next);
}
async function portalTick(S) {
  const A = S.adv, R = S.route;
  if (!A.port) {
    let tgt = null; if (A.portRoute) { const d = A.legs[A.leg]; if (d == null) return; if (S.dist > d + 60) { A.leg++; return; } if (d - S.dist < 900) tgt = { at: d, dist: true }; }
    else if (S.foreign) tgt = { at: A.backAt ??= S.odo + 1500, back: true };
    else if (profile.portals !== false && A.portAt - S.odo < 800) { const d = S.dist + A.portAt - S.odo; if (A.scene || S.onFork || S.world.forks?.forks?.some(f => { const x = at(S, d); return x > f.d0 - 80 && x < f.d1 + 80; }) || R.tunnelAt(at(S, d), 80) || (!R.loop && d > R.total - 2600)) { A.portAt += 400; return; } tgt = { at: A.portAt }; }
    if (!tgt || A.pLoad) return; A.pLoad = true;
    try { const M = await import('./worldportal.js'); const keys = tgt.back ? [R.themeKey] : M.pickWorlds(A.portRoute ? 2 : 1, A.seen); if (!keys.length) { A.seen = [R.themeKey]; return; } A.port = { ...tgt, keys, two: keys.length > 1, sel: Math.random() < .5 ? 0 : 1, W: M.WORLDS, M, rem: 999 }; if (!A.port.two) A.port.sel = 0; }
    finally { A.pLoad = false; } return;
  }
  const P = A.port; P.rem = P.at - (P.dist ? S.dist : S.odo);
  if (Math.abs(P.rem) > 1000 || (S.onFork && P.rem < 150)) { if (S.onFork && !P.dist) { P.at += 300; if (S.world.portal) { S.world.portal.dispose(); S.world.portal = null; P.W3 = null; } return; } if (P.rem < -30 || P.rem > 1000) { portOff(S); return; } }
  if (P.rem < 450 && !P.back && !P.pre) preload(S, P);
  if (P.rem < 450 && P.W3 !== S.world) { P.W3 = S.world; const d = at(S, S.dist + P.rem); S.world.portal = P.M.makePortal(S.world, d, P.keys.map((key, i) => ({ key, lat: P.two ? (i ? 3.1 : -3.1) : 0, on: i === P.sel })), P.back); if (!P.two) A.H.flash(P.back ? '↩️ Portal zurück in deine Welt' : `✨ ${N('Portal voraus:')} ${P.W[P.keys[0]][0]} ${N(P.W[P.keys[0]][1])}`, 2600); }
  if (P.two && P.rem < 90 && P.latWas == null) { P.latWas = S.latT ?? 1.5; } if (P.latWas != null) S.latT = P.sel ? 3.1 : -3.1;
  portBar(S);
  if (P.rem <= 0) {
    const key = P.back ? null : P.keys[P.sel], w = key && P.W[key]; if (P.latWas != null) { S.latT = P.latWas; S.lat = Math.max(.3, P.latWas); }
    A.scene && sceneOff(S); safOff(S); A.ev = null; sound.portal?.(); portOff(S); const ok = await A.H.swap(key, P.pre?.[key]); if (!S.alive) return;
    if (key && ok) { A.seen.push(key); if (A.seen.length > 12) A.seen = [R.themeKey, key]; xp(S, 20); S.portals = (S.portals || 0) + 1; A.H.xpPop('+20 XP Portal'); A.H.flash(`${w[0]} ${N('Willkommen:')} ${N(w[1])}`, 3000); (progress.worlds ||= {})[key] = (progress.worlds[key] || 0) + 1; saveProgress(); A.backAt = A.portRoute ? null : S.odo + 1500; }
    if (A.portRoute) A.leg++; else if (!key) { A.backAt = null; A.portAt = S.odo + rnd(7000, 10000); }
    A.evAt = Math.max(A.evAt, S.odo + 300); A.safAt = Math.max(A.safAt, S.odo + 250);
  }
}
function portOff(S) { const A = S.adv; if (S.world?.portal) { S.world.portal.dispose(); S.world.portal = null; } A.port = null; const b = $('#portBar', S.el); if (b) b.hidden = true; if (!A.portRoute && !S.foreign && A.portAt < S.odo) A.portAt = S.odo + rnd(7000, 10000); }

/* ---------- Zufallsereignisse ---------- */
async function eventTick(S) {
  const A = S.adv, W = S.world;
  if (A.ev) { const E = A.ev; if (E.W !== W) { A.ev = null; return; } const rem = E.at - S.odo; if (!E.told && rem < 55) { E.told = true; A.H.flash(E.ic + ' ' + N(E.txt), 3200); E.sound?.(sound); xp(S, 5); (progress.events ||= {})[E.id] = (progress.events[E.id] || 0) + 1; } if (rem < -90) { W.events?.dispose(); W.events = null; A.ev = null; A.evAt = S.odo + rnd(1300, 2700); } return; }
  if (S.odo < A.evAt || A.evLoad || !calm(S, 420)) return; A.evLoad = true;
  try { const M = await import('./worldevents.js'); if (S.world !== W || S.swapping) return; const E = M.nextEvent(W, S.dist + 230, A.evSeen ||= [], new Date().getMonth()); if (!E) { A.evAt = S.odo + 60; return; } A.ev = { ...E, W, at: S.odo + 230 }; }
  finally { A.evLoad = false; }
}

/* ---------- Foto-Safari ---------- */
async function safariTick(S) {
  const A = S.adv, W = S.world, X = A.saf;
  if (X) { if (X.W !== W) return safOff(S); X.rem = X.at - S.odo; if (!X.told && X.rem < 110) { X.told = true; A.H.flash(`📸 ${N('Seltenes Tier:')} ${X.sp[1]} ${N(X.sp[2])}. ${N('Tippe auf die Kamera, wenn es nah ist!')}`, 3400); } if (X.rem < -4) { if (!X.done) snap(S, true); if (X.rem < -40) safOff(S); } return; }
  if (S.odo < A.safAt || A.safLoad || !calm(S, 260)) return; A.safLoad = true;
  try { const M = await import('./worldsafari.js'); if (S.world !== W || S.swapping) return; const sp = await M.pick(W); const an = sp && M.makeAnimal(W, sp, S.dist + 170); if (!an) { A.safAt = S.odo + 40; return; } W.safari?.dispose(); W.safari = an; A.saf = { sp, W, M, at: S.odo + 170, an, rem: 170 }; }
  finally { A.safLoad = false; }
}
function safOff(S) { const A = S.adv; if (A.saf) { A.saf.W.safari?.dispose(); A.saf.W.safari = null; A.saf = null; A.safAt = S.odo + rnd(1400, 2600); } const b = $('#safBtn', S.el); if (b) b.hidden = true; }
async function snap(S, auto) {
  const A = S.adv, X = A.saf; if (!X || X.done || (!auto && X.rem > 100)) return; X.done = true; const b = $('#safBtn', S.el); if (b) b.hidden = true;
  const stars = auto ? 1 : X.rem < 32 ? 3 : X.rem < 60 ? 2 : 1, img = X.M.photo(S.world, X.an, stars); sound.shutter?.();
  const r = await X.M.keep(X.sp, img, stars, S.route.name).catch(() => null); if (!r || !S.alive) return; const n = r.isNew ? 30 : r.better ? 15 : 5; xp(S, n); A.H.xpPop(`+${n} XP Safari`);
  A.H.flash(`${X.sp[1]} ${N(X.sp[2])} ${'⭐'.repeat(stars)}${r.isNew ? ' · ' + N('neu im Album!') : ''} (${r.have}/${r.all})`, 3200);
}

/* ---------- Anzeige ---------- */
export function advHud(S) {
  const A = S.adv; if (!A) return; const F = A.flow, el = S.el, b = $('#flowBar', el), g = $('#flowGlow', el), W = S.world;
  if (W) W.flowK = (W.flowK || 0) + ((F.on ? .55 + .45 * F.v : 0) - (W.flowK || 0)) * .18;
  if (b) { const show = profile.flow !== false && F.v > .04 && S.state === 'riding'; if (b.hidden === show) b.hidden = !show; if (show) { $('i', b).style.width = (F.v * 100).toFixed(0) + '%'; b.classList.toggle('on', F.on); } }
  if (g) { const on = F.on && !W?.post; if (g.hidden === on) g.hidden = !on; }
  portBar(S);
  const s = $('#safBtn', el), X = A.saf; if (s) { const on = !!X && !X.done && X.rem < 100 && X.rem > -4; if (s.hidden === on) s.hidden = !on; if (on) { const k = X.rem < 32 ? 3 : X.rem < 60 ? 2 : 1; s.dataset.k = k; $('b', s).textContent = '📸 ' + X.sp[1]; $('span', s).textContent = '⭐'.repeat(k); } }
}
// Zum Testen (nur localhost): Szene, Ereignis oder Portal sofort auslösen
if (location.hostname === 'localhost') window.__adv = { scene: (S, k) => sceneStart(S, k), portal: (S, m = 300) => { S.adv.portAt = S.odo + m; }, ev: S => { S.adv.evAt = 0; }, saf: S => { S.adv.safAt = 0; } };
