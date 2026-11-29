// Draufsicht für Minikarte und große Karte: Gelände wie in der 3D-Welt (Wiesen in den Farben der Landschaft, Wald,
// Fels an steilen Hängen, Schnee über der Schneegrenze, Wasser), mit Schattierung von Nordwesten, damit Berge und Täler
// plastisch wirken. Dazu Ortschaften und die Wahrzeichen, die die Welt beim Bau gemeldet hat (R.mapMarks).
// Das Bild wird einmal je Strecke gerechnet und dann nur noch skaliert.
import { fbm } from './util.js';

const hex = h => { const n = parseInt(String(h || '#888').slice(1).padEnd(6, '0'), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// bounds: [minX, maxX, minZ, maxZ] der Strecke; Rand drumherum, damit die Landschaft auch neben der Strecke zu sehen ist
export function terrainImage(R, bounds, maxPx = 300) {
  // quadratischer Ausschnitt um die Strecke (deckt Minikarte und große Karte in jedem Seitenverhältnis ab)
  const th = R.theme || {}, [a, b, c, e] = bounds, side = Math.max(2000, Math.max(b - a, e - c) * 2.3), mx = (a + b) / 2, mz = (c + e) / 2;
  const x0 = mx - side / 2, x1 = mx + side / 2, z0 = mz - side / 2, z1 = mz + side / 2, W0 = x1 - x0, H0 = z1 - z0;
  const k = maxPx / Math.max(W0, H0), nx = Math.max(16, Math.round(W0 * k)), nz = Math.max(16, Math.round(H0 * k)), sx = W0 / nx, sz = H0 / nz;
  const hgt = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) hgt[j * (nx + 1) + i] = R.heightAt(x0 + i * sx, z0 + j * sz);
  // Glätten (zweimal 3×3): die Höhe neben der Straße ist in Stufen gerechnet, ungeglättet gäbe das Treppenkanten
  const raw = hgt.slice(), W1 = nx + 1;
  for (let pass = 0; pass < 2; pass++) { const src = hgt.slice(); for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) { let t = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) t += src[(j + q) * W1 + i + p]; hgt[j * W1 + i] = t / 9; } }
  const g = (th.grass || ['#5f9a46', '#78ad4f', '#8fb85a']).map(hex), rock = hex(th.rock || '#7d7a74'), snow = [243, 246, 248], sand = [216, 201, 154];
  const forest = hex(th.palm > .3 ? '#2f6b34' : th.conifer > .6 ? '#24482a' : '#2f5a2c'), water = [46, 108, 150], deep = [28, 70, 110], town = [150, 146, 140];
  const trees = th.trees || 0, treeline = (th.snow ?? 9999) - 220, wl = R.water;
  const cv = document.createElement('canvas'); cv.width = nx; cv.height = nz;
  const cx = cv.getContext('2d'), img = cx.createImageData(nx, nz), px = img.data;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + .5) * sx, z = z0 + (j + .5) * sz, I = j * (nx + 1) + i;
    const h00 = hgt[I], h10 = hgt[I + 1], h01 = hgt[I + nx + 1], h11 = hgt[I + nx + 2], y = (h00 + h10 + h01 + h11) / 4;
    const dx = ((h10 + h11) - (h00 + h01)) / (2 * sx), dz = ((h01 + h11) - (h00 + h10)) / (2 * sz), slope = Math.hypot(dx, dz);
    let col;
    if (wl != null && y < wl && !th.underwater) col = mix(water, deep, sm(0, 25, wl - y));
    else {
      const n = fbm(x / 140, z / 140, 3, 4) * .5 + .5, n2 = fbm(x / 35, z / 35, 2, 8) * .5 + .5;
      col = mix(mix(g[0], g[1], n), g[2], sm(.55, .9, n2) * .6);
      if (trees > 0 && !th.cactus && y < treeline && fbm(x / 260, z / 260, 2, 13) >= (trees > .8 ? -.35 : -.05)) col = mix(col, forest, Math.min(.75, .35 + trees * .4));
      if (slope > .35) col = mix(col, rock, sm(.35, .9, slope));
      if (wl != null && y < wl + 2.2) col = mix(col, sand, sm(wl + 2.2, wl + .3, y));
      if (y > (th.snow ?? 9999) + (n - .5) * 120) col = mix(col, snow, sm(th.snow, th.snow + 90, y + (n - .5) * 120));
    }
    // Schattierung: Licht von Nordwesten
    const shade = Math.min(1.25, Math.max(.55, 1 + (-dx * .7 - dz * .7) * 1.6));
    const o = (j * nx + i) * 4; px[o] = col[0] * shade; px[o + 1] = col[1] * shade; px[o + 2] = col[2] * shade; px[o + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  // Ortschaften: graue Flächen entlang der Straße
  cx.fillStyle = `rgba(${town.join(',')},.75)`;
  for (const t of R.towns || []) for (let d = t.from; d <= t.to; d += 15) { const qx = (R.xAt(d) - x0) / sx, qz = (R.zAt(d) - z0) / sz, r = Math.max(1.2, 45 / sx); cx.beginPath(); cx.arc(qx, qz, r, 0, 7); cx.fill(); }
  // höchster Punkt (für die große Karte)
  let pk = 0; for (let q = 1; q < raw.length; q++) if (raw[q] > raw[pk]) pk = q;
  const peak = { x: x0 + (pk % (nx + 1)) * sx, z: z0 + Math.floor(pk / (nx + 1)) * sz, y: raw[pk] };
  return { cv, x0, z0, x1, z1, peak };
}

// Gelände unter die Strecke zeichnen (G: Abbildung Welt → Canvas aus ride.js)
export function drawTerrain(T, G, c) {
  c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.globalAlpha = .9; c.drawImage(T.cv, G.X(T.x0), G.Y(T.z0), G.X(T.x1) - G.X(T.x0), G.Y(T.z1) - G.Y(T.z0));
  c.restore();
}
// Wahrzeichen und Gipfel
export function drawMarks(R, T, G, c, d, big) {
  const marks = R.mapMarks || [];
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const m of marks) {
    const x = G.X(m.x), y = G.Y(m.z);
    if (x < -20 || y < -20 || x > G.w + 20 || y > G.h + 20) continue;
    if (m.icon) { c.font = `${(big ? 18 : 12) * d}px sans-serif`; c.fillText(m.icon, x, y); continue; }
    if (m.k === 'lm' && !big) continue; // kleine Dinge am Weg nur auf der großen Karte
    const s = (m.k === 'big' ? 3.6 : 2) * d * (big ? 1.3 : 1); c.globalAlpha = m.k === 'big' ? 1 : .8;
    c.fillStyle = m.k === 'big' ? '#fff3c4' : '#ffffff'; c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 1.2 * d;
    c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.closePath(); c.fill(); c.stroke();
  }
  c.globalAlpha = 1;
  if (big && T?.peak && T.peak.y > 150) { const x = G.X(T.peak.x), y = G.Y(T.peak.z); c.font = `700 ${12 * d}px Barlow, sans-serif`; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 3 * d; const t = `▲ ${Math.round(T.peak.y)} m`; c.strokeText(t, x, y); c.fillText(t, x, y); }
  c.restore();
}
