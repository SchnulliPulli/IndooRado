// Ultra-Grafik: deutlich mehr Details für leistungsstarke Geräte (Qualitätsstufe „ultra“).
// Ortschaften werden zu kleinen Städten mit Häuserzeilen, Hochhäusern, Gehwegen, Zebrastreifen, Seitenstraßen,
// Ampeln, parkenden Autos, Fußgängern und Gegenverkehr, der an roten Ampeln hält. Draußen: Seen mit Schilf und Enten,
// Tiere (Rehe, Hasen, Pferde, Schafe, Zebras …), Vogelschwärme, Blumen, Büsche, Zäune, Heuballen, Windräder und
// Stromleitungen. Alles hängt an der vorhandenen Welt (world.js); ohne „ultra“ bleibt die bisherige Grafik unverändert.
import * as THREE from 'three';
import { hazy, drape } from './worldground.js';
import { vehicleGeos } from './vehicles.js';
import { bakeRider } from './riderbake.js';

const NATURAL = new Set(['meadow', 'lake', 'alpine', 'coast', 'forest', 'tropical', 'himalaya', 'desert', 'fjord', 'ridge', 'farm', 'tuscany', 'autumn', 'winter', 'lavender', 'sakura', 'savanna', 'plains', 'jungle', 'egypt', 'rome', 'viking', 'pirate', 'medieval']);
const has = (k, ...l) => l.includes(k);
// Ortsbild je Landschaft: Fassaden- und Dachfarben, Flachdächer, ob es Hochhäuser gibt, Holzbalkone (Chalets)
export const TOWN_STYLE = {
  alpine: { walls: ['#f4efe6', '#efe6d6', '#e8dcc8'], roofs: ['#5b4636', '#6b4a38', '#4f4a44'], towers: false, chalet: true },
  winter: { walls: ['#f4efe6', '#e8dcc8', '#d9c2a0'], roofs: ['#f4f7fa', '#e9eef3'], towers: false, chalet: true },
  fjord: { walls: ['#a8322a', '#c9a13a', '#f2efe8', '#2f5f7a', '#8a2f2a', '#e8dcc8'], roofs: ['#2f3338', '#3a3f45', '#4a3a30'], towers: false },
  tuscany: { walls: ['#e3c48f', '#d9a86a', '#efd9b0', '#c98f5a', '#e8cfa0'], roofs: ['#b5562c', '#a8442f', '#c2643a'], towers: false },
  lavender: { walls: ['#efe2c4', '#e3cfa0', '#f4ead2', '#d9c3a0'], roofs: ['#b5562c', '#a8442f', '#c2643a'], towers: false },
  coast: { walls: ['#f6f6f2', '#ffffff', '#eef3f6', '#f2ead8'], roofs: ['#2f5fa8', '#3a6fb8', '#b5562c'], towers: false },
  sakura: { walls: ['#f4efe6', '#efe8dc', '#e6dccb'], roofs: ['#3a3f45', '#4f5560', '#2f3338'], towers: false },
  desert: { walls: ['#d9b58a', '#cfa676', '#e3c49a', '#c99a6a'], roofs: ['#b88f62', '#c9a070'], towers: false, flat: true },
  savanna: { walls: ['#c98f5a', '#b57a48', '#d9a86a'], roofs: ['#b89a5a', '#a88a4a'], towers: false },
  himalaya: { walls: ['#f4f2ec', '#e8e2d6', '#a8322a'], roofs: ['#7a2a22', '#3a2c22'], towers: false, flat: true },
  tropical: { walls: ['#f2c94c', '#e8743b', '#5fb3c8', '#ff8fb8', '#7bd389', '#ffffff'], roofs: ['#b5562c', '#6b7077'], towers: true, flat: true },
  ridge: { walls: ['#efe6d6', '#e3d6bf'], roofs: ['#5f5a55', '#6b4a38'], towers: false },
  forest: { walls: ['#e8dcc8', '#d9c2a0', '#a87a52'], roofs: ['#5b4636', '#6b4a38'], towers: false, chalet: true },
};
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0);

