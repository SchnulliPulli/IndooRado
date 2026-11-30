// Spiele (nur am Handy): kleine Arcade-Spiele mit der IndooRado-Welt und dem eigenen Rad-Avatar als Spielfigur.
// Steuerung per Neigen, Wischen, Tippen oder Knöpfen; Tempo vom Trainer (Watt) oder automatisch. Bestwerte lokal.
import { esc, toast } from '../util.js';
import { kv } from '../db.js';
import { live } from '../state.js';
import { askTilt } from '../games/ctl.js';
import { isPhone } from '../app.js';
import * as META from '../games/meta.js';

const GAMES = [
  { k: 'ruins', name: 'Ruinen-Sprint', ico: '🗿', bg: 'linear-gradient(135deg,#2f5d32,#8a6a3a)', desc: 'Flucht durch den Dschungel: über Baumstämme springen, Felsbrocken ausweichen und an den Ruinen rechtzeitig abbiegen.', how: 'Neigen oder wischen: Spur · Tippen: springen · kräftig neigen: abbiegen', opts: ['diff', 'cam'] },
  { k: 'city', name: 'Stadt-Slalom', ico: '🚌', bg: 'linear-gradient(135deg,#2f6fd6,#d8322f)', desc: 'Drei Spuren voller Lieferwagen, Absperrungen und entgegenkommender Busse. Münzen sammeln, Turbo und Magnet nutzen.', how: 'Neigen oder wischen: Spur · Tippen: springen', opts: ['diff', 'cam'] },
  { k: 'maze', name: 'Stadt-Labyrinth', ico: '🧭', bg: 'linear-gradient(135deg,#7a6f5c,#2fa866)', desc: 'Verwinkelte Altstadt mit vielen Kreuzungen und Sackgassen. Wenden, neuen Weg suchen und den Stadtausgang finden.', how: 'Neigen oder wischen: nächste Abbiegung · nach unten wischen: wenden', opts: ['diff', 'compass'] },
  { k: 'climb', name: 'Gipfelstürmer', ico: '⛰️', bg: 'linear-gradient(135deg,#4a6fa5,#c9d6e3)', desc: 'Immer steiler bergauf: Gas geben, Gewicht verlagern, nicht überschlagen. Trinkflaschen geben Energie.', how: 'GAS / BREMSE halten · Handy neigen oder ↶ ↷: Gewicht verlagern', opts: ['diff', 'climbCam', 'climbTheme'] },
  { k: 'duel', name: 'Sprint-Duell', ico: '🏁', bg: 'linear-gradient(135deg,#ff6a3d,#f5c542)', desc: 'Startampel, dann Vollgas gegen einen Rivalen. Je schneller du tippst, desto schneller fährst du. Frühstart kostet Zeit.', how: 'Bei Grün so schnell wie möglich tippen (mehrere Finger erlaubt)', opts: ['diff', 'duelLen', 'duelCam'] },
  { k: 'balloon', name: 'Ballon-Jagd', ico: '🎈', bg: 'linear-gradient(135deg,#b06cf0,#ffd166)', desc: 'Durch Lavendelfelder auf Zeit: Ballons einsammeln, Hütchen ausweichen, durch grüne Tore fahren für mehr Zeit.', how: 'Handy neigen: stufenlos lenken · oder ◀ ▶ halten', opts: ['diff', 'cam'] },
];
const SEL = {
  diff: ['Schwierigkeit', [['easy', 'Leicht'], ['normal', 'Normal'], ['hard', 'Schwer']]],
  cam: ['Kamera', [['near', 'Nah'], ['far', 'Weit']]],
  compass: ['Kompass', [['on', 'An'], ['off', 'Aus']]],
  climbCam: ['Kamera', [['side', 'Seitlich'], ['behind', 'Hinten']]],
  climbTheme: ['Landschaft', [['alpine', 'Alpen'], ['desert', 'Wüste'], ['moon', 'Mond'], ['winter', 'Winter']]],
  duelLen: ['Strecke', [['150', '150 m'], ['250', '250 m'], ['400', '400 m']]],
  duelCam: ['Kamera', [['behind', 'Hinten'], ['side', 'Seitlich']]],
  time: ['Tageszeit', [['auto', 'Passend'], ['day', 'Tag'], ['evening', 'Abend'], ['night', 'Nacht']]],
  weather: ['Wetter', [['clear', 'Klar'], ['cloudy', 'Wolken'], ['rain', 'Regen'], ['snow', 'Schnee'], ['fog', 'Nebel']]],
  speed: ['Tempo', [['trainer', 'Trainer (Watt)'], ['auto', 'Automatisch']]],
  tiltSens: ['Neigen', [['low', 'Sanft'], ['mid', 'Mittel'], ['high', 'Stark']]],
};
const DEF = { tilt: true, tiltSens: 'mid', haptic: true, sound: true, pad: true, speed: 'trainer', time: 'auto', weather: 'clear', per: {} };
let game = null, host = null, wake = null;
const fmtT = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const fmtScore = (k, b) => !b ? '–' : k === 'maze' ? (b.won ? `${fmtT(b.sec)} · ${b.score} P.` : `${b.score} P.`) : k === 'duel' ? (b.won ? `${b.sec.toFixed(2)} s` : `${b.score} P.`) : k === 'climb' ? `${b.dist} m · ${b.hm} Hm` : `${b.score} P. · ${b.dist} m`;

