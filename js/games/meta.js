// Spiele-Fortschritt: XP und Level, Münzbank, Tagesserie, tägliche Missionen, Sterne je Spiel, Abzeichen.
// Alles lokal (kv 'gameMeta'); record() wertet ein Spielergebnis aus und liefert, was es Neues gab.
import { kv } from '../db.js';

export const GAME_NAMES = { ruins: 'Ruinen-Sprint', city: 'Stadt-Slalom', maze: 'Stadt-Labyrinth', climb: 'Gipfelstürmer', duel: 'Sprint-Duell', balloon: 'Ballon-Jagd', beat: 'Takt-Tritt' };
// Sterne: Punkte für ★ / ★★ / ★★★
export const STARS = { ruins: [600, 1600, 3500], city: [700, 2000, 4500], maze: [800, 1800, 2600], climb: [500, 1400, 3000], duel: [400, 1100, 1500], balloon: [500, 1100, 1800], beat: [6000, 18000, 40000] };
const TITLES = ['Rollerfahrer', 'Stützrad-Profi', 'Kettenblatt-Kid', 'Pedalritter', 'Kurvenkünstler', 'Windschatten-Wiesel', 'Bergziege', 'Sprint-Rakete', 'Asphalt-Legende', 'Radgott'];
export const levelOf = xp => { let l = 1, need = 120; while (xp >= need) { xp -= need; l++; need = Math.round(120 * Math.pow(l, 1.35)); } return { level: l, into: xp, need, title: TITLES[Math.min(TITLES.length - 1, Math.floor((l - 1) / 3))] }; };