export function buildPlus(w, R, H) {
  const theme = R.themeKey || '', natural = NATURAL.has(theme);
  if (!natural) return null; // Fantasiewelten haben eigene Extras
  const { colored, merge } = H, P = { w, R, upd: [], lights: [], towns: [], night: null };
  const W = R.roadW || 3.3, SH = W < 3 ? .6 : 1.7, EDGE = W + SH, asphalt = (R.surface || 'asphalt') === 'asphalt' && W >= 3;
  const at = (d, off, y = 0) => { const h = R.headAt(d); return V3(R.xAt(d) + Math.cos(h) * off, R.eleAt(d) + y, R.zAt(d) + Math.sin(h) * off); };
  const gy = (x, z) => R.heightAt(x, z);
  const wrap = d => R.loop ? ((d % R.total) + R.total) % R.total : d;
  const inTown = (d, pad = 0) => R.towns.some(t => d > t.from - pad && d < t.to + pad);
  const free = (x, z, m) => { const n = R.nearest(x, z); return !n || n.dist > m; };
  const im = (geo, mat, n, shadow = false) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = 0; m.castShadow = shadow; m.frustumCulled = false; w.scene.add(m); return m; };
  const keep = (m, max, far) => w.cull?.adopt(m, { max, far }); // feste Dinge nur zeichnen, wenn sie im Bild liegen (worldcull.js)
  const tint = (m) => { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3).fill(1), 3); return m; };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = V3(1, 1, 1), C = new THREE.Color();
  const put = (m, i, p, rotY, s = S1, rotX = 0) => { Q.setFromEuler(new THREE.Euler(rotX, rotY, 0, 'YXZ')); M4.compose(p, Q, s); m.setMatrixAt(i, M4); };
  const vc = w.vcMat, r = rng(4242 + Math.round(R.total));

  /* ---------------- Städte ---------------- */
  const histW = has(theme, 'rome', 'viking', 'pirate', 'medieval', 'egypt', 'jungle'); // keine modernen Städte und Autos in historischen Welten
  if (asphalt && !histW) for (const [ti, t] of R.towns.entries()) if (!R.mixed || R.surfaceAt((t.from + t.to) / 2) === 'asphalt') buildTown(ti, t);
  function buildTown(ti, t) {
    const len = t.to - t.from, city = len >= 700, core = [t.from + len * .25, t.to - len * .25], T = { t, peds: null, near: false };
    const tr = rng(77 + ti * 131);
    // Kreuzungen mit Ampeln alle ~220 m
    const cross = []; for (let d = t.from + (city ? 80 : 110); d < t.to - 60; d += (city ? 120 : 190) + tr() * 70) if (!R.tunnelAt(d, 20)) cross.push(d);
    T.cross = cross;
    // Gehwege beidseitig (Platte mit Bordstein)
    const sw = [], swc = [], gray = new THREE.Color('#b9b6ae'), curb = new THREE.Color('#d6d3cc');
    for (const s of [-1, 1]) {
      for (let d = t.from; d < t.to; d += 4) {
        const d2 = Math.min(t.to, d + 4), a0 = at(d, s * EDGE, .1), a1 = at(d2, s * EDGE, .1), b0 = at(d, s * (EDGE + 2.6), .1), b1 = at(d2, s * (EDGE + 2.6), .1);
        const up = .16; const T0 = [a0.x, a0.y + up, a0.z], T1 = [a1.x, a1.y + up, a1.z], O0 = [b0.x, b0.y + up, b0.z], O1 = [b1.x, b1.y + up, b1.z];
        sw.push(...T0, ...O0, ...T1, ...T1, ...O0, ...O1); for (let q = 0; q < 6; q++) swc.push(gray.r, gray.g, gray.b);
        { const F0 = [b0.x, Math.min(b0.y - .4, gy(b0.x, b0.z) - .3), b0.z], F1 = [b1.x, Math.min(b1.y - .4, gy(b1.x, b1.z) - .3), b1.z]; sw.push(...O0, ...F0, ...O1, ...O1, ...F0, ...F1); for (let q = 0; q < 6; q++) swc.push(curb.r * .8, curb.g * .8, curb.b * .8); } // Außenkante bis ins Gelände
        sw.push(a0.x, a0.y - .05, a0.z, ...T0, a1.x, a1.y - .05, a1.z, a1.x, a1.y - .05, a1.z, ...T0, ...T1); for (let q = 0; q < 6; q++) swc.push(curb.r, curb.g, curb.b);
      }
    }
    addMesh(sw, swc, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), true);
    // Kreuzungen: große Kreuzungen (Seitenstraßen beidseitig) in Orten ab 500 m mit Ampel und Zebrastreifen,
    // sonst Einmündung mit Vorfahrtsschild; Zebrastreifen zusätzlich an der Ortsmitte
    const dm = (t.from + t.to) / 2, big = c => len >= 500 && (city ? true : Math.abs(c - dm) < 140);
    const zebra = im(new THREE.PlaneGeometry(.5, 3).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xf4f4f0 }), cross.length * 16 + 16); let zk = 0;
    const side = [], sidec = [], asp = new THREE.Color('#3a3d42'), props = [];
    const yawAt = d => Math.PI / 2 - R.headAt(d); // lokale x-Achse entlang der Straße, z quer (rechts +)
    const pr = (geo, d, lat, y, c) => { const h = R.headAt(d), x = R.xAt(d) + Math.cos(h) * lat, z = R.zAt(d) + Math.sin(h) * lat; props.push(colored(geo.rotateY(yawAt(d)).translate(x, y, z), c)); };
    const zeb = c => { const h = R.headAt(c); for (let o = -W + .5; o <= W - .4; o += 1) put(zebra, zk++, at(c, o, .125), -h); };
    for (const [ci, c] of cross.entries()) {
      const h = R.headAt(c), four = big(c);
      for (const s of four ? [-1, 1] : [ci % 2 ? -1 : 1]) {
        const fx = -Math.sin(h), fz = Math.cos(h), rx = Math.cos(h) * s, rz = Math.sin(h) * s, p0 = at(c, s * EDGE);
        for (let k = 0; k < 24; k++) {
          const q = [k * 2.5, (k + 1) * 2.5].map(u => { const x = p0.x + rx * u, z = p0.z + rz * u; return [x, z]; });
          const pts = []; for (const [x, z] of q) for (const e of [-3.2, 3.2]) { const xx = x + fx * e, zz = z + fz * e; pts.push([xx, Math.max(gy(xx, zz), k === 0 ? p0.y : -1e9) + .14, zz]); }
          side.push(...pts[0], ...pts[2], ...pts[1], ...pts[1], ...pts[2], ...pts[3]); for (let n = 0; n < 6; n++) sidec.push(asp.r, asp.g, asp.b);
          for (const [a, b] of [[pts[0], pts[2]], [pts[1], pts[3]]]) { const lo = p => [p[0], p[1] - 1.1, p[2]]; side.push(...a, ...lo(a), ...b, ...b, ...lo(a), ...lo(b)); for (let n = 0; n < 6; n++) sidec.push(asp.r * .8, asp.g * .8, asp.b * .8); } // Kanten bis in den Boden
        }
        if (!four) { const p = at(c - 4, s * (EDGE + 3.6)); const y = Math.max(p.y, R.eleAt(c)) + .1; pr(new THREE.CylinderGeometry(.05, .05, 2.4, 6).translate(0, 1.2, 0), c - 4, s * (EDGE + 3.6), y, '#8a8f96'); pr(new THREE.CylinderGeometry(.55, .55, .05, 3).rotateX(Math.PI / 2).rotateZ(Math.PI), c - 4, s * (EDGE + 3.6), y + 2.5, '#f4f4f0'); }
      }
      if (!four) continue;
      zeb(c);
      // Ampeln: je Fahrtrichtung eine, vor der Kreuzung rechts
      const phase = ci * 7.3 + ti * 3.1;
      for (const s of [1, -1]) {
        const g = new THREE.Group(), p = at(c - s * 7, s * (EDGE + .5)); p.y = R.eleAt(c - s * 7) + .25; g.position.copy(p); g.rotation.y = -R.headAt(c) + (s > 0 ? 0 : Math.PI);
        const poleM = new THREE.MeshLambertMaterial({ color: 0x2f3338 });
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, 3.4, 8).translate(0, 1.7, 0), poleM); pole.castShadow = true; g.add(pole);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, .1, .1).translate(-1.3, 3.35, 0), poleM); g.add(arm);
        const box = new THREE.Mesh(new THREE.BoxGeometry(.36, 1.05, .3), new THREE.MeshLambertMaterial({ color: 0x1b1e22 })); box.position.set(-2.5, 3.0, 0); g.add(box);
        const box2 = box.clone(); box2.position.set(0, 2.3, -.02); g.add(box2);
        const mats = ['#ff3b30', '#ffb020', '#30d158'].map(c0 => new THREE.MeshBasicMaterial({ color: c0 }));
        for (const [bx, by] of [[-2.5, 3.0], [0, 2.3]]) mats.forEach((m, i) => { const l = new THREE.Mesh(new THREE.CircleGeometry(.12, 14), m); l.position.set(bx, by + .32 - i * .32, -.16); l.rotation.y = Math.PI; g.add(l); });
        w.scene.add(g);
        P.lights.push({ c, s, phase, mats, state: '' });
      }
    }
    if (!cross.some(c => Math.abs(c - dm) < 60)) zeb(dm + 12); // Fußgängerüberweg an der Ortsmitte
    if (side.length) addMesh(side, sidec, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), true);
    zebra.count = zk;
    // Gebäude nach Zonen: Zentrum (Läden mit Markisen, Platz), Wohnviertel (Balkone), Stadtrand (freistehend, Gärten)
    const WS = { std: { wp: [], wc: [], wu: [] }, glass: { wp: [], wc: [], wu: [] } }, rp = [], rc = [];
    const STY = TOWN_STYLE[theme] || {};
    const WALLS0 = ['#efe7d8', '#f4efe6', '#e2d4bd', '#d9c9ae', '#e8dccb', '#cfd6dc', '#f0e2cf', '#dcd2c4', '#e6d3c3', '#d7e0d0', '#f2dcc8'], BRICK = ['#a65a3f', '#8f4a35', '#b56a4a', '#9c5a46'], TOWERS = ['#9fb6cc', '#8aa3b8', '#b8c8d6', '#7f97ad', '#a9b9c4'], ROOFS0 = ['#9c4a3a', '#7d3b31', '#a5553f', '#5f5a55', '#8a4f3c', '#4f5560'];
    const WALLS = STY.walls || WALLS0, ROOFS = STY.roofs || ROOFS0;
    const box = (cx, cz, wid, dep, hgt, rot, wall, roof, pitched, style = 'std', lift = 0, gable = false) => {
      // lokale x-Achse entlang der Straße (Fahrtrichtung), z quer dazu – passend zu pr() und den Läden
      const hh = -rot, FX = Math.sin(hh), FZ = -Math.cos(hh), LX = Math.cos(hh), LZ = Math.sin(hh), hx = wid / 2, hz = dep / 2, A = WS[style], u0 = tr() * 8 | 0, v0 = tr() * 8 | 0;
      const TW = (x, z) => [cx + FX * x + LX * z, cz + FZ * x + LZ * z];
      const P4 = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => TW(x, z));
      let base = Infinity; for (const [x, z] of P4) base = Math.min(base, gy(x, z)); base -= .5; base += lift; const top = base + .5 + hgt;
      const wcol = new THREE.Color(wall), rcol = new THREE.Color(roof), cw = style === 'glass' ? 2 : 3, fh = style === 'glass' ? 3.4 : 3.1;
      for (let k = 0; k < 4; k++) {
        const [x1, z1] = P4[k], [x2, z2] = P4[(k + 1) % 4], L = Math.hypot(x2 - x1, z2 - z1), u1 = u0 + Math.max(1, Math.round(L / cw)), v1 = v0 + hgt / fh, sh = .82 + .18 * Math.abs(Math.cos(Math.atan2(z2 - z1, x2 - x1)));
        A.wp.push(x1, base, z1, x2, base, z2, x2, top, z2, x1, base, z1, x2, top, z2, x1, top, z1); A.wu.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
        for (let q = 0; q < 6; q++) A.wc.push(wcol.r * sh, wcol.g * sh, wcol.b * sh);
      }
      let rise = 0;
      if (pitched) {
        rise = Math.min(4.5, Math.min(wid, dep) * .45); const ax = (wid >= dep) !== gable, e = ax ? [[-hx, 0], [hx, 0]] : [[0, -hz], [0, hz]];
        const [r1, r2] = e.map(([x, z]) => { const [X, Z] = TW(x, z); return [X, top + rise, Z]; });
        const C4 = P4.map(([x, z]) => [x, top, z]);
        const tri = (a, b, cc, k) => { rp.push(...a, ...b, ...cc); for (let q = 0; q < 3; q++) rc.push(rcol.r * k, rcol.g * k, rcol.b * k); };
        if (ax) { tri(C4[0], C4[1], r2, .9); tri(C4[0], r2, r1, .9); tri(C4[2], C4[3], r1, 1.05); tri(C4[2], r1, r2, 1.05); tri(C4[1], C4[2], r2, 1); tri(C4[3], C4[0], r1, 1); }
        else { tri(C4[1], C4[2], r2, .9); tri(C4[1], r2, r1, .9); tri(C4[3], C4[0], r1, 1.05); tri(C4[3], r1, r2, 1.05); tri(C4[0], C4[1], r1, 1); tri(C4[2], C4[3], r2, 1); }
      } else {
        const C4 = P4.map(([x, z]) => [x, top, z]), k = .8; rp.push(...C4[0], ...C4[2], ...C4[1], ...C4[0], ...C4[3], ...C4[2]); for (let q = 0; q < 6; q++) rc.push(rcol.r * k, rcol.g * k, rcol.b * k);
      }
      return { base, top, rise };
    };
    const nearCross = d => cross.some(c => Math.abs(d - c) < 11);
    // Kirche mit Turm in Orten ab 400 m (rechts, etwas hinter der Ortsmitte)
    const church = len >= 400 && !R.tunnelAt(dm + 48, 20) && !cross.some(c => Math.abs(dm + 48 - c) < 22) ? dm + 48 : null;
    const plaza = len >= 500, AWN = ['#c8102e', '#2e7d4f', '#2f5fa8', '#e0b23a', '#ff8a3d', '#5b3fa0', '#1b1e22'];
    const zoneOf = d => { const f = Math.abs(d - dm) / (len / 2); return f < .38 ? 'center' : f < .75 ? 'mid' : 'edge'; };
    const leafy = merge([colored(new THREE.CylinderGeometry(.12, .16, 2.4, 6).translate(0, 1.2, 0), '#5d4433'), colored(new THREE.IcosahedronGeometry(1.4, 1).translate(0, 3.3, 0), '#4f8a3a')]); const trees = [];
    for (const s of [-1, 1]) for (const row of city ? [0, 1] : [0]) {
      let d = t.from + 4 + tr() * 6;
      while (d < t.to - 4) {
        const zone = zoneOf(d), edge = zone === 'edge' && row === 0;
        const wid = edge ? 8 + tr() * 4 : zone === 'center' ? 9 + tr() * 8 : 8 + tr() * 7, dd = d + wid / 2; d += wid + (edge ? 6 + tr() * 8 : zone === 'center' ? .3 + tr() * 1.2 : 1 + tr() * 3);
        if (nearCross(dd) || R.tunnelAt(dd, 10) || (s > 0 && Math.abs(dd - dm) < 24) || (church && s > 0 && row === 0 && Math.abs(dd - church) < 16) || (plaza && s < 0 && row === 0 && Math.abs(dd - dm) < 22)) continue;
        const inCore = city && dd > core[0] && dd < core[1], tower = inCore && STY.towers !== false && tr() < (row ? .8 : .45);
        const dep = tower ? 12 + tr() * 8 : edge ? 8 + tr() * 3 : 9 + tr() * 5, set = edge ? 5 + tr() * 3 : 0, off = EDGE + 2.6 + 1 + tr() * 1.2 + set + dep / 2 + row * 22, p = at(dd, s * off), h = R.headAt(dd);
        let ok = true; for (const [ex, ez] of [[-wid / 2, -dep / 2], [wid / 2, -dep / 2], [wid / 2, dep / 2], [-wid / 2, dep / 2], [0, -dep / 2]]) { const fx = -Math.sin(h), fz = Math.cos(h), rx = Math.cos(h) * s, rz = Math.sin(h) * s; if (!free(p.x + fx * ex + rx * ez, p.z + fz * ex + rz * ez, EDGE + 2.8)) ok = false; }
        if (!ok) continue;
        const floors = tower ? 0 : edge ? 1 + (tr() < .5 ? 1 : 0) : zone === 'center' ? 3 + (tr() * 2 | 0) : 2 + (tr() * 2 | 0);
        const hgt = tower ? 24 + tr() * (row ? 60 : 40) : 1.2 + floors * 3.1, brick = !tower && !edge && tr() < .25;
        const gable = !tower && zone !== 'center' && wid < 11 && tr() < .45; // giebelständig: Giebel zur Straße
        const b = box(p.x, p.z, wid, dep, hgt, -h, tower ? TOWERS[tr() * TOWERS.length | 0] : brick ? BRICK[tr() * BRICK.length | 0] : WALLS[tr() * WALLS.length | 0], tower ? '#6d737a' : ROOFS[tr() * ROOFS.length | 0], !tower && !STY.flat && !(zone === 'center' && tr() < .3), tower ? 'glass' : 'std', 0, gable);
        // Hochhaus mit abgesetzter Spitze bzw. Staffelgeschoss auf flachen Stadthäusern
        if (tower && tr() < .5) box(p.x, p.z, wid * .62, dep * .62, 6 + tr() * 14, -h, TOWERS[tr() * TOWERS.length | 0], '#5a6066', false, 'glass', b.top - b.base - .5);
        else if (!b.rise && !tower && floors >= 3 && tr() < .5) box(p.x, p.z, wid * .7, dep * .66, 3, -h, WALLS[tr() * WALLS.length | 0], '#6d737a', false, 'std', b.top - b.base - .5);
        if (row) continue;
        const front = -s * (dep / 2), lat = s * off;
        // Läden im Erdgeschoss mit Schaufenster, Markise und Schild
        if (!tower && zone !== 'edge' && tr() < (zone === 'center' ? .85 : .35)) {
          const ac = AWN[tr() * AWN.length | 0];
          pr(new THREE.BoxGeometry(wid * .82, 2.5, .1).translate(0, 1.35, front - s * .04), dd, lat, b.base + .5, '#3a3f45'); // Rahmen
          pr(new THREE.BoxGeometry(wid * .5, 2, .12).translate(-wid * .12, 1.4, front - s * .08), dd, lat, b.base + .5, '#7d9ab0'); // Schaufenster
          pr(new THREE.BoxGeometry(1.1, 2.1, .12).translate(wid * .26, 1.15, front - s * .08), dd, lat, b.base + .5, '#5a3c22'); // Tür
          pr(new THREE.BoxGeometry(wid * .74, .1, 1.5).translate(0, 0, -s * .75).rotateX(s * .28).translate(0, 3.15, front - s * .02), dd, lat, b.base + .5, ac);
          pr(new THREE.BoxGeometry(wid * .5, .55, .1).translate(0, 3.85, front - s * .08), dd, lat, b.base + .5, ['#f4f4f0', '#ffd23f', ac][tr() * 3 | 0]);
        }
        // Fachwerk in Wohnvierteln und am Stadtrand (dunkle Balken auf hellem Putz)
        if (!tower && !brick && zone !== 'center' && floors >= 1 && tr() < .28) { const bc = '#4a3426', fz = front - s * .06, top = 1.2 + floors * 3.1;
          for (let x = -wid / 2 + .15; x <= wid / 2; x += wid / Math.max(3, Math.round(wid / 1.6))) pr(new THREE.BoxGeometry(.18, top - 1, .08).translate(x, (top + 1) / 2, fz), dd, lat, b.base + .5, bc);
          for (let f = 1; f <= floors; f++) pr(new THREE.BoxGeometry(wid, .2, .08).translate(0, f * 3.1 + .2, fz), dd, lat, b.base + .5, bc);
          for (let f = 1; f < floors + 1; f++) for (const x of [-wid * .3, wid * .3]) pr(new THREE.BoxGeometry(.16, 3.2, .07).rotateZ(x > 0 ? .55 : -.55).translate(x, f * 3.1 - 1.3 + 1.6, fz), dd, lat, b.base + .5, bc); }
        // Erker über dem Erdgeschoss
        else if (!tower && zone === 'mid' && floors >= 3 && tr() < .3) pr(new THREE.BoxGeometry(2.6, (floors - 1) * 3.1 - .4, 1).translate(wid * (tr() < .5 ? -.22 : .22), 3.4 + ((floors - 1) * 3.1 - .4) / 2, front - s * .5), dd, lat, b.base + .5, WALLS[tr() * WALLS.length | 0]);
        // Chalets (Alpen, Winter, Wald): umlaufender Holzbalkon im Obergeschoss, Holzverkleidung oben, Blumenkästen
        if (STY.chalet && !tower && floors >= 1) { const fy = 1.2 + Math.max(1, floors) * 3.1 - 2.6; pr(new THREE.BoxGeometry(wid * .98, Math.min(2.4, 1.2 + floors * 3.1 - fy), .08).translate(0, fy + 1.2, front - s * .05), dd, lat, b.base + .5, '#8a5a34'); pr(new THREE.BoxGeometry(wid * .9, .12, 1.1).translate(0, fy, front - s * .55), dd, lat, b.base + .5, '#6b4428'); pr(new THREE.BoxGeometry(wid * .9, .7, .06).translate(0, fy + .4, front - s * 1.08), dd, lat, b.base + .5, '#7a4e2e'); pr(new THREE.BoxGeometry(wid * .8, .22, .25).translate(0, fy + .82, front - s * 1.15), dd, lat, b.base + .5, ['#d8322f', '#e8507a', '#f2c230'][tr() * 3 | 0]); }
        // Balkone in den Wohnvierteln
        if (!tower && zone === 'mid' && floors >= 2 && tr() < .6) for (let f = 1; f < floors; f++) for (const x of [-wid * .25, wid * .25]) { pr(new THREE.BoxGeometry(2.2, .15, 1).translate(x, f * 3.1 + 1, front - .5 * s), dd, lat, b.base + .5, '#c9c3b8'); pr(new THREE.BoxGeometry(2.2, .8, .06).translate(x, f * 3.1 + 1.45, front - s), dd, lat, b.base + .5, '#3a3f45'); }
        // Schornstein auf Satteldächern, Dachaufbauten auf Flachdächern
        if (b.rise) pr(new THREE.BoxGeometry(.6, 1.6, .6).translate(wid * .25, 0, 0), dd, lat, b.top + b.rise * .55, '#7a5a4a');
        else if (!tower) pr(new THREE.BoxGeometry(1.6, .9, 1.2).translate(-wid * .2, .45, 0), dd, lat, b.top, '#9aa1a8');
        // Stadtrand: Hecke, Gartentor und Baum im Vorgarten
        if (edge) { pr(new THREE.BoxGeometry(wid + 2, .9, .5).translate(.8, .45, front - s * (set - .3)), dd, lat, b.base + .5, '#3f6a32'); if (tr() < .7) trees.push([dd + (tr() - .5) * wid * .6, s * (EDGE + 2.6 + 1 + set * .5)]); }
      }
    }
    if (church) { const lat = EDGE + 2.6 + 3 + 9, p = at(church, lat); const cb = box(p.x, p.z, 11, 18, 10, -R.headAt(church), '#ece6da', '#5f5a55', true, 'std', 0, false);
      const tz = -(18 / 2) - 2.2; // Turm an der Straßenseite
      pr(new THREE.BoxGeometry(4.4, 26, 4.4).translate(0, 13, tz), church, lat, cb.base + .5, '#e4ddd0');
      pr(new THREE.ConeGeometry(3.4, 9, 4).rotateY(Math.PI / 4).translate(0, 30.5, tz), church, lat, cb.base + .5, '#3f5f58');
      for (const k of [0, 1, 2, 3]) pr(new THREE.CircleGeometry(1, 16).translate(0, 0, 0).rotateY(k * Math.PI / 2).translate(Math.sin(k * Math.PI / 2) * 2.22, 21, tz + Math.cos(k * Math.PI / 2) * 2.22), church, lat, cb.base + .5, '#f2efe6');
      pr(new THREE.BoxGeometry(1.6, 3.2, .2).translate(0, 1.6, tz - 2.25), church, lat, cb.base + .5, '#5a3c22');
      for (const x of [-3.2, 0, 3.2]) pr(new THREE.BoxGeometry(.9, 3.4, .1).translate(5.56, 5.5, x), church, lat, cb.base + .5, '#5b7fa6'); }
    // Straßenbäume im Zentrum, Platz mit Brunnen, Bäumen und Bänken
    for (let d = t.from + 20; d < t.to - 20; d += 16) if (zoneOf(d) !== 'edge' && !nearCross(d) && tr() < .7) trees.push([d, (tr() < .5 ? -1 : 1) * (EDGE + 2.2)]);
    if (plaza) { const lat = -(EDGE + 14), py = Math.max(...[-10, 0, 10].map(o => gy(at(dm + o, lat).x, at(dm + o, lat).z))) + .05;
      { const q = at(dm, lat), dp = .12 + Math.min(12, Math.max(0, py - R.lowAt(q.x, q.z, 9, 20, -R.headAt(dm))) + .3); pr(new THREE.BoxGeometry(40, dp, 18).translate(0, .06 - dp / 2, 0), dm, lat, py, '#bdb6aa'); } // am Hang als Terrasse mit Mauer
      pr(new THREE.CylinderGeometry(3, 3.2, .8, 24).translate(0, .4, 0), dm, lat, py, '#9a958c'); pr(new THREE.CylinderGeometry(2.7, 2.7, .1, 24).translate(0, .72, 0), dm, lat, py, '#3f7fc0'); pr(new THREE.CylinderGeometry(.35, .5, 2.4, 10).translate(0, 1.6, 0), dm, lat, py, '#cfc8bc');
      for (const x of [-15, -8, 8, 15]) trees.push([dm + x, lat + (x > 0 ? 6 : -6)]);
      for (const x of [-11, 11]) { pr(new THREE.BoxGeometry(1.8, .1, .5).translate(x, .5, 4), dm, lat, py, '#8a5a32'); pr(new THREE.BoxGeometry(1.8, .5, .08).translate(x, .8, 4.25), dm, lat, py, '#8a5a32'); } }
    // Hydranten
    for (let d = t.from + 30; d < t.to - 10; d += 55) pr(new THREE.CylinderGeometry(.14, .17, .8, 8).translate(0, .4, 0), d, (Math.round(d) % 2 ? 1 : -1) * (EDGE + .6), R.eleAt(d) + .26, '#c8102e');
    if (trees.length) { const tm = im(leafy, w.vegMat || vc, trees.length, true); trees.forEach(([d, l], i) => { const p = at(d, l); put(tm, i, V3(p.x, Math.abs(l) < EDGE + 2.6 ? Math.max(gy(p.x, p.z), R.eleAt(d) + .2) : gy(p.x, p.z) - .05, p.z), tr() * 6, V3(1, .9 + tr() * .3, 1)); }); tm.count = trees.length; keep(tm); }
    for (const [k, A] of Object.entries(WS)) if (A.wp.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A.wp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(A.wc, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(A.wu, 2)); g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, k === 'glass' ? (P.glassMat ||= wallMaterial(true)) : (P.wallMat ||= wallMaterial(false))); mesh.castShadow = mesh.receiveShadow = true; w.scene.add(mesh);
    }
    if (rp.length) addMesh(rp, rc, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), false, true);
    if (props.length) { const m = new THREE.Mesh(merge(props), vc); drape(R, m, m.matrixWorld, false, .9, .42); m.castShadow = true; m.receiveShadow = true; w.scene.add(m); }
    // Parkende Autos: nur im Zentrum und Wohnviertel, mit Lücken
    const spots = []; for (const s of [-1, 1]) for (let d = t.from + 15; d < t.to - 15; d += 6.5) if (zoneOf(d) !== 'edge' && !nearCross(d) && tr() < .12 && !R.tunnelAt(d, 5) && !(plaza && Math.abs(d - dm) < 25)) spots.push([d, s]);
    if (spots.length) {
      // verschiedene Modelle (Limousine, Kleinwagen, SUV, Transporter), je Modell ein Instanz-Satz
      const kinds = ['sedan', 'hatch', 'suv', 'van'], by = kinds.map(() => []); spots.forEach(sp => by[tr() < .35 ? 0 : tr() < .6 ? 1 : tr() < .8 ? 2 : 3].push(sp));
      by.forEach((list, ki) => { if (!list.length) return; const V = vehicleGeos(kinds[ki]), body = tint(im(V.body, vc, list.length, true)), parts = im(V.parts, vc, list.length);
        list.forEach(([d, s], i) => { const p = at(d, s * (W + .85), .1), ry = -R.headAt(d) + (s < 0 ? Math.PI : 0); const px = Math.atan((R.gradeAt(d) || 0) / 100) * (s < 0 ? -1 : 1); put(body, i, p, ry, S1, px); put(parts, i, p, ry, S1, px); /* am Hang mit der Straße geneigt */ body.setColorAt(i, C.set(CARS[tr() * CARS.length | 0])); });
        body.count = parts.count = list.length; body.instanceColor.needsUpdate = true; });
    }
    // Fußgänger auf den Gehwegen
    const np = Math.min(city ? 70 : 36, Math.round(len / (city ? 10 : 18)));
    const pg = pedGeos(), torso = tint(im(pg.torso, vc, np, true)), head = tint(im(pg.head, vc, np)), legs = tint(im(pg.leg, vc, np * 2, true)), arms = tint(im(pg.arm, vc, np * 2));
    const peds = [];
    for (let i = 0; i < np; i++) {
      const s = tr() < .5 ? -1 : 1, shirt = SHIRTS[tr() * SHIRTS.length | 0], skin = SKINS[tr() * SKINS.length | 0], pants = PANTS[tr() * PANTS.length | 0], sc = .9 + tr() * .2;
      peds.push({ d: t.from + 8 + tr() * (len - 16), s, off: s * (EDGE + .7 + tr() * 1.4), dir: tr() < .5 ? -1 : 1, v: tr() < .15 ? 0 : 1.05 + tr() * .5, ph: tr() * 6, sc, wait: 0 });
      torso.setColorAt(i, C.set(shirt)); head.setColorAt(i, C.set(skin)); arms.setColorAt(i * 2, C.set(shirt)); arms.setColorAt(i * 2 + 1, C.set(shirt)); legs.setColorAt(i * 2, C.set(pants)); legs.setColorAt(i * 2 + 1, C.set(pants));
    }
    for (const m of [torso, head, legs, arms]) { m.count = m === legs || m === arms ? np * 2 : np; m.instanceColor.needsUpdate = true; }
    T.peds = { list: peds, torso, head, legs, arms }; P.towns.push(T); stepPeds(T, 0, true);
    // Bänke und Mülleimer, in Städten eine Bushaltestelle
    const benchG = merge([colored(new THREE.BoxGeometry(1.6, .08, .45).translate(0, .45, 0), '#8a5a32'), colored(new THREE.BoxGeometry(1.6, .45, .06).translate(0, .75, .2), '#8a5a32'), ...[-.7, .7].map(x => colored(new THREE.BoxGeometry(.07, .45, .4).translate(x, .22, 0), '#2f3338'))]);
    const nb = Math.floor(len / 70), bench = im(benchG, vc, nb, true); let bk = 0;
    for (let k = 0; k < nb; k++) { const d = t.from + 35 + k * 70; if (nearCross(d)) continue; const s = k % 2 ? 1 : -1; put(bench, bk++, at(d, s * (EDGE + 2.2), .26), -R.headAt(d) + (s > 0 ? Math.PI / 2 : -Math.PI / 2)); }
    bench.count = bk; keep(bench, 350);
    if (city) {
      const d = t.from + len * .4; if (!nearCross(d)) {
        const g = new THREE.Group(), p = at(d, EDGE + 1.9, .26); g.position.copy(p); g.rotation.y = -R.headAt(d) + Math.PI / 2;
        const glassM = new THREE.MeshLambertMaterial({ color: 0xbfe3f5, transparent: true, opacity: .35 }), fr = new THREE.MeshLambertMaterial({ color: 0x2f3338 });
        const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, .05), glassM); back.position.set(0, 1.1, .55); g.add(back);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(3.4, .1, 1.4), fr); roof.position.set(0, 2.25, 0); g.add(roof);
        for (const x of [-1.6, 1.6]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.08, 2.25, .08), fr); post.position.set(x, 1.12, .55); g.add(post); }
        const sign = new THREE.Mesh(new THREE.CircleGeometry(.3, 20), new THREE.MeshBasicMaterial({ color: 0xffd23f })); sign.position.set(1.9, 2.4, -.3); g.add(sign);
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.4, 6), fr); sp.position.set(1.9, 1.2, -.3); g.add(sp);
        w.scene.add(g);
      }
    }
  }
  function addMesh(pos, colr, mat, receive, shadow) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = !!receive; m.castShadow = !!shadow; w.scene.add(m); return m; }
  function wallMaterial(glass) {
    // Fassade: 8 × 8 Fenster je Kachel; nachts leuchtet nur ein Teil davon (zufällig, warm oder kühl).
    // Jedes Gebäude bekommt einen eigenen Versatz in der Kachel, damit sich die Muster nicht wiederholen.
    const N = 8, px = 32, cv = document.createElement('canvas'), ce = document.createElement('canvas'); cv.width = cv.height = ce.width = ce.height = N * px;
    const x = cv.getContext('2d'), e = ce.getContext('2d'), q = rng(glass ? 21 : 9);
    x.fillStyle = '#fff'; x.fillRect(0, 0, N * px, N * px); e.fillStyle = '#000'; e.fillRect(0, 0, N * px, N * px);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const X = i * px, Y = j * px;
      if (glass) { x.fillStyle = q() < .5 ? '#5d7890' : '#6f8aa2'; x.fillRect(X + 1, Y + 2, px - 2, px - 5); x.fillStyle = '#c9d3dc'; x.fillRect(X, Y + px - 3, px, 3); }
      else { x.fillStyle = '#e7e1d7'; x.fillRect(X, Y + px - 4, px, 4); x.fillStyle = '#56636f'; x.fillRect(X + 8, Y + 6, 16, 17); x.fillStyle = '#8fa3b6'; x.fillRect(X + 9, Y + 7, 6, 7); x.fillRect(X + 17, Y + 7, 6, 7); x.fillStyle = '#d9d2c6'; x.fillRect(X + 7, Y + 23, 18, 2); }
      if (q() < .3) { e.fillStyle = q() < .75 ? '#ffd58a' : '#cfe3ff'; if (glass) e.fillRect(X + 1, Y + 2, px - 2, px - 5); else e.fillRect(X + 8, Y + 6, 16, 17); }
    }
    const mk = c => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / N, 1 / N); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    return new THREE.MeshLambertMaterial({ vertexColors: true, map: mk(cv), emissiveMap: mk(ce), emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0, side: THREE.DoubleSide });
  }

  /* ---------------- Gegenverkehr (hält an roten Ampeln) ---------------- */
  if (asphalt && !histW) {
    const cars = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group(); g.rotation.order = 'YXZ';
      if (i >= 4) { const sp = specialVehicle(i === 4 ? 'fire' : 'garbage', colored, merge, vc); g.add(sp.g); g.visible = false; w.scene.add(g); cars.push({ g, d: null, v: 0, vmax: i === 4 ? 15 : 8, kind: i === 4 ? 'fire' : 'garbage', flash: sp.flash, wait: 120 + r() * 300 }); continue; }
      const V = vehicleGeos(['sedan', 'hatch', 'suv', 'van'][i % 4]), body = new THREE.Mesh(V.body, new THREE.MeshLambertMaterial({ vertexColors: true, color: CARS[i % CARS.length] })); body.castShadow = true; g.add(body); g.add(new THREE.Mesh(V.parts, vc));
      const hl = new THREE.MeshBasicMaterial({ color: 0xfff4c8 }), tl = new THREE.MeshBasicMaterial({ color: 0xd8222a }), hz = V.len / 2 + .03; // leuchtende Lichter (auch nachts sichtbar)
      for (const x of [-.62, .62]) { const a = new THREE.Mesh(new THREE.BoxGeometry(.32, .12, .03), hl); a.position.set(x, .78, -hz); g.add(a); const b = new THREE.Mesh(new THREE.BoxGeometry(.3, .12, .03), tl); b.position.set(x, .82, hz); g.add(b); }
      g.visible = false; w.scene.add(g); cars.push({ g, d: null, v: 0, vmax: 12 + r() * 5, wait: r() * 40 });
    }
    P.cars = cars;
  }
  /* ---------------- Radfahrer im Gegenverkehr (auf jedem Belag) ---------------- */
  if (H.Rider) {
    const KITS = [['#e63946', '#1d3557', '#ffffff'], ['#2a9d8f', '#264653', '#e9c46a'], ['#f4a261', '#222831', '#f4a261'], ['#457b9d', '#e5e5e5', '#1d3557'], ['#ffd166', '#073b4c', '#ef476f']], SK = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
    P.bikes = KITS.map((k, i) => { const rd = bakeRider(new H.Rider({ jersey: k[0], bikeColor: k[1], helmet: k[2], skin: SK[i % SK.length] })); rd.root.visible = false; w.scene.add(rd.root); return { rd, d: null, v: 0, crank: r() * 6, wait: 5 + r() * 40 }; });
  }

  /* ---------------- Natur ---------------- */
  const winter = theme === 'winter', dry = has(theme, 'desert', 'savanna', 'himalaya', 'ridge', 'egypt'), farmy = has(theme, 'meadow', 'farm', 'plains', 'tuscany', 'lavender', 'autumn', 'lake', 'sakura');
  const spotOut = (min, max, avoidTown = 40) => { for (let k = 0; k < 12; k++) { const d = r() * R.total, s = r() < .5 ? -1 : 1, off = min + Math.pow(r(), 1.4) * (max - min), p = at(d, s * off); if (inTown(d, avoidTown) || R.tunnelAt(d, 20)) continue; if (!free(p.x, p.z, EDGE + 1)) continue; p.y = gy(p.x, p.z); return { d, s, p }; } return null; };
  // Blumen
  if (!winter) {
    const n = dry ? 2500 : 9000, fl = tint(im(merge([colored(new THREE.PlaneGeometry(.34, .3).translate(0, .15, 0), '#ffffff'), colored(new THREE.PlaneGeometry(.34, .3).translate(0, .15, 0).rotateY(Math.PI / 2), '#ffffff'), colored(new THREE.ConeGeometry(.04, .3, 3).translate(0, .1, 0), '#5f9a46')]), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), n));
    const pal = { lavender: ['#9b7fd6', '#b49be6', '#8467c8'], sakura: ['#ffc0d8', '#ffffff', '#ff9ec2'], autumn: ['#e8a33a', '#d9622b', '#f2d16b'], desert: ['#f2c94c', '#e8743b'], savanna: ['#f2c94c', '#e8e0c0'], tuscany: ['#d8322f', '#f2d16b', '#ffffff'] }[theme] || ['#ffffff', '#f5d33f', '#e24a4a', '#8a6be0', '#ff9ec2', '#4f8ef0'];
    let k = 0; for (let i = 0; i < n; i++) { const q = spotOut(EDGE + 1.2, 45, 0); if (!q) continue; const cl = q.p.clone(); for (let j = 0; j < 6 && k < n; j++) { const p = V3(cl.x + (r() - .5) * 4, 0, cl.z + (r() - .5) * 4); p.y = gy(p.x, p.z) - .02; put(fl, k, p, r() * 6, V3(1, .7 + r() * .7, 1)); fl.setColorAt(k++, C.set(pal[r() * pal.length | 0])); } i += 5; }
    fl.count = k; fl.instanceColor.needsUpdate = true; keep(fl, 160);
  }
  // Büsche
  { const geo = new THREE.IcosahedronGeometry(1, 1), p0 = geo.attributes.position, q = rng(12); for (let i = 0; i < p0.count; i++) { const f = .8 + q() * .35; p0.setXYZ(i, p0.getX(i) * f, p0.getY(i) * f * .75 + .55, p0.getZ(i) * f); } geo.computeVertexNormals();
    const n = dry ? 1200 : 3200, bu = tint(im(colored(geo, '#ffffff'), w.vegMat || vc, n, true)), pal = winter ? ['#e8eef2', '#d3dde3'] : dry ? ['#8a8a4a', '#a09a5a', '#6f7a3e'] : theme === 'autumn' ? ['#b5652b', '#c98a2e', '#7d6b2a', '#4f7a2a'] : ['#3f7a32', '#4f8a3a', '#2f6a2a', '#5a9442'];
    let k = 0; for (let i = 0; i < n; i++) { const s = spotOut(EDGE + 2.5, 70); if (!s) continue; const sc = .6 + r() * 1.3; s.p.y -= Math.min(.8, R.slopeAt(s.p.x, s.p.z) * .7); put(bu, k, s.p, r() * 6, V3(sc * (1 + r() * .5), sc, sc * (1 + r() * .5))); bu.setColorAt(k++, C.set(pal[r() * pal.length | 0])); }
    bu.count = k; bu.instanceColor.needsUpdate = true; const bf = new THREE.IcosahedronGeometry(1, 0).scale(1, .75, 1).translate(0, .55, 0); keep(bu, 700, colored(bf, '#ffffff')); }
  // Zäune und Heuballen (Wiesen, Felder)
  if (farmy || theme === 'alpine') {
    const fence = im(merge([colored(new THREE.BoxGeometry(.12, 1.2, .12).translate(0, .6, 0), '#7a5a3a'), colored(new THREE.BoxGeometry(.06, .1, 2.5).translate(0, 1, 1.25), '#8a6a48'), colored(new THREE.BoxGeometry(.06, .1, 2.5).translate(0, .55, 1.25), '#8a6a48')]), vc, 4000, true); let k = 0;
    for (let d0 = 150; d0 < R.total - 100 && k < 3900; d0 += 300 + r() * 300) {
      if (inTown(d0, 120) || R.tunnelAt(d0, 80)) continue; const s = r() < .5 ? -1 : 1, off = EDGE + 3 + r() * 3, L = 50 + r() * 120;
      for (let d = d0; d < d0 + L; d += 2.5) { const a = at(d, s * off), b = at(d + 2.5, s * off); a.y = gy(a.x, a.z); b.y = gy(b.x, b.z); const yaw = Math.atan2(b.x - a.x, b.z - a.z); put(fence, k++, a, yaw, S1, -Math.atan2(b.y - a.y, 2.5)); }
    }
    fence.count = k; keep(fence, 500);
    if (has(theme, 'meadow', 'farm', 'plains', 'tuscany', 'autumn', 'lavender')) {
      const bale = im(merge([colored(new THREE.CylinderGeometry(.75, .75, 1.2, 16).rotateZ(Math.PI / 2).translate(0, .75, 0), '#d9b860'), colored(new THREE.CircleGeometry(.6, 16).rotateY(Math.PI / 2).translate(.61, .75, 0), '#c9a64a')]), vc, 260, true); let b = 0;
      for (let c = 0; c < 26; c++) { const q = spotOut(25, 160); if (!q) continue; for (let j = 0; j < 10 && b < 260; j++) { const p = V3(q.p.x + (r() - .5) * 40, 0, q.p.z + (r() - .5) * 40); if (!free(p.x, p.z, EDGE + 6)) continue; p.y = gy(p.x, p.z) - .05; put(bale, b++, p, r() * 6); } }
      bale.count = b; keep(bale, 700);
    }
  }
  // Stromleitung neben der Straße (Holzmasten, durchhängende Drähte)
  if (farmy && asphalt) {
    const pole = im(merge([colored(new THREE.CylinderGeometry(.11, .15, 8, 7).translate(0, 4, 0), '#6b4f35'), colored(new THREE.BoxGeometry(1.8, .12, .12).translate(0, 7.4, 0), '#5b4330')]), vc, 2000, true), wires = []; let k = 0, prev = null;
    for (let d = 40; d < R.total - 40 && k < 2000; d += 45) {
      if (inTown(d, 30) || R.tunnelAt(d, 30)) { prev = null; continue; }
      const p = at(d, 13), h = R.headAt(d); p.y = gy(p.x, p.z); if (!free(p.x, p.z, EDGE + 3)) { prev = null; continue; }
      put(pole, k++, p, -h);
      if (prev) for (const o of [-.8, 0, .8]) { const a = V3(prev.p.x + Math.cos(prev.h) * o, prev.p.y + 7.5, prev.p.z + Math.sin(prev.h) * o), b = V3(p.x + Math.cos(h) * o, p.y + 7.5, p.z + Math.sin(h) * o); for (let s = 0; s < 6; s++) { const f0 = s / 6, f1 = (s + 1) / 6; const A = a.clone().lerp(b, f0), B = a.clone().lerp(b, f1); A.y -= Math.sin(f0 * Math.PI) * 1.1; B.y -= Math.sin(f1 * Math.PI) * 1.1; wires.push(A.x, A.y, A.z, B.x, B.y, B.z); } }
      prev = { p, h };
    }
    pole.count = k; keep(pole);
    if (wires.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); w.scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x222428 }))); }
  }
  // Windräder auf Hügeln
  if (has(theme, 'meadow', 'farm', 'plains', 'coast', 'fjord', 'lake', 'autumn')) {
    P.rotors = [];
    const towerM = new THREE.MeshLambertMaterial({ color: 0xf2f4f5 }), bladeG = merge([0, 1, 2].map(i => colored(new THREE.BoxGeometry(.5, 22, .18).translate(0, 11, 0).rotateZ(i * Math.PI * 2 / 3), '#f6f7f8')).concat([colored(new THREE.SphereGeometry(.9, 12, 8), '#e6e8ea')]));
    for (let i = 0; i < 9; i++) {
      const d = (i + .5) / 9 * R.total, s = i % 2 ? 1 : -1, off = 260 + r() * 520, p = at(d, s * off); p.y = gy(p.x, p.z) - 1;
      const g = new THREE.Group(); g.position.copy(p); g.rotation.y = r() * 6;
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.9, 62, 14).translate(0, 31, 0), towerM); tw.castShadow = true; g.add(tw);
      const nac = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 6).translate(0, 62.5, -.5), towerM); g.add(nac);
      const rot = new THREE.Mesh(bladeG, vc); rot.position.set(0, 62.5, -3.8); g.add(rot); P.rotors.push({ m: rot, v: .9 + r() * .5 });
      w.scene.add(g);
    }
  }
  // Seen mit Uferstreifen, Schilf, Seerosen und Enten
  if (!dry && !has(theme, 'coast', 'tropical', 'jungle')) {
    P.ducks = []; let lakes = 0; const reedG = merge([colored(new THREE.ConeGeometry(.05, 1.6, 4).translate(0, .8, 0), '#6f7f3a'), colored(new THREE.ConeGeometry(.04, 1.3, 4).translate(.12, .65, .05), '#7f8f44'), colored(new THREE.CylinderGeometry(.05, .05, .25, 6).translate(0, 1.55, 0), '#5b3f2a')]);
    const reeds = im(reedG, w.vegMat || vc, 3000), pads = im(colored(new THREE.CircleGeometry(.45, 10, .3, Math.PI * 1.85).rotateX(-Math.PI / 2), '#4f8a3a'), vc, 600); let rk = 0, pk = 0;
    const duckG = merge([colored(new THREE.SphereGeometry(.22, 10, 8).scale(1, .7, 1.5), '#f4f4f0'), colored(new THREE.SphereGeometry(.12, 8, 6).translate(0, .2, -.28), '#2f6a3a'), colored(new THREE.ConeGeometry(.04, .12, 6).rotateX(-Math.PI / 2).translate(0, .18, -.42), '#f2a33a')]);
    for (let tries = 0; tries < 160 && lakes < 5; tries++) {
      const d = r() * R.total, s = r() < .5 ? -1 : 1, rad = 22 + r() * 50, off = EDGE + rad + 18 + r() * 260, c = at(d, s * off);
      if (inTown(d, 60) || !free(c.x, c.z, rad + 14)) continue;
      const hs = [gy(c.x, c.z)]; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; hs.push(gy(c.x + Math.cos(a) * rad, c.z + Math.sin(a) * rad)); }
      const mn = Math.min(...hs), mx = Math.max(...hs); if (mx - mn > 2.6) continue;
      const lvl = mn + (mx - mn) * .4 + .3; // eher in der Mulde als auf einem Damm
      const water = new THREE.Mesh(new THREE.CircleGeometry(rad, 48).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: winter ? 0xcfe3ee : 0x2a6a8f, specular: winter ? 0xffffff : 0x8fb8d8, shininess: winter ? 30 : 90, transparent: true, opacity: winter ? .95 : .9 }));
      water.position.set(c.x, lvl, c.z); water.receiveShadow = true; w.scene.add(water); (P.lakes ||= []).push(water);
      // Uferstreifen: vom Wasserrand schräg hinunter/hinauf ins Gelände (verdeckt Kanten)
      const sp = [], sc = [], sand = new THREE.Color(winter ? '#e9eef2' : '#b7a57a'), seg = 48;
      for (let k = 0; k < seg; k++) { const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2; const pt = (a, rr, y) => [c.x + Math.cos(a) * rr, y ?? gy(c.x + Math.cos(a) * rr, c.z + Math.sin(a) * rr) + .06, c.z + Math.sin(a) * rr];
        const i0 = pt(a0, rad - .3, lvl - .02), i1 = pt(a1, rad - .3, lvl - .02), o0 = pt(a0, rad + 5), o1 = pt(a1, rad + 5); sp.push(...i0, ...o0, ...i1, ...i1, ...o0, ...o1); for (let q = 0; q < 6; q++) sc.push(sand.r, sand.g, sand.b); }
      addMesh(sp, sc, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), true);
      if (!winter) {
        for (let k = 0; k < 160 && rk < 3000; k++) { const a = r() * Math.PI * 2; if (Math.cos(a - r()) > .6) continue; const rr = rad - 1 + r() * 4, x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr; put(reeds, rk++, V3(x, Math.min(gy(x, z), lvl) - .2, z), r() * 6, V3(1, .7 + r() * .7, 1)); }
        for (let k = 0; k < 40 && pk < 600; k++) { const a = r() * Math.PI * 2, rr = rad * (.55 + r() * .4); put(pads, pk++, V3(c.x + Math.cos(a) * rr, lvl + .02, c.z + Math.sin(a) * rr), r() * 6, V3(.7 + r() * .6, 1, .7 + r() * .6)); }
        for (let k = 0; k < 3 + (r() * 5 | 0); k++) { const m = new THREE.Mesh(duckG, vc); w.scene.add(m); P.ducks.push({ m, c: V3(c.x, lvl + .05, c.z), rr: rad * (.3 + r() * .5), a: r() * 6, v: (.06 + r() * .08) * (r() < .5 ? 1 : -1) }); }
        // Steg
        if (lakes % 2 === 0) { const a = Math.atan2(R.zAt(d) - c.z, R.xAt(d) - c.x), g = new THREE.Group(); g.position.set(c.x + Math.cos(a) * (rad - 4), lvl + .35, c.z + Math.sin(a) * (rad - 4)); g.rotation.y = -a + Math.PI / 2;
          const wood = new THREE.MeshLambertMaterial({ color: 0x8a6a48 }); const deck = new THREE.Mesh(new THREE.BoxGeometry(1.8, .12, 9), wood); deck.castShadow = true; g.add(deck); for (const z of [-4, -1, 2]) for (const x of [-.8, .8]) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 1.6, 6), wood); pl.position.set(x, -.7, z); g.add(pl); } w.scene.add(g); }
      }
      lakes++;
    }
    reeds.count = rk; pads.count = pk; keep(reeds, 300); keep(pads, 300);
  }
  // Tiere: Herden auf Weiden, Rehe am Waldrand, Hasen. Nahe Tiere bewegen sich, Rehe flüchten vor dem Rad.
  P.animals = [];
  const herds = [];
  if (has(theme, 'meadow', 'lake', 'forest', 'autumn', 'alpine', 'fjord', 'winter', 'sakura', 'farm', 'plains')) herds.push(['deer', 9, 3, 30, 140], ['rabbit', 14, 1, 8, 60]);
  if (has(theme, 'meadow', 'farm', 'plains', 'tuscany', 'lavender', 'lake', 'autumn')) herds.push(['horse', 5, 4, 25, 120]);
  if (has(theme, 'meadow', 'farm', 'alpine', 'fjord', 'himalaya', 'ridge', 'tuscany', 'viking', 'rome', 'medieval')) herds.push(['sheep', 7, 8, 20, 130]);
  if (theme === 'savanna') herds.push(['zebra', 6, 7, 30, 220], ['giraffe', 4, 4, 40, 260], ['elephant', 3, 4, 60, 300]);
  if (theme === 'desert' || theme === 'egypt') herds.push(['camel', 4, 4, 30, 220]);
  if (theme === 'tropical') herds.push(['rabbit', 6, 1, 10, 50]);
  // weitere Tiere, wo sie hinpassen
  if (has(theme, 'alpine', 'meadow', 'farm', 'plains', 'tuscany', 'autumn', 'lake', 'medieval', 'sakura')) herds.push(['cow', theme === 'alpine' ? 9 : 6, 6, 20, 150]);
  if (theme === 'farm') herds.push(['pig', 4, 5, 15, 80]);
  if (has(theme, 'alpine', 'himalaya', 'ridge', 'tuscany', 'rome')) herds.push(['goat', 6, 5, 15, 140]);
  if (theme === 'himalaya') herds.push(['yak', 6, 5, 25, 180]);
  if (has(theme, 'alpine', 'himalaya')) herds.push(['marmot', 10, 3, 7, 60]);
  if (has(theme, 'fjord', 'winter', 'viking')) herds.push(['reindeer', 6, 6, 25, 200]);
  if (theme === 'savanna') herds.push(['gazelle', 7, 7, 25, 220], ['lion', 3, 3, 45, 200], ['ostrich', 3, 3, 30, 200]);
  if (theme === 'desert') herds.push(['ostrich', 2, 3, 40, 200]);
  if (has(theme, 'tropical', 'coast', 'lake')) herds.push(['flamingo', 4, 8, 18, 120]);
  if (has(theme, 'egypt', 'jungle')) herds.push(['croc', 6, 2, 12, 90]);
  if (theme === 'egypt') herds.push(['hippo', 3, 3, 25, 140], ['flamingo', 3, 7, 20, 120]);
  for (const [kind, groups, per, min, max] of herds) {
    const geo = animalGeo(kind, colored, merge), n = groups * per, m = im(geo, vc, n, true); let k = 0;
    for (let g = 0; g < groups; g++) { const q = spotOut(min, max, 80); if (!q) continue; for (let j = 0; j < per; j++) { const p = V3(q.p.x + (r() - .5) * per * 3, 0, q.p.z + (r() - .5) * per * 3); if (!free(p.x, p.z, EDGE + 3)) continue; p.y = gy(p.x, p.z); const a = { kind, m, i: k++, p, yaw: r() * 6.28, v: 0, t: r() * 6, flee: 0, hop: 0 }; P.animals.push(a); put(m, a.i, p, a.yaw, S1, kind === 'croc' ? pitchAt(R, p, a.yaw) : 0); } }
    m.count = k;
  }
  // Vogelschwärme
  { const bodyG = merge([colored(new THREE.ConeGeometry(.09, .5, 6).rotateX(Math.PI / 2), '#ffffff')]), wingG = colored((() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.12, .55, 0, .05, 0, 0, .15], 3)); g.computeVertexNormals(); return g; })(), '#ffffff');
    const nf = 5, per = 11, body = tint(im(bodyG, vc, nf * per)), wing = tint(im(wingG, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), nf * per * 2));
    const colr = theme === 'tropical' ? ['#e8322f', '#2f8fe0', '#f2c230', '#2e9b4e'] : has(theme, 'fjord', 'lake') ? ['#f4f4f4', '#d9dde0'] : ['#2b2b2e', '#3a3530', '#4a4540'];
    P.birds = { body, wing, flocks: [] };
    for (let f = 0; f < nf; f++) { const fl = { c: null, a: r() * 6, rr: 30 + r() * 50, y: 22 + r() * 30, v: (.25 + r() * .2) * (r() < .5 ? 1 : -1), birds: [] }; for (let b = 0; b < per; b++) { const i = f * per + b, cc = colr[r() * colr.length | 0]; body.setColorAt(i, C.set(cc)); wing.setColorAt(i * 2, C); wing.setColorAt(i * 2 + 1, C); fl.birds.push({ o: V3((r() - .5) * 14, (r() - .5) * 5, (r() - .5) * 14), ph: r() * 6, sp: 9 + r() * 5 }); } P.birds.flocks.push(fl); }
    body.count = nf * per; wing.count = nf * per * 2; body.instanceColor.needsUpdate = wing.instanceColor.needsUpdate = true; }

  /* ---------------- Fortschreiben je Bild ---------------- */
  buildExtras(P, w, R, { colored, merge, at, gy, free, inTown, EDGE, W, asphalt, r, im, put, tint, modern: !has(theme, 'rome', 'viking', 'pirate', 'medieval', 'egypt', 'jungle'),
    mountain: has(theme, 'alpine', 'himalaya', 'fjord', 'ridge', 'winter') || (R.maxE - R.minE > 350 && !has(theme, 'moon', 'space', 'ocean', 'deepsea')) });
  P.update = (st, dt) => updatePlus(P, st, Math.min(dt, .1));
  return P;
}