export function leave() { stopGame(); }
function stopGame() { try { game?.stop?.(); } catch (e) { } game = null; host?.remove(); host = null; document.body.classList.remove('gaming'); try { wake?.release(); } catch (e) { } wake = null; if (document.fullscreenElement) document.exitFullscreen?.().catch?.(() => { }); }

export async function render(el) {
  if (!isPhone() && !/[?&]games=1/.test(location.search)) {
    el.innerHTML = `<section class="pagehead"><h1>Spiele</h1></section><section class="card"><p>🎮 Die Spiele sind fürs Handy gemacht: Neigen, Wischen und Tippen. Öffne IndooRado auf deinem Smartphone und tippe unten auf <b>Spiele</b>.</p><a class="btn" href="#/">Zur Startseite</a></section>`;
    return;
  }
  const M = await META.load(), best = M.best, O = { ...DEF, ...(await kv.get('gameOpts', {})) }, L = META.levelOf(M.xp);
  const starsHtml = n => `<span class="gstars">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
  const totalStars = Object.values(M.stars).reduce((a, b) => a + b, 0), nBadges = Object.keys(M.badges).length;
  const tr = live.fresh && live.power > 0, per = k => ({ diff: 'normal', cam: 'near', compass: 'on', climbCam: 'side', climbTheme: 'alpine', duelLen: '250', duelCam: 'behind', ...(O.per[k] || {}) });
  const seg = (k, name, key, val) => `<div class="gopt"><span>${SEL[key][0]}</span><div class="seg sm" data-g="${k}" data-o="${key}">${SEL[key][1].map(([v, l]) => `<button aria-pressed="${String(val) === v}" data-v="${v}">${l}</button>`).join('')}</div></div>`;
  const mDone = M.daily.list.filter(m => m.done).length;
  el.innerHTML = `<section class="ghero">
      <div class="glevel"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34" class="trk"/><circle cx="40" cy="40" r="34" class="val" stroke-dasharray="${(213.6 * L.into / L.need).toFixed(1)} 213.6"/></svg><b class="num">${L.level}</b><small>Level</small></div>
      <div class="ghinfo"><b>${esc(L.title)}</b><div class="gxpbar"><i style="width:${(L.into / L.need * 100).toFixed(1)}%"></i></div><small class="num">${L.into} / ${L.need} XP bis Level ${L.level + 1}</small>
        <div class="ghstats"><span title="Münzen gesammelt">🪙 <b class="num">${M.bank}</b></span><span title="Tage am Stück">🔥 <b class="num">${M.streak.n}</b></span><span title="Sterne">⭐ <b class="num">${totalStars}</b>/18</span><span title="Abzeichen">🏅 <b class="num">${nBadges}</b>/${META.BADGES.length}</span></div></div>
    </section>
    <section class="card gmissions"><div class="row between"><h2>🎯 Tagesmissionen</h2><span class="small muted">${mDone}/3 · Bonus +150 XP für alle</span></div>
      ${M.daily.list.map(m => `<div class="gmis ${m.done ? 'done' : ''}"><span class="gmck">${m.done ? '✓' : ''}</span><span>${esc(m.txt)}</span><b class="small">+${m.xp} XP</b></div>`).join('')}
    </section>
    <p class="muted small">${tr ? '⚡ Trainer verbunden: deine Watt bestimmen das Tempo.' : 'Ohne Trainer fährt das Rad automatisch – mit Trainer bestimmen deine Watt das Tempo.'}</p>
    <details class="card gsettings"><summary>⚙️ Steuerung und Einstellungen</summary>
      <label class="check"><input type="checkbox" data-b="tilt" ${O.tilt ? 'checked' : ''}> 📱 Mit Handy-Neigung steuern</label>
      ${seg('', '', 'tiltSens', O.tiltSens)}
      <label class="check"><input type="checkbox" data-b="haptic" ${O.haptic ? 'checked' : ''}> 📳 Vibration</label>
      <label class="check"><input type="checkbox" data-b="sound" ${O.sound ? 'checked' : ''}> 🔊 Töne</label>
      <label class="check"><input type="checkbox" data-b="pad" ${O.pad ? 'checked' : ''}> 🎛️ Knöpfe auf dem Bildschirm</label>
      ${seg('', '', 'speed', O.speed)}${seg('', '', 'time', O.time)}${seg('', '', 'weather', O.weather)}
      <p class="small muted">Tipp: Querformat und Vollbild machen am meisten Spaß. Beim Start wird die Neigung als Mitte übernommen – halte das Handy dann so, wie du spielen willst.</p>
    </details>
    <section class="gamegrid">${GAMES.map(g => { const P = per(g.k); return `<article class="card gamecard">
      <div class="gameart" style="background:${g.bg}"><span>${g.ico}</span>${!M.plays[g.k] ? '<b class="gnew">NEU</b>' : ''}${starsHtml(M.stars[g.k] || 0)}<b class="gbest">🏆 ${fmtScore(g.k, best[g.k])}</b></div>
      <div class="gamebody"><h2>${esc(g.name)}</h2><p class="small">${esc(g.desc)}</p><p class="small muted">👆 ${esc(g.how)}</p>
      <details class="gper"><summary class="small">Optionen</summary>${g.opts.map(o => seg(g.k, '', o, P[o])).join('')}</details>
      <button class="btn pri big" data-play="${g.k}">▶ Spielen</button><small class="muted center">★ ${META.STARS[g.k].join(' · ★★ ')} · ★★★ Punkte</small></div></article>`; }).join('')}</section>
    <details class="card gbadges"><summary>🏅 Abzeichen (${nBadges}/${META.BADGES.length})</summary><div class="gbgrid">${META.BADGES.map(([id, icon, name, txt]) => `<div class="gbadge ${M.badges[id] ? 'on' : ''}" title="${esc(txt)}"><span>${icon}</span><b>${esc(name)}</b><small>${esc(txt)}</small></div>`).join('')}</div></details>`;
  const save = () => kv.set('gameOpts', O);
  el.onchange = e => { const b = e.target.closest('[data-b]'); if (b) { O[b.dataset.b] = b.checked; save(); } };
  el.onclick = async e => {
    const sb = e.target.closest('.seg [data-v]');
    if (sb) { const sg = sb.parentElement, k = sg.dataset.g, o = sg.dataset.o; for (const x of sg.children) x.setAttribute('aria-pressed', String(x === sb)); if (k) { O.per[k] = { ...(O.per[k] || {}), [o]: sb.dataset.v }; } else O[o] = sb.dataset.v; save(); return; }
    const b = e.target.closest('[data-play]'); if (!b) return;
    if (O.tilt) await askTilt();
    start(b.dataset.play, el, { ...O, ...per(b.dataset.play) });
  };
}

async function start(k, el, o) {
  stopGame();
  host = document.createElement('div'); host.className = 'gamehost'; document.body.appendChild(host); document.body.classList.add('gaming');
  host.innerHTML = '<div class="pageload"><div class="spinner"></div><div class="small muted">Welt wird gebaut …</div></div>';
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch?.(() => { });
  try { wake = await navigator.wakeLock?.request('screen'); } catch (e) { }
  const opts = { diff: o.diff, tilt: o.tilt, tiltSens: o.tiltSens, haptic: o.haptic, sound: o.sound, pad: o.pad, speed: o.speed, time: o.time, weather: o.weather,
    cam: k === 'climb' ? o.climbCam : k === 'duel' ? o.duelCam : o.cam, compass: o.compass !== 'off', theme: k === 'climb' ? o.climbTheme : undefined, len: o.duelLen };
  const onEnd = async res => {
    game = null; const R = await META.record(res); if (!host) return;
    const g = GAMES.find(x => x.k === k), old = R.first ? null : true;
    const line = k === 'maze' ? (res.won ? `Ausgang nach ${fmtT(res.sec)} gefunden` : 'Aufgegeben') : k === 'duel' ? (res.won ? `Sieg gegen ${res.rival} in ${res.sec.toFixed(2)} s` : `${res.rival} war schneller`) : k === 'climb' ? `${res.dist} m · ${res.hm} Höhenmeter` : `${res.dist} m gefahren`;
    const L = R.level, ov = document.createElement('div'); ov.className = 'gameover';
    ov.innerHTML = `<div class="card gocard"><h2>${res.won ? '🏁 Geschafft!' : res.quit ? 'Spiel beendet' : '💥 Erwischt!'}</h2><p class="small">${esc(g.name)}: ${esc(line)}${res.coins ? ' · 🪙 ' + res.coins : ''}${res.combo > 1 ? ' · 🔥 Combo ×' + res.combo : ''}</p>
      <p class="big num" id="goScore">0</p><div class="gostars">${[1, 2, 3].map(i => `<i class="${i <= R.stars ? 'on' : ''}" style="animation-delay:${.5 + i * .25}s">★</i>`).join('')}</div>
      ${R.record ? '<p class="accent">🏆 Neuer Bestwert!</p>' : ''}
      <div class="goxp"><span>+<b class="num">${R.xp}</b> XP</span><div class="gxpbar"><i style="width:${(L.into / L.need * 100).toFixed(1)}%"></i></div><small>Level ${L.level} · ${esc(L.title)}</small></div>
      ${R.levelUp ? `<p class="golvl">⬆️ Level ${L.level}! Neuer Titel: ${esc(L.title)}</p>` : ''}
      ${R.missions.map(m => `<p class="gomis">🎯 Mission erledigt: ${esc(m.txt)} · +${m.xp} XP</p>`).join('')}${R.allMissions ? '<p class="gomis">🎉 Alle Tagesmissionen! +150 XP</p>' : ''}
      ${R.badges.map(b => `<div class="gobadge"><span>${b.icon}</span><div><b>Neues Abzeichen: ${esc(b.name)}</b><small>${esc(b.txt)}</small></div></div>`).join('')}
      ${R.streak > 1 ? `<p class="small">🔥 ${R.streak} Tage am Stück gespielt!</p>` : ''}
      <div class="row"><button class="btn pri" data-again>↻ Nochmal</button><button class="btn" data-back>Zurück</button></div></div>`;
    host.appendChild(ov); ov.querySelector('[data-again]').focus();
    // Punkte hochzählen, bei Level-Aufstieg, Bestwert oder Abzeichen Konfetti
    const sc = ov.querySelector('#goScore'), t0 = performance.now(); const up = now => { const f = Math.min(1, (now - t0) / 900); sc.textContent = Math.round(res.score * (1 - Math.pow(1 - f, 3))) + ' Punkte'; if (f < 1) requestAnimationFrame(up); }; requestAnimationFrame(up);
    if (R.levelUp || R.record || R.badges.length || R.stars === 3) { const { fxLayer } = await import('../games/fx.js'); const f = fxLayer(ov); f.confetti(90); try { navigator.vibrate?.([30, 40, 30, 40, 80]); } catch (e) { } }
    ov.onclick = e => { if (e.target.closest('[data-again]')) start(k, el, o); else if (e.target.closest('[data-back]')) { stopGame(); render(el); } };
  };
  try {
    const mod = k === 'maze' ? await import('../games/maze.js') : k === 'climb' ? await import('../games/climb.js') : k === 'duel' ? await import('../games/duel.js') : await import('../games/runner.js');
    if (!host) return;
    game = k === 'maze' ? await mod.playMaze(host, onEnd, opts) : k === 'climb' ? await mod.playClimb(host, onEnd, opts) : k === 'duel' ? await mod.playDuel(host, onEnd, opts) : await mod.playRunner(host, k, onEnd, opts);
  } catch (e) { console.error(e); toast('Spiel konnte nicht gestartet werden: ' + e.message); stopGame(); }
}