export const BADGES = [
  ['first', '🎮', 'Erstes Spiel', 'Ein Spiel gespielt', M => M.plays.total >= 1],
  ['ten', '🔟', 'Dauerzocker', '10 Spiele gespielt', M => M.plays.total >= 10],
  ['fifty', '🕹️', 'Arcade-Held', '50 Spiele gespielt', M => M.plays.total >= 50],
  ['allgames', '🌈', 'Allrounder', 'Jedes Spiel einmal gespielt', M => Object.keys(GAME_NAMES).every(k => M.plays[k])],
  ['coins100', '🪙', 'Sparschwein', '100 Münzen gesammelt', M => M.coinsTotal >= 100],
  ['coins1000', '💰', 'Goldesel', '1000 Münzen gesammelt', M => M.coinsTotal >= 1000],
  ['ruins2k', '🗿', 'Tempelflüchtling', 'Ruinen-Sprint: 2000 m', M => (M.best.ruins?.dist || 0) >= 2000],
  ['city3k', '🚌', 'Busbezwinger', 'Stadt-Slalom: 3000 m', M => (M.best.city?.dist || 0) >= 3000],
  ['mazefast', '🧭', 'Pfadfinder', 'Labyrinth unter 3 Minuten', M => M.best.maze?.won && M.best.maze.sec < 180],
  ['climb1k', '⛰️', 'Gipfelstürmer', '1000 m bergauf geschafft', M => (M.best.climb?.dist || 0) >= 1000],
  ['duelwin', '🏁', 'Schnellster Daumen', 'Ein Sprint-Duell gewonnen', M => M.wins.duel >= 1],
  ['duel5', '⚡', 'Sprintkönig', '5 Sprint-Duelle gewonnen', M => M.wins.duel >= 5],
  ['balloon50', '🎈', 'Luftikus', '50 Ballons in einem Spiel', M => (M.best.balloon?.coins || 0) >= 50],
  ['beat50', '🥁', 'Taktgefühl', 'Takt-Tritt: 50er-Combo', M => (M.beatCombo || 0) >= 50],
  ['beatclean', '💎', 'Fehlerfrei', 'Takt-Tritt ohne einen Fehler', M => !!M.beatClean],
  ['daily5', '📆', 'Tagesheld', '5 Spiele des Tages gespielt', M => (M.dailyPlays || 0) >= 5],
  ['revive', '↻', 'Stehaufmännchen', 'Eine Zweite Chance genutzt', M => (M.revivesUsed || 0) >= 1],
  ['combo5', '🔥', 'Combo-Meister', 'Combo ×5 erreicht', M => M.maxCombo >= 5],
  ['stars3', '⭐', 'Drei Sterne', 'In einem Spiel ★★★', M => Object.values(M.stars).some(s => s >= 3)],
  ['stars12', '🌟', 'Sternensammler', '12 Sterne insgesamt', M => Object.values(M.stars).reduce((a, b) => a + b, 0) >= 12],
  ['streak3', '📅', 'Dranbleiber', '3 Tage am Stück gespielt', M => M.streak.n >= 3],
  ['streak7', '🗓️', 'Wochenkrieger', '7 Tage am Stück gespielt', M => M.streak.n >= 7],
  ['missions10', '🎯', 'Auftragserfüller', '10 Tagesmissionen erledigt', M => M.missionsDone >= 10],
  ['lvl10', '👑', 'Level 10', 'Level 10 erreicht', M => levelOf(M.xp).level >= 10],
];
// Tagesmissionen (3 pro Tag, aus Vorlagen)
const MISSIONS = [
  ['coins', 'Sammle {g} Münzen in einem Spiel', [25, 40, 60], (r, g) => !['duel', 'climb', 'beat'].includes(r.kind) && r.coins >= g],
  ['ruinsd', 'Ruinen-Sprint: schaffe {g} m', [800, 1200, 1800], (r, g) => r.kind === 'ruins' && r.dist >= g],
  ['cityd', 'Stadt-Slalom: schaffe {g} m', [900, 1500, 2200], (r, g) => r.kind === 'city' && r.dist >= g],
  ['maze', 'Finde im Labyrinth den Ausgang', [1], r => r.kind === 'maze' && r.won],
  ['mazet', 'Labyrinth in unter {g}', [300, 240], (r, g) => r.kind === 'maze' && r.won && r.sec < g],
  ['climbhm', 'Gipfelstürmer: {g} Höhenmeter', [40, 80, 120], (r, g) => r.kind === 'climb' && r.hm >= g],
  ['duel', 'Gewinne ein Sprint-Duell', [1], r => r.kind === 'duel' && r.won],
  ['balloon', 'Ballon-Jagd: {g} Ballons', [20, 35, 50], (r, g) => r.kind === 'balloon' && r.coins >= g],
  ['combo', 'Erreiche eine Combo ×{g}', [3, 4], (r, g) => r.kind !== 'beat' && (r.combo || 0) >= g],
  ['beat', 'Takt-Tritt: schaffe das ganze Lied', [1], r => r.kind === 'beat' && r.won],
  ['beatc', 'Takt-Tritt: {g} Treffer am Stück', [20, 35, 50], (r, g) => r.kind === 'beat' && (r.combo || 0) >= g],
  ['dailyg', 'Spiele das Spiel des Tages', [1], r => !!r.daily],
  ['score', 'Hole {g} Punkte in einem Spiel', [800, 1500], (r, g) => r.score >= g],
];
const today = () => new Date().toISOString().slice(0, 10);
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function dailyFor(day) {
  const h = hash(day), ids = []; let k = h;
  while (ids.length < 3) { const m = MISSIONS[k % MISSIONS.length]; if (!ids.find(x => x[0] === m[0])) ids.push(m); k = (k * 1103515245 + 12345) >>> 0; }
  return ids.map(([id, txt, goals], i) => { const g = goals[(h >> (i * 3)) % goals.length]; return { id, g, txt: txt.replace('{g}', id === 'mazet' ? (g / 60).toString().replace('.', ',') + ' min' : g), done: false, xp: 60 + i * 20 }; });
}
const DEF = () => ({ inv: {}, xp: 0, bank: 0, coinsTotal: 0, plays: { total: 0 }, wins: {}, best: {}, stars: {}, badges: {}, streak: { last: null, n: 0 }, daily: null, missionsDone: 0, maxCombo: 0 });
export async function load() {
  const M = { ...DEF(), ...(await kv.get('gameMeta', {})) };
  // Bestwerte aus der älteren Speicherung übernehmen
  if (!Object.keys(M.best).length) M.best = await kv.get('gameBest', {});
  if (!M.daily || M.daily.day !== today()) M.daily = { day: today(), list: dailyFor(today()) };
  return M;
}
export const save = M => kv.set('gameMeta', M);
export const starsFor = (k, score) => (STARS[k] || []).filter(s => score >= s).length;