const CARS = ['#c8102e', '#1b1e22', '#f2f4f6', '#3fa7f5', '#8a8f96', '#f5c542', '#2e7d4f', '#5b3fa0', '#d96a2b', '#cfd4d8', '#2c3e66'];
const SHIRTS = ['#c8102e', '#2f6fd6', '#f2f4f6', '#2e9b4e', '#f5c542', '#1b1e22', '#8a5bd6', '#ff8a3d', '#5fb3c8', '#d64f8a'];
const SKINS = ['#f1c9a5', '#e0ac85', '#c68863', '#8d5a3b', '#5e3a24', '#f5d5bb'];
const PANTS = ['#2b3a55', '#1b1e22', '#4a4f57', '#6b5a45', '#20304a', '#7a7f87'];
function pedGeos() {
  const col = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), cc = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([cc.r, cc.g, cc.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  return {
    torso: col(new THREE.CapsuleGeometry(.17, .42, 4, 10).scale(1.15, 1, .75).translate(0, 1.2, 0), '#ffffff'),
    head: (() => { const h = col(new THREE.SphereGeometry(.12, 12, 10).translate(0, 1.66, 0), '#ffffff'); return h; })(),
    leg: col(new THREE.CapsuleGeometry(.07, .7, 4, 8).translate(0, -.42, 0), '#ffffff'), // Drehpunkt an der Hüfte
    arm: col(new THREE.CapsuleGeometry(.05, .5, 4, 8).translate(0, -.3, 0), '#ffffff'), // Drehpunkt an der Schulter
  };
}
export function animalGeo(kind, colored, merge) {
  const B = (w, h, l, x, y, z, c) => colored(new THREE.BoxGeometry(w, h, l).translate(x, y, z), c), Sp = (r, x, y, z, c, sx = 1, sy = 1, sz = 1) => colored(new THREE.SphereGeometry(r, 10, 8).scale(sx, sy, sz).translate(x, y, z), c);
  const legs = (h, w, l, c, th = .1) => [[-w, -l], [w, -l], [-w, l], [w, l]].map(([x, z]) => colored(new THREE.CylinderGeometry(th * .8, th, h, 6).translate(x, h / 2, z), c));
  const quad = (o) => merge([Sp(1, 0, o.h + o.bh / 2, 0, o.c, o.bw / 2, o.bh / 2, o.bl / 2), colored(new THREE.CylinderGeometry(o.nw * .7, o.nw, o.nl, 8).rotateX(-o.na).translate(0, o.h + o.bh * .55 + Math.cos(o.na) * o.nl / 2, -o.bl / 2 + .05 - Math.sin(o.na) * o.nl / 2), o.c),
    Sp(1, 0, o.h + o.bh * .55 + Math.cos(o.na) * o.nl, -o.bl / 2 - Math.sin(o.na) * o.nl - o.hl * .3, o.hc || o.c, o.hw / 2, o.hw / 2, o.hl / 2), ...legs(o.h + .05, o.bw * .3, o.bl * .36, o.lc || o.c, o.lt || .07), ...(o.extra || [])]);
  switch (kind) {
    case 'deer': return quad({ h: .62, bw: .38, bh: .45, bl: 1.05, c: '#9a6a42', nw: .09, nl: .55, na: .35, hw: .2, hl: .32, lc: '#7a5232', lt: .05, extra: [Sp(.08, 0, 1.12, .52, '#f4f0e8'), ...[-1, 1].map(s => colored(new THREE.ConeGeometry(.05, .18, 4).translate(s * .1, 1.78, -.62), '#7a5232'))] });
    case 'horse': return quad({ h: .95, bw: .55, bh: .7, bl: 1.75, c: ['#6b4026', '#3a2a20', '#c9b49a'][Math.random() * 3 | 0], nw: .16, nl: .85, na: .5, hw: .26, hl: .55, lt: .08, extra: [B(.06, .5, .1, 0, 1.6, .9, '#2a1d16')] });
    case 'zebra': return merge([quad({ h: .9, bw: .5, bh: .65, bl: 1.6, c: '#f4f2ee', nw: .15, nl: .75, na: .5, hw: .24, hl: .5, lt: .08 }), ...[-.55, -.3, -.05, .2, .45].map(z => B(.52, .68, .1, 0, 1.22, z, '#1b1b1d'))]);
    case 'giraffe': return quad({ h: 1.6, bw: .6, bh: .8, bl: 1.6, c: '#d9a443', nw: .14, nl: 2.2, na: .2, hw: .24, hl: .5, lt: .09, extra: [0, 1, 2, 3, 4].map(i => Sp(.13, (i % 2 ? .27 : -.27), 2.1 - (i % 3) * .15, -.5 + i * .25, '#7a4a20', .4, 1, 1)) });
    case 'elephant': return quad({ h: 1.2, bw: 1.5, bh: 1.5, bl: 2.6, c: '#8a8f94', nw: .45, nl: .4, na: 1.1, hw: 1, hl: 1, lt: .3, extra: [colored(new THREE.CylinderGeometry(.12, .2, 1.4, 8).translate(0, 1.3, -2.25), '#7a7f84'), ...[-1, 1].map(s => colored(new THREE.CircleGeometry(.6, 10).scale(.3, 1, 1).rotateY(Math.PI / 2).translate(s * .55, 2.4, -1.4), '#7a7f84'))] });
    case 'camel': return quad({ h: 1.2, bw: .6, bh: .65, bl: 1.6, c: '#c9a06a', nw: .14, nl: 1.0, na: .9, hw: .24, hl: .5, lt: .08, extra: [Sp(.38, 0, 2.15, .1, '#b98f5a', 1, .9, 1.3)] });
    case 'sheep': return merge([Sp(1, 0, .62, 0, '#f1eee6', .42, .36, .55), Sp(1, 0, .72, -.55, '#2a2626', .14, .16, .2), ...legs(.42, .14, .3, '#2a2626', .04)]);
    case 'pig': return merge([Sp(1, 0, .5, 0, '#f2b4b0', .38, .32, .6), Sp(.24, 0, .55, -.6, '#f2b4b0'), colored(new THREE.CylinderGeometry(.1, .11, .08, 10).rotateX(Math.PI / 2).translate(0, .52, -.83), '#e89a96'), ...[-1, 1].map(s => colored(new THREE.ConeGeometry(.08, .14, 4).rotateX(-.6).translate(s * .12, .78, -.55), '#e89a96')), ...legs(.32, .2, .35, '#e8a8a4', .06), colored(new THREE.TorusGeometry(.05, .015, 4, 8).translate(0, .6, .62), '#e89a96')]);
    case 'donkey': return quad({ h: .75, bw: .45, bh: .55, bl: 1.25, c: '#8a8580', nw: .12, nl: .6, na: .5, hw: .22, hl: .5, hc: '#9a958f', lt: .06, extra: [...[-1, 1].map(s => colored(new THREE.ConeGeometry(.06, .4, 4).translate(s * .09, 2.05, -.86), '#6f6a65')), Sp(.09, 0, 1.22, -1.15, '#d9d4cc')] });
    case 'dog': return merge([Sp(1, 0, .42, 0, '#9a6a3a', .17, .17, .36), Sp(.15, 0, .62, -.38, '#9a6a3a'), B(.12, .1, .2, 0, .58, -.55, '#7a5230'), Sp(.03, 0, .6, -.66, '#1b1b1d'), ...[-1, 1].map(s => B(.05, .14, .09, s * .1, .72, -.36, '#6a4528')), ...legs(.3, .1, .22, '#8a5a32', .04), colored(new THREE.CylinderGeometry(.025, .02, .3, 5).rotateX(-.8).translate(0, .55, .45), '#9a6a3a')]);
    case 'cat': return merge([Sp(1, 0, .2, 0, '#5a5a60', .13, .16, .2), Sp(.11, 0, .42, -.08, '#5a5a60'), ...[-1, 1].map(s => colored(new THREE.ConeGeometry(.04, .09, 4).translate(s * .06, .54, -.08), '#4a4a50')), ...[-1, 1].map(s => Sp(.018, s * .04, .44, -.18, '#c8e04a')), colored(new THREE.CylinderGeometry(.02, .015, .34, 5).rotateX(.4).translate(0, .25, .25), '#5a5a60')]);
    case 'chicken': return merge([Sp(1, 0, .22, 0, '#f4f2ee', .1, .12, .15), Sp(.06, 0, .36, -.1, '#f4f2ee'), B(.02, .05, .06, 0, .43, -.1, '#d8322f'), colored(new THREE.ConeGeometry(.02, .05, 4).rotateX(-Math.PI / 2).translate(0, .35, -.17), '#f2a33a'), ...[-1, 1].map(s => colored(new THREE.CylinderGeometry(.008, .008, .14, 4).translate(s * .04, .07, 0), '#f2a33a'))]);
    case 'monkey': case 'monkeyRun': {
      // Affe mit Gesicht (helle Maske, Schnauze, Nasenlöcher, Augen, Brauenwulst), Ohren, hellem Bauch, Armen mit Händen,
      // angewinkelten Beinen mit Füßen und geringeltem Schwanz. „monkey“ sitzt, „monkeyRun“ läuft auf allen vieren.
      const fur = '#6b4a30', fur2 = '#5a3d27', skin = '#c9a27a', dk = '#1b1410', V = (x, y, z) => new THREE.Vector3(x, y, z);
      const seg = (a, b, r, c) => { const d = new THREE.Vector3().subVectors(b, a), L = d.length(), g = new THREE.CylinderGeometry(r * .85, r, L, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return colored(g, c); };
      const face = (x, y, z) => [Sp(.15, x, y, z, fur), Sp(1, x, y - .02, z - .1, skin, .11, .1, .06), Sp(1, x, y - .07, z - .15, skin, .085, .065, .06), Sp(.012, x - .02, y - .07, z - .21, dk), Sp(.012, x + .02, y - .07, z - .21, dk), B(.11, .012, .01, x, y - .11, z - .2, '#8a5a40'),
        Sp(.024, x - .046, y + .02, z - .155, '#f4efe4'), Sp(.024, x + .046, y + .02, z - .155, '#f4efe4'), Sp(.014, x - .046, y + .02, z - .175, dk), Sp(.014, x + .046, y + .02, z - .175, dk), B(.14, .025, .04, x, y + .055, z - .14, fur2),
        ...[-1, 1].flatMap(s => [Sp(1, x + s * .15, y, z + .01, fur, .03, .055, .05), Sp(1, x + s * .155, y, z - .005, skin, .018, .035, .03)]), Sp(1, x, y + .1, z + .02, fur2, .12, .05, .12)];
      const P = [];
      if (kind === 'monkey') {
        P.push(Sp(1, 0, .5, 0, fur, .2, .27, .17), Sp(1, 0, .48, -.1, skin, .13, .19, .07), ...face(0, .9, -.02));
        for (const s of [-1, 1]) { const sh = V(s * .17, .66, -.02), el = V(s * .22, .46, -.1), ha = V(s * .13, .33, -.24); P.push(seg(sh, el, .05, fur), seg(el, ha, .042, fur), Sp(1, ha.x, ha.y - .01, ha.z - .02, skin, .045, .03, .06));
          const hp = V(s * .1, .32, .03), kn = V(s * .14, .4, -.2), ft = V(s * .13, .06, -.2); P.push(seg(hp, kn, .065, fur), seg(kn, ft, .05, fur), Sp(1, ft.x, .035, ft.z - .05, skin, .05, .03, .1)); }
        const tail = [V(0, .32, .16), V(0, .2, .32), V(0, .25, .48), V(0, .42, .55), V(0, .56, .48), V(0, .58, .38)]; for (let i = 0; i < tail.length - 1; i++) P.push(seg(tail[i], tail[i + 1], .028 - i * .002, fur2));
      } else {
        P.push(Sp(1, 0, .48, 0, fur, .17, .17, .3), Sp(1, 0, .42, -.04, skin, .1, .08, .2), ...face(0, .62, -.34));
        for (const s of [-1, 1]) { const sh = V(s * .12, .48, -.2), ha = V(s * .14, .02, -.34); P.push(seg(sh, V(s * .14, .26, -.28), .045, fur), seg(V(s * .14, .26, -.28), ha, .04, fur), Sp(1, ha.x, .025, ha.z - .02, skin, .045, .025, .06));
          const hp = V(s * .1, .44, .2), kn = V(s * .13, .3, .32), ft = V(s * .12, .03, .2); P.push(seg(hp, kn, .06, fur), seg(kn, ft, .048, fur), Sp(1, ft.x, .025, ft.z - .04, skin, .05, .025, .1)); }
        const tail = [V(0, .5, .28), V(0, .62, .42), V(0, .8, .46), V(0, .92, .38), V(0, .9, .28)]; for (let i = 0; i < tail.length - 1; i++) P.push(seg(tail[i], tail[i + 1], .028 - i * .003, fur2));
      }
      return merge(P).scale(1.7, 1.7, 1.7); // größer, damit man sie gut sieht
    }
    case 'croc': return merge([colored(new THREE.BoxGeometry(.7, .28, 2.2).translate(0, .2, 0), '#4f6a3a'), colored(new THREE.BoxGeometry(.4, .2, 1.1).translate(0, .18, -1.6), '#56703f'), colored(new THREE.BoxGeometry(.22, .14, .5).translate(0, .16, -2.35), '#56703f'), colored(new THREE.ConeGeometry(.3, 2.2, 5).rotateX(Math.PI / 2).scale(1, .5, 1).translate(0, .16, 2.2), '#4f6a3a'), ...[-1, 1].map(s => Sp(.06, s * .14, .32, -1.4, '#c8b04a')), ...[[-1, -.6], [1, -.6], [-1, .6], [1, .6]].map(([s, z]) => colored(new THREE.BoxGeometry(.3, .12, .14).translate(s * .45, .08, z), '#435a32')), ...[0, 1, 2, 3, 4].map(i => colored(new THREE.ConeGeometry(.05, .1, 4).translate(0, .38, -.8 + i * .4), '#3f5530'))]);
    case 'hippo': return merge([Sp(1, 0, .5, 0, '#7a6a72', 1, .75, 1.6), Sp(1, 0, .75, -1.65, '#7a6a72', .65, .55, .7), Sp(1, 0, .62, -2.2, '#8a7a82', .6, .4, .4), ...[-1, 1].map(s => Sp(.12, s * .35, 1.25, -1.6, '#6a5a62')), ...[-1, 1].map(s => Sp(.07, s * .18, .85, -2.5, '#4a3a42')), ...[-1, 1].map(s => Sp(.09, s * .3, 1.2, -1.95, '#f0e8d8'))]);
    case 'cow': { const brown = Math.random() < .45, c = brown ? '#8a5a36' : '#f2efe8', sp = brown ? '#f2efe8' : '#1d1b1b';
      return quad({ h: .75, bw: .72, bh: .75, bl: 1.75, c, nw: .24, nl: .42, na: 1.0, hw: .36, hl: .58, lt: .1, hc: brown ? '#7a4e2e' : '#f2efe8', extra: [Sp(.3, .3, 1.2, .2, sp, .35, .8, 1), Sp(.25, -.32, 1.15, -.35, sp, .3, .8, 1.1), Sp(.22, .3, 1.05, -.45, sp, .3, .7, 1), Sp(.12, 0, .72, .3, '#f0a5a0', 1.4, .8, 1.2), ...[-1, 1].map(s => colored(new THREE.ConeGeometry(.04, .2, 5).rotateZ(-s * 1.1).translate(s * .2, 1.45, -1.12), '#e8e0cc')), ...[-1, 1].map(s => B(.16, .08, .1, s * .22, 1.35, -1.08, c)), colored(new THREE.CylinderGeometry(.03, .025, .7, 5).rotateX(.25).translate(0, 1.0, .95), c), B(.2, .1, .14, 0, 1.1, -1.4, '#e8b8b0')] }); }
    case 'lion': { const male = Math.random() < .5; return quad({ h: .55, bw: .55, bh: .55, bl: 1.5, c: '#c9a15a', nw: .2, nl: .35, na: .9, hw: .36, hl: .45, lt: .08, extra: [...(male ? [Sp(.36, 0, 1.08, -1.0, '#6a4220', 1, 1.05, .8)] : []), colored(new THREE.CylinderGeometry(.03, .02, .8, 5).rotateX(-.9).translate(0, .95, 1.05), '#c9a15a'), Sp(.07, 0, .7, 1.38, '#4a2e18'), B(.14, .08, .1, 0, 1.0, -1.42, '#3a2a20')] }); }
    case 'gazelle': return quad({ h: .62, bw: .3, bh: .36, bl: .9, c: '#c98d4a', nw: .07, nl: .5, na: .35, hw: .15, hl: .3, lc: '#b07a40', lt: .035, extra: [Sp(1, 0, .72, 0, '#f4efe4', .13, .1, .4), B(.32, .06, .7, 0, .86, 0, '#5a3a20'), ...[-1, 1].map(s => colored(new THREE.CylinderGeometry(.012, .022, .32, 5).rotateX(.5).translate(s * .05, 1.48, -.6), '#2a2220'))] });
    case 'goat': return quad({ h: .5, bw: .36, bh: .42, bl: .9, c: ['#e8e2d6', '#6a5a4a', '#2e2a28'][Math.random() * 3 | 0], nw: .1, nl: .35, na: .5, hw: .18, hl: .3, lt: .04, extra: [...[-1, 1].map(s => colored(new THREE.ConeGeometry(.03, .26, 5).rotateX(.7).translate(s * .06, 1.2, -.48), '#4a4038')), colored(new THREE.ConeGeometry(.04, .14, 5).rotateX(Math.PI).translate(0, .82, -.78), '#d8d0c4')] });
    case 'yak': return quad({ h: .6, bw: .85, bh: .85, bl: 1.75, c: '#3a2c22', nw: .26, nl: .3, na: 1.0, hw: .38, hl: .45, lt: .11, extra: [Sp(1, 0, .78, 0, '#2a2018', .44, .28, .82), Sp(.4, 0, 1.55, -.45, '#3a2c22', 1, .8, 1), ...[-1, 1].map(s => colored(new THREE.ConeGeometry(.05, .35, 5).rotateZ(-s * .9).translate(s * .28, 1.4, -1.05), '#efe8d8'))] });
    case 'reindeer': return quad({ h: .75, bw: .45, bh: .5, bl: 1.3, c: '#7a6450', nw: .12, nl: .6, na: .45, hw: .2, hl: .36, lt: .06, extra: [Sp(.17, 0, 1.25, -.72, '#ece6da', 1, 1.1, .9), ...[-1, 1].flatMap(s => [colored(new THREE.CylinderGeometry(.015, .025, .55, 4).rotateZ(-s * .35).translate(s * .12, 1.95, -.92), '#9a8a70'), colored(new THREE.CylinderGeometry(.012, .018, .3, 4).rotateZ(-s * 1.0).rotateX(-.4).translate(s * .2, 2.08, -1.0), '#9a8a70'), colored(new THREE.CylinderGeometry(.012, .018, .25, 4).rotateX(-.9).translate(s * .1, 1.9, -1.05), '#9a8a70')])] });
    case 'flamingo': return merge([Sp(1, 0, 1.0, 0, '#f48aa8', .2, .17, .32), Sp(.1, 0, 1.05, .3, '#e2708f'), colored(new THREE.CylinderGeometry(.03, .035, .45, 6).rotateX(-.25).translate(0, 1.32, -.24), '#f48aa8'), colored(new THREE.CylinderGeometry(.025, .03, .3, 6).rotateX(.5).translate(0, 1.6, -.26), '#f48aa8'), Sp(.06, 0, 1.75, -.32, '#f48aa8'), colored(new THREE.ConeGeometry(.025, .12, 5).rotateX(-2.2).translate(0, 1.71, -.4), '#2a2226'), ...[-1, 1].map(s => colored(new THREE.CylinderGeometry(.012, .012, .9, 4).translate(s * .05, .45, .02), '#e2708f'))]);
    case 'ostrich': return merge([Sp(1, 0, 1.15, 0, '#1d1b1b', .38, .32, .5), Sp(.18, 0, 1.25, .45, '#f4f0e8', 1, .8, 1), colored(new THREE.CylinderGeometry(.04, .07, .85, 6).rotateX(-.15).translate(0, 1.75, -.38), '#d9a8a0'), Sp(.08, 0, 2.2, -.45, '#d9a8a0'), colored(new THREE.ConeGeometry(.035, .12, 5).rotateX(-Math.PI / 2).translate(0, 2.18, -.56), '#c09080'), ...[-1, 1].map(s => colored(new THREE.CylinderGeometry(.035, .05, .9, 5).translate(s * .12, .5, .02), '#d9a8a0'))]);
    case 'marmot': return merge([Sp(1, 0, .32, 0, '#8a6a42', .2, .3, .18), Sp(.12, 0, .68, -.04, '#8a6a42'), Sp(.04, 0, .66, -.15, '#3a2a1a'), ...[-1, 1].map(s => Sp(.05, s * .1, .45, -.12, '#7a5a36')), colored(new THREE.CylinderGeometry(.04, .025, .2, 5).rotateX(1.3).translate(0, .1, .2), '#6a4a2a')]); // Murmeltier, aufrecht (Männchen machen)
    case 'rabbit': return merge([Sp(1, 0, .16, 0, '#8a7560', .13, .13, .2), Sp(.09, 0, .3, -.16, '#8a7560'), ...[-1, 1].map(s => colored(new THREE.CapsuleGeometry(.025, .14, 3, 6).translate(s * .035, .45, -.15), '#8a7560')), Sp(.05, 0, .2, .2, '#f4f0e8')]);
  }
  return merge([B(.4, .4, .8, 0, .5, 0, '#777777')]);
}

/* ---------- Animation ---------- */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color();
const pitchAt = (R, p, yaw, L = 1.6) => { const s = Math.sin(yaw) * L, c = Math.cos(yaw) * L; return -Math.atan2(R.heightAt(p.x + s, p.z + c) - R.heightAt(p.x - s, p.z - c), 2 * L); }; // lange Tiere liegen mit dem Hang
function setM(im, i, x, y, z, yaw, pitch = 0, roll = 0, sc = 1) { _e.set(pitch, yaw, roll); _q.setFromEuler(_e); _p.set(x, y, z); _s.setScalar(sc); _m.compose(_p, _q, _s); im.setMatrixAt(i, _m); }
function stepPeds(T, dt, force) {
  const P = T.peds, Rr = T.R; if (!Rr) return;
  const t = performance.now() / 1000;
  P.list.forEach((p, i) => {
    if (p.v > 0 && !force) {
      p.d += p.dir * p.v * dt;
      if (p.d < T.t.from + 5 || p.d > T.t.to - 5) { p.dir *= -1; p.d = Math.min(T.t.to - 5, Math.max(T.t.from + 5, p.d)); }
    }
    const h = Rr.headAt(p.d), x = Rr.xAt(p.d) + Math.cos(h) * p.off, z = Rr.zAt(p.d) + Math.sin(h) * p.off, y = Rr.eleAt(p.d) + .26;
    const yaw = -h + (p.dir > 0 ? 0 : Math.PI), sw = p.v > 0 ? Math.sin(t * p.v * 5.2 + p.ph) * .5 : 0, sc = p.sc;
    setM(P.torso, i, x, y, z, yaw, 0, 0, sc); setM(P.head, i, x, y, z, yaw, 0, 0, sc);
    const fx = Math.cos(h) * .11 * sc, fz = Math.sin(h) * .11 * sc;
    setM(P.legs, i * 2, x - fx, y + .84 * sc, z - fz, yaw, sw, 0, sc); setM(P.legs, i * 2 + 1, x + fx, y + .84 * sc, z + fz, yaw, -sw, 0, sc);
    const ax = Math.cos(h) * .24 * sc, az = Math.sin(h) * .24 * sc;
    setM(P.arms, i * 2, x - ax, y + 1.45 * sc, z - az, yaw, -sw * .8, .08, sc); setM(P.arms, i * 2 + 1, x + ax, y + 1.45 * sc, z + az, yaw, sw * .8, -.08, sc);
  });
  for (const m of [P.torso, P.head, P.legs, P.arms]) m.instanceMatrix.needsUpdate = true;
}
function lightState(L, t) { const c = (t + L.phase) % 26; return c < 14 ? 'g' : c < 17 ? 'y' : 'r'; }
function updatePlus(P, st, dt) {
  const { R, w } = P, d0 = st.dist, t = performance.now() / 1000;
  const me = _p.set(R.xAt(d0), R.eleAt(d0), R.zAt(d0)).clone();
  // Ampeln
  for (const L of P.lights) { const s = lightState(L, t); if (s !== L.state) { L.state = s; const on = { r: [1, 0, 0], y: [0, 1, 0], g: [0, 0, 1] }[s]; L.mats.forEach((m, i) => m.color.set(['#ff3b30', '#ffb020', '#30d158'][i]).multiplyScalar(on[i] ? 1.4 : .12)); } }
  // Fußgänger nur in der Nähe bewegen
  for (const T of P.towns) { T.R = R; const near = d0 > T.t.from - 400 && d0 < T.t.to + 400; if (near || !T.init) { T.init = true; stepPeds(T, dt, !near); } }
  // Gegenverkehr
  if (P.cars) {
    const total = R.total;
    for (const c of P.cars) {
      const rel = c.d == null ? -1e9 : (R.loop ? ((c.d - d0 + total * 1.5) % total) - total / 2 : c.d - d0);
      if (c.d != null && R.mixed && R.surfaceAt(c.d) !== 'asphalt') { c.d = null; c.g.visible = false; continue; }
      if (c.d == null && c.wait > 0) { c.wait -= dt; continue; } // Pause zwischen zwei Autos: weniger Gegenverkehr
      if (c.d != null && (rel < -70 || rel > 1300)) { c.d = null; c.g.visible = false; c.wait = c.kind === 'fire' ? 300 + Math.random() * 600 : c.kind === 'garbage' ? 180 + Math.random() * 400 : 15 + Math.random() * 45; continue; }
      if (c.d == null) { // neu vorne einsetzen
        const nd = d0 + 250 + Math.random() * 900; if (!R.loop && nd > total - 10) { c.g.visible = false; c.d = null; continue; }
        c.d = wrapD(R, nd); c.v = c.vmax; c.g.visible = true;
      }
      // rote Ampel vor dem Auto (in seiner Fahrtrichtung liegt die Kreuzung bei kleinerem d)
      let vT = R.townAt(c.d) ? Math.min(c.vmax, 13) : c.vmax;
      for (const L of P.lights) if (L.s < 0) { const gap = c.d - L.c; if (gap > 6 && gap < 45 && L.state !== 'g') vT = gap < 9 ? 0 : Math.min(vT, (gap - 9) * .9); }
      for (const o of P.cars) if (o !== c && o.d != null) { const gap = c.d - o.d; if (gap > 0 && gap < 14) vT = Math.min(vT, Math.max(0, (gap - 7) * 1.2)); }
      c.v += (vT - c.v) * Math.min(1, dt * (vT < c.v ? 2.5 : .8));
      c.d = wrapD(R, c.d - c.v * dt);
      const h = R.headAt(c.d), lat = -1.7; c.g.position.set(R.xAt(c.d) + Math.cos(h) * lat, R.eleAt(c.d) + .1, R.zAt(c.d) + Math.sin(h) * lat); c.g.rotation.y = -h + Math.PI; c.g.rotation.x = -Math.atan(R.gradeAt(c.d) / 100);
    }
  }
  // Radfahrer im Gegenverkehr: kommen von vorne, fahren vorbei, später kommt der Nächste
  if (P.bikes) for (const b of P.bikes) {
    const total = R.total, rel = b.d == null ? -1e9 : (R.loop ? ((b.d - d0 + total * 1.5) % total) - total / 2 : b.d - d0);
    if (b.d == null && b.wait > 0) { b.wait -= dt; continue; }
    if (b.d != null && (rel < -40 || rel > 900)) { b.d = null; b.rd.root.visible = false; b.wait = 20 + Math.random() * 70; continue; }
    if (b.d == null) { b.greet = null; const nd = d0 + 220 + Math.random() * 500; if (!R.loop && nd > total - 10) { b.wait = 30; continue; } b.d = wrapD(R, nd); b.v = 6 + Math.random() * 4; b.vmax = b.v; b.rd.root.visible = true; }
    const g = -R.gradeAt(b.d); // in ihrer Richtung: unsere Steigung ist ihr Gefälle
    b.v += (Math.max(3, Math.min(14, b.vmax - g * .45)) - b.v) * Math.min(1, dt * .6);
    b.d = wrapD(R, b.d - b.v * dt); b.crank += (g < -4 && b.v > 9 ? 0 : 84 / 60 * Math.PI * 2 * dt);
    w.place(b.rd.root, b.d, -(R.roadW || 3.3) * .42); b.rd.root.rotation.y += Math.PI; b.rd.root.rotation.x *= -1;
    // Ab und zu grüßen Entgegenkommende mit erhobener Hand (Radfahrergruß), kurz bevor sie vorbeifahren
    if (b.greet == null) b.greet = Math.random() < .45; const wt = b.greet && rel > 4 && rel < 32 ? 1 : 0; b.rd.wave = (b.rd.wave || 0) + (wt - (b.rd.wave || 0)) * Math.min(1, dt * 4);
    if (Math.abs(rel) < 160) b.rd.update(b.crank, b.v, dt, g);
  }
  // Windräder, Enten
  if (P.rotors) for (const r of P.rotors) r.m.rotation.z += r.v * dt;
  if (P.ducks) for (const k of P.ducks) { k.a += k.v * dt; k.m.position.set(k.c.x + Math.cos(k.a) * k.rr, k.c.y + Math.sin(t * 2 + k.rr) * .02, k.c.z + Math.sin(k.a) * k.rr); k.m.rotation.y = -k.a - (k.v > 0 ? 0 : Math.PI); }
  // Tiere in der Nähe: grasen, ein paar Schritte gehen, Hasen hoppeln; Rehe flüchten vor dem Rad
  const dirty = new Set();
  for (const a of P.animals) {
    const dx = a.p.x - me.x, dz = a.p.z - me.z, dist2 = dx * dx + dz * dz; if (dist2 > 220 * 220) continue;
    a.t -= dt;
    if ((a.kind === 'deer' || a.kind === 'gazelle' || a.kind === 'reindeer' || a.kind === 'ostrich') && dist2 < 28 * 28 && !a.flee) { a.flee = 3.5; a.yaw = Math.atan2(dx, dz); a.v = 7; }
    if (a.flee) { a.flee = Math.max(0, a.flee - dt); if (!a.flee) a.v = 0; }
    else if (a.t < 0) { a.t = 3 + Math.random() * 7; a.v = Math.random() < .35 ? (a.kind === 'rabbit' ? 1.6 : .45) : 0; if (a.v) a.yaw += (Math.random() - .5) * 1.6; }
    if (a.v) { const nx = a.p.x + Math.sin(a.yaw) * a.v * dt, nz = a.p.z + Math.cos(a.yaw) * a.v * dt, n = R.nearest(nx, nz); if (n && n.dist < (R.roadW || 3.3) + 4) { a.yaw += Math.PI; a.v = a.flee ? a.v : 0; } else { a.p.x = nx; a.p.z = nz; a.p.y = R.heightAt(nx, nz); } }
    const hop = (a.kind === 'rabbit' || a.flee) && a.v ? Math.abs(Math.sin(t * (a.flee ? 9 : 7) + a.i)) * (a.flee ? .45 : .18) : 0;
    setM(a.m, a.i, a.p.x, a.p.y + hop, a.p.z, a.yaw + Math.PI, a.kind === 'croc' ? pitchAt(R, a.p, a.yaw + Math.PI) : 0); dirty.add(a.m);
  }
  for (const m of dirty) m.instanceMatrix.needsUpdate = true;
  // Vögel: Schwärme kreisen über der Gegend vor dem Fahrer
  if (P.birds) {
    const B = P.birds, h = R.headAt(d0);
    B.flocks.forEach((f, fi) => {
      if (!f.c || f.c.distanceTo(me) > 700) { const ahead = 120 + Math.random() * 380, side = (Math.random() - .5) * 300; f.c = V3(me.x - Math.sin(h) * ahead + Math.cos(h) * side, 0, me.z + Math.cos(h) * ahead + Math.sin(h) * side); f.c.y = R.heightAt(f.c.x, f.c.z) + f.y; }
      f.a += f.v * dt;
      const cx = f.c.x + Math.cos(f.a) * f.rr, cz = f.c.z + Math.sin(f.a) * f.rr, yaw = -f.a + (f.v > 0 ? Math.PI : 0);
      f.birds.forEach((b, bi) => {
        const i = fi * f.birds.length + bi, x = cx + b.o.x, y = f.c.y + b.o.y + Math.sin(t * .7 + b.ph) * 1.2, z = cz + b.o.z, flap = Math.sin(t * b.sp + b.ph) * .7;
        setM(B.body, i, x, y, z, yaw); setM(B.wing, i * 2, x, y, z, yaw, 0, flap); setM(B.wing, i * 2 + 1, x, y, z, yaw + Math.PI, 0, flap);
      });
    });
    B.body.instanceMatrix.needsUpdate = B.wing.instanceMatrix.needsUpdate = true;
  }
  updateExtras(P, st, dt, t, me);
  // Nachts leuchten Fenster
  const night = w.env?.time === 'night' ? 1 : w.env?.time === 'evening' ? .55 : 0;
  if (P.wallMat && night !== P.night) { P.night = night; P.wallMat.emissiveIntensity = night * 1.1; if (P.glassMat) P.glassMat.emissiveIntensity = night; }
}
function wrapD(R, d) { return R.loop ? ((d % R.total) + R.total) % R.total : d; }

/* ================= Ultra-Extras: Fahrzeuge, Himmel, Licht ================= */
// Feuerwehr (rot, Leiter, Blaulicht) und Müllwagen (orange, Aufbau, Schüttung) für den Gegenverkehr
export function specialVehicle(kind, colored, merge, vc) {
  const B = (w, h, l, x, y, z, c) => colored(new THREE.BoxGeometry(w, h, l).translate(x, y, z), c), parts = [], g = new THREE.Group();
  const Cy = (r, l, x, y, z, c, rx = 0, rz = Math.PI / 2) => colored(new THREE.CylinderGeometry(r, r, l, 14).rotateZ(rz).rotateX(rx).translate(x, y, z), c);
  const GL = '#1c2a36', DK = '#25282d', CH = '#c9ced3', W = 2.5;
  const wheel = (x, z) => { parts.push(Cy(.52, .38, x, .52, z, '#121314'), Cy(.32, .4, x, .52, z, '#9aa0a6'), Cy(.1, .42, x, .52, z, '#5a5f65')); };
  // Fahrerhaus (beide): Frontscheibe, Seitenfenster, Grill, Stoßstange, Spiegel, Trittstufen, Kennzeichen
  const cab = (c, roofC) => {
    parts.push(B(W, 2.3, 2.5, 0, 1.65, -3.45, c), B(W - .1, .3, 2.4, 0, 2.95, -3.45, roofC));
    parts.push(B(W - .25, .95, .06, 0, 2.25, -4.72, GL), B(.06, .8, 1.3, -W / 2 - .01, 2.3, -3.6, GL), B(.06, .8, 1.3, W / 2 + .01, 2.3, -3.6, GL));
    parts.push(B(W - .6, .6, .05, 0, 1.2, -4.72, '#15171a')); for (let k = 0; k < 3; k++) parts.push(B(W - .7, .04, .06, 0, 1.0 + k * .2, -4.74, CH));
    parts.push(B(W + .06, .35, .3, 0, .7, -4.75, DK), B(.6, .14, .02, 0, .7, -4.91, '#f2f2ee'));
    for (const s of [-1, 1]) { parts.push(B(.06, .55, .22, s * (W / 2 + .32), 2.35, -4.2, DK), B(.32, .05, .05, s * (W / 2 + .16), 2.5, -4.2, DK)); parts.push(B(.4, .06, .35, s * (W / 2 - .05), .55, -3.0, CH), B(.4, .06, .35, s * (W / 2 - .05), .95, -3.0, CH)); parts.push(B(.03, .06, .2, s * (W / 2 + .02), 1.75, -2.9, CH)); }
  };
  if (kind === 'fire') {
    const R = '#c8102e';
    cab(R, '#f2f4f6');
    parts.push(B(W, 2.5, 6.2, 0, 1.8, .95, R)); // Aufbau
    // Geräteräume: Rollläden mit Rillen, weißer Zierstreifen, gelb-rote Warnmarkierung hinten
    for (const s of [-1, 1]) { for (const z of [-1.4, .2, 1.8, 3.2]) { parts.push(B(.04, 1.7, 1.4, s * (W / 2 + .01), 1.95, z, '#d8dcdf')); for (let k = 0; k < 8; k++) parts.push(B(.05, .025, 1.36, s * (W / 2 + .02), 1.2 + k * .2, z, '#aeb3b7')); }
      parts.push(B(.05, .16, 8.5, s * (W / 2 + .03), .9, -.4, '#f2f4f6'), B(.05, .1, 8.5, s * (W / 2 + .035), 1.06, -.4, '#e2b400')); }
    for (let k = 0; k < 6; k++) parts.push(B(.4, .4, .04, -1.0 + k * .4, 1.25, 4.07, k % 2 ? '#e2b400' : R));
    parts.push(B(W - .3, .9, .04, 0, 2.2, 4.07, '#d8dcdf'));
    parts.push(B(W + .06, .3, 8.9, 0, .55, -.35, DK)); // Rahmen
    // Drehleiter mit Sprossen auf Drehkranz, Korb vorne, Schläuche und Blaulichtbalken
    parts.push(Cy(.55, .3, 0, 3.15, 2.8, '#9aa0a6', 0, 0), B(.7, .35, 7.4, 0, 3.4, .1, CH), B(.06, .45, 7.4, -.36, 3.58, .1, CH), B(.06, .45, 7.4, .36, 3.58, .1, CH));
    for (let k = 0; k < 18; k++) parts.push(B(.68, .04, .05, 0, 3.72, -3.4 + k * .4, CH));
    parts.push(B(1.0, .5, .7, 0, 3.4, -3.85, '#e2e5e8'), B(1.0, .06, .7, 0, 3.67, -3.85, R));
    for (const x of [-.75, .75]) parts.push(Cy(.22, .55, x, 3.25, 3.9, '#e2b400', 0, Math.PI / 2));
    parts.push(B(1.6, .14, .3, 0, 3.18, -4.4, '#e8ecf2'));
    parts.push(B(.8, .3, .1, 0, 2.95, -4.72, '#f2f4f6')); // Schild „112“
  } else {
    const O = '#f28c1a';
    cab(O, O);
    // Müllaufbau mit Rippen, Hecklader mit Schüttung, Mülltonnen, Warnstreifen, Leiter und Haltegriffe
    parts.push(B(W, 2.9, 5.6, 0, 2.05, .85, O));
    for (const s of [-1, 1]) { for (let z = -1.6; z <= 3.4; z += .7) parts.push(B(.06, 2.7, .12, s * (W / 2 + .02), 2.05, z, '#d97a10')); parts.push(B(.05, .28, 5.6, s * (W / 2 + .05), 1.0, .85, '#f2f4f6')); for (let k = 0; k < 9; k++) parts.push(B(.06, .26, .28, s * (W / 2 + .06), 1.0, -1.6 + k * .6, k % 2 ? '#d8322f' : '#f2f4f6')); }
    parts.push(B(W - .05, 2.3, 1.3, 0, 1.75, 4.25, '#d97a10'), B(W - .4, 1.0, .1, 0, 1.4, 4.92, '#2a2d31'), B(W - .3, .1, .2, 0, 2.0, 4.95, CH));
    for (const s of [-1, 1]) { parts.push(B(.06, 1.2, .06, s * .9, 1.3, 5.0, CH), B(.5, .06, .35, s * .9, .5, 5.05, CH)); for (let k = 0; k < 6; k++) parts.push(B(.36, .36, .04, s * (.45 + k * .0) + (k - 2.5) * .02, .9, 4.93, k % 2 ? '#f2f4f6' : '#d8322f')); }
    for (const [x, c] of [[-.7, '#2e7d4f'], [.7, '#3a4048']]) { parts.push(B(.6, .95, .6, x, .95, 5.45, c), B(.64, .06, .64, x, 1.45, 5.45, c)); parts.push(Cy(.1, .05, x - .22, .5, 5.75, '#121314'), Cy(.1, .05, x + .22, .5, 5.75, '#121314')); }
    parts.push(B(W + .06, .3, 9.2, 0, .55, .2, DK));
  }
  for (const s of [-1, 1]) { parts.push(B(.36, .16, .05, s * (W / 2 - .3), .95, -4.74, '#f4f1e2'), B(.12, .1, .05, s * (W / 2 - .05), 1.05, -4.74, '#f39a1e'), B(.3, .2, .05, s * (W / 2 - .25), .8, kind === 'fire' ? 4.1 : 4.95, '#c8141e')); }
  for (const z of [-3.3, .9, 2.2]) for (const s of [-1, 1]) wheel(s * (W / 2 - .2), z);
  const m = new THREE.Mesh(merge(parts), vc); m.castShadow = true; g.add(m);
  const flash = [];
  const mk = c => new THREE.MeshBasicMaterial({ color: c });
  if (kind === 'fire') for (const x of [-.7, .7]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.45, .2, .3), mk(0x1e5bff)); l.position.set(x, 3.22, -4.4); g.add(l); flash.push(l); }
  else { const l = new THREE.Mesh(new THREE.BoxGeometry(.3, .2, .3), mk(0xffb020)); l.position.set(0, 3.25, -3.6); g.add(l); flash.push(l); }
  for (const x of [-.8, .8]) { const h = new THREE.Mesh(new THREE.BoxGeometry(.35, .18, .05), mk(0xfff4c8)); h.position.set(x * 1.05, .95, -4.78); g.add(h); }
  return { g, flash };
}
function vehicleGeo(kind, colored, merge) {
  const B = (w, h, l, x, y, z, c) => colored(new THREE.BoxGeometry(w, h, l).translate(x, y, z), c), parts = [];
  if (kind === 'police') { parts.push(B(1.8, .62, 4.4, 0, .66, 0, '#f2f4f6'), B(1.82, .3, 4.42, 0, .62, 0, '#1f5fbf'), B(1.6, .55, 2.2, 0, 1.25, .2, '#f2f4f6'), B(1.5, .48, 2.0, 0, 1.27, .2, '#1c2a36')); }
  else if (kind === 'ambulance') { parts.push(B(2.1, 2.2, 3.4, 0, 1.5, 1, '#f4f4f0'), B(2.1, 1.3, 1.8, 0, 1.0, -1.7, '#f4f4f0'), B(1.9, .6, 1.2, 0, 1.4, -1.9, '#9fd0f0'), B(2.12, .3, 5.2, 0, 1.2, 0, '#d8322f'), B(.2, .9, .9, -1.06, 1.9, 1, '#d8322f'), B(.9, .2, .9, -1.07, 1.9, 1, '#d8322f').rotateY(0)); }
  for (const z of kind === 'ambulance' ? [-1.6, 1.8] : [-1.38, 1.38]) for (const x of [-.86, .86]) parts.push(colored(new THREE.CylinderGeometry(.36, .36, .26, 14).rotateZ(Math.PI / 2).translate(x, .36, z), '#151618'));
  return merge(parts);
}
// Flugzeug (Verkehrsflugzeug mit Kondensstreifen oder kleine Propellermaschine) und Hubschrauber
function planeMesh(small) {
  const g = new THREE.Group(), white = new THREE.MeshLambertMaterial({ color: 0xf4f6f8 }), dark = new THREE.MeshLambertMaterial({ color: 0x2b3a55 }), s = small ? .35 : 1;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.9 * s, 1.6 * s, 38 * s, 14).rotateX(Math.PI / 2), white); g.add(body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.9 * s, 14, 10).scale(1, 1, 1.8), white); nose.position.z = -19 * s; g.add(nose);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(36 * s, .5 * s, 6 * s), white); wing.position.set(0, -.6 * s, -1 * s); g.add(wing);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(.5 * s, 7 * s, 4 * s), small ? white : dark); tail.position.set(0, 4 * s, 17 * s); g.add(tail);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(12 * s, .4 * s, 3 * s), white); stab.position.set(0, 1 * s, 17.5 * s); g.add(stab);
  if (!small) for (const x of [-7, 7]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 4.5, 12).rotateX(Math.PI / 2), dark); e.position.set(x, -1.9, -2.5); g.add(e); }
  else { const pr = new THREE.Mesh(new THREE.BoxGeometry(3.4, .25, .08), dark); pr.position.z = -20 * s; g.add(pr); g.userData.prop = pr; }
  const lights = []; for (const [x, c] of [[-18 * s, 0xff2a2a], [18 * s, 0x2aff5a]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(.35, 6, 4), new THREE.MeshBasicMaterial({ color: c })); l.position.set(x, -.4 * s, -1 * s); g.add(l); lights.push(l); }
  g.userData.lights = lights; return g;
}
function heliMesh() {
  const g = new THREE.Group(), red = new THREE.MeshLambertMaterial({ color: 0xd8322f }), wht = new THREE.MeshLambertMaterial({ color: 0xf4f4f0 }), dk = new THREE.MeshLambertMaterial({ color: 0x1b1e22 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 12).scale(1, .9, 1.6), red); g.add(body);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.3, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .9, 1.2).rotateX(-1.2), new THREE.MeshLambertMaterial({ color: 0x9fd0f0 })); glass.position.set(0, .2, -1.4); g.add(glass);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(.25, .45, 6, 8).rotateX(Math.PI / 2), wht); boom.position.set(0, .3, 4.2); g.add(boom);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(.15, 1.4, .8), red); fin.position.set(0, 1, 7); g.add(fin);
  for (const x of [-.9, .9]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(.12, .12, 3.6), dk); sk.position.set(x, -1.6, 0); g.add(sk); }
  const rotor = new THREE.Group(); rotor.position.y = 1.65; for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.3, .05, 11), dk); b.rotation.y = k * Math.PI / 2; rotor.add(b); } g.add(rotor);
  const tr = new THREE.Group(); tr.position.set(.25, 1, 7); for (let k = 0; k < 2; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.04, 1.6, .15), dk); b.rotation.x = k * Math.PI / 2; tr.add(b); } g.add(tr);
  g.userData = { rotor, tr }; return g;
}
// Gleitschirm: bunte Kappe (gebogenes Segel mit Zellen), Leinen, Pilot im Gurtzeug
function gliderMesh(c1, c2) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(6, 18, 4, -1.15, 2.3, 1.25, .25).rotateZ(Math.PI / 2).rotateX(Math.PI / 2); // flaches, gebogenes Band
  const cols = []; const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const a = Math.atan2(pos.getY(i), pos.getX(i)); const c = new THREE.Color((Math.floor(a * 6) & 1) ? c1 : c2); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const wing = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); wing.position.y = 5.2; g.add(wing);
  const lp = []; for (const x of [-4.6, -2.3, 0, 2.3, 4.6]) lp.push(new THREE.Vector3(x, 4.2 + (Math.abs(x) < 3 ? .9 : 0), 0), new THREE.Vector3(x * .08, .6, 0));
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lp), new THREE.LineBasicMaterial({ color: 0x555555, transparent: true, opacity: .55 })));
  const pilot = new THREE.Mesh(new THREE.CapsuleGeometry(.28, .8, 4, 8).rotateX(1.2), new THREE.MeshLambertMaterial({ color: 0x2b3a55 })); pilot.position.y = .2; g.add(pilot);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), new THREE.MeshLambertMaterial({ color: 0xf4f4f0 })); helm.position.set(0, .55, -.35); g.add(helm);
  return g;
}
function glowTex(inner, outer = 'rgba(0,0,0,0)') { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, inner); gr.addColorStop(1, outer); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

