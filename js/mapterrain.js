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
  for (let pass = 0; pass < 4; pass++) { const src = hgt.slice(); for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) { let t = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) t += src[(j + q) * W1 + i + p]; hgt[j * W1 + i] = t / 9; } }
  // Kartenstil wie eine topografische Navi-Karte: helle Offenland-Töne, sattes Waldgrün, Höhentönung, kräftige Relief-
  // schattierung, Höhenlinien, Fels grau, Schnee weiß, Wasser hellblau. Die Landschaftsfarben fließen zur Hälfte mit ein.
  const g = (th.grass || ['#5f9a46', '#78ad4f', '#8fb85a']).map(hex), avg = mix(mix(g[0], g[1], .5), g[2], .33);
  const dry = !!(th.dry || th.cactus || th.moon || th.egypt), open = mix(avg, dry ? [226, 210, 170] : [200, 216, 162], .55);
  const forest = mix(hex(th.palm > .3 ? '#2f6b34' : th.conifer > .6 ? '#2c5233' : '#3a6a35'), [98, 146, 84], .45);
  const alp = [226, 214, 182], rock = [182, 178, 172], snow = [246, 248, 250], sand = [228, 214, 170], water = [156, 200, 232], deep = [120, 170, 215];
  const trees = th.trees || 0, treeline = (th.snow ?? 9999) - 220, wl = R.water;
  let mn = 1e9, mxh = -1e9; for (let q = 0; q < hgt.length; q++) { const v = hgt[q]; if (v < mn) mn = v; if (v > mxh) mxh = v; }
  const relief = Math.max(1, mxh - mn), ex = Math.min(5, Math.max(1.6, 700 / relief)); // flaches Land stärker überhöhen
  const step = [5, 10, 20, 25, 50, 100, 200, 250, 500].find(s2 => relief / s2 <= 16) || 500; // Höhenlinien-Abstand
  const L = [-.52, .68, -.52]; // Licht von Nordwesten, 45° hoch
  const cv = document.createElement('canvas'); cv.width = nx; cv.height = nz;
  const cx = cv.getContext('2d'), img = cx.createImageData(nx, nz), px = img.data;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + .5) * sx, z = z0 + (j + .5) * sz, I = j * (nx + 1) + i;
    const h00 = hgt[I], h10 = hgt[I + 1], h01 = hgt[I + nx + 1], h11 = hgt[I + nx + 2], y = (h00 + h10 + h01 + h11) / 4;
    const dx = ((h10 + h11) - (h00 + h01)) / (2 * sx), dz = ((h01 + h11) - (h00 + h10)) / (2 * sz), slope = Math.hypot(dx, dz);
    let col, isW = false;
    if (wl != null && y < wl && !th.underwater) { col = mix(water, deep, sm(0, 30, wl - y)); isW = true; }
    else {
      const n = fbm(x / 140, z / 140, 3, 4) * .5 + .5, t = (y - mn) / relief;
      col = mix(open, mix(open, [236, 230, 200], .5), sm(.4, .8, n) * .35);
      if (trees > 0 && !th.cactus) { const thr = trees > .8 ? -.35 : -.05, f = fbm(x / 260, z / 260, 3, 13); col = mix(col, forest, Math.min(.9, .45 + trees * .45) * sm(thr - .06, thr + .06, f) * sm(treeline + 60, treeline - 60, y)); }
      if (relief > 250) col = mix(col, alp, sm(.55, 1, t) * .55); // Höhentönung: oben heller, ins Beige
      if (slope > .45) col = mix(col, rock, sm(.45, 1.1, slope));
      if (wl != null && y < wl + 2.2) col = mix(col, sand, sm(wl + 2.2, wl + .3, y));
      if (th.snow != null && th.snow < 9000) col = mix(col, snow, sm(th.snow - 60, th.snow + 140, y + (n - .5) * 140) * (slope > 1.1 ? .55 : 1));
    }
    // Reliefschattierung (Lambert, überhöht) und Höhenlinien
    let sh = 1;
    if (!isW) { const cl = v => Math.max(-1.4, Math.min(1.4, v)), nX = -cl(dx * ex), nZ = -cl(dz * ex), nl = Math.hypot(nX, 1, nZ), lam = (nX * L[0] + L[1] + nZ * L[2]) / nl; sh = Math.min(1.22, Math.max(.42, .3 + lam * 1.05)); }
    if (!isW) { const a0 = Math.floor(h00 / step), a1 = Math.floor(h11 / step), a2 = Math.floor(h10 / step), a3 = Math.floor(h01 / step);
      if (a0 !== a1 || a2 !== a3) { const idx = Math.max(a0, a1, a2, a3) % 5 === 0; sh *= idx ? .72 : .86; } }
    const o = (j * nx + i) * 4; px[o] = col[0] * sh; px[o + 1] = col[1] * sh; px[o + 2] = col[2] * sh; px[o + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  // Bäche und Flüsse: Abfluss aus dem Gelände (jede Zelle fließt zum tiefsten Nachbarn, Einzugsgebiete werden aufsummiert)
  const rivers = [];
  if (!dry && !th.space && !th.underwater && !th.clouds && !th.lava && !th.candy && !th.moon) {
    const NN = hgt.length, ord = new Int32Array(NN), acc = new Float32Array(NN).fill(1), down = new Int32Array(NN).fill(-1);
    for (let q = 0; q < NN; q++) ord[q] = q; ord.sort((p1, p2) => hgt[p2] - hgt[p1]);
    for (let q = 0; q < NN; q++) { const k0 = q, i0 = k0 % W1, j0 = (k0 / W1) | 0; let best = -1, bh = hgt[k0];
      for (let b2 = -1; b2 <= 1; b2++) for (let a2 = -1; a2 <= 1; a2++) { if (!a2 && !b2) continue; const ii = i0 + a2, jj = j0 + b2; if (ii < 0 || jj < 0 || ii > nx || jj > nz) continue; const kk = jj * W1 + ii, hh = hgt[kk] + (a2 && b2 ? .001 : 0); if (hh < bh) { bh = hh; best = kk; } }
      down[k0] = best; }
    for (let q = 0; q < NN; q++) { const k0 = ord[q]; if (down[k0] >= 0) acc[down[k0]] += acc[k0]; }
    const T = Math.max(25, NN / 700);
    for (let k0 = 0; k0 < NN; k0++) { if (acc[k0] < T || down[k0] < 0) continue; if (wl != null && hgt[k0] < wl) continue; const k1 = down[k0];
      rivers.push({ x1: x0 + (k0 % W1) * sx, z1: z0 + ((k0 / W1) | 0) * sz, x2: x0 + (k1 % W1) * sx, z2: z0 + ((k1 / W1) | 0) * sz, w: Math.min(3.4, .9 + Math.sqrt(acc[k0] / T) * .45) }); }
  }
  // Ortschaften: graue Flächen entlang der Straße
  cx.fillStyle = 'rgba(214,200,190,.9)'; // Siedlungsfläche hell, wie auf Karten
  for (const t of R.towns || []) for (let d = t.from; d <= t.to; d += 15) { const qx = (R.xAt(d) - x0) / sx, qz = (R.zAt(d) - z0) / sz, r = Math.max(1.2, 45 / sx); cx.beginPath(); cx.arc(qx, qz, r, 0, 7); cx.fill(); }
  // Leere Flächen abseits der Strecke (z. B. in der Mitte einer Runde): ausgedachte Orte, Seen und Wahrzeichen passend
  // zur Landschaft. Nur auf der Karte, so weit weg, dass man sie von der Straße aus nicht sehen würde.
  const extra = invent(R, th, { x0, z0, sx, sz, nx, nz, cx, hgt, W1 });
  // höchster Punkt (für die große Karte)
  let pk = 0; for (let q = 1; q < raw.length; q++) if (raw[q] > raw[pk]) pk = q;
  const peak = { x: x0 + (pk % (nx + 1)) * sx, z: z0 + Math.floor(pk / (nx + 1)) * sz, y: raw[pk] };
  // Nebenstraßen zu den ausgedachten Orten (weiß), als Linien in Weltkoordinaten
  const roads = (extra || []).filter(m => m.icon !== '').map(m => { let bq = 0, bd = 1e18; for (let q = 0; q <= R.N; q += 4) { const d2 = (R.x[q] - m.x) ** 2 + (R.z[q] - m.z) ** 2; if (d2 < bd) { bd = d2; bq = q; } } return { x1: m.x, z1: m.z, x2: R.x[bq], z2: R.z[bq] }; });
  return { cv, x0, z0, x1, z1, peak, extra, rivers, roads };
}

