// Fahr-Erweiterungen: Akku-Anzeige (W′bal), Boss-Kampf, Ausscheidungsrennen, Teamzeitfahren.
// ride.js ruft nur xInit (Start), xStep (je Rechenschritt), xErg (Zielwatt bei ERG) und xHud (Anzeige) auf.
import { $, esc, clamp, fmtT, fmtKm, dialog } from './util.js';
import { profile, progress, saveProgress } from './state.js';
import { makeW, stepW, fracW, colW, estimateW, W_DEF } from './wbal.js';
import { makeField, gapOf } from './npc.js';
import { integrate } from './physics.js';
import { raceSetup } from './rideplus.js';
import { sound } from './sound.js';

const take = k => { const v = sessionStorage.getItem(k); sessionStorage.removeItem(k); return v; };
const pAvg = (S, n = 10) => { const a = S.p3.slice(-n); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; };
let H = null; // Helfer aus ride.js: flash, xpPop, cine, shot, say

/* ---------- Start ---------- */
export async function xInit(S, helpers) {
  H = helpers; const el = S.el, card = $('#startCard', el);
  S.wb = makeW(profile.ftp, profile.wprime > 0 ? profile.wprime * 1000 : W_DEF);
  if (!(profile.wprime > 0)) import('./db.js').then(async ({ db }) => { const { bestCurve } = await import('./analysis.js'), B = S.wb; if (!B) return; const c = estimateW(bestCurve((await db.all('rides')).filter(r => !r.est && !r.demoDevices), 90), profile.ftp); B.w = B.w / B.cap * c; B.min = Math.min(B.min, B.w); B.cap = c; }).catch(() => { });
  const boss = take('bossNext'), elim = take('elimNext'), ttt = take('tttNext'), gm = S.group?.settings?.mode;
  if (boss && !S.group && !S.videoOn) await bossSetup(S, card, boss);
  else if ((elim && !S.wo && !S.group) || gm === 'elim') elimSetup(S, card);
  else if ((ttt && !S.wo && !S.group) || gm === 'ttt') tttSetup(S, card);
}
const bar = S => $('#modeBar', S.el);
function setBar(S, ic, frac, txt, sub, cls = '') {
  const b = bar(S); if (!b) return; b.hidden = false; b.dataset.m = cls; $('.cb-ic', b).textContent = ic; $('.cb-fill', b).style.width = (clamp(frac, 0, 1) * 100).toFixed(1) + '%';
  const m = $('.cb-m', b), s = $('.cb-s', b); if (m.textContent !== txt) m.textContent = txt; if (s.textContent !== sub) s.textContent = sub;
}
const hideBar = S => { const b = bar(S); if (b) b.hidden = true; };

/* ---------- je Rechenschritt ---------- */
export function xStep(S, pw, dt, running) {
  if (S.wb && running) stepW(S.wb, pw, dt);
  if (!running) return;
  if (S.boss) bossTick(S, dt); if (S.elim) elimTick(S, dt); if (S.ttt) tttTick(S, dt);
}
// Boss-Kampf ohne Workout: im ERG-Modus kommt das Zielwatt vom Kampf
export const xErg = S => S.boss && !S.boss.done && !S.wo && S.boss.phase !== 'intro' ? Math.round(S.boss.rel * profile.ftp) : null;
export function xHud(S) {
  const pet = S.world?.pet; if (pet?.setKm?.((progress.petKm?.[pet.kind] || 0) + S.odo / 1000)) import('./worldpet.js').then(M => { H?.flash(`${M.PETS[pet.kind][0]} ${profile.pet?.name || M.PET_NAMES[pet.kind]} ist gewachsen: ${M.PET_STAGE[pet.stage]}`, 3600); sound.fanfare(); });
  const B = S.wb, e = $('#wbat', S.el); if (!e) return;
  e.hidden = !B || profile.wbal === false || !!profile.kid; if (e.hidden) return;
  const f = fracW(B); e.style.setProperty('--w', (f * 100).toFixed(0) + '%'); e.style.setProperty('--wc', colW(f)); const t = Math.round(f * 100) + ' %', n = $('b', e); if (n.textContent !== t) n.textContent = t;
  e.classList.toggle('low', f < .2);
  if (f < .2 && !S.wLow) { S.wLow = true; H?.flash('🪫 Akku fast leer: Wenn du unter der Schwelle fährst, lädt er wieder auf', 2600); } else if (f > .5) S.wLow = false;
}