function buildExtras(P, w, R, X) {
  const { colored, merge, at, gy, free, inTown, EDGE, W, asphalt, r, modern } = X, sc = w.scene;
  P.sfx = []; // bewegte Geräuschquellen { k, o: Object3D }
  for (const c of P.cars || []) if (c.kind === 'fire') P.sfx.push({ k: 'siren', o: c.g });
  // Flugzeuge: zwei Verkehrsflugzeuge hoch oben, eine kleine Propellermaschine tief
  P.planes = (modern ? [0, 1, 2] : []).map(i => { const m = planeMesh(i === 2); m.visible = false; sc.add(m); const trail = i < 2 ? new THREE.Mesh(new THREE.CylinderGeometry(.6, 2.2, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .45, depthWrite: false, fog: false })) : null; if (trail) { trail.scale.z = 900; sc.add(trail); trail.visible = false; } return { m, trail, small: i === 2, t: -r() * 60, dur: 0 }; });
  // Hubschrauber: kreist gelegentlich über der Gegend, an Unfällen schwebt er
  if (modern) { P.heli = { m: heliMesh(), t: 240 + r() * 360 }; P.heli.m.visible = false; sc.add(P.heli.m); P.sfx.push({ k: 'heli', o: P.heli.m }); }
  for (const p of P.planes) P.sfx.push({ k: 'plane', o: p.m });
  // Gleitschirmflieger: nur in Bergstrecken, kreisen in der Thermik über den Hängen neben der Strecke (tagsüber, ohne Regen)
  P.gliders = [];
  if (X.mountain) { const pal = [['#e8322f', '#f2c230'], ['#2f8fe0', '#f4f4f4'], ['#4fd18b', '#1b4f8a'], ['#ff6a3d', '#7b4fd6'], ['#ff4fa3', '#f2c230'], ['#00c2c7', '#ff6a3d']];
    for (let i = 0; i < 5; i++) { const [a, b] = pal[(r() * pal.length) | 0], m = gliderMesh(a, b); m.visible = false; m.scale.setScalar(.9 + r() * .3); sc.add(m); P.gliders.push({ m, a: r() * 6.28, rr: 40 + r() * 70, v: (.12 + r() * .08) * (r() < .5 ? 1 : -1), t: r() * 20 }); } }
  // Unfälle: auf Asphalt ein bis zwei Unfallstellen am Fahrbahnrand mit Polizei, Rettungswagen, Warndreieck und Blaulicht
  P.flash = [];
  if (asphalt) {
    const cg = merge([colored(new THREE.BoxGeometry(1.8, .62, 4.3).translate(0, .66, 0), '#ffffff'), colored(new THREE.BoxGeometry(1.6, .5, 2.0).translate(0, 1.2, .35), '#ffffff'), colored(new THREE.BoxGeometry(1.5, .44, 1.9).translate(0, 1.22, .35), '#2a3440'), colored(new THREE.BoxGeometry(1.9, .5, .8).translate(0, .62, -2.0).rotateX(.25), '#8a8f96')]);
    const pol = vehicleGeo('police', colored, merge), amb = vehicleGeo('ambulance', colored, merge);
    const n = Math.max(1, Math.min(3, Math.floor(R.total / 9000)));
    for (let i = 0; i < n; i++) {
      let d = (i + .55) / n * R.total; for (let k = 0; k < 20 && (R.tunnelAt(d, 40) || (R.mixed && R.surfaceAt(d) !== 'asphalt')); k++) d = (d + 300) % R.total;
      const s = -1, h = R.headAt(d), place = (geo, off, dd, yaw, col) => { const p = at(d + dd, s * off, .1); const m = new THREE.Mesh(geo, col ? new THREE.MeshLambertMaterial({ vertexColors: true, color: col }) : w.vcMat); m.position.copy(p); m.rotation.y = -h + yaw; m.castShadow = true; sc.add(m); return m; };
      place(cg, W + 1.2, 0, .7, '#c8102e'); place(cg, W + 2.2, 4.5, -2.4, '#3fa7f5').rotation.z = .08;
      const pc = place(pol, W + 1.5, -14, Math.PI, null), ac = place(amb, EDGE + 3.5, 12, Math.PI + .2, null);
      for (const [o, c, dy, dz] of [[pc, 0x1e5bff, 1.6, .2], [pc, 0xff2a2a, 1.6, .9], [ac, 0x1e5bff, 2.75, -.2]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.5, .18, .3), new THREE.MeshBasicMaterial({ color: c })); l.position.set(0, dy, dz); o.add(l); P.flash.push(l); }
      const tri = new THREE.Mesh(new THREE.ConeGeometry(.45, .7, 3), new THREE.MeshBasicMaterial({ color: 0xff3b30 })); tri.position.copy(at(d - 35, s * (W - .3), .45)); sc.add(tri);
      for (let k = 0; k < 5; k++) { const cone = new THREE.Mesh(new THREE.ConeGeometry(.22, .7, 10), new THREE.MeshLambertMaterial({ color: 0xff7a1a })); cone.position.copy(at(d - 20 + k * 5, s * (W - .6 + k * .1), .45)); sc.add(cone); }
      (P.crash ||= []).push(d);
    }
  }
  // Laternenlicht in Ortschaften: helle Lichtkegel auf der Straße und Leuchten an den Köpfen, nur nachts sichtbar
  const pool = new THREE.MeshBasicMaterial({ map: glowTex('rgba(255,226,160,.85)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }), halo = new THREE.SpriteMaterial({ map: glowTex('rgba(255,236,190,1)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const nL = R.towns.reduce((a, t) => a + Math.floor((t.to - t.from) / 40), 0), pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pool, Math.max(1, nL)); pools.count = 0; pools.frustumCulled = false; pools.renderOrder = 2;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); P.halos = [];
  for (const t of R.towns) { const n = Math.floor((t.to - t.from) / 40); for (let k = 0; k < n; k++) { const d = t.from + 20 + k * 40, s = k % 2 ? 1 : -1, p = at(d, s * 3.2, .14); m4.compose(p, q, V3(11, 1, 11)); pools.setMatrixAt(pools.count++, m4); const hs = new THREE.Sprite(halo); hs.position.copy(at(d, s * 4.7, 4.85)); hs.scale.set(2.4, 2.4, 1); sc.add(hs); P.halos.push(hs); } }
  sc.add(pools); P.pool = pool; P.halo = halo;
  // Mond (nachts), manchmal als Blutmond; tagsüber selten eine Sonnenfinsternis (Easter Egg)
  const moonTex = glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), disk = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const g = x.createRadialGradient(128, 128, 60, 128, 128, 128); g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(.5, 'rgba(255,250,235,.25)'); g.addColorStop(1, 'rgba(255,250,235,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.fillStyle = '#e9e6dc'; x.beginPath(); x.arc(128, 128, 62, 0, 7); x.fill(); x.fillStyle = 'rgba(150,150,140,.35)'; for (const [a, b, rr] of [[110, 110, 14], [150, 135, 10], [125, 160, 8], [100, 145, 6]]) { x.beginPath(); x.arc(a, b, rr, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  P.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: disk, fog: false, depthWrite: false, transparent: true })); P.moon.scale.set(380, 380, 1); P.moon.renderOrder = -4; P.moon.visible = false; sc.add(P.moon);
  P.blood = r() < .18; if (P.blood) P.moon.material.color.set('#ff5a3a');
  P.eclipse = { at: (r() < .12 || /egg=eclipse/.test(location.search)) ? 60 + r() * 900 : null, k: 0, t: 0 };
  const corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,250,230,1)', 'rgba(255,240,200,0)'), fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, opacity: 0 }));
  const black = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#05060a'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); return new THREE.CanvasTexture(c); })(), fog: false, depthWrite: false, transparent: true, opacity: 0 }));
  corona.renderOrder = -3; black.renderOrder = -2; corona.scale.set(900, 900, 1); black.scale.set(300, 300, 1); sc.add(corona, black); P.ecl = { corona, black };
  if (/egg=blood/.test(location.search)) { P.blood = true; P.moon.material.color.set('#ff5a3a'); }
  // Detailreichere Berge in der Ferne: zwei Kämme mit Graten, Fels, Schnee und Licht
  if (!R.realTerrain && w.far) buildMountains(w, R);
}
function buildMountains(w, R) {
  const amp = R.theme.mountains || .3; if (amp < .2) return;
  const noise = (x, y) => { let s = 0, a = 1, f = 1; for (let o = 0; o < 7; o++) { s += a * (Math.sin(x * f * 1.7 + o * 1.3) * Math.cos(y * f * 1.3 + o * .7) + Math.sin((x + y) * f * .9 + o)); a *= .5; f *= 2.05; } return s / 2.4; };
  const ridged = (x, y) => { let s = 0, a = 1, f = 1; for (let o = 0; o < 6; o++) { s += a * (1 - Math.abs(Math.sin(x * f + o * 2.1) * Math.cos(y * f * 1.1 + o))); a *= .5; f *= 2.1; } return s / 1.9; };
  const horizon = new THREE.Color(R.theme.sky[1]), white = w.winterly || R.theme.particles === 'snow' || (R.minE + R.maxE) / 2 + amp * 130 > R.theme.snow, land = new THREE.Color(white ? '#eef3f7' : R.theme.grass[0]), rock = new THREE.Color('#6f7a86'), rock2 = new THREE.Color('#857563'), forest = new THREE.Color('#3f5a46'), snow = new THREE.Color('#f4f7fa'), tmp = new THREE.Color();
  const layer = (rad, hMul, haze, seed) => {
    const seg = 720, rows = 10, pos = [], col = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, cx = Math.cos(a), sz = Math.sin(a);
      const peak = Math.max(0, (noise(cx * 2.2 + seed, sz * 2.2 - seed) * .55 + ridged(cx * 3.1 + seed, sz * 3.1) * .75) - .35);
      const top = 160 + amp * hMul * (.25 + peak) * 820 + (.35 + amp * .5) * hMul * (150 * ridged(cx * 7 + seed, sz * 7) + 60 * noise(cx * 23, sz * 23 + seed) - 60); // auch zwischen den Gipfeln ein bewegter Kamm
      for (let j = 0; j <= rows; j++) {
        const f = j / rows, y = j ? -250 + (top + 250) * Math.pow(f, .9) : -550 - (R.maxE - R.minE) * .6 + (j > 0 && j < rows ? noise(cx * 30 + j, sz * 30 - j) * 18 * f : 0), rr = rad - f * 260 * (.6 + peak * .4);
        pos.push(cx * rr, y, sz * rr);
        const snowLine = 650 + noise(cx * 9, sz * 9) * 90;
        tmp.copy(y < 240 + noise(cx * 20, sz * 20) * 60 ? forest : (noise(cx * 12, sz * 12 + j) > 0 ? rock : rock2)); if (y > snowLine && amp > .5 && R.theme.snow < 9000) tmp.lerp(snow, Math.min(1, (y - snowLine) / 80));
        if (white && y >= 0 && y <= snowLine) tmp.lerp(snow, .45 + .3 * noise(cx * 16, sz * 16 + j)); if (y < 160) tmp.lerp(land, Math.min(1, (160 - y) / 160) * .85); // Fuß geht in das Land davor über
        tmp.lerp(horizon, haze); col.push(tmp.r, tmp.g, tmp.b);
        if (i < seg && j < rows) { const b = i * (rows + 1) + j; idx.push(b, b + rows + 1, b + 1, b + 1, b + rows + 1, b + rows + 2); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, hazy(new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }))); m.renderOrder = -5; return m;
  };
  w.far.visible = false;
  w.farUltra = new THREE.Group(); w.farUltra.add(layer(4300, 1.2, .38, 3.1), layer(3300, .75, .18, 7.7)); w.farUltra.children[1].renderOrder = -4.5; w.scene.add(w.farUltra);
}

