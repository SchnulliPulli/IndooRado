// Gym-Begleiter: animierte Strichfiguren für die Übungsanleitungen (reines SVG mit SMIL-Animation, keine Bilddateien).
// Eine Bewegung besteht aus 2–5 Schlüsselposen; dazwischen wird über die Gelenkwinkel interpoliert, damit Arme und Beine
// beim Beugen ihre Länge behalten. Koordinaten: x nach rechts, y nach oben, Boden bei y = 6, Figur schaut nach rechts.
// Winkel in Grad: 0 = nach vorne (rechts), 90 = nach oben, -90 = nach unten, 180 = nach hinten.
import { moreMoves, OWN } from './figmoves.js';
import { rehaMoves } from './figreha.js';
const TL = 26, UA = 14, FA = 13, TH = 18, SH = 18, LT = TH, LS = SH, HEAD = 5.5;
const rad = d => d * Math.PI / 180;
const pt = (p, a, l) => [p[0] + l * Math.cos(rad(a)), p[1] + l * Math.sin(rad(a))];
const ang = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI;
// Zweigliedrige Kette von p zu Ziel t (Längen l1, l2); bend wählt die Lösung: f vorne, b hinten, u oben, d unten
function ik(p, t, l1, l2, bend) {
  let dx = t[0] - p[0], dy = t[1] - p[1], d = Math.hypot(dx, dy); const mx = l1 + l2 - .01;
  if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; } if (d < .01) d = .01;
  const base = Math.atan2(dy, dx), al = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const j1 = [p[0] + l1 * Math.cos(base + al), p[1] + l1 * Math.sin(base + al)], j2 = [p[0] + l1 * Math.cos(base - al), p[1] + l1 * Math.sin(base - al)];
  const k = { f: j => j[0], b: j => -j[0], u: j => j[1], d: j => -j[1] }[bend || 'f'];
  const j = k(j1) >= k(j2) ? j1 : j2; return [ang(p, j), ang(j, [p[0] + dx, p[1] + dy])];
}
// Wie ik, aber mit fester Beugerichtung (sg = Vorzeichen des Beugewinkels)
const ikc = (p, t, l1, l2, sg) => { const r = ['f', 'b', 'u', 'd'].map(q => ik(p, t, l1, l2, q)); return r.find(([m, n]) => nrm(n - m) * sg >= -.01) || r[0]; };
// Pose in Winkel auflösen (Hände/Füße als Ziele werden über die Kette in Winkel umgerechnet), damit die Interpolation stimmt
const ST = { x: 60, y: 43, t: 90, a1: -88, f1: -88, a2: -92, f2: -92, l1: -88, s1: -90, l2: -92, s2: -90, hd: 0, tl: TL };
function solve(p0) {
  const p = { ...ST, hdx: 0, lean: 90, ...p0 }; p.ikd = {}; const c = p.c ??= p.t > 115 && p.t < 250 && p0.ft1 <= 30 || p.t < -90 ? -1 : 1; // c: Blickrichtung (-1 = Bauchlage, Kopf links), bestimmt die Beugerichtung von Ellbogen und Knie
  const H = [p.x, p.y], S = pt(H, p.t, p.tl);
  if (p.front) { p.a2f ??= p.a1; p.f2f ??= p.f1; p.l2f ??= p.l1; p.s2f ??= p.s1; p.qa2f ??= p.qa1; p.qf2f ??= p.qf1; p.ql2f ??= p.ql1; p.qs2f ??= p.qs1; if (p.W1) { p.ikd.a1 = p.W1; p.ikd.a2f = p.W2 || [2 * p.x - p.W1[0], p.W1[1]]; const S = pt(H, p.lean, p.tl), Sr = pt(S, p.lean - 90, 7); [p.a1, p.f1] = ik(Sr, p.W1, UA, FA, p.eb || 'd'); p.a2f = p.a1; p.f2f = p.f1; if (p.W2) { const [a, f] = ik(pt(S, p.lean + 90, 7), p.W2, UA, FA, p.eb || 'd'); p.a2f = 180 - a; p.f2f = 180 - f; } } return p; } // W1 vorne: rechte Hand als Ziel, links gespiegelt
  for (const i of [1, 2]) {
    const W = p['W' + i] || (p['w' + i] && [S[0] + p['w' + i][0], S[1] + p['w' + i][1]]);
    if (W) { p.ikd['a' + i] = W; [p['a' + i], p['f' + i]] = ikc(S, W, UA, FA, p['es' + i] ?? p.es ?? c); }
    const A = p0['l' + i] != null && !p.quad ? null : p['A' + i]; // fester Winkel geht vor
    if (A) { p.ikd['l' + i] = A; [p['l' + i], p['s' + i]] = ikc(H, A, TH * (p.ls ?? 1), SH * (p.ls ?? 1), p['ks' + i] ?? p.ks ?? -c); }
    p['ft' + i] ??= A && A[1] <= 9 ? 0 : p['s' + i] + 90 * c; // aufgesetzter Fuß steht flach
  }
  return p;
}
// Gelenkpunkte einer aufgelösten Pose
function joints(p) {
  const H = [p.x, p.y], TH = LT * (p.ls ?? 1), SH = LS * (p.ls ?? 1); // ls < 1: Beine perspektivisch verkürzt
  if (p.front) { // Vorderansicht: Arme und Beine spiegelbildlich
    const ln = p.lean ?? 90, S = pt(H, ln, p.tl), Sr = pt(S, ln - 90, 7), Sl = pt(S, ln + 90, 7), Hr = [H[0] + 4.5, H[1]], Hl = [H[0] - 4.5, H[1]];
    const Er = pt(Sr, p.a1, UA * (p.qa1 ?? 1)), Wr = pt(Er, p.f1, FA * (p.qf1 ?? 1)), El = pt(Sl, 180 - (p.a2f ?? p.a1), UA * (p.qa2f ?? 1)), Wl = pt(El, 180 - (p.f2f ?? p.f1), FA * (p.qf2f ?? 1));
    const Kr = pt(Hr, p.l1, TH * (p.ql1 ?? 1)), Ar = pt(Kr, p.s1, SH * (p.qs1 ?? 1)), Kl = pt(Hl, 180 - (p.l2f ?? p.l1), TH * (p.ql2f ?? 1)), Al = pt(Kl, 180 - (p.s2f ?? p.s1), SH * (p.qs2f ?? 1)), Hd = pt(S, ln, HEAD + 2); Hd[0] += p.hdx || 0;
    return { H, S, Hd, K1: Kr, K2: Kl, seg: [[Hl, Hr], [Sl, Sr], [S, H], [Sr, Er], [Er, Wr], [Sl, El], [El, Wl], [Hr, Kr], [Kr, Ar], [Hl, Kl], [Kl, Al]], W1: Wr, W2: Wl, A1: Ar, A2: Al, far: [] };
  }
  const S = pt(H, p.t, p.tl), Hd = pt(S, p.t + p.hd, HEAD + 2), M = pt(pt(H, p.t, p.tl / 2), p.t + 90, p.bow || 0); // bow: Rücken runden (+/−)
   Hd[0] += p.hdx || 0;
  const E1 = pt(S, p.a1, UA * (p.qa1 ?? 1)), W1 = pt(E1, p.f1, FA * (p.qf1 ?? 1)), E2 = pt(S, p.a2, UA * (p.qa2 ?? 1)), W2 = pt(E2, p.f2, FA * (p.qf2 ?? 1));
  const K1 = pt(H, p.l1, TH * (p.ql1 ?? 1)), A1 = pt(K1, p.s1, SH * (p.qs1 ?? 1)), K2 = pt(H, p.l2, TH * (p.ql2 ?? 1)), A2 = pt(K2, p.s2, SH * (p.qs2 ?? 1));
  const T1 = pt(A1, p.ft1 ?? p.s1 + 90, 5), T2 = pt(A2, p.ft2 ?? p.s2 + 90, 5);
  // Reihenfolge: zuerst die hintere (blasse) Seite, dann Rumpf, dann die vordere Seite
  return { H, S, Hd, seg: [[S, E2], [E2, W2], [H, K2], [K2, A2], [A2, T2], [S, M], [M, H], [H, K1], [K1, A1], [A1, T1], [S, E1], [E1, W1]], far: [0, 1, 2, 3, 4], W1, W2, A1, A2, K1, K2 };
}
// Zwischenbild: Gelenke gehen den kürzesten Weg über ihre natürliche Beugung; aufgesetzte Hände und Füße bleiben stehen
const nrm = d => ((d + 180) % 360 + 360) % 360 - 180, mix = (a, b, k) => a + (b - a) * k;
const LIMB = [['a1', 'f1', 0], ['a2', 'f2', 0], ['l1', 's1', 1], ['l2', 's2', 1], ['a2f', 'f2f', 0], ['l2f', 's2f', 1]];
function lerpP(a, b, k) {
  const o = { ...b }; for (const key in a) if (typeof a[key] === 'number' && typeof b[key] === 'number') o[key] = mix(a[key], b[key], k);
  const H = [o.x, o.y], Ha = [a.x, a.y], Hb = [b.x, b.y], S = pt(H, o.t, o.tl), Sa = pt(Ha, a.t, a.tl), Sb = pt(Hb, b.t, b.tl);
  for (const [u, v, leg] of LIMB) {
    if (a[u] == null || b[u] == null) continue; const fa = nrm(a[v] - a[u]), fb = nrm(b[v] - b[u]), ta = a.ikd[u], tb = b.ikd[u];
    const fl = leg ? 'flatl' : 'flat';
    if (a[fl] || b[fl] || a['fl' + u] || b['fl' + u]) { for (const w of [u, v]) { const qa = a['q' + w] ?? 1, qb = b['q' + w] ?? 1, X = mix(qa * Math.cos(rad(a[w])), qb * Math.cos(rad(b[w])), k), Z = mix(qa * Math.sin(rad(a[w])), qb * Math.sin(rad(b[w])), k); o[w] = Math.atan2(Z, X) * 180 / Math.PI; o['q' + w] = Math.max(.05, Math.hypot(X, Z)); } continue; } // Bewegung zum Betrachter hin: Glied wird verkürzt
    o[u] = ta || tb ? a[u] + nrm(b[u] - a[u]) * k : mix(a[u], b[u], k); o[v] = o[u] + mix(fa, fb, k);
    if (!ta || !tb || a.c !== b.c) continue;
    if (o.front) { const e = (Math.abs(fa) > Math.abs(fb) ? a : b).eb || 'd', T = [mix(ta[0], tb[0], k), mix(ta[1], tb[1], k)], Sh = pt(pt(H, o.lean, o.tl), o.lean - 90, u === 'a1' ? 7 : -7); if (u === 'a1') [o.a1, o.f1] = ik(Sh, T, UA, FA, e); else { const m = ik([-Sh[0], Sh[1]], [-T[0], T[1]], UA, FA, e); [o.a2f, o.f2f] = m; } continue; }
    const g = (leg ? o.ls : 1) ?? 1, l1 = (leg ? TH : UA) * g, l2 = (leg ? SH : FA) * g, P = leg ? H : S, Pa = leg ? Ha : Sa, Pb = leg ? Hb : Sb; let T;
    if (Math.hypot(ta[0] - tb[0], ta[1] - tb[1]) < 4) T = [mix(ta[0], tb[0], k), mix(ta[1], tb[1], k)];
    else if (leg && ta[1] < 12 && tb[1] < 12) { const d = (tb[0] - ta[0]) * a.c, w = u === 'l1' ? 'l2' : 'l1', oa = a.ikd[w], ob = b.ikd[w]; T = [mix(ta[0], tb[0], k), mix(ta[1], tb[1], k) + (Math.abs(d) > 5 && (d > 0 || oa && ob && Math.abs(oa[0] - ob[0]) < 4) ? Math.sin(k * Math.PI) * 4 : 0)]; } // Schritt: Fuß hebt ab
    else { const w = ang(Pa, ta), d = nrm(ang(Pb, tb) - w); T = pt(P, w + d * k, mix(Math.hypot(ta[0] - Pa[0], ta[1] - Pa[1]), Math.hypot(tb[0] - Pb[0], tb[1] - Pb[1]), k)); }
    [o[u], o[v]] = ikc(P, T, l1, l2, Math.sign(Math.abs(fa) > Math.abs(fb) ? fa : fb) || (leg ? -a.c : a.c));
  }
  return o;
}
const ease = k => k * k * (3 - 2 * k);
const f1 = v => (Math.round(v * 10) / 10);
const X = v => f1(v), Y = v => f1(90 - v);
// Geräte an der Hand bzw. am Körper je Bild
function gear(j, p, kind) {
  const out = [], W = [j.W1, j.W2];
  const hand = (i, fn) => { if (i === 0 || kind === 'db') fn(W[i]); };
  if (kind === 'bb') { // Langhantel: Scheibe von der Seite (vorne als Stange zwischen den Händen)
    if (p.front) out.push(['line', [j.W2[0] - 10, j.W2[1]], [j.W1[0] + 10, j.W1[1]], 'bar'], ['circle', [j.W1[0] + 11, j.W1[1]], 5, 'plate'], ['circle', [j.W2[0] - 11, j.W2[1]], 5, 'plate']);
    else out.push(['circle', W[0], 6.5, 'plate']);
  } else if (kind === 'db' || kind === 'db1') { for (const i of [0, 1]) hand(i, w => { const u = pt([0, 0], p.da || 0, 3.5), a = [w[0] - u[0], w[1] - u[1]], b = [w[0] + u[0], w[1] + u[1]]; out.push(['line', a, b, 'bar'], ['circle', a, 2.2, 'plate'], ['circle', b, 2.2, 'plate']); }); }
  else if (kind === 'kb') out.push(['circle', [W[0][0], W[0][1] - 4], 4.2, 'plate']);
  else if (kind === 'medball') out.push(['circle', [(W[0][0] + W[1][0]) / 2, (W[0][1] + W[1][1]) / 2], 4.5, 'ball']);
  else if (kind === 'wheel') out.push(['circle', [W[0][0], W[0][1] - 3], 3.5, 'plate']);
  else if (kind === 'kbup') out.push(['circle', [W[0][0], W[0][1] + 4.5], 4.2, 'plate']);
  else if (kind === 'lat') out.push(['line', [60, W[0][1]], [60, 92], 'cable'], ['line', [W[1][0] - 3, W[1][1]], [W[0][0] + 3, W[0][1]], 'bar']);
  else if (kind === 'pband') out.push(['line', W[0], W[1], 'band']);
  else if (kind === 'mball' && p.bx != null) out.push(['circle', [p.bx, p.by], 5, 'ball']);
  else if (kind === 'pez' && p.bx != null) out.push(['circle', [p.bx, p.by], 9, 'pez']);
  if (p.anchor) out.push(['line', W[0], p.anchor, p.lm ? 'bar' : p.cable ? 'cable' : 'band']);
  if (p.kneeband) out.push(['line', [j.K1[0] - 1, j.K1[1] + 1], p.kneeband, 'band']);
  if (p.legband) out.push(['line', j.K1, j.K2, 'band']);
  if (p.belt) { out.push(['line', [j.H[0] + 3, j.H[1] - 2], [j.H[0] + 7, Math.max(9, j.H[1] - 17)], 'cable']); out.push(['circle', [j.H[0] + 7, Math.max(9, j.H[1] - 17)], 4.5, 'plate']); }
  if (p.xc) out.push(['line', W[0], [12, 86], 'cable'], ['line', W[1], [108, 86], 'cable']);
  if (p.pad) out.push(['line', [j.K1[0] + 3, j.K1[1] - 3], [j.A1[0], j.A1[1] - 3], 'bar']);
  if (p.pend) out.push(['line', j.S, p.pend, 'bar']);
  if (p.stick) out.push(['line', [j.H[0] - 3, j.H[1] - 2], [j.Hd[0] - 6, j.Hd[1] + 5], 'bar']);
  if (p.sled) out.push(['line', [j.A1[0] - 4, j.A1[1] - 8], [j.A1[0] + 4, j.A1[1] + 8], 'bar']);
  return out;
}
const PROP = {
  bench: (x = 25, w = 50, h = 16) => `<rect x="${x}" y="${Y(h + 6)}" width="${w}" height="3" rx="1" class="pf"/><path d="M${x + 4} ${Y(h + 3)}V${Y(6)}M${x + w - 4} ${Y(h + 3)}V${Y(6)}" class="pl"/>`,
  box: (x, w, h) => `<rect x="${x}" y="${Y(h + 6)}" width="${w}" height="${h}" rx="1.5" class="pf"/>`,
  bar: (y, x1 = 35, x2 = 90) => `<path d="M${x1} ${Y(y)}H${x2}" class="pb"/>`,
  bars: (y, x = 52) => `<path d="M${x} ${Y(y)}h18M${x + 4} ${Y(y)}V${Y(6)}M${x + 14} ${Y(y)}V${Y(6)}" class="pl"/>`,
  wall: x => `<path d="M${x} ${Y(90)}V${Y(6)}" class="pw"/>`,
  ball: (x, y, r) => `<circle cx="${x}" cy="${Y(y)}" r="${r}" class="pball"/>`,
  seat: (x, y, back) => `<path d="M${x - 9} ${Y(y)}h18M${x} ${Y(y)}V${Y(6)}${back ? `M${x - 9} ${Y(y)}l${back}` : ''}" class="pl"/>`,
  incline: () => `<path d="M30 ${Y(44)}L62 ${Y(20)}M62 ${Y(20)}V${Y(6)}M40 ${Y(36)}V${Y(6)}" class="pl"/>`,
  slope: () => `<path d="M48 ${Y(36)}L86 ${Y(8)}" class="pl"/>`,
};
// Bewegungsmuster: Schlüsselposen + Geräte + Kulisse
const stand = (o = {}) => ({ A1: [62, 7], A2: [58, 7], ...o });
const ly = (o = {}) => ({ x: 61, y: 27, t: 180, A1: [80, 7], A2: [78, 7], kb: 'u', ...o }); // Rückenlage auf der Bank
const floorSup = (o = {}) => ({ x: 52, y: 9.5, t: 180, A1: [70, 7], A2: [68, 7], kb: 'u', ...o }); // Rückenlage am Boden, Knie gebeugt
const plankHi = (o = {}) => ({ x: 63.6, y: 22.1, t: 155, W1: [40, 7], W2: [38, 7], A1: [96, 7], A2: [95.6, 7.2], kb: 'u', eb: 'u', ft1: -160, ft2: -160, c: -1, ...o });
const plankLo = (o = {}) => ({ x: 60.5, y: 11, t: 173.5, W1: [40, 7], W2: [38, 7], A1: [96, 7], A2: [95.6, 7.2], kb: 'u', eb: 'u', ft1: -160, ft2: -160, c: -1, ...o });
const quad = (o = {}) => ({ x: 66, y: 25, t: 166, W1: [41, 7], W2: [39, 7], l1: -90, s1: 0, l2: -92, s2: 0, ft1: 0, ft2: 0, c: -1, quad: 1, ...o });
const plankR = (o = {}) => ({ x: 56.4, y: 22.1, t: 25, W1: [80, 7], W2: [82, 7], A1: [24, 7], A2: [24.4, 7.2], ft1: -20, ft2: -20, ...o }); // Stütz mit Blick nach rechts
const hinge = (o = {}) => ({ x: 52, y: 38, t: 32, A1: [60, 7], A2: [57, 7], a1: -90, f1: -90, a2: -92, f2: -92, ...o });
const squatLo = (o = {}) => ({ x: 46, y: 24, t: 58, A1: [64, 7], A2: [61, 7], ...o });
const F = (o = {}) => ({ front: 1, a1: -82, f1: -84, l1: -86, s1: -88, ...o }); // Vorderansicht
export const PAT = {
  squat: { k: [stand({ w1: [-3, 1], w2: [-4, 1], es: -1, eb: 'd' }), squatLo({ w1: [-3, 1], w2: [-4, 1], es: -1, eb: 'd' })], g: 'bb' },
  frontsquat: { k: [stand({ w1: [6, 0], w2: [5, 0], eb: 'd' }), squatLo({ t: 70, w1: [6, 0], w2: [5, 0], eb: 'd' })], g: 'db' },
  goblet: { k: [stand({ w1: [7, -7], w2: [6, -7], eb: 'd' }), squatLo({ t: 66, w1: [7, -7], w2: [6, -7], eb: 'd' })], g: 'kb' },
  bwsquat: { k: [stand(), squatLo({ a1: 0, f1: 0, a2: 2, f2: 2 })] },
  jumpsquat: { k: [squatLo({ a1: -120, f1: -100, a2: -122, f2: -102 }), stand({ y: 51, A1: [63, 16], A2: [59, 16], a1: 70, f1: 80, a2: 72, f2: 82, ft1: -40, ft2: -40 })] },
  legpress: { k: [{ x: 42, y: 26, t: 128, A1: [68, 52], A2: [66, 52], a1: -80, f1: -60, a2: -82, f2: -62, sled: 1 }, { x: 42, y: 26, t: 128, A1: [56, 44], A2: [54, 44], a1: -80, f1: -60, a2: -82, f2: -62, sled: 1 }], p: `<path d="M22 ${Y(30)}L36 ${Y(20)}H50" class="pl"/>` },
  lunge: { k: [stand(), { x: 57, y: 25, t: 90, A1: [76, 7], A2: [38, 11], kb2: 'd', ft2: -60 }], g: 'db' },
  splitsquat: { k: [{ x: 58, y: 40, t: 88, A1: [73, 7], A2: [36, 24], kb2: 'd', ft2: 180 }, { x: 55, y: 26, t: 80, A1: [73, 7], A2: [36, 24], kb2: 'd', ft2: 180 }], g: 'db', p: PROP.box(22, 18, 15) },
  stepup: { k: [{ x: 60, y: 38, t: 92, A1: [76, 23], A2: [56, 7] }, { x: 72, y: 56, t: 90, A1: [76, 23], A2: [66, 26], kb2: 'f' }], g: 'db', p: PROP.box(64, 26, 16) },
  legext: { k: [{ x: 46, y: 28, t: 98, l1: 0, s1: -92, l2: 2, s2: -94, a1: -70, f1: -60, a2: -72, f2: -62 }, { x: 46, y: 28, t: 98, l1: 0, s1: -8, l2: 2, s2: -10, a1: -70, f1: -60, a2: -72, f2: -62 }], p: PROP.seat(46, 26, '-6 -26') },
  legcurl: { k: [{ x: 56, y: 26, t: 180, l1: -2, s1: 0, l2: 0, s2: 2, a1: 180, f1: -90, a2: 182, f2: -92 }, { x: 56, y: 26, t: 180, l1: -2, s1: 105, l2: 0, s2: 107, a1: 180, f1: -90, a2: 182, f2: -92 }], p: PROP.bench(22, 60, 18) },
  hipthrust: { k: [{ x: 50, y: 12, t: 158, A1: [72, 7], A2: [70, 7], kb: 'u', w1: [12, -3], w2: [12, -3] }, { x: 52, y: 25, t: 178, A1: [72, 7], A2: [70, 7], kb: 'u', w1: [26, -1], w2: [26, -1] }], g: 'bb', p: PROP.bench(14, 20, 14) },
  bridge: { k: [floorSup({ a1: 0, f1: 0, a2: 0, f2: 0 }), floorSup({ x: 49.4, y: 21, t: 206, a1: 0, f1: 0, a2: 0, f2: 0 })] },
  calf: { k: [stand({ a1: -90, f1: -90 }), stand({ y: 47, A1: [62, 11], A2: [58, 11], ft1: -30, ft2: -30 })], g: 'db' },
  wallsit: { k: [{ x: 48, y: 25, t: 90, A1: [67, 7], A2: [64, 7], a1: -60, f1: -40, a2: -62, f2: -42 }, { x: 48, y: 24.6, t: 90, A1: [67, 7], A2: [64, 7], a1: -60, f1: -40, a2: -62, f2: -42 }], p: PROP.wall(44) },
  swing: { k: [hinge({ x: 50, y: 37, t: 38, A1: [62, 7], A2: [58, 7], a1: -110, f1: -112, a2: -112, f2: -114 }), stand({ a1: 2, f1: 2, a2: 0, f2: 0 })], g: 'kb' },
  deadlift: { k: [{ x: 48, y: 31, t: 32, A1: [62, 7], A2: [59, 7], a1: -88, f1: -88, a2: -90, f2: -90 }, stand()], g: 'bb' },
  rdl: { k: [hinge({ x: 49, y: 40, t: 15, A1: [60, 7], A2: [58, 7], a1: -86, f1: -86, a2: -88, f2: -88 }), stand()], g: 'bb' },
  goodmorning: { k: [stand({ w1: [-3, 1], w2: [-4, 1], es: -1 }), hinge({ x: 50, y: 41, t: 12, w1: [-3, 1], w2: [-4, 1], es: -1 })], g: 'bb' },
  backext: { k: [{ x: 58, y: 32, t: 238, c: -1, A1: [84, 11], A2: [82, 11], a1: 200, f1: 80, a2: 198, f2: 78, ft1: -120, ft2: -120, bow: -3 }, { x: 58, y: 32, t: 143, c: -1, A1: [84, 11], A2: [82, 11], a1: 105, f1: -15, a2: 103, f2: -17, ft1: -120, ft2: -120, bow: 0 }], p: PROP.slope() },
  superman: { k: [{ x: 60, y: 9, t: 180, a1: 180, f1: 180, a2: 182, f2: 182, l1: 0, s1: 0, l2: 0, s2: 0, ft1: -90, ft2: -90 }, { x: 60, y: 9, t: 170, a1: 165, f1: 165, a2: 167, f2: 167, l1: 8, s1: 10, l2: 8, s2: 10, ft1: -80, ft2: -80 }] },
  row: { k: [hinge({ x: 52, y: 39, t: 30, a1: -90, f1: -90, a2: -92, f2: -92 }), hinge({ x: 52, y: 39, t: 30, W1: [68, 40], W2: [66, 40], eb: 'u' })], g: 'bb' },
  dbrow: { k: [hinge({ x: 56, y: 40, t: 15, A1: [64, 7], A2: [46, 7], W2: [82, 24], eb2: 'u', a1: -90, f1: -90 }), hinge({ x: 56, y: 40, t: 15, A1: [64, 7], A2: [46, 7], W2: [82, 24], eb2: 'u', W1: [66, 42], eb1: 'u' })], g: 'kbH', p: PROP.bench(72, 24, 14) },
  seatedrow: { k: [{ x: 40, y: 16, t: 80, A1: [78, 14], A2: [76, 14], kb: 'u', W1: [72, 38], W2: [70, 38], eb: 'b', anchor: [104, 26], cable: 1 }, { x: 40, y: 16, t: 100, A1: [78, 14], A2: [76, 14], kb: 'u', W1: [48, 36], W2: [46, 36], eb: 'b', anchor: [104, 26], cable: 1 }], p: `<path d="M30 ${Y(12)}H58M80 ${Y(22)}V${Y(6)}" class="pl"/>` },
  facepull: { k: [stand({ a1: -12, f1: 2, a2: -14, f2: 0, anchor: [108, 72], cable: 1 }), stand({ a1: 170, f1: 75, a2: 170, f2: 75, qa1: .45, qa2: .45, qf1: .85, qf2: .85, flat: 1, anchor: [108, 72], cable: 1 })], p: PROP.wall(108) },
  pulldown: { k: [{ x: 58, y: 24, t: 95, A1: [78, 7], A2: [76, 7], W1: [62, 78], W2: [60, 78], eb: 'b', anchor: [62, 90], cable: 1 }, { x: 58, y: 24, t: 100, A1: [78, 7], A2: [76, 7], W1: [58, 56], W2: [56, 56], eb: 'b', anchor: [62, 90], cable: 1 }], p: PROP.seat(58, 22) },
  pullup: { k: [{ x: 60, y: 30, t: 92, W1: [62, 83], W2: [60, 83], eb: 'f', l1: -95, s1: -180, l2: -97, s2: -182 }, { x: 59, y: 48, t: 92, W1: [62, 83], W2: [60, 83], eb: 'd', l1: -85, s1: -180, l2: -87, s2: -182 }], p: PROP.bar(83) },
  invrow: { k: [{ x: 72, y: 13, t: 168, W1: [52, 40], W2: [50, 40], A1: [105, 7], A2: [103, 7], eb: 'u', ft1: 60, ft2: 60 }, { x: 72, y: 22, t: 150, W1: [52, 40], W2: [50, 40], A1: [105, 7], A2: [103, 7], eb: 'd', ft1: 60, ft2: 60 }], p: PROP.bar(40, 30, 70) },
  pushup: { k: [plankHi(), plankLo()] },
  kneepushup: { k: [{ x: 65.4, y: 17.6, t: 144, W1: [44, 7], W2: [42, 7], l1: -36, s1: 25, l2: -38, s2: 23, eb: 'u', ft1: 25, ft2: 25 }, { x: 62.2, y: 9.9, t: 170.8, W1: [44, 7], W2: [42, 7], l1: -9, s1: 25, l2: -11, s2: 23, eb: 'u', ft1: 25, ft2: 25 }] },
  inclinepush: { k: [{ x: 66, y: 32, t: 150, W1: [40, 24], W2: [38, 24], A1: [95, 7], A2: [94.5, 7], eb: 'u', ft1: -160, ft2: -160 }, { x: 63, y: 24, t: 163, W1: [40, 24], W2: [38, 24], A1: [95, 7], A2: [94.5, 7], eb: 'u', ft1: -160, ft2: -160 }], p: PROP.bench(24, 26, 16) },
  pike: { k: [{ x: 70, y: 41, t: 215, c: -1, W1: [34, 7], W2: [32, 7], A1: [82, 7], A2: [81, 7], ft1: -170, ft2: -170 }, { x: 64, y: 38, t: 232, c: -1, W1: [34, 7], W2: [32, 7], A1: [82, 7], A2: [81, 7], ft1: -170, ft2: -170 }] },
  dip: { k: [{ x: 60, y: 53, t: 86, W1: [61, 52], W2: [59, 52], eb: 'b', l1: -100, s1: -150, l2: -102, s2: -152 }, { x: 63, y: 36, t: 72, W1: [61, 52], W2: [59, 52], eb: 'b', l1: -100, s1: -150, l2: -102, s2: -152 }], p: PROP.bars(52) },
  benchdip: { k: [{ x: 47, y: 23, t: 90, W1: [41, 24], W2: [39, 24], eb: 'b', A1: [81, 7], A2: [80, 7], kb: 'u' }, { x: 47, y: 11, t: 92, W1: [41, 24], W2: [39, 24], eb: 'b', A1: [81, 7], A2: [80, 7], kb: 'u' }], p: PROP.bench(18, 24, 18) },
  bench: { k: [ly({ W1: [37, 54], W2: [35, 54], eb: 'd' }), ly({ a1: -12, f1: 92, a2: -10, f2: 94 })], g: 'bb', p: PROP.bench() },
  dbbench: { k: [ly({ W1: [37, 54], W2: [35, 54], eb: 'd' }), ly({ a1: -12, f1: 92, a2: -10, f2: 94 })], g: 'db', p: PROP.bench() },
  incline: { k: [{ x: 58, y: 24, t: 145, A1: [78, 7], A2: [76, 7], kb: 'u', W1: [42, 64], W2: [40, 64], eb: 'd' }, { x: 58, y: 24, t: 145, A1: [78, 7], A2: [76, 7], kb: 'u', a1: -55, f1: 90, a2: -53, f2: 92 }], g: 'db', p: PROP.incline() },
  fly: { k: [{ front: 1, a1: 18, f1: 5, l1: -84, s1: -88 }, { front: 1, a1: -45, f1: -120, l1: -84, s1: -88 }], g: 'db' },
  cablefly: { k: [{ front: 1, a1: 25, f1: 12, l1: -82, s1: -88 }, { front: 1, a1: -50, f1: -125, l1: -82, s1: -88 }] },
  ohp: { k: [stand({ w1: [4, 1], w2: [3, 1], eb: 'd' }), stand({ w1: [2, 27], w2: [1, 27], eb: 'd' })], g: 'bb' },
  dbpress: { k: [{ x: 58, y: 25, t: 92, A1: [78, 7], A2: [76, 7], w1: [4, 1], w2: [3, 1], eb: 'd' }, { x: 58, y: 25, t: 92, A1: [78, 7], A2: [76, 7], w1: [2, 27], w2: [1, 27], eb: 'd' }], g: 'db', p: PROP.seat(58, 23) },
  latraise: { k: [{ front: 1, a1: -80, f1: -80, l1: -86, s1: -88 }, { front: 1, a1: 0, f1: -2, l1: -86, s1: -88 }], g: 'db' },
  frontraise: { k: [stand(), stand({ a1: 0, f1: 0, a2: -88, f2: -88 })], g: 'db' },
  rearfly: { k: [F({ y: 40, tl: 11, a1: -92, f1: -92, l1: -78, s1: -98 }), F({ y: 40, tl: 11, a1: 6, f1: 0, l1: -78, s1: -98 })], g: 'db' },
  shrug: { k: [stand(), stand({ tl: 28.5 })], g: 'db' },
  curl: { k: [stand({ a1: -90, f1: -88, a2: -92, f2: -90 }), stand({ a1: -95, f1: 80, a2: -97, f2: 78 })], g: 'db' },
  bbcurl: { k: [stand({ a1: -90, f1: -88, a2: -92, f2: -90 }), stand({ a1: -95, f1: 80, a2: -97, f2: 78 })], g: 'bb' },
  bandcurl: { k: [stand({ a1: -90, f1: -88, a2: -92, f2: -90, anchor: [62, 7] }), stand({ a1: -95, f1: 80, a2: -97, f2: 78, anchor: [62, 7] })] },
  pushdown: { k: [stand({ a1: -96, f1: 5, a2: -98, f2: 3, anchor: [70, 90], cable: 1 }), stand({ a1: -96, f1: -88, a2: -98, f2: -90, anchor: [70, 90], cable: 1 })] },
  skull: { k: [ly({ a1: 96, f1: 96, a2: 94, f2: 94 }), ly({ a1: 100, f1: 205, a2: 98, f2: 203 })], g: 'bb', p: PROP.bench() },
  ohext: { k: [stand({ a1: 96, f1: 96, a2: 94, f2: 94 }), stand({ a1: 98, f1: -115, a2: 96, f2: -117 })], g: 'kb' },
  plank: { k: [{ x: 61, y: 15.5, t: 167, a1: -90, f1: 180, a2: -92, f2: 180, A1: [96, 7], A2: [94, 7], kb: 'u', ft1: -160, ft2: -160 }, { x: 61, y: 15, t: 167.5, a1: -90, f1: 180, a2: -92, f2: 180, A1: [96, 7], A2: [94, 7], kb: 'u', ft1: -160, ft2: -160 }] },
  sideplank: { k: [{ x: 61, y: 16, t: 165, a1: -90, f1: 180, qf1: .7, a2: 92, f2: 92, A1: [96, 7], A2: [95, 8], kb: 'u', ft1: 0, ft2: 0 }, { x: 61, y: 20, t: 160, a1: -90, f1: 180, qf1: .7, a2: 92, f2: 92, A1: [96, 7], A2: [95, 8], kb: 'u', ft1: 0, ft2: 0 }] },
  crunch: { k: [floorSup({ bow: 0, w1: [-2, 5], w2: [-3, 5], eb: 'u' }), floorSup({ t: 150, bow: -3, w1: [-2, 5], w2: [-3, 5], eb: 'u' })] },
  bicycle: { k: [floorSup({ t: 150, A1: undefined, A2: undefined, l1: 112, s1: 0, l2: 18, s2: 14, w1: [-2, 5], w2: [-3, 5], ft1: 80, ft2: 100 }), floorSup({ t: 150, A1: undefined, A2: undefined, l1: 18, s1: 14, l2: 112, s2: 0, w1: [-2, 5], w2: [-3, 5], ft1: 100, ft2: 80 })] },
  legraise: { k: [{ x: 56, y: 9.5, t: 180, a1: 0, f1: 0, a2: 0, f2: 0, l1: 4, s1: 4, l2: 5, s2: 5, ft1: 90, ft2: 90 }, { x: 56, y: 9.5, t: 180, a1: 0, f1: 0, a2: 0, f2: 0, l1: 85, s1: 85, l2: 86, s2: 86, ft1: 180, ft2: 180 }] },
  hangraise: { k: [{ x: 60, y: 43, t: 92, W1: [62, 96], W2: [60, 96], eb: 'f', l1: -92, s1: -95, l2: -94, s2: -97 }, { x: 61, y: 45, t: 98, W1: [62, 96], W2: [60, 96], eb: 'f', l1: 15, s1: -80, l2: 13, s2: -82 }], p: PROP.bar(96) },
  twist: { k: [F({ y: 15, tl: 21, l1: 62, s1: -72, ls: .62, W1: [82, 20], W2: [78, 20] }), F({ y: 15, tl: 21, l1: 62, s1: -72, ls: .62, W1: [62, 27], W2: [58, 27] }), F({ y: 15, tl: 21, l1: 62, s1: -72, ls: .62, W1: [42, 20], W2: [38, 20] }), F({ y: 15, tl: 21, l1: 62, s1: -72, ls: .62, W1: [62, 27], W2: [58, 27] })], g: 'medball' },
  deadbug: { k: [{ x: 56, y: 9.5, t: 180, a1: 92, f1: 92, a2: 88, f2: 88, l1: 90, s1: 0, l2: 88, s2: -2, ft1: 90, ft2: 90 }, { x: 56, y: 9.5, t: 180, a1: 170, f1: 172, a2: 88, f2: 88, l1: 90, s1: 0, l2: 8, s2: 6, ft1: 90, ft2: 90 }] },
  birddog: { k: [quad(), quad({ W1: undefined, a1: 178, f1: 178, l2: 2, s2: 2, ft2: -90 })] },
  mountain: { k: [plankHi({ x: 65, y: 26, t: 163, A1: undefined, l1: -152, s1: -18 }), plankHi({ x: 65, y: 27, t: 162, A1: undefined, A2: undefined, l1: -98, s1: 14, l2: -96, s2: 14 }), plankHi({ x: 65, y: 26, t: 163, A2: undefined, l2: -152, s2: -18 }), plankHi({ x: 65, y: 27, t: 162, A1: undefined, A2: undefined, l1: -98, s1: 14, l2: -96, s2: 14 })] },
  abwheel: { k: [{ x: 72, y: 25, t: 155, c: -1, W1: [47, 10], W2: [45, 10], l1: -92, s1: 0, l2: -94, s2: 0, ft1: 0, ft2: 0 }, { x: 55, y: 15, t: 170, c: -1, W1: [6, 10], W2: [4, 10], l1: -27, s1: 0, l2: -29, s2: 0, ft1: 0, ft2: 0 }], g: 'wheel' },
  pallof: { k: [stand({ w1: [7, -7], w2: [6, -7], eb: 'd', anchor: [110, 46] }), stand({ w1: [26, -6], w2: [25, -6], eb: 'd', anchor: [110, 46] })], p: PROP.wall(110) },
  hollow: { k: [{ x: 58, y: 10, t: 170, a1: 172, f1: 172, a2: 170, f2: 170, l1: 9, s1: 9, l2: 10, s2: 10, ft1: 90, ft2: 90 }, { x: 58, y: 10.5, t: 169, a1: 171, f1: 171, a2: 169, f2: 169, l1: 10, s1: 10, l2: 11, s2: 11, ft1: 90, ft2: 90 }] },
  burpee: { k: [stand({ x: 64, A1: [66, 7], A2: [63, 7] }), squatLo({ x: 52, t: 20, A1: [68, 7], A2: [65, 7], W1: [80, 7], W2: [82, 7] }), plankR(), squatLo({ x: 52, t: 20, A1: [68, 7], A2: [65, 7], W1: [80, 7], W2: [82, 7] }), stand({ x: 64, y: 51, A1: [67, 16], A2: [63, 16], a1: 88, f1: 90, a2: 86, f2: 88, ft1: -40, ft2: -40 })] },
  jack: { k: [{ front: 1, a1: -84, f1: -86, l1: -88, s1: -89 }, { front: 1, y: 41, a1: 60, f1: 75, l1: -68, s1: -70 }] },
  highknees: { k: [stand({ l1: 0, s1: -90, A1: undefined, a1: -30, f1: 40, a2: -140, f2: -100, y: 45 }), stand({ l2: 0, s2: -90, A2: undefined, a2: -30, f2: 40, a1: -140, f1: -100, y: 45 })] },
  rope: { k: [stand({ a1: -60, f1: -30, a2: -62, f2: -32 }), stand({ y: 47, A1: [62, 11], A2: [58, 11], a1: -60, f1: -30, a2: -62, f2: -32, ft1: -40, ft2: -40 })] },
  carry: { k: [stand({ A1: [70, 7], A2: [52, 7] }), stand({ A1: [52, 7], A2: [70, 7] })], g: 'db' },
  thruster: { k: [squatLo({ t: 70, w1: [5, 1], w2: [4, 1], eb: 'd' }), stand({ w1: [2, 27], w2: [1, 27], eb: 'd' })], g: 'db' },
  hipflex: { k: [{ x: 56, y: 22, t: 90, A1: [78, 7], K2: 1, l2: -120, s2: 180, ft2: 180, a1: -60, f1: -40, a2: -62, f2: -42 }, { x: 60, y: 20, t: 95, A1: [80, 7], l2: -130, s2: 180, ft2: 180, a1: -60, f1: -40, a2: -62, f2: -42 }] },
  hamstretch: { k: [{ x: 40, y: 9.5, t: 100, l1: 0, s1: 0, l2: 1, s2: 1, a1: -20, f1: -20, a2: -22, f2: -22, ft1: 90, ft2: 90 }, { x: 40, y: 9.5, t: 35, l1: 0, s1: 0, l2: 1, s2: 1, a1: -5, f1: -5, a2: -7, f2: -7, ft1: 90, ft2: 90 }] },
  chestst: { k: [stand({ a1: 180, f1: 90 }), stand({ t: 84, a1: 182, f1: 92 })], p: PROP.wall(45) },
  catcow: { k: [quad({ hd: 30, bow: -5 }), quad({ hd: -45, bow: 5 })] },
  child: { k: [quad(), quad({ x: 82, y: 16, t: 186, l1: -154, l2: -155, W1: [32, 7], W2: [30, 7], hd: -4 })] },
  quadst: { k: [stand({ a2: -100, f2: -80 }), stand({ A2: undefined, l2: -96, s2: 112, W2: [51, 43] })] },
  tspine: { k: [quad(), quad({ W1: undefined, a1: 92, f1: 92, hd: 40, flat: 1 })] },
};
Object.assign(PAT, moreMoves({ PROP, stand, ly, floorSup, plankHi, plankLo, quad, plankR, hinge, squatLo, Y }));
Object.assign(PAT, rehaMoves({ PROP, stand, floorSup, plankHi, quad, plankR, hinge, squatLo, Y }));
// Bewegung einer Übung: eigene, wenn vorhanden, sonst das Muster aus der Übungsdatenbank
export const patOf = e => OWN[e.id] || (PAT[e.id] ? e.id : e.pat);
// Trainierte Körperteile einfärben: Muskel → Abschnitte der Figur (r Rumpf, o Oberarm, u Unterarm, s Oberschenkel, w Unterschenkel, h Hüfte)
const HIT = { chest: 'r', lats: 'r', upperback: 'r', traps: 'r', scapula: 'r', lowerback: 'r', abs: 'r', obliques: 'r', shoulders: 'o', reardelts: 'o', rotator: 'o', biceps: 'o', triceps: 'o', forearms: 'u', glutes: 's', quads: 's', hams: 's', adductors: 's', hipflex: 's', calves: 'w' };
const PART_S = ['o', 'u', 's', 'w', '', 'r', 'r', 's', 'w', '', 'o', 'u'], PART_F = ['', '', 'r', 'o', 'u', 'o', 'u', 's', 'w', 's', 'w'];
// Animation erzeugen: interpolierte Bilder als SMIL-Werteliste
export function figure(pat, { size = 0, cls = '', still = false, gear: gOver, frame = null, muscles = [] } = {}) {
  const P = PAT[pat]; if (!P) return '';
  let keys = P.k.map(solve), one = null; if (frame != null) { const i = Math.floor(frame), m = frame - i, n = keys.length, q = lerpP(keys[i % n], keys[(i + 1) % n], m); one = q; still = true; }
  const N = 14, frames = [];
  const seq = keys.length === 2 ? [0, 1, 0] : [...keys.keys(), 0];
  if (one) frames.push(one); else for (let s = 0; s < seq.length - 1; s++) for (let i = 0; i < N; i++) frames.push(lerpP(keys[seq[s]], keys[seq[s + 1]], ease(i / N)));
  if (!one) frames.push(keys[0]);
  const J = frames.map(joints), dur = (keys.length === 2 ? 2.8 : keys.length * 1.1) + 's';
  const kind = (gOver ?? P.g) === 'kbH' ? 'db1' : (gOver ?? P.g);
  const an = (attr, vals) => still ? '' : `<animate attributeName="${attr}" dur="${dur}" repeatCount="indefinite" values="${vals.join(';')}"/>`;
  const at = (attr, vals) => `${attr}="${vals[0]}"`;
  const line = (cl, get) => { const v = J.map(get); const x1 = v.map(s => X(s[0][0])), y1 = v.map(s => Y(s[0][1])), x2 = v.map(s => X(s[1][0])), y2 = v.map(s => Y(s[1][1])); return `<line class="${cl}" ${at('x1', x1)} ${at('y1', y1)} ${at('x2', x2)} ${at('y2', y2)}>${an('x1', x1)}${an('y1', y1)}${an('x2', x2)}${an('y2', y2)}</line>`; };
  const circ = (cl, get, r) => { const v = J.map(get); const cx = v.map(s => X(s[0])), cy = v.map(s => Y(s[1])); return `<circle class="${cl}" r="${r}" ${at('cx', cx)} ${at('cy', cy)}>${an('cx', cx)}${an('cy', cy)}</circle>`; };
  let body = '';
  const J0 = J[0], nseg = J0.seg.length;
  const hit = new Set(muscles.map(m => HIT[m])), part = P.k[0].front ? PART_F : PART_S;
  for (let i = 0; i < nseg; i++) body += line(`fs${J0.far.includes(i) ? ' far' : ''} q${part[i] || 'x'}${part[i] && hit.has(part[i]) ? ' hit' : ''}`, j => j.seg[i]);
  body += circ('fh', j => j.Hd, HEAD);
  // Geräte: Anzahl je Bild gleich, daher Index für Index animieren
  const G = frames.map((p, i) => gear(J[i], p, kind));
  let geo = '';
  G[0].forEach((g, gi) => {
    if (g[0] === 'line') { const v = G.map(x => [x[gi][1], x[gi][2]]); const x1 = v.map(s => X(s[0][0])), y1 = v.map(s => Y(s[0][1])), x2 = v.map(s => X(s[1][0])), y2 = v.map(s => Y(s[1][1])); geo += `<line class="g-${g[3]}" ${at('x1', x1)} ${at('y1', y1)} ${at('x2', x2)} ${at('y2', y2)}>${an('x1', x1)}${an('y1', y1)}${an('x2', x2)}${an('y2', y2)}</line>`; }
    else { const v = G.map(x => x[gi][1]); const cx = v.map(s => X(s[0])), cy = v.map(s => Y(s[1])); geo += `<circle class="g-${g[3]}" r="${g[2]}" ${at('cx', cx)} ${at('cy', cy)}>${an('cx', cx)}${an('cy', cy)}</circle>`; }
  });
  const sz = size ? ` width="${size}" height="${Math.round(size * .875)}"` : '';
  // Ausschnitt passend zur Bewegung: liegende Übungen werden größer gezeigt statt klein unter viel leerem Raum
  let x0 = 999, x1 = -999, y0 = 999; const see = (x, y, r = 3) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, Y(y) - r); };
  for (const p of P.k.map(solve)) { const j = joints(p); j.seg.forEach(s => s.forEach(q => see(q[0], q[1]))); see(j.Hd[0], j.Hd[1], HEAD + 2); gear(j, p, kind).forEach(g => { see(g[1][0], g[1][1], g[0] === 'circle' ? g[2] + 1 : 2); if (g[0] === 'line') see(g[2][0], g[2][1], 2); }); }
  x0 = Math.max(0, x0 - 3); x1 = Math.min(120, x1 + 3); y0 = Math.max(-15, y0 - 3);
  const vw = Math.min(120, Math.max(76, x1 - x0, (90 - y0) * 120 / 105)), vh = vw * 105 / 120, vx = Math.max(0, Math.min(120 - vw, (x0 + x1 - vw) / 2));
  return `<svg class="gfig ${cls}" viewBox="${vx.toFixed(1)} ${(90 - vh).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}"${sz} aria-hidden="true"><path d="M4 ${Y(6) + 1.5}H116" class="pg"/>${P.p || ''}${body}${geo}</svg>`;
}
export const _test = { solve, joints, lerpP }; // nur für tests/gymfig.mjs