/* ---------- Boss-Kampf ---------- */
export const BOSSES = {
  drache: ['🐉', 'Drache Glutschwinge'], riese: ['🗿', 'Riese Granitfaust'], krake: ['🐙', 'Krake Tintenarm'], robo: ['🤖', 'Robo-Titan 3000'], yeti: ['❄️', 'Yeti Frostpranke'],
};
const BOSS_BY = { deepsea: 'krake', pirate: 'krake', tropical: 'krake', coast: 'krake', space: 'robo', moon: 'robo', spin: 'robo', city: 'robo', winter: 'yeti', glacier: 'yeti', himalaya: 'yeti', peaks: 'yeti', alpine: 'riese', egypt: 'riese', desert: 'riese', medieval: 'drache', lava: 'drache', viking: 'drache' };
export const bossFor = key => { if (BOSS_BY[key]) return BOSS_BY[key]; const k = Object.keys(BOSSES); return k[Math.floor(Date.now() / 864e5) % k.length]; }; // sonst jeden Tag ein anderer
const LEVELS = { 1: { n: 3, w: [30, 40, 50], r: [.95, 1, 1.05], rest: 60 }, 2: { n: 4, w: [40, 50, 60], r: [1, 1.08, 1.15], rest: 60 }, 3: { n: 6, w: [45, 60, 75], r: [1.05, 1.12, 1.2], rest: 50 } };
async function bossSetup(S, card, lvTxt) {
  const lv = clamp(+lvTxt || 1, 1, 3), kind = bossFor(S.route.themeKey), [ic, name] = BOSSES[kind], L = LEVELS[lv];
  let hp;
  if (S.wo) hp = Math.max(30, S.wo.segs.reduce((a, g) => a + (g.a != null && (g.a + g.b) / 2 >= .88 ? g.dur : 0), 0) * .75); // drei Viertel der harten Zeit muss sitzen
  else hp = L.n * L.w[1] * .8;
  const M = await import('./worldboss.js').catch(e => (console.warn('Boss', e), null)); if (!S.alive) return;
  S.boss = { kind, ic, name, lv, hp, max: hp, phase: 'intro', t: 0, until: 45, rel: .6, n: 0, hits: 0, L };
  if (M) { S.world.boss?.dispose?.(); S.world.boss = M.makeBoss(S.world, kind); S.boss.fig = S.world.boss; }
  card.innerHTML = `<b>${ic} Boss-Kampf: ${esc(name)}</b><span>${S.wo ? 'Jedes harte Intervall im Ziel zieht ihm Energie ab.' : 'Erst einrollen. Wenn die Angriffs-Leiste kommt: Zielwatt treffen, dann verliert er Energie.'} Tritt los!</span>`;
}
function bossWindow(S, on, rel, dur) {
  const B = S.boss; B.phase = on ? 'attack' : 'rest'; B.rel = rel; B.t = 0; B.until = dur; B.got = 0; B.fig?.mood(on ? 'fight' : 'rest');
  if (on) { B.n++; const w = Math.round(rel * profile.ftp); H.flash(`⚔️ Angriff! ${w} W für ${Math.round(dur)} s`, 2600); H.say(`Angriff! ${w} Watt für ${Math.round(dur)} Sekunden`, 'workout'); sound.warn?.(); }
}
function bossTick(S, dt) {
  const B = S.boss; if (B.done) return; B.t += dt;
  const p = pAvg(S), hit = B.phase === 'attack' && B.t > 3 && p >= B.rel * profile.ftp * (S.wo ? .93 : .95) * (1 + (S.wo ? S.wOff : 0) / 100);
  if (S.wo) { // Workout: harte Intervalle sind die Angriffe
    const g = S.wi && !S.wi.done ? S.wi.g : null, rel = g && g.a != null ? (g.a + (g.b - g.a) * clamp((g.dur - S.wi.left) / g.dur, 0, 1)) : 0, key = S.wi?.i ?? -1;
    if (key !== B.seg) { const was = B.phase; if (was === 'attack') bossJudge(S); B.seg = key; if (B.done) return; if (rel >= .88) { B.phase = 'attack'; B.t = 0; B.got = 0; B.until = g.dur; B.fig?.mood('fight'); } else { B.phase = 'rest'; B.fig?.mood('rest'); } }
    B.rel = rel || .6;
    if (S.wi?.done && !B.done) return bossEnd(S, B.hp <= B.max * .02);
  } else if (B.t >= B.until) {
    if (B.phase === 'attack') { bossJudge(S); if (B.done) return; bossWindow(S, false, .55, B.L.rest); }
    else { const i = B.n % 3; bossWindow(S, true, B.L.r[i], B.L.w[i]); }
  }
  if (hit) { const crit = p >= B.rel * profile.ftp * 1.08; B.hp = Math.max(0, B.hp - dt * (crit ? 1.3 : 1)); B.got += dt; B.hitT = (B.hitT || 0) + dt; if (B.hitT > 1) { B.hitT = 0; B.hits++; B.fig?.hit(crit); if (B.hits % 3 === 0) sound.pass?.(); } }
  if (B.hp <= 0) return bossEnd(S, true);
  const w = Math.round(B.rel * profile.ftp * (1 + (S.wo ? S.wOff : 0) / 100));
  setBar(S, B.ic, B.hp / B.max, Math.ceil(B.hp / B.max * 100) + ' %', B.phase === 'attack' ? `⚔️ Ziel ${w} W · ${fmtT(Math.max(0, S.wo ? S.wi?.left || 0 : B.until - B.t))}` : B.phase === 'intro' ? `Einrollen · Angriff in ${fmtT(Math.max(0, B.until - B.t))}` : S.wo ? '🛡️ Erholen' : `🛡️ Erholen · nächster Angriff in ${fmtT(Math.max(0, B.until - B.t))}`, 'boss' + (B.phase === 'attack' ? hit ? ' hit' : ' miss' : ''));
}
// Ende eines Angriffs: kaum getroffen → der Boss schlägt zurück und erholt sich etwas
function bossJudge(S) {
  const B = S.boss, q = B.got / Math.max(5, B.t - 3);
  if (q >= .7) { H.flash(`💥 Volltreffer! ${B.ic} hat noch ${Math.ceil(B.hp / B.max * 100)} % Energie`, 2400); sound.gate?.(); H.cine(2.2, 5); }
  else if (q < .35) { B.hp = Math.min(B.max, B.hp + B.max * .05); H.flash(`${B.ic} ${B.name} schlägt zurück und erholt sich etwas`, 2400); B.fig?.attack(); S.world.shake = Math.max(S.world.shake || 0, .8); sound.thunder?.(.4); }
}
function bossEnd(S, won) {
  const B = S.boss; B.done = true; hideBar(S);
  if (!won) { B.fig?.flee(); H.flash(`${B.ic} ${B.name} entkommt mit ${Math.ceil(B.hp / B.max * 100)} % Energie – beim nächsten Mal klappt es!`, 4200); return; }
  const xp = 60 + B.lv * 40; S.bonusXp = (S.bonusXp || 0) + xp; const P = progress.bosses ||= {}; P[B.kind] = (P[B.kind] || 0) + 1; progress.bossLv = Math.max(progress.bossLv || 0, B.lv); saveProgress();
  B.fig?.die(); sound.fanfare(); H.cine(4, 5); H.xpPop(`+${xp} XP Boss besiegt`); H.flash(`🏆 ${B.ic} ${B.name} besiegt! +${xp} XP`, 4500); H.say(`${B.name} besiegt!`, 'lap'); setTimeout(() => S.alive && H.shot('Boss besiegt'), 1500);
}