// Gelände unter die Strecke zeichnen (G: Abbildung Welt → Canvas aus ride.js)
export function drawTerrain(T, G, c) {
  c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(T.cv, G.X(T.x0), G.Y(T.z0), G.X(T.x1) - G.X(T.x0), G.Y(T.z1) - G.Y(T.z0));
  const k = Math.max(.6, Math.min(2.2, G.s * 20)) * G.d; c.lineCap = c.lineJoin = 'round';
  if (T.rivers?.length) { c.strokeStyle = '#4b93d8'; for (const r of T.rivers) { c.lineWidth = r.w * k * .8; c.beginPath(); c.moveTo(G.X(r.x1), G.Y(r.z1)); c.lineTo(G.X(r.x2), G.Y(r.z2)); c.stroke(); } }
  for (const [col, w] of [['#9a948a', 3.2], ['#ffffff', 1.8]]) { c.strokeStyle = col; c.lineWidth = w * G.d; for (const r of T.roads || []) { const mx2 = (r.x1 + r.x2) / 2 + (r.z2 - r.z1) * .12, mz2 = (r.z1 + r.z2) / 2 - (r.x2 - r.x1) * .12; c.beginPath(); c.moveTo(G.X(r.x1), G.Y(r.z1)); c.quadraticCurveTo(G.X(mx2), G.Y(mz2), G.X(r.x2), G.Y(r.z2)); c.stroke(); } }
  c.restore();
}
// Wahrzeichen und Gipfel
export function drawMarks(R, T, G, c, d, big) {
  const marks = R.mapMarks || [];
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const m of marks) {
    const x = G.X(m.x), y = G.Y(m.z);
    if (x < -20 || y < -20 || x > G.w + 20 || y > G.h + 20) continue;
    if (m.icon) { c.font = `${(big ? 18 : 12) * d}px sans-serif`; c.fillText(m.icon, x, y); if (big && m.name) { c.font = `700 ${12 * d}px Barlow, sans-serif`; c.lineWidth = 3.4 * d; c.strokeStyle = 'rgba(255,255,255,.92)'; c.fillStyle = '#2a2620'; c.strokeText(m.name, x, y + 15 * d); c.fillText(m.name, x, y + 15 * d); } continue; }
    if (m.k === 'lm' && !big) continue; // kleine Dinge am Weg nur auf der großen Karte
    const s = (m.k === 'big' ? 3.6 : 2) * d * (big ? 1.3 : 1); c.globalAlpha = m.k === 'big' ? 1 : .8;
    c.fillStyle = m.k === 'big' ? '#fff3c4' : '#ffffff'; c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 1.2 * d;
    c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.closePath(); c.fill(); c.stroke();
  }
  c.globalAlpha = 1;
  for (const m of T?.extra || []) {
    const x = G.X(m.x), y = G.Y(m.z); if (x < -30 || y < -30 || x > G.w + 30 || y > G.h + 30) continue;
    if (m.icon) { c.font = `${(big ? 17 : 11) * d}px sans-serif`; c.fillText(m.icon, x, y); }
    if (big && m.name) { c.font = `600 ${11.5 * d}px Barlow, sans-serif`; c.lineWidth = 3.4 * d; c.strokeStyle = 'rgba(255,255,255,.92)'; c.fillStyle = '#2a2620'; const ty = y + (m.icon ? 14 : 0) * d; c.strokeText(m.name, x, ty); c.fillText(m.name, x, ty); }
  }
  if (big && T?.peak && T.peak.y > 150) { const x = G.X(T.peak.x), y = G.Y(T.peak.z); c.font = `700 ${12 * d}px Barlow, sans-serif`; c.fillStyle = '#2a2620'; c.strokeStyle = 'rgba(255,255,255,.92)'; c.lineWidth = 3.4 * d; const t = `▲ ${Math.round(T.peak.y)} m`; c.strokeText(t, x, y); c.fillText(t, x, y); }
  c.restore();
}