// Spiel auswerten → { xp, levelUp, level, stars, newStars, badges: [...], missions: [...], record }
export async function record(res) {
  const M = await load(), k = res.kind, lv0 = levelOf(M.xp).level, out = { badges: [], missions: [] };
  M.plays.total++; M.plays[k] = (M.plays[k] || 0) + 1;
  if (res.won) M.wins[k] = (M.wins[k] || 0) + 1;
  M.bank += res.coins || 0; M.coinsTotal += res.coins || 0; M.maxCombo = Math.max(M.maxCombo, k === 'beat' ? 0 : res.combo || 0);
  if (k === 'beat') { M.beatCombo = Math.max(M.beatCombo || 0, res.combo || 0); if (res.won && res.acc >= 100) M.beatClean = true; }
  if (res.daily && !res.quit) M.dailyPlays = (M.dailyPlays || 0) + 1;
  // Tagesserie
  const d = today(); if (M.streak.last !== d) { const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10); M.streak.n = M.streak.last === y ? M.streak.n + 1 : 1; M.streak.last = d; out.streak = M.streak.n; }
  // Bestwert
  const old = M.best[k], better = k === 'duel' ? (res.won && (!old?.won || res.sec < old.sec)) || !old : !old || res.score > old.score;
  if (better) M.best[k] = { ...res, at: Date.now() }; out.record = better && !!old; out.first = !old;
  // Sterne
  const st = starsFor(k, res.score); out.stars = st; out.newStars = Math.max(0, st - (M.stars[k] || 0)); M.stars[k] = Math.max(M.stars[k] || 0, st);
  // XP: Grundwert, Punkte, Sterne, Sieg, Rekord
  let xp = res.quit ? 5 : 20 + Math.round(Math.min(400, res.score / 12)) + st * 15 + (res.won ? 40 : 0) + (out.record ? 50 : 0);
  // Missionen
  for (const m of M.daily.list) { const tpl = MISSIONS.find(x => x[0] === m.id); if (!m.done && tpl && !res.quit && tpl[3](res, m.g)) { m.done = true; M.missionsDone++; xp += m.xp; out.missions.push(m); } }
  if (M.daily.list.every(m => m.done) && !M.daily.bonus) { M.daily.bonus = true; xp += 150; out.allMissions = true; }
  if (res.daily && !res.quit) { xp *= 2; out.daily = true; }
  M.xp += xp; out.xp = xp;
  const lv = levelOf(M.xp); out.level = lv; out.levelUp = lv.level > lv0;
  for (const [id, icon, name, txt, test] of BADGES) if (!M.badges[id] && test(M)) { M.badges[id] = Date.now(); out.badges.push({ id, icon, name, txt }); }
  await save(M); await kv.set('gameBest', M.best);
  out.M = M; return out;
}

// Spiel des Tages: für alle gleich (Datum), mit festem Kurs (seed) und doppelten XP
export const dailyGame = (keys, day = today()) => ({ k: keys[hash(day + 'g') % keys.length], seed: hash(day) % 90000 + 1000, day });
// Shop: Münzen aus der Spielbank gegen Extras
export const SHOP = [
  ['helm', '🪖', 'Helm', 'Rettet dich einmal vor einem Sturz (Ruinen-Sprint, Stadt-Slalom)', 60],
  ['magnet', '🧲', 'Start-Magnet', '12 s Magnet zu Beginn (Ruinen-Sprint, Stadt-Slalom, Ballon-Jagd)', 40],
];
export async function buy(id) {
  const it = SHOP.find(x => x[0] === id), M = await load(); if (!it || M.bank < it[4]) return null;
  M.bank -= it[4]; M.inv[id] = (M.inv[id] || 0) + 1; await save(M); return M;
}
export async function useItem(id) { const M = await load(); if (!(M.inv[id] > 0)) return false; M.inv[id]--; await save(M); return true; }
// Zweite Chance im Spiel: check=true prüft nur, ob genug Münzen da sind
export async function spend(cost, check) { const M = await load(); if (M.bank < cost) return false; if (check) return true; M.bank -= cost; M.revivesUsed = (M.revivesUsed || 0) + 1; await save(M); return true; }
