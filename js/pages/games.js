// Spiele (nur am Handy): kleine Arcade-Spiele mit der IndooRado-Welt und dem eigenen Rad-Avatar als Spielfigur.
// Steuerung per Neigen, Wischen, Tippen oder Knöpfen; Tempo vom Trainer (Watt) oder automatisch. Bestwerte lokal.
import { esc, toast } from '../util.js';
import { kv } from '../db.js';
import { live } from '../state.js';
import { askTilt } from '../games/ctl.js';
import { isPhone } from '../app.js';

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
  const best = await kv.get('gameBest', {}), O = { ...DEF, ...(await kv.get('gameOpts', {})) };
  const tr = live.fresh && live.power > 0, per = k => ({ diff: 'normal', cam: 'near', compass: 'on', climbCam: 'side', climbTheme: 'alpine', duelLen: '250', duelCam: 'behind', ...(O.per[k] || {}) });
  const seg = (k, name, key, val) => `<div class="gopt"><span>${SEL[key][0]}</span><div class="seg sm" data-g="${k}" data-o="${key}">${SEL[key][1].map(([v, l]) => `<button aria-pressed="${String(val) === v}" data-v="${v}">${l}</button>`).join('')}</div></div>`;
  el.innerHTML = `<section class="pagehead"><h1>Spiele</h1><p class="muted small">Dein Avatar, deine Welt. ${tr ? '⚡ Trainer verbunden: deine Watt bestimmen das Tempo.' : 'Ohne Trainer fährt das Rad automatisch.'}</p></section>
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
      <div class="gameart" style="background:${g.bg}"><span>${g.ico}</span><b class="gbest">🏆 ${fmtScore(g.k, best[g.k])}</b></div>
      <div class="gamebody"><h2>${esc(g.name)}</h2><p class="small">${esc(g.desc)}</p><p class="small muted">👆 ${esc(g.how)}</p>
      <details class="gper"><summary class="small">Optionen</summary>${g.opts.map(o => seg(g.k, '', o, P[o])).join('')}</details>
      <button class="btn pri big" data-play="${g.k}">▶ Spielen</button></div></article>`; }).join('')}</section>`;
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
    game = null; const all = await kv.get('gameBest', {}), old = all[k], better = r => k === 'duel' ? (r.won && (!old?.won || r.sec < old.sec)) || (!old) : !old || r.score > old.score, rec = better(res);
    if (rec) { all[k] = { ...res, at: Date.now() }; await kv.set('gameBest', all); }
    if (!host) return;
    const g = GAMES.find(x => x.k === k);
    const line = k === 'maze' ? (res.won ? `Ausgang nach ${fmtT(res.sec)} gefunden` : 'Aufgegeben') : k === 'duel' ? (res.won ? `Sieg gegen ${res.rival} in ${res.sec.toFixed(2)} s` : `${res.rival} war schneller`) : k === 'climb' ? `${res.dist} m · ${res.hm} Höhenmeter` : `${res.dist} m gefahren`;
    const ov = document.createElement('div'); ov.className = 'gameover';
    ov.innerHTML = `<div class="card"><h2>${res.won ? '🏁 Geschafft!' : res.quit ? 'Spiel beendet' : '💥 Erwischt!'}</h2><p>${esc(g.name)}: ${esc(line)}${res.coins ? ' · 🪙 ' + res.coins : ''}</p><p class="big num">${res.score} Punkte</p>${rec ? '<p class="accent">🏆 Neuer Bestwert!</p>' : old ? `<p class="small muted">Bestwert: ${fmtScore(k, old)}</p>` : ''}<div class="row"><button class="btn pri" data-again>↻ Nochmal</button><button class="btn" data-back>Zurück</button></div></div>`;
    host.appendChild(ov); ov.querySelector('[data-again]').focus();
    ov.onclick = e => { if (e.target.closest('[data-again]')) start(k, el, o); else if (e.target.closest('[data-back]')) { stopGame(); render(el); } };
  };
  try {
    const mod = k === 'maze' ? await import('../games/maze.js') : k === 'climb' ? await import('../games/climb.js') : k === 'duel' ? await import('../games/duel.js') : await import('../games/runner.js');
    if (!host) return;
    game = k === 'maze' ? await mod.playMaze(host, onEnd, opts) : k === 'climb' ? await mod.playClimb(host, onEnd, opts) : k === 'duel' ? await mod.playDuel(host, onEnd, opts) : await mod.playRunner(host, k, onEnd, opts);
  } catch (e) { console.error(e); toast('Spiel konnte nicht gestartet werden: ' + e.message); stopGame(); }
}
