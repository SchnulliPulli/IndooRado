// Spiele: kleine Arcade-Spiele mit der IndooRado-Welt und dem eigenen Rad-Avatar als Spielfigur.
// Tempo kommt vom Trainer (Watt), ohne Trainer fährt das Rad automatisch. Bestwerte bleiben lokal gespeichert.
import { esc, toast } from '../util.js';
import { kv } from '../db.js';
import { live } from '../state.js';

const GAMES = [
  { k: 'ruins', name: 'Ruinen-Sprint', ico: '🗿', bg: 'linear-gradient(135deg,#2f5d32,#8a6a3a)', desc: 'Flucht durch den Dschungel: über Baumstämme springen, Felsbrocken ausweichen und an den Ruinen rechtzeitig abbiegen.', keys: '← → Spur · ↑/Leertaste springen · an Abzweigen ← → abbiegen' },
  { k: 'city', name: 'Stadt-Slalom', ico: '🚌', bg: 'linear-gradient(135deg,#2f6fd6,#d8322f)', desc: 'Drei Spuren voller Lieferwagen, Absperrungen und entgegenkommender Busse. Münzen sammeln, Turbo und Magnet nutzen.', keys: '← → Spur wechseln · ↑/Leertaste über Absperrungen springen' },
  { k: 'maze', name: 'Stadt-Labyrinth', ico: '🧭', bg: 'linear-gradient(135deg,#7a6f5c,#2fa866)', desc: 'Verwinkelte Altstadt mit vielen Kreuzungen und Sackgassen. Wenden, neuen Weg suchen und den Stadtausgang finden.', keys: '← → an der nächsten Kreuzung abbiegen · ↓ wenden · ↑ weiter' },
];
let game = null, host = null;
const fmtScore = (k, b) => !b ? '–' : k === 'maze' ? (b.won ? `${Math.floor(b.sec / 60)}:${String(b.sec % 60).padStart(2, '0')} · ${b.score} P.` : `${b.score} P.`) : `${b.score} P. · ${b.dist} m`;

export function leave() { stopGame(); }
function stopGame() { try { game?.stop?.(); } catch (e) { } game = null; host?.remove(); host = null; document.body.classList.remove('gaming'); document.exitFullscreen?.().catch?.(() => { }); }

export async function render(el) {
  const best = await kv.get('gameBest', {});
  const tr = live.fresh && live.power > 0;
  el.innerHTML = `<section class="pagehead"><h1>Spiele</h1><p class="muted small">Dein Avatar, deine Welt – mit kleinen Spielideen. ${tr ? '⚡ Trainer verbunden: deine Watt bestimmen das Tempo.' : 'Ohne Trainer fährt das Rad automatisch; mit Trainer bestimmen deine Watt das Tempo.'}</p></section>
    <section class="gamegrid">${GAMES.map(g => `<article class="card gamecard">
      <div class="gameart" style="background:${g.bg}"><span>${g.ico}</span></div>
      <div class="gamebody"><h2>${esc(g.name)}</h2><p class="small">${esc(g.desc)}</p><p class="small muted">⌨️ ${esc(g.keys)}</p>
      <div class="row"><button class="btn pri" data-play="${g.k}">▶ Spielen</button><span class="small muted">🏆 Bestwert: <b class="num">${fmtScore(g.k, best[g.k])}</b></span></div>
      ${g.k === 'maze' ? '<label class="small check"><input type="checkbox" id="gHard"> Profi: ohne Kompass, größere Stadt</label>' : ''}</div></article>`).join('')}</section>`;
  el.onclick = e => { const b = e.target.closest('[data-play]'); if (b) start(b.dataset.play, el); };
}

async function start(k, el) {
  stopGame();
  host = document.createElement('div'); host.className = 'gamehost'; document.body.appendChild(host); document.body.classList.add('gaming');
  host.innerHTML = '<div class="pageload"><div class="spinner"></div><div class="small muted">Welt wird gebaut …</div></div>';
  if (matchMedia('(pointer:coarse)').matches) document.documentElement.requestFullscreen?.().catch?.(() => { });
  const hard = el.querySelector('#gHard')?.checked;
  const onEnd = async res => {
    game = null; const all = await kv.get('gameBest', {}), old = all[k], rec = !old || res.score > old.score;
    if (rec) { all[k] = { ...res, at: Date.now() }; await kv.set('gameBest', all); }
    if (!host) return;
    const g = GAMES.find(x => x.k === k), line = k === 'maze' ? (res.won ? `Ausgang nach ${Math.floor(res.sec / 60)}:${String(res.sec % 60).padStart(2, '0')} gefunden` : 'Aufgegeben') : `${res.dist} m gefahren`;
    const ov = document.createElement('div'); ov.className = 'gameover';
    ov.innerHTML = `<div class="card"><h2>${res.won ? '🏁 Geschafft!' : res.quit ? 'Spiel beendet' : '💥 Erwischt!'}</h2><p>${esc(g.name)}: ${line} · 🪙 ${res.coins}</p><p class="big num">${res.score} Punkte</p>${rec ? '<p class="accent">🏆 Neuer Bestwert!</p>' : `<p class="small muted">Bestwert: ${old.score} P.</p>`}<div class="row"><button class="btn pri" data-again>↻ Nochmal</button><button class="btn" data-back>Zurück</button></div></div>`;
    host.appendChild(ov); ov.querySelector('[data-again]').focus();
    ov.onclick = e => { if (e.target.closest('[data-again]')) start(k, el); else if (e.target.closest('[data-back]')) { stopGame(); render(el); } };
  };
  try {
    if (k === 'maze') { const { playMaze } = await import('../games/maze.js'); if (!host) return; game = await playMaze(host, onEnd, hard ? { n: 13, compass: false } : {}); }
    else { const { playRunner } = await import('../games/runner.js'); if (!host) return; game = await playRunner(host, k, onEnd); }
  } catch (e) { console.error(e); toast('Spiel konnte nicht gestartet werden: ' + e.message); stopGame(); }
}