/* ---------- Ausscheidungsrennen: alle zwei Minuten scheidet der Letzte aus ---------- */
const ROUND = 120;
function elimSetup(S, card) {
  const g = !!S.group; S.elim = { next: ROUND, out: [], group: g, start: 0 };
  if (!g) {
    S.npcOn = true; S.field = makeField(S.route, profile, 8); raceSetup(S);
    S.field.forEach((n, i) => { n.wkg = profile.ftp / profile.kg * (.72 + i * .045) + (profile.npcStrength || 0) * .5; }); // vom gemütlichen Fahrer bis knapp über deiner Schwelle
    S.world.setRiders(S.field.map(n => n.look)); S.race.dist = 1e9; S.race.elim = true;
  }
  card.innerHTML = `<b>⏳ Ausscheidungsrennen</b><span>${g ? 'Alle zwei Minuten scheidet der Letzte der Gruppe aus.' : 'Neun am Start. Alle zwei Minuten scheidet der Letzte aus.'} Wer übrig bleibt, gewinnt. Tritt los!</span>`;
  if (g) import('./online/presence.js').then(m => { S.elim.sid = m.sid; }).catch(() => { });
}
const elimList = S => {
  const E = S.elim, L = S.elim.group ? [...(S.live?.peers || [])].filter(([id, p]) => p.gid === S.group.id && !E.out.includes(id)).map(([id, p]) => ({ id, name: p.name, odo: p.odo || 0 })) : S.field.filter(n => n.race && !n.outT).map(n => ({ n, name: n.name, odo: n.odo || 0 }));
  if (!E.meOut) L.push({ me: true, id: E.sid, name: profile.name || 'Du', odo: S.odo });
  return L.sort((a, b) => b.odo - a.odo);
};
function elimOut(S, x) {
  const E = S.elim, L = elimList(S), place = L.length; E.next = ROUND;
  if (x.me) { E.meOut = true; E.place = place; return elimEnd(S, place); }
  E.out.push(x.id ?? x.name); if (x.n) { x.n.outT = S.t; x.n.wkg *= .45; setTimeout(() => { if (S.alive) { S.field = S.field.filter(n => n !== x.n); S.world.setRiders(S.field.map(n => n.look)); } }, 6000); }
  H.flash(`❌ ${x.name} ist raus · noch ${place - 1} im Rennen`, 2800); H.say(`${x.name} ist raus`, 'mp'); sound.gate?.();
  if (!E.meOut && elimList(S).length <= 1) { E.place = 1; elimEnd(S, 1); }
}
function elimEnd(S, place) {
  const E = S.elim, of = Math.max(E.total || 0, place); E.done = true; hideBar(S);
  const xp = place === 1 ? 200 : Math.max(20, 170 - place * 20); S.bonusXp = (S.bonusXp || 0) + xp;
  if (S.race?.elim) S.race = null; S.elimRes = { place, of, time: S.t };
  if (place === 1) { sound.fanfare(); H.cine(4, 5); progress.elimWins = (progress.elimWins || 0) + 1; } else sound.gate?.();
  progress.elimBest = Math.min(progress.elimBest || 99, place); saveProgress(); H.xpPop(`+${xp} XP`);
  if (S.finished) return;
  dialog({ title: place === 1 ? '🏆 Du hast alle überstanden!' : `⏳ Ausgeschieden: Platz ${place} von ${of}`, html: `<p>${place === 1 ? 'Alle anderen sind raus.' : 'Du kannst einfach weiterfahren oder die Fahrt beenden.'}</p><p>Dauer ${fmtT(S.t)}, ${fmtKm(S.odo)} km, +${xp} XP.</p>`, buttons: [{ label: 'Weiterfahren', value: true, cls: 'pri' }] });
}
function elimTick(S, dt) {
  const E = S.elim; if (E.done && !(E.group && S.group.isHost)) return;
  const L = elimList(S); E.total = Math.max(E.total || 0, L.length + E.out.length); E.next -= dt; const last = L.at(-1), i = L.findIndex(x => x.me);
  if (E.group && L.length < 2 && !E.out.length) { E.next = ROUND; setBar(S, '⏳', 1, '–', 'Warten auf Mitfahrer', ''); return; }
  if (L.length < 2) return;
  if (S.finished && !E.done) { E.place = i + 1; return elimEnd(S, i + 1); }
  for (const w of [30, 10]) if (E.next <= w && E.next + dt > w && last?.me) { H.flash(`⚠️ Du bist Letzter: noch ${w} s!`, 2400); H.say(`Achtung, du bist Letzter. Noch ${w} Sekunden`, 'mp'); sound.warn?.(); }
  if (E.next <= 0) {
    if (!E.group) elimOut(S, last);
    else if (S.group.isHost) { S.live?.emit('elim', '*', { sid: last.id }); if (E.done && last.me) return; elimOut(S, last); }
    else if (E.next < -8) elimOut(S, last); // Gastgeber weg: jedes Gerät entscheidet selbst
  }
  if (E.done) return;
  const above = i > 0 ? L[i - 1].odo - S.odo : 0, below = i < L.length - 1 ? S.odo - L[i + 1].odo : 0;
  setBar(S, '⏳', E.next / ROUND, fmtT(Math.max(0, E.next)), `Platz ${i + 1} von ${L.length} · ${last?.me ? `${Math.max(1, Math.round(above))} m bis zum Vorletzten` : `${Math.round(below)} m Vorsprung nach hinten`}`, last?.me ? 'elim miss' : 'elim');
}
// Nachricht des Gastgebers: dieser Fahrer ist raus
export function xMsg(S, m) {
  const E = S.elim; if (m.t !== 'elim' || !E?.group || E.done || S.group?.hostSid !== m.from) return;
  const x = elimList(S).find(q => q.id === m.sid); if (x) elimOut(S, x); else E.next = ROUND;
}