const POOLS = {
  meadow: { names: ['Lindenau', 'Birkenhain', 'Mühlbach', 'Eichenried', 'Talheim', 'Rosenfeld', 'Wiesental', 'Steinbach', 'Kirchdorf', 'Hasenwinkel'], spots: [['⛪', 'Wallfahrtskirche'], ['🗼', 'Aussichtsturm'], ['🐄', 'Gutshof'], ['🌻', 'Sonnenblumenfeld'], ['🏰', 'Schlossruine']], lake: 'See', village: true },
  alpine: { names: ['Hornspitze', 'Weißkogel', 'Grauer Zahn', 'Gamsalm', 'Edelweißhütte', 'Bärenkar', 'Hochjoch'], spots: [['🏔️', ''], ['🛖', 'Alm'], ['🚡', 'Bergbahn'], ['⛪', 'Bergkapelle']], lake: 'Bergsee', village: true },
  desert: { names: ['Oase Sidi Amar', 'Roter Bogen', 'Geierschlucht', 'Salzpfanne', 'Kamelbrunnen'], spots: [['🌴', 'Oase'], ['🐪', 'Karawanenrast'], ['🏛️', 'Ruine'], ['🏜️', 'Dünenmeer']], lake: null, oasis: true },
  coast: { names: ['Möwenbucht', 'Kap Sturm', 'Muschelstrand', 'Leuchtturmklippe', 'Fischerhafen'], spots: [['🗼', 'Leuchtturm'], ['⛵', 'Hafen'], ['🏝️', 'Insel'], ['🐚', 'Strand']], lake: 'Lagune', village: true },
  medieval: { names: ['Rabenstein', 'Wolfsfels', 'Klosterhof', 'Drachenwald', 'Turnierwiese', 'Bärenburg'], spots: [['🏰', 'Burg'], ['⛺', 'Ritterlager'], ['⛪', 'Kloster'], ['🛡️', 'Turnierplatz']], lake: 'Burgsee', village: true },
  rome: { names: ['Villa Aurelia', 'Castra Nova', 'Aquädukt', 'Tempel der Ceres', 'Forum Parvum'], spots: [['🏛️', 'Tempel'], ['🏟️', 'Arena'], ['🍇', 'Weinberg'], ['⛲', 'Brunnen']], lake: 'Lacus', village: true },
  viking: { names: ['Ravnsborg', 'Ulfheim', 'Thorsfjell', 'Eisenhof', 'Skaldenstein'], spots: [['🛖', 'Langhaus'], ['⛵', 'Drachenboot'], ['🪨', 'Runenstein'], ['🔥', 'Thingplatz']], lake: 'Fjordsee', village: true },
  jungle: { names: ['Tempel des Jaguars', 'Papageienfelsen', 'Nebelfall', 'Lianenschlucht', 'Goldene Stufen'], spots: [['🛕', 'Tempel'], ['🐒', 'Affenfelsen'], ['🌺', 'Orchideenlichtung'], ['💦', 'Wasserfall']], lake: 'Lagune', village: false },
  egypt: { names: ['Grab des Schreibers', 'Oase Siwa', 'Totenstadt', 'Obelisk von Iunu', 'Steinbruch'], spots: [['🔺', 'Pyramide'], ['🌴', 'Oase'], ['🐪', 'Karawane'], ['🏛️', 'Tempel']], lake: null, oasis: true },
  pirate: { names: ['Totenkopffels', 'Rumbucht', 'Schatzhügel', 'Haifischlagune', 'Papageienkap'], spots: [['🏴‍☠️', 'Versteck'], ['💰', 'Schatz'], ['⚓', 'Wrack'], ['🏝️', 'Insel']], lake: 'Lagune', village: false },
  moon: { names: ['Kopernikus', 'Mare Serenitatis', 'Station Luna', 'Tycho', 'Meer der Ruhe'], spots: [['🛰️', 'Station'], ['🚀', 'Landeplatz'], ['🌑', 'Krater'], ['👽', 'Außenposten']], lake: null, crater: true },
  space: { names: ['Orbitalstation', 'Ringwerft', 'Asteroid 7', 'Sternwarte'], spots: [['🛸', ''], ['🪐', ''], ['🛰️', '']], lake: null },
  deepsea: { names: ['Wrack der Thetis', 'Schwarzer Raucher', 'Korallenstadt', 'Anglerschlucht'], spots: [['⚓', 'Wrack'], ['🐙', 'Kraken'], ['🪸', 'Riff'], ['🐋', 'Walgrund']], lake: null },
  dino: { names: ['Rauchberg', 'Farnwald', 'Nistplatz', 'Teersee', 'Langhalstal'], spots: [['🌋', 'Vulkan'], ['🦕', 'Herde'], ['🥚', 'Nistplatz'], ['🦴', 'Knochenfeld']], lake: 'Teersee', village: false },
  candy: { names: ['Lollihügel', 'Karamellsee', 'Zuckerwattewald', 'Schokofluss', 'Gummibärenburg'], spots: [['🍭', ''], ['🍬', ''], ['🧁', ''], ['🍫', '']], lake: 'Sirupsee', village: false },
};
const POOL_OF = { lake: 'meadow', forest: 'meadow', autumn: 'meadow', farm: 'meadow', tuscany: 'meadow', winter: 'alpine', ridge: 'alpine', himalaya: 'alpine', glacier: 'alpine', fjord: 'viking', tropical: 'coast', volcano: 'dino', mushroom: 'candy', clouds: 'space', lava: 'dino' };
function hashS(str) { let h = 2166136261; for (const ch of String(str)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
function invent(R, th, I) {
  const key = R.themeKey || 'meadow', P = POOLS[key] || POOLS[POOL_OF[key]] || POOLS.meadow;
  let seed = hashS(R.id || R.name || key); const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const { x0, z0, sx, sz, nx, nz, cx } = I, out = [], minD = 300;
  // Abstand zur Strecke (R.nearest kennt nur die Nähe der Straße), Suchbereich: Streckenausschnitt plus etwas Rand
  const distTo = (x, z) => { let m = 1e18; for (let q = 0; q <= R.N; q += 6) { const d2 = (R.x[q] - x) ** 2 + (R.z[q] - z) ** 2; if (d2 < m) m = d2; } return Math.sqrt(m); };
  let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9; for (let q = 0; q <= R.N; q += 6) { bx0 = Math.min(bx0, R.x[q]); bx1 = Math.max(bx1, R.x[q]); bz0 = Math.min(bz0, R.z[q]); bz1 = Math.max(bz1, R.z[q]); }
  const mg = Math.max(500, (bx1 - bx0 + bz1 - bz0) * .12); bx0 -= mg; bx1 += mg; bz0 -= mg; bz1 += mg;
  // Kandidaten auf einem Raster, nur weit genug weg von der Strecke und voneinander, nicht im Wasser
  const cand = [];
  for (let j = 1; j < 9; j++) for (let i = 1; i < 9; i++) {
    const x = bx0 + (i + (rnd() - .5) * .6) / 9 * (bx1 - bx0), z = bz0 + (j + (rnd() - .5) * .6) / 9 * (bz1 - bz0), dd = distTo(x, z);
    if (dd < minD) continue; const y = R.heightAt(x, z); if (R.water != null && y < R.water + 2) continue;
    cand.push({ x, z, dd, y });
  }
  // Rundkurs: Stellen innerhalb der Schleife zuerst (Strahltest), dann nach Abstand zur Strecke
  const inside = (x, z) => { if (!R.loop) return false; let c = false; for (let q = 0, p = R.N; q <= R.N; p = q, q += 6) { const xi = R.x[q], zi = R.z[q], xj = R.x[Math.min(p, R.N)], zj = R.z[Math.min(p, R.N)]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  for (const c of cand) c.in = inside(c.x, c.z);
  cand.sort((a, b) => (b.in - a.in) || b.dd - a.dd);
  const used = new Set([...(R.towns || []), ...(R.climbs || []), ...(R.sprints || [])].map(t => t.name));
  const names = P.names.filter(n => !used.has(n)).sort(() => rnd() - .5); let ni = 0; const nm = () => names[ni++] || '';
  const px = x => (x - x0) / sx, pz = z => (z - z0) / sz;
  for (const c of cand) {
    if (out.length >= 7) break; if (out.some(o => (o.x - c.x) ** 2 + (o.z - c.z) ** 2 < (minD * 1.6) ** 2)) continue;
    const k = out.length, X = px(c.x), Z = pz(c.z), r = Math.max(3, 160 / sx);
    if (k === 0 && P.lake && !th.moon) { // ein See in der größten freien Fläche
      cx.fillStyle = key === 'candy' ? 'rgb(210,120,170)' : key === 'dino' ? 'rgb(40,36,34)' : 'rgb(52,112,152)';
      cx.beginPath(); cx.ellipse(X, Z, r * (2.4 + rnd() * 1.2), r * (1.5 + rnd() * .8), rnd() * 3, 0, 7); cx.fill();
      cx.strokeStyle = 'rgba(216,201,154,.7)'; cx.lineWidth = Math.max(1, r * .15); cx.stroke();
      out.push({ x: c.x, z: c.z, icon: '', name: (n => n && !/See|see|Lagune|Lacus/.test(n) ? P.lake + ' ' + n : n)(nm()) }); continue;
    }
    if (P.crater) { cx.strokeStyle = 'rgba(40,40,44,.6)'; cx.lineWidth = Math.max(1, r * .25); cx.beginPath(); cx.arc(X, Z, r * (1 + rnd()), 0, 7); cx.stroke(); }
    if (P.oasis && rnd() < .5) { cx.fillStyle = 'rgb(60,130,150)'; cx.beginPath(); cx.arc(X, Z, r * .6, 0, 7); cx.fill(); cx.fillStyle = 'rgba(60,120,50,.8)'; cx.beginPath(); cx.arc(X, Z, r * 1.1, 0, 7); cx.fill(); cx.fillStyle = 'rgb(60,130,150)'; cx.beginPath(); cx.arc(X, Z, r * .55, 0, 7); cx.fill(); }
    if (P.village && rnd() < .55) { // Dorf: kleine Häuser um einen Platz
      for (let h = 0; h < 14; h++) { const a = rnd() * 6.28, d = rnd() * r * 1.4; cx.fillStyle = rnd() < .5 ? 'rgb(170,90,70)' : 'rgb(205,200,190)'; const s2 = Math.max(1.2, r * .22); cx.fillRect(X + Math.cos(a) * d - s2 / 2, Z + Math.sin(a) * d - s2 / 2, s2, s2); }
      out.push({ x: c.x, z: c.z, icon: '🏘️', name: nm() }); continue;
    }
    const [icon, kind] = P.spots[Math.floor(rnd() * P.spots.length)];
    out.push({ x: c.x, z: c.z, icon, name: (n => kind && n && rnd() < .5 ? kind + ' ' + n : n || kind)(nm()) });
  }
  return out;
}

// Maßstabsleiste (große Karte), wie in Karten-Apps: 0 – x km
export function drawScale(G, c, d) {
  const want = 110 * d / G.s, nice = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000].find(v => v >= want * .6) || 20000, w = nice * G.s, x = 14 * d, y = G.h - 16 * d;
  c.save(); c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(x - 6 * d, y - 22 * d, w + 12 * d, 30 * d);
  c.fillStyle = '#222'; c.fillRect(x, y - 4 * d, w, 6 * d); c.fillStyle = '#fff'; c.fillRect(x + w / 2, y - 2.5 * d, w / 2 - 1.5 * d, 3 * d);
  c.fillStyle = '#222'; c.font = `600 ${11 * d}px Barlow, sans-serif`; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillText('0', x, y - 8 * d);
  c.textAlign = 'right'; c.fillText(nice >= 1000 ? (nice / 1000).toLocaleString('de-DE') + ' km' : nice + ' m', x + w, y - 8 * d); c.restore();
}
