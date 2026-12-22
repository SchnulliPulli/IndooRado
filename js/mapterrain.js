// Draufsicht für Minikarte und große Karte: Gelände wie in der 3D-Welt (Wiesen in den Farben der Landschaft, Wald,
// Fels an steilen Hängen, Schnee über der Schneegrenze, Wasser), mit Schattierung von Nordwesten, damit Berge und Täler
// plastisch wirken. Dazu Ortschaften und die Wahrzeichen, die die Welt beim Bau gemeldet hat (R.mapMarks).
// Das Bild wird einmal je Strecke gerechnet und dann nur noch skaliert.
import { fbm } from './util.js';
import { landPolys, landGrid } from './osm.js';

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
  // Farben wie in Outdoor-Karten: Offenland fast weiß-grau (Relief scheint durch), Wald frisches Mittelgrün mit
  // unregelmäßigen, natürlichen Rändern (verzerrtes Rauschen, Hänge eher bewaldet, Talböden und Orte offen), Fels hellgrau,
  // Almwiesen hellgrün; die Landschaftsfarbe der Strecke färbt nur leicht ein. Feines Gratrauschen gibt dem Relief Struktur.
  const g = (th.grass || ['#5f9a46', '#78ad4f', '#8fb85a']).map(hex), avg = mix(mix(g[0], g[1], .5), g[2], .33);
  const dry = !!(th.dry || th.cactus || th.moon || th.egypt), open = mix(avg, dry ? [238, 230, 208] : [240, 241, 234], dry ? .7 : .84);
  const forest = mix(hex(th.palm > .3 ? '#3f8a44' : th.conifer > .6 ? '#4f8a4a' : '#5e9a52'), [138, 184, 116], .55), forest2 = mix(forest, [96, 140, 84], .5);
  const alpM = [206, 220, 176], rock = [214, 211, 205], snow = [250, 251, 252], sand = [232, 222, 186], water = [146, 196, 238], deep = [120, 178, 232];
  const trees = th.trees || 0, treeline = (th.snow ?? 9999) - 220, wl = R.water, townPts = (R.towns || []).map(t => [R.xAt((t.from + t.to) / 2), R.zAt((t.from + t.to) / 2)]);
  let mn = 1e9, mxh = -1e9; for (let q = 0; q < hgt.length; q++) { const v = hgt[q]; if (v < mn) mn = v; if (v > mxh) mxh = v; }
  const relief = Math.max(1, mxh - mn), ex = Math.min(5, Math.max(1.6, 700 / relief)); // flaches Land stärker überhöhen
  const micro = 4 + relief * .1, ms = Math.max(160, Math.min(480, relief * .45)); // Stärke und Größe der feinen Grate
  const L = [-.52, .68, -.52]; // Licht von Nordwesten, 45° hoch
  const ridge = (x, z) => { const v = 1 - Math.abs(fbm(x / ms, z / ms, 3, 77)); return v * v; };
  // Echte Landnutzung (OpenStreetMap), falls an der Strecke geladen
  let LG = null; if (R.land && R.geo && nx === nz) { try { LG = landGrid(landPolys(R.land, R.geo), x0, z0, W0, nx); } catch (e) { } }
  const cv = document.createElement('canvas'); cv.width = nx; cv.height = nz;
  const cx = cv.getContext('2d'), img = cx.createImageData(nx, nz), px = img.data;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + .5) * sx, z = z0 + (j + .5) * sz, I = j * (nx + 1) + i;
    const h00 = hgt[I], h10 = hgt[I + 1], h01 = hgt[I + nx + 1], h11 = hgt[I + nx + 2], y = (h00 + h10 + h01 + h11) / 4;
    let dx = ((h10 + h11) - (h00 + h01)) / (2 * sx), dz = ((h01 + h11) - (h00 + h10)) / (2 * sz); const slope = Math.hypot(dx, dz);
    let col, isW = false; const lc = LG ? LG[j * nx + i] : 0;
    if (lc === 4) { col = water; isW = true; }
    else if (wl != null && y < wl && !th.underwater) { col = mix(water, deep, sm(0, 40, wl - y)); isW = true; }
    else {
      const t = (y - mn) / relief, n = fbm(x / 90, z / 90, 3, 4) * .5 + .5;
      col = mix(open, [228, 231, 218], n * .25);
      // Wald: verzerrtes Rauschen (natürliche Ränder), Hänge bevorzugt, Talboden und Ortsnähe offen
      if (lc) col = lc <= 3 ? mix(forest, forest2, lc === 2 ? .7 : .3) : lc === 5 ? mix([236, 228, 190], [214, 226, 170], n) : lc === 6 ? [222, 236, 198] : lc === 7 ? [222, 212, 204] : lc === 8 ? [208, 226, 176] : [206, 216, 180];
      else if (trees > 0 && !th.cactus) {
        const wx = x + 260 * fbm(x / 700, z / 700, 2, 31), wz = z + 260 * fbm(x / 700 + 9, z / 700, 2, 32);
        let f = fbm(wx / 620, wz / 620, 3, 13) * 1.25 + .1 * fbm(wx / 120, wz / 120, 2, 14) + Math.min(.4, slope * .8) - .3 + trees * .45 - (t < .12 && relief > 120 ? .18 : 0);
        for (const [tx, tz] of townPts) { const dd = Math.hypot(x - tx, z - tz); if (dd < 600) f -= (1 - dd / 600) * .45; }
        const fa = sm(-.02, .06, f) * sm(treeline + 40, treeline - 80, y);
        col = mix(col, mix(forest, forest2, sm(.1, .5, f) * .6 + n * .25), fa * Math.min(1, .6 + trees * .5));
      }
      if (y > treeline - 80 && th.snow < 9000) col = mix(col, alpM, sm(treeline - 80, treeline + 80, y) * .7);
      if (slope > .5) col = mix(col, rock, sm(.5, 1.2, slope));
      if (wl != null && y < wl + 2.5) col = mix(col, sand, sm(wl + 2.5, wl + .3, y));
      if (th.snow != null && th.snow < 9000) col = mix(col, snow, sm(th.snow - 80, th.snow + 160, y + (n - .5) * 180) * (slope > 1.1 ? .6 : 1));
      // feine Grate und Rinnen für die Schattierung
      const r0 = ridge(x, z), rx = ridge(x + sx, z), rz = ridge(x, z + sz), k = micro * Math.min(1, .08 + slope * 2.2);
      dx += (rx - r0) * k / sx; dz += (rz - r0) * k / sz;
    }
    // Reliefschattierung (Lambert, überhöht); Talböden bleiben hell, Schatten kühl-grau
    let sh = 1;
    if (!isW) { const cl = v => Math.max(-1.6, Math.min(1.6, v)), nX = -cl(dx * ex), nZ = -cl(dz * ex), nl = Math.hypot(nX, 1, nZ), lam = (nX * L[0] + L[1] + nZ * L[2]) / nl; sh = Math.min(1.12, Math.max(.4, .28 + lam * 1.02)); }
    const o = (j * nx + i) * 4, cool = sh < 1 ? (1 - sh) * 14 : 0; px[o] = col[0] * sh - cool * .6; px[o + 1] = col[1] * sh - cool * .3; px[o + 2] = col[2] * sh + cool * .4; px[o + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  // Bäche und Flüsse: Abfluss aus dem Gelände (jede Zelle fließt zum tiefsten Nachbarn, Einzugsgebiete werden aufsummiert)
  const rivers = [];
  if (!dry && !th.space && !th.underwater && !th.clouds && !th.lava && !th.candy && !th.moon && !th.toy) {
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
  const inv = { x0, z0, sx, sz, nx, nz, cx, hgt, W1 }, extra = invent(R, th, inv);
  // höchster Punkt (für die große Karte)
  let pk = 0; for (let q = 1; q < raw.length; q++) if (raw[q] > raw[pk]) pk = q;
  const peak = { x: x0 + (pk % (nx + 1)) * sx, z: z0 + Math.floor(pk / (nx + 1)) * sz, y: raw[pk] };
  const roads = roadNet(R, th, extra || [], { x0, z0, x1, z1 }, inv.lakes || []);
  return { cv, x0, z0, x1, z1, peak, extra, rivers, roads };
}

// Gelände unter die Strecke zeichnen (G: Abbildung Welt → Canvas aus ride.js)
export function drawTerrain(T, G, c) {
  c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(T.cv, G.X(T.x0), G.Y(T.z0), G.X(T.x1) - G.X(T.x0), G.Y(T.z1) - G.Y(T.z0));
  const k = Math.max(.6, Math.min(2.2, G.s * 20)) * G.d; c.lineCap = c.lineJoin = 'round';
  if (T.rivers?.length) { c.strokeStyle = '#4b93d8'; for (const r of T.rivers) { c.lineWidth = r.w * k * .8; c.beginPath(); c.moveTo(G.X(r.x1), G.Y(r.z1)); c.lineTo(G.X(r.x2), G.Y(r.z2)); c.stroke(); } }
  // Straßennetz: Nebenstraßen weiß mit grauem Rand, Gassen schmal, Feldwege braun gestrichelt (die Route liegt kräftig darüber)
  const line = pts => { c.beginPath(); c.moveTo(G.X(pts[0][0]), G.Y(pts[0][1])); for (let i = 1; i < pts.length - 1; i++) { const mx2 = (pts[i][0] + pts[i + 1][0]) / 2, mz2 = (pts[i][1] + pts[i + 1][1]) / 2; c.quadraticCurveTo(G.X(pts[i][0]), G.Y(pts[i][1]), G.X(mx2), G.Y(mz2)); } const l = pts[pts.length - 1]; c.lineTo(G.X(l[0]), G.Y(l[1])); c.stroke(); };
  const zk = Math.max(.7, Math.min(1.6, G.s * 12));
  c.setLineDash([3 * G.d, 2.5 * G.d]); c.strokeStyle = 'rgba(120,90,60,.75)'; c.lineWidth = 1.1 * G.d; for (const r of T.roads || []) if (r.cls === 'track') line(r.pts); c.setLineDash([]);
  for (const [col, w] of [['#8d877d', 1.9], ['#ffffff', 1.1]]) { c.strokeStyle = col; c.lineWidth = w * zk * G.d; for (const r of T.roads || []) if (r.cls === 'minor') line(r.pts); }
  for (const [col, w] of [['#8d877d', 3.4], ['#ffffff', 2.1]]) { c.strokeStyle = col; c.lineWidth = w * zk * G.d; for (const r of T.roads || []) if (r.cls === 'sec') line(r.pts); }
  c.restore();
}
// Wahrzeichen und Gipfel
export function drawMarks(R, T, G, c, d, big) {
  const marks = R.mapMarks || [];
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const m of marks) {
    const x = G.X(m.x), y = G.Y(m.z);
    if (x < -20 || y < -20 || x > G.w + 20 || y > G.h + 20) continue;
    if (m.icon) { c.font = `${(big ? 14 : 10) * d}px sans-serif`; c.fillText(m.icon, x, y); if (big && m.name) { c.font = `600 ${9.5 * d}px Barlow, sans-serif`; c.lineWidth = 3.4 * d; c.strokeStyle = 'rgba(255,255,255,.92)'; c.fillStyle = '#2a2620'; c.strokeText(m.name, x, y + 12 * d); c.fillText(m.name, x, y + 12 * d); } continue; }
    if (m.k === 'lm' && !big) continue; // kleine Dinge am Weg nur auf der großen Karte
    const s = (m.k === 'big' ? 3.6 : 2) * d * (big ? 1.3 : 1); c.globalAlpha = m.k === 'big' ? 1 : .8;
    c.fillStyle = m.k === 'big' ? '#fff3c4' : '#ffffff'; c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 1.2 * d;
    c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.closePath(); c.fill(); c.stroke();
  }
  c.globalAlpha = 1;
  for (const m of T?.extra || []) {
    const x = G.X(m.x), y = G.Y(m.z); if (x < -30 || y < -30 || x > G.w + 30 || y > G.h + 30) continue;
    if (m.icon) { c.font = `${(big ? 13 : 9) * d}px sans-serif`; c.fillText(m.icon, x, y); }
    if (big && m.name) { c.font = `500 ${9.5 * d}px Barlow, sans-serif`; c.lineWidth = 3 * d; c.strokeStyle = 'rgba(255,255,255,.92)'; c.fillStyle = '#2a2620'; const ty = y + (m.icon ? 11 : 0) * d; c.strokeText(m.name, x, ty); c.fillText(m.name, x, ty); }
  }
  if (big && T?.peak && T.peak.y > 150) { const x = G.X(T.peak.x), y = G.Y(T.peak.z); c.font = `600 ${10 * d}px Barlow, sans-serif`; c.fillStyle = '#2a2620'; c.strokeStyle = 'rgba(255,255,255,.92)'; c.lineWidth = 3 * d; const t = `▲ ${Math.round(T.peak.y)} m`; c.strokeText(t, x, y); c.fillText(t, x, y); }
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
  toykitchen: { names: ['Tassenplatz', 'Brotkorb', 'Herdkante', 'Krümelfeld', 'Spülbecken'], spots: [['☕', ''], ['🧀', ''], ['🥚', ''], ['🍅', '']], lake: null, village: false },
  toyroom: { names: ['Teppichland', 'Bauklotzstadt', 'Bettkante', 'Murmelbahn', 'Kuschelecke'], spots: [['🧸', ''], ['🧱', ''], ['🚂', ''], ['⚽', '']], lake: null, village: false },
  toygarden: { names: ['Gänseblümchenwald', 'Zwergenhain', 'Komposthügel', 'Pfützensee', 'Grashalmdschungel'], spots: [['🌻', ''], ['🐞', ''], ['🍄', ''], ['🐌', '']], lake: 'Pfütze', village: false },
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
      const ea = r * (2.4 + rnd() * 1.2), eb = r * (1.5 + rnd() * .8), er = rnd() * 3; cx.beginPath(); cx.ellipse(X, Z, ea, eb, er, 0, 7); cx.fill(); (I.lakes ||= []).push({ x: c.x, z: c.z, a: ea * sx, b: eb * sz, rot: er });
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

// Straßennetz für die Karte: Orte untereinander verbunden (kürzestes Netz), Straßen folgen dem Gelände (lieber flach,
// in Kurven um Hügel), um Ortschaften mehr Straßen, auf dem Land wenige. Einzelne Ziele (Turm, Kapelle …) per Feldweg.
function roadNet(R, th, extra, box, lakes) {
  if (th.space || th.underwater || th.clouds) return [];
  let seed = 9173; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const near = (x, z) => { let m = 1e18; for (let q = 0; q <= R.N; q += 10) { const d2 = (R.x[q] - x) ** 2 + (R.z[q] - z) ** 2; if (d2 < m) m = d2; } return Math.sqrt(m); };
  const nearPt = (x, z) => { let bq = 0, m = 1e18; for (let q = 0; q <= R.N; q += 4) { const d2 = (R.x[q] - x) ** 2 + (R.z[q] - z) ** 2; if (d2 < m) { m = d2; bq = q; } } return [R.x[bq], R.z[bq]]; };
  // Wasser: Meer/See der Landschaft und die ausgedachten Seen (mit etwas Uferabstand)
  const inLake = (x, z, m = 25) => lakes.some(L => { const dx = x - L.x, dz = z - L.z, c = Math.cos(L.rot), s2 = Math.sin(L.rot), u = dx * c + dz * s2, v = -dx * s2 + dz * c; return (u / (L.a + m)) ** 2 + (v / (L.b + m)) ** 2 < 1; });
  const wet = (x, z) => (R.water != null && R.heightAt(x, z) < R.water + 1.5) || inLake(x, z);
  // Linie an nassen Stellen auftrennen (Punkte und Mitten müssen trocken sein); zu kurze Reste weglassen
  const dryParts = pts => { const res = []; let cur = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], ok = !wet(p[0], p[1]) && (i === 0 || !wet((p[0] + pts[i - 1][0]) / 2, (p[1] + pts[i - 1][1]) / 2)); if (ok) cur.push(p); else { if (cur.length > 1) res.push(cur); cur = ok ? [p] : []; } } if (cur.length > 1) res.push(cur); return res.filter(q => q.length > 1); };
  // Weg suchen: Schritt für Schritt Richtung Ziel, dabei Steigung und Wasser meiden, nicht neben der Route herlaufen
  const trace = (a, b, step = 35) => {
    const pts = [[a[0], a[1]]]; let x = a[0], z = a[1], h = Math.atan2(b[1] - z, b[0] - x);
    for (let k = 0; k < 400; k++) {
      const dist = Math.hypot(b[0] - x, b[1] - z); if (dist < step * 1.2) { pts.push([b[0], b[1]]); return pts; }
      const want = Math.atan2(b[1] - z, b[0] - x), y0 = R.heightAt(x, z); let best = null, bs = 1e18;
      for (const dh of [-.7, -.35, 0, .35, .7]) { const hh = h + dh, nx = x + Math.cos(hh) * step, nz = z + Math.sin(hh) * step; let dev = Math.abs(((hh - want + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        const sl = Math.abs(R.heightAt(nx, nz) - y0) / step, rd = Math.hypot(b[0] - nx, b[1] - nz), dr = near(nx, nz);
        const sc = sl * 900 + dev * dev * 40 + (wet(nx, nz) ? 1e9 : 0) + (dr < 70 && rd > 120 && Math.hypot(a[0] - nx, a[1] - nz) > 120 ? 300 : 0) + rnd() * 20 + (rd > dist ? 200 : 0);
        if (sc < bs) { bs = sc; best = [nx, nz, hh]; } }
      x = best[0]; z = best[1]; h = best[2]; pts.push([x, z]);
    }
    pts.push([b[0], b[1]]); return pts;
  };
  const out = [];
  // Knoten: Ortschaften an der Strecke und ausgedachte Dörfer
  const towns = (R.towns || []).map(t => { const m = (t.from + t.to) / 2; return { x: R.xAt(m), z: R.zAt(m), town: true, size: (t.to - t.from) }; });
  const vill = extra.filter(e => e.icon === '🏘️').map(e => ({ x: e.x, z: e.z, town: false, size: 200 }));
  const nodes = [...towns, ...vill];
  // kürzestes verbindendes Netz (Prim), dazu jedes Dorf mit der Strecke verbunden, wenn die näher ist als das Netz
  if (nodes.length > 1) { const inT = new Set([0]); while (inT.size < nodes.length) { let bi = -1, bj = -1, bd = 1e18; for (const i of inT) for (let j = 0; j < nodes.length; j++) if (!inT.has(j)) { const dd = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z); if (dd < bd) { bd = dd; bi = i; bj = j; } } inT.add(bj); if (bd < 9000) out.push({ cls: 'sec', pts: trace([nodes[bi].x, nodes[bi].z], [nodes[bj].x, nodes[bj].z]) }); } }
  for (const v of vill) { const p = nearPt(v.x, v.z), dr = Math.hypot(p[0] - v.x, p[1] - v.z); const dn = Math.min(...nodes.filter(n => n !== v).map(n => Math.hypot(n.x - v.x, n.z - v.z)), 1e18); if (dr < dn * 1.3) out.push({ cls: 'sec', pts: trace([v.x, v.z], p) }); }
  // Ortschaften: Straßen in die Umgebung (Ausfallstraßen) und kurze Gassen
  for (const n of nodes) {
    const k = n.town ? 3 : 1;
    for (let i = 0; i < k; i++) { const a = rnd() * Math.PI * 2, L = 700 + rnd() * 1200, tx = n.x + Math.cos(a) * L, tz = n.z + Math.sin(a) * L; if (tx < box.x0 || tx > box.x1 || tz < box.z0 || tz > box.z1) continue; out.push({ cls: 'sec', pts: trace([n.x, n.z], [tx, tz], 45) }); }
    const streets = n.town ? 7 : 4;
    for (let i = 0; i < streets; i++) { const a = rnd() * Math.PI * 2, L = 60 + rnd() * (n.town ? 220 : 120), ox = n.x + (rnd() - .5) * 120, oz = n.z + (rnd() - .5) * 120; out.push({ cls: 'minor', pts: [[ox - Math.cos(a) * L / 2, oz - Math.sin(a) * L / 2], [ox + Math.cos(a) * L / 2, oz + Math.sin(a) * L / 2]] }); }
  }
  // Einzelne Ziele (Turm, Kapelle, Hof …): Feldweg zum nächsten Weg oder zur Strecke
  for (const e of extra.filter(e => e.icon && e.icon !== '🏘️')) { let tgt = nearPt(e.x, e.z), bd = Math.hypot(tgt[0] - e.x, tgt[1] - e.z); for (const n of nodes) { const dd = Math.hypot(n.x - e.x, n.z - e.z); if (dd < bd) { bd = dd; tgt = [n.x, n.z]; } } out.push({ cls: 'track', pts: trace([e.x, e.z], tgt, 30) }); }
  const fin = []; for (const r of out) for (const q of dryParts(r.pts)) fin.push({ cls: r.cls, pts: q });
  return fin;
}