/* ---------- Teamzeitfahren: im Windschatten abwechseln, die Teamzeit zählt ---------- */
const TURN = 40, GAP = 2.5;
function tttSetup(S, card) {
  const R = S.route, dist = Math.min(R.loop ? Math.max(R.total, 6000) : R.total, 15000), group = !!S.group;
  S.ttt = { dist, group, turn: TURN, best: progress.tttBest?.[R.id] || null, mates: [] };
  if (!group) {
    S.npcOn = true; const F = makeField(R, profile, 3), wkg = profile.ftp / profile.kg;
    F.forEach((n, i) => { Object.assign(n, { team: true, wkg: wkg * (.94 + i * .03), lat: 1.5, latT: 1.5, v: 0, d: (i + 1) * GAP + S.dist, odo: 0 }); n.look = { ...n.look, jersey: profile.jersey, helmet: profile.helmet }; });
    S.field = F; S.world.setRiders(F.map(n => n.look)); S.ttt.order = [F[2], F[1], F[0], 'me'];
  }
  card.innerHTML = `<b>🚴‍♂️ Teamzeitfahren: ${fmtKm(dist)} km</b><span>${group ? 'Bleibt zusammen und wechselt euch vorne ab: Die Zeit stoppt, wenn der Letzte (höchstens der Vierte) im Ziel ist.' : 'Drei Teamkollegen fahren mit dir. Vorne ziehst du, dahinter sparst du im Windschatten. Bleib dran – die Teamzeit zählt.'}${S.ttt.best ? ` Bestzeit ${fmtT(S.ttt.best.time)}.` : ''} Tritt los!</span>`;
}
function tttMates(S, dt) {
  const T = S.ttt, R = S.route, O = T.order, me = { get d() { return S.dist; }, get v() { return S.v; } }, at = x => x === 'me' ? me : x, wrap = d => R.loop ? ((d % R.total) + R.total) % R.total : clamp(d, 0, R.total);
  const lead = O[0], i = O.indexOf('me'); T.turn -= dt;
  if (T.turn <= 0) { O.push(O.shift()); T.turn = TURN; const n = O[0];
    if (n === 'me') { H.flash('🚴‍♂️ Du bist vorne: Zieh das Team!', 2400); H.say('Du bist vorne. Zieh das Team!', 'mp'); sound.beep?.(true); } else if (O[3] === 'me') { H.flash('🌬️ Abgelöst: ausscheren und hinten in den Windschatten', 2400); H.say('Abgelöst. Hinten einreihen', 'mp'); } }
  if (lead !== 'me') { // vorn fährt ein Teamkollege: gleichmäßig an der Schwelle, wartet auf dich
    const g = gapOf(R, lead.d, S.dist), want = i * GAP; lead.v = integrate(lead.v, lead.wkg * profile.kg, R.gradeAt(lead.d), dt, 0);
    if (g > want + 4) lead.v = Math.min(lead.v, Math.max(1.5, S.v - clamp((g - want - 4) * .15, 0, 1.5))); else if (g < want - 1) lead.v = Math.max(lead.v, S.v + 2.2);
    lead.d = wrap(lead.d + lead.v * dt);
  }
  O.forEach((n, k) => { if (n === 'me') return;
    if (k > 0) { let a = at(O[k - 1]), off = GAP; const e = gapOf(R, a.d, n.d) - off; const v = clamp(a.v + clamp(e * .7, -3, 3.5), 0, 25); n.v += (v - n.v) * Math.min(1, dt * 2.5); n.d = wrap(n.d + n.v * dt); }
    const gp = gapOf(R, n.d, S.dist), side = Math.abs(gp) < 2.2; n.lat += ((side ? 2.9 : 1.5) - n.lat) * Math.min(1, dt * 1.6); n.latT = n.lat; n.cadence = 90; n.crank = (n.crank || 0) + (n.v > .5 ? 90 / 60 * Math.PI * 2 * dt : 0); n.gap = gp; });
}
function tttTick(S, dt) {
  const T = S.ttt; if (T.done) return; let sub;
  if (T.group) {
    const P = [...(S.live?.peers.values() || [])].filter(p => p.gid === S.group.id).map(p => p.odo || 0), all = [...P, S.odo].sort((a, b) => b - a), n = Math.min(4, all.length), rank = all.indexOf(S.odo) + 1;
    T.front = rank === 1 && all.length > 1 && all[0] - all[1] < 25 ? (T.front || 0) + dt : 0; T.min = all[n - 1];
    if (T.front > TURN) { T.front = 0; H.flash('🔄 Zeit für einen Wechsel: Lass den Nächsten nach vorn', 2600); }
    const spread = all[0] - all[n - 1]; if (spread > 40 && S.t - (T.warn || -99) > 25) { T.warn = S.t; H.flash(rank === 1 ? '⚠️ Das Team reißt auseinander: vorne etwas rausnehmen' : '⚠️ Anschluss halten: Der Windschatten hilft', 2600); }
    sub = `Platz ${rank} im Team · Team ${Math.round(spread)} m lang`;
    if (T.min >= T.dist) return tttEnd(S, S.t, n);
  } else {
    tttMates(S, dt); const i = T.order.indexOf('me'), back = Math.max(0, gapOf(S.route, (T.order.find(x => x !== 'me')).d, S.dist) - i * GAP);
    sub = i === 0 ? `Du führst · Wechsel in ${Math.ceil(T.turn)} s` : back > 3 ? `⚠️ ${Math.round(back)} m Lücke: Ran ans Hinterrad!` : `Position ${i + 1} · ${S.draft > .05 ? 'im Windschatten' : 'dicht auffahren'}${i === 1 ? ` · du führst in ${Math.ceil(T.turn)} s` : ''}`;
    if (S.odo >= T.dist || S.finished) return tttEnd(S, S.t + (Math.max(0, ...T.order.filter(x => x !== 'me').map(n => -gapOf(S.route, n.d, S.dist))) / Math.max(4, S.v)), 4);
  }
  const b = T.best; setBar(S, '🚴‍♂️', S.odo / T.dist, `${fmtKm(Math.max(0, T.dist - S.odo))} km`, sub + (b ? ` · Bestzeit ${fmtT(b.time)}` : ''), 'ttt');
}
function tttEnd(S, time, n) {
  const T = S.ttt; T.done = true; hideBar(S); const pr = !T.best || time < T.best.time;
  if (pr) { (progress.tttBest ||= {})[S.route.id] = { time, date: new Date().toISOString() }; saveProgress(); }
  const xp = 100 + (pr ? 60 : 0); S.bonusXp = (S.bonusXp || 0) + xp; sound.fanfare(); H.xpPop(`+${xp} XP Teamzeitfahren`);
  for (const m of S.field) if (m.team) m.team = false;
  if (T.group || !S.finished) H.flash(`🏁 Teamzeit ${fmtT(time)}${pr ? ' · neue Bestzeit!' : ` · Bestzeit ${fmtT(T.best.time)}`}`, 5000);
  S.tttRes = { time, pr };
}

/* ---------- Zieleinlauf: offene Kämpfe werten, auf das Team warten, dann das Sieger-Replay ---------- */
export async function xFinish(S, replay) {
  if (S.boss && !S.boss.done) bossEnd(S, false);
  const T = S.ttt;
  if (T?.group && !T.done) { // Teamzeit zählt erst, wenn der Letzte (höchstens der Vierte) da ist
    const t0 = performance.now(); H.flash('🚴‍♂️ Im Ziel! Die Zeit läuft, bis dein Team da ist …', 4000);
    while (S.alive && performance.now() - t0 < 180e3) { const all = [...(S.live?.peers.values() || [])].filter(p => p.gid === S.group.id).map(p => p.odo || 0).concat(S.odo).sort((a, b) => b - a), n = Math.min(4, all.length); if (all[n - 1] >= T.dist - 15) { tttEnd(S, S.t + (performance.now() - t0) / 1000, n); break; } await new Promise(r => setTimeout(r, 500)); }
    if (!T.done) { T.done = true; hideBar(S); }
  }
  try { await replay?.(); } catch (e) { console.warn('Replay', e); }
}
