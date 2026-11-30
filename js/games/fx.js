// Effekte für die Spiele (DOM-Ebene über dem 3D-Bild): schwebende Punkte, Partikel-Explosionen, Bildblitz,
// Countdown 3-2-1-LOS, Combo-Anzeige, Tempolinien, Konfetti. Leicht und ohne Bibliothek.
export function fxLayer(host) {
  const L = document.createElement('div'); L.className = 'gfx'; host.appendChild(L);
  const lines = document.createElement('div'); lines.className = 'gspeed'; L.appendChild(lines);
  const vign = document.createElement('div'); vign.className = 'gvign'; L.appendChild(vign);
  const combo = document.createElement('div'); combo.className = 'gcombo'; L.appendChild(combo);
  const add = (cls, html, ms, css = {}) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; Object.assign(e.style, css); L.appendChild(e); setTimeout(() => e.remove(), ms); return e; };
  return {
    // schwebender Text (z. B. „+10“), Position in % des Bildes
    pop(txt, x = 50, y = 45, color = '#ffd23f', size = 26) { add('gpop', txt, 1000, { left: x + '%', top: y + '%', color, fontSize: size + 'px' }); },
    // Partikel (Emoji oder Farbpunkte) aus einem Punkt
    burst(x = 50, y = 55, n = 12, chars = ['✦', '●', '✶'], color = '#ffd23f') {
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 110; add('gpart', chars[i % chars.length], 800, { left: x + '%', top: y + '%', color, '--dx': Math.cos(a) * d + 'px', '--dy': Math.sin(a) * d - 40 + 'px', fontSize: 12 + Math.random() * 16 + 'px' }); }
    },
    flash(color = 'rgba(255,255,255,.55)', ms = 160) { add('gflash', '', ms + 40, { background: color, animationDuration: ms + 'ms' }); },
    big(txt, color = '#fff', ms = 1100) { add('gbig', txt, ms, { color }); },
    shake(el, k = 1) { el.classList.remove('gshake'); void el.offsetWidth; el.style.setProperty('--gs', k * 8 + 'px'); el.classList.add('gshake'); },
    // Tempo 0..1: Tempolinien und Randabdunklung
    speed(f) { lines.style.opacity = Math.max(0, Math.min(1, (f - .35) * 1.6)).toFixed(2); vign.style.opacity = (Math.max(0, f - .5) * .9).toFixed(2); },
    combo(n, mult) { combo.classList.toggle('on', n >= 2); if (n >= 2) { combo.innerHTML = `<b>×${mult}</b><small>Combo ${n}</small>`; combo.classList.remove('bump'); void combo.offsetWidth; combo.classList.add('bump'); } },
    confetti(n = 70) { const C = ['#ff6a3d', '#ffd23f', '#4fd18b', '#3fa7f5', '#b06cf0', '#ff4d6d']; for (let i = 0; i < n; i++) add('gconf', '', 2600, { left: Math.random() * 100 + '%', background: C[i % C.length], animationDelay: Math.random() * .6 + 's', '--rx': (Math.random() - .5) * 200 + 'px', '--rot': Math.random() * 720 + 'deg' }); },
    // Countdown; ruft go() nach „LOS!“
    countdown(go, beep) { let n = 3; const tick = () => { if (n > 0) { add('gcount', n, 900); beep?.(520, 120); n--; setTimeout(tick, 750); } else { add('gcount go', 'LOS!', 900); beep?.(1040, 260); go(); } }; tick(); },
    remove() { L.remove(); },
  };
}