function updateExtras(P, st, dt, t, me) {
  const { R, w } = P, env = w.env || {}, night = env.time === 'night', dusk = env.time === 'evening', clear = !['cloudy', 'rain', 'storm', 'snow'].includes(env.weather) && env.weather !== 'fog';
  if (w.farUltra) { const k = night ? .22 : 1; w.farK = w.farK == null ? k : w.farK + (k - w.farK) * Math.min(1, dt * .6); if (Math.abs((w.farKs ?? -1) - w.farK) > .002) { w.farKs = w.farK; for (const m of w.farUltra.children) m.material.color.setRGB(w.farK, w.farK + (1 - w.farK) * .03, w.farK + (1 - w.farK) * .1); } } // Berge nachts abdunkeln
  // Flugzeuge: fliegen über die Gegend, Kondensstreifen hinter den großen
  for (const p of P.planes) {
    p.t -= dt;
    if (p.t < 0 && !p.m.visible) { // neuen Überflug starten
      const a = Math.random() * Math.PI * 2, L = p.small ? 1800 : 9000, alt = p.small ? 160 + Math.random() * 120 : 2400 + Math.random() * 800, off = (Math.random() - .5) * (p.small ? 900 : 3000);
      p.from = V3(me.x + Math.cos(a) * L / 2 - Math.sin(a) * off, me.y + alt, me.z + Math.sin(a) * L / 2 + Math.cos(a) * off); p.to = V3(me.x - Math.cos(a) * L / 2 - Math.sin(a) * off, me.y + alt, me.z - Math.sin(a) * L / 2 + Math.cos(a) * off);
      p.dur = L / (p.small ? 55 : 230); p.k = 0; p.m.visible = true; p.m.lookAt(p.to); p.m.rotateY(Math.PI); if (p.trail) p.trail.visible = clear && !night;
    }
    if (p.m.visible) { p.k += dt / p.dur; p.m.position.lerpVectors(p.from, p.to, p.k); if (p.trail) { p.trail.position.copy(p.m.position); p.trail.quaternion.copy(p.m.quaternion); p.trail.scale.z = Math.min(900, p.k * 3000); }
      if (p.m.userData.prop) p.m.userData.prop.rotation.z += dt * 40; for (const l of p.m.userData.lights) l.visible = Math.sin(t * 6) > .6 || !night;
      if (p.k >= 1) { p.m.visible = false; if (p.trail) p.trail.visible = false; p.t = 40 + Math.random() * 120; } }
  }
  // Hubschrauber: Rundflug um eine Unfallstelle oder einen Punkt vor dem Fahrer
  if (P.heli) { const H = P.heli; H.t -= dt;
    if (H.t < 0 && !H.m.visible) { const near = (P.crash || []).find(d => Math.abs(d - st.dist) < 900); const d = near ?? st.dist + 300 + Math.random() * 500; H.c = V3(R.xAt(d), R.eleAt(d) + (near != null ? 45 : 90), R.zAt(d)); H.life = 45; H.a = 0; H.m.visible = true; }
    if (H.m.visible) { H.life -= dt; H.a += dt * .25; const rr = 70; H.m.position.set(H.c.x + Math.cos(H.a) * rr, H.c.y + Math.sin(t * .5) * 3, H.c.z + Math.sin(H.a) * rr); H.m.rotation.y = Math.PI - H.a; H.m.rotation.z = -.12; H.m.rotation.x = .08; // Nase in Flugrichtung, leicht in die Kurve gelegt H.m.userData.rotor.rotation.y += dt * 28; H.m.userData.tr.rotation.x += dt * 40;
      if (H.life < 0) { H.m.visible = false; H.t = 420 + Math.random() * 600; } } }
  // Gleitschirme: kreisen um Thermik-Punkte seitlich vor dem Fahrer, steigen langsam, ziehen mit der Fahrt mit
  if (P.gliders?.length) { const day = !night && env.time !== 'evening' && !['rain', 'storm', 'snow', 'fog'].includes(env.weather);
    for (const G of P.gliders) { G.m.visible = day; if (!day) continue;
      if (G.c == null || G.c < st.dist - 400 || G.c > st.dist + 2600) { // neuer Thermik-Punkt voraus, 150–450 m neben der Strecke
        G.c = st.dist + 200 + Math.random() * 1800; const side = (Math.random() < .5 ? -1 : 1) * (150 + Math.random() * 300), hh = R.headAt(G.c);
        G.x = R.xAt(G.c) + Math.cos(hh) * side; G.z = R.zAt(G.c) + Math.sin(hh) * side; G.y0 = Math.max(R.heightAt(G.x, G.z), R.eleAt(G.c)) + 90 + Math.random() * 160; G.up = 0; }
      G.a += G.v * dt; G.up = Math.min(120, G.up + dt * .6);
      G.m.position.set(G.x + Math.cos(G.a) * G.rr, G.y0 + G.up + Math.sin(t * .3 + G.rr) * 2, G.z + Math.sin(G.a) * G.rr);
      G.m.rotation.set(0, -G.a + (G.v > 0 ? 0 : Math.PI), (G.v > 0 ? -1 : 1) * .32); } } // Flugrichtung tangential, in die Kurve gelegt
  // Blaulicht und Warnleuchten blinken
  const on = (t * 3) % 1 < .5; for (const l of P.flash) l.visible = on; if (P.cars) for (const c of P.cars) if (c.flash) c.flash.forEach((l, i) => { l.visible = c.kind === 'fire' ? ((t * 4 + i * .5) % 1 < .5) : (t * 2) % 1 < .5; });
  // Laternen und Mond
  const lamp = night ? 1 : dusk ? .5 : 0; if (P.lampK !== lamp) { P.lampK = lamp; P.pool.opacity = lamp * .55; P.halo.opacity = lamp; for (const h of P.halos) h.visible = lamp > 0; }
  const cam = w.camera.position;
  P.moon.visible = night && clear; if (P.moon.visible) { P.moon.position.set(cam.x - 3000, cam.y + 2600, cam.z - 2400); if (P.blood && !P.bloodSaid) { P.bloodSaid = true; w.onEgg?.('🌕 Blutmond! Der Mond steht heute tiefrot am Himmel.'); } }
  // Sonnenfinsternis: der Mond schiebt sich langsam vor die Sonne, es wird dämmrig, Sterne erscheinen, dann wird es wieder hell
  const E = P.eclipse; if (E.at != null && !night) { E.t += dt; const x = (E.t - E.at) / 120; const k = x < 0 || x > 1 ? 0 : Math.sin(x * Math.PI); E.k = k;
    if (k > 0 && !E.said) { E.said = true; w.onEgg?.('🌑 Sonnenfinsternis! Der Mond schiebt sich vor die Sonne …'); }
    const sd = w.sunDir, p = V3(cam.x + sd.x * 4000, cam.y + sd.y * 4000, cam.z + sd.z * 4000); P.ecl.corona.position.copy(p); P.ecl.black.position.copy(p).add(V3(-sd.z * 300 * (1 - Math.min(1, k * 1.15)), 0, sd.x * 300 * (1 - Math.min(1, k * 1.15))));
    P.ecl.corona.material.opacity = Math.max(0, k * 1.6 - .6); P.ecl.black.material.opacity = Math.min(1, k * 3);
    w.eclipseK = k; if (k > 0 || E.wasOn) { E.wasOn = k > 0; w.stars.material.opacity = k * .8; } }
}
