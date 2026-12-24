// Stimmung und Reaktion der Welt (alles billig zu rendern):
// • Fernkulisse in Schichten: gestaffelte Silhouetten (Berge, Hügel, Skyline, Vulkane, Dünen) für Tiefe
// • Fan-Kreide auf dem Asphalt an Anstiegen, auch mit deinem Namen und denen deiner Freunde
// • Die Welt reagiert auf deine Leistung: ab FTP Feuerwerk, auf grünen Strecken blühen hinter dir Blumen auf,
//   im Weltall ziehst du eine Leuchtspur
// • Licht im Musiktakt auf der Weltall- und der Wolkenstrecke
import * as THREE from 'three';
import { hazy } from './worldground.js';

const STYLE = {
  lava: 'volcano', dino: 'volcano', tropical: 'volcano', pirate: 'volcano', jungle: 'hills',
  desert: 'dunes', egypt: 'dunes', savanna: 'dunes', coast: 'skyline', wonders: 'skyline',
  meadow: 'hills', farm: 'hills', tuscany: 'hills', lavender: 'hills', sakura: 'hills', forest: 'hills', autumn: 'hills', medieval: 'hills', rome: 'hills', candy: 'hills', mushroom: 'hills',
  clouds: 'puffs', deepsea: null, spin: null, toykitchen: null, toyroom: null, toygarden: 'hills',
};
const GREEN = ['meadow', 'farm', 'tuscany', 'lavender', 'sakura', 'forest', 'autumn', 'medieval', 'jungle', 'lake', 'alpine', 'candy', 'mushroom', 'auto', 'plains'];
const BEAT = ['space', 'clouds', 'moon'];

function hash(n) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }
function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; }
function heightFn(style, seed) {
  const N = (a, k) => noise1(a * k + seed * 31.7);
  switch (style) {
    case 'volcano': return a => { let h = 60 + 70 * N(a, 6); for (let k = 0; k < 3; k++) { const c = hash(seed + k) * Math.PI * 2, w = .09 + hash(seed + k + 9) * .05, dA = Math.abs(((a - c + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (dA < w) h = Math.max(h, 520 * (1 - dA / w) + (dA < w * .15 ? -40 : 0)); } return h; };
    case 'dunes': return a => 40 + 90 * Math.pow(Math.abs(Math.sin(a * 9 + seed)), 1.6) * (.6 + .4 * N(a, 3));
    case 'skyline': return a => { const cell = Math.floor(a * 90 + seed), b = hash(cell); return b < .35 ? 40 + 30 * hash(cell + 3) : 90 + 260 * b * b; };
    case 'puffs': return a => 60 + 120 * Math.pow(Math.abs(Math.sin(a * 14 + seed)), .5) * N(a, 4);
    case 'hills': return a => 70 + 170 * (N(a, 5) * .7 + N(a, 13) * .3);
    default: return a => 120 + 520 * Math.pow(N(a, 7) * .65 + N(a, 23) * .25 + N(a, 61) * .1, 1.6); // Berge, schroff
  }
}

export function buildVibe(world, opt = {}) {
  const R = world.route, th = R.theme, key = R.themeKey, scene = world.scene, prof = world.profile || {};
  const calm = prof.reduceMotion === true || (prof.reduceMotion !== false && matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const V = { t: 0, fw: [], fwNext: 0, overT: 0 };

  // ---- Fernkulisse in Schichten (als Kinder der bestehenden Bergkulisse, wandern so mit der Kamera mit)
  const style = key in STYLE ? STYLE[key] : 'mountain';
  if (style && world.far && !th.indoor && !th.underwater && !R.realTerrain) {
    const hor = new THREE.Color(th.sky[1]), base = new THREE.Color({ dunes: '#c8a46a', puffs: '#ffffff', hills: '#5d7f6a', skyline: '#5a6478', volcano: '#4a3328' }[style] || '#5f6f86');
    for (const [rad, mix, seed, ro, sc] of [[5200, .62, 3, -7, 1.15], [3300, .3, 11, -4, .55]]) {
      const f = heightFn(style, seed), seg = 360, pos = [], colr = [], idx = [], top = base.clone().lerp(hor, mix), bot = base.clone().lerp(hor, Math.min(1, mix + .25));
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * Math.PI * 2, h = f(a) * sc * (style === 'mountain' ? (th.mountains ?? .5) + .3 : 1);
        pos.push(Math.cos(a) * rad, -550 - (R.maxE - R.minE) * .6, Math.sin(a) * rad, Math.cos(a) * rad, h, Math.sin(a) * rad);
        colr.push(bot.r, bot.g, bot.b, top.r, top.g, top.b);
        if (i < seg) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); g.setIndex(idx);
      const m = new THREE.Mesh(g, hazy(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthWrite: false }))); m.renderOrder = ro; m.frustumCulled = false; m.material.color = world.far.material.color; world.far.add(m);
    }
  }

  // ---- Fan-Kreide
  V.addChalk = (names = []) => {
    if (V.chalk || th.indoor || th.underwater) return;
    const own = (prof.name && prof.name !== 'Fahrer') ? prof.name : null;
    const TX = ['ALLEZ!', 'GO GO GO', 'HOP HOP HOP', 'DU SCHAFFST DAS', 'KEINE GNADE', 'NUR NOCH KURZ', 'TRITT!', '♥ ♥ ♥', ...(own ? [`GO ${own.toUpperCase()}!`, `${own.toUpperCase()} 4EVER`] : []), ...names.slice(0, 6).map(n => `ALLEZ ${String(n).toUpperCase()}`)];
    const zones = (R.climbs || []).length ? R.climbs.map(c => [Math.max(c.from, c.to - 600), c.to]) : [[R.total * .38, R.total * .45], [R.total * .78, R.total * .84]];
    const grp = new THREE.Group(), cols = ['#ffffff', '#fff27a', '#ff9ad5', '#9ae8ff'], mats = new Map(); let k = 0;
    const matFor = (txt, c) => { const id = txt + c; if (mats.has(id)) return mats.get(id);
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d');
      x.font = '900 86px "Barlow Condensed", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = c; x.globalAlpha = .95; x.lineWidth = 6; x.strokeStyle = c; x.strokeText(txt, 256, 68, 490); x.fillText(txt, 256, 68, 490);
      x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { x.globalAlpha = Math.random() * .45; x.fillRect(Math.random() * 512, Math.random() * 128, 2, 2); } // Kreide-Körnung
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mats.set(id, m); return m; };
    const geo = new THREE.PlaneGeometry(Math.min(6, (R.roadW || 3.3) * 1.7), 3.6);
    for (const [a, b] of zones) for (let d = a; d < b; d += 38 + (k % 3) * 9) {
      const txt = TX[k % TX.length], m = new THREE.Mesh(geo, matFor(txt, cols[k % cols.length])); k++;
      const h = R.headAt(d), lat = (k % 2 ? .35 : -.35) * (R.roadW || 3.3) * .3;
      m.position.set(R.xAt(d) + Math.cos(h) * lat, R.eleAt(d) + .135, R.zAt(d) + Math.sin(h) * lat);
      m.rotation.order = 'YXZ'; m.rotation.y = -h; m.rotation.x = -Math.PI / 2 + Math.atan((R.gradeAt?.(d) || 0) / 100); m.rotation.z = (Math.random() - .5) * .12;
      m.renderOrder = 2; grp.add(m);
    }
    scene.add(grp); V.chalk = grp;
  };

  // ---- Feuerwerk ab FTP
  const fwMake = () => { const n = 110, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), v = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.PointsMaterial({ size: 1.1, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.visible = false; scene.add(pts); return { pts, p, v, t: 9 }; };
  const COLS = [0xff4fa0, 0x4fd6ff, 0xffe14f, 0x7dff6a, 0xff8a3d, 0xb07bff];
  function burst(st) { let f = V.fw.find(x => x.t > 2.2); if (!f) { if (V.fw.length >= 3) return; f = fwMake(); V.fw.push(f); }
    const d = (st.dist + 70 + Math.random() * 60) % R.total, h = R.headAt(d), lat = (Math.random() - .5) * 60, cx = R.xAt(d) + Math.cos(h) * lat, cz = R.zAt(d) + Math.sin(h) * lat, cy = R.eleAt(d) + 30 + Math.random() * 20;
    for (let i = 0; i < f.p.length / 3; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), s = 9 + Math.random() * 5; f.p.set([cx, cy, cz], i * 3); f.v.set([r * Math.cos(a) * s, u * s, r * Math.sin(a) * s], i * 3); }
    f.pts.material.color.setHex(COLS[Math.floor(Math.random() * COLS.length)]); f.t = 0; f.pts.visible = true; world.onVibe?.('firework'); }

  // ---- Blumen hinter dir (Instanzen, Ringpuffer)
  let flowers = null;
  if (GREEN.includes(key) && !th.dry) {
    const geo = new THREE.IcosahedronGeometry(.16, 0); geo.translate(0, .16, 0);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), 260); im.count = 0; im.frustumCulled = false; scene.add(im);
    const c = new THREE.Color(); for (let i = 0; i < 260; i++) im.setColorAt(i, c.set(['#ff5fa2', '#ffd23f', '#ffffff', '#b07bff', '#ff7a3d', '#5fd0ff'][i % 6]));
    flowers = { im, i: 0, born: new Float32Array(260), pos: [], acc: 0 };
  }
  // ---- Leuchtspur im Weltall: flaches Band mit weichem Rand. Punkte liegen in festem Abstand, der Anfang hängt in jedem Bild am Hinterrad.
  let trail = null;
  if (key === 'space' || key === 'moon') {
    const n = 64, g = new THREE.BufferGeometry(), p = new Float32Array(n * 9), c = new Float32Array(n * 9), idx = [];
    for (let i = 0; i < n - 1; i++) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ color: 0x5fe8ff, vertexColors: true, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh); trail = { mesh, p, c, n, pts: [], w: .3 };
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3();

  V.update = (st, dt) => {
    V.t += dt; const t = V.t, rp = world.rider.root.position, ftp = st.ftp || 0, pw = st.power || 0, over = ftp && pw >= ftp;
    V.overT = over ? V.overT + dt : 0;
    // Zuschauer: je mehr Watt, desto lauter und wilder (an den Anstiegszielen und in Orten)
    { const want = ftp ? Math.max(0, Math.min(1, (pw / ftp - .75) / .45)) : 0; world.cheerK = (world.cheerK || 0) + (want - (world.cheerK || 0)) * Math.min(1, dt * 2);
      const dm = R.loop ? ((st.dist % R.total) + R.total) % R.total : st.dist, fans = (R.climbs || []).some(c => dm > c.to - 300 && dm < c.to + 20) || !!R.townAt?.(dm);
      V.cheerT = (V.cheerT ?? 2) - dt; if (fans && V.cheerT <= 0 && !th.indoor) { V.cheerT = 5.5 - world.cheerK * 2.5 + Math.random() * 2; if (world.cheerK > .15 || Math.random() < .35) world.onSet?.('cheer', world.cheerK); } }
    // Takt-Licht
    if (BEAT.includes(key)) world.beatK = st.bpm > 40 ? Math.pow(1 - ((t * st.bpm / 60) % 1), 3) : 0;
    // Feuerwerk
    if (!calm && prof.fx !== false && V.overT > 4 && t > V.fwNext) { V.fwNext = t + 3.5 + Math.random() * 3; burst(st); }
    for (const f of V.fw) { if (f.t > 2.2) { f.pts.visible = false; continue; } f.t += dt; const k = Math.max(0, 1 - f.t / 2.2); f.pts.material.opacity = k; f.pts.material.size = 1.1 * (.6 + k * .6);
      for (let i = 0; i < f.p.length; i += 3) { f.v[i + 1] -= 6 * dt; f.p[i] += f.v[i] * dt; f.p[i + 1] += f.v[i + 1] * dt; f.p[i + 2] += f.v[i + 2] * dt; f.v[i] *= .985; f.v[i + 2] *= .985; }
      f.pts.geometry.attributes.position.needsUpdate = true; }
    // Blumen
    if (flowers) { const F = flowers;
      if (over && (st.v || 0) > 2) { F.acc += dt; while (F.acc > .12) { F.acc -= .12; const d = st.dist - 2, h = R.headAt(d), s = Math.random() < .5 ? -1 : 1, lat = s * ((R.roadW || 3.3) / 2 + .4 + Math.random() * 2.2);
          const x = R.xAt(d) + Math.cos(h) * lat, z = R.zAt(d) + Math.sin(h) * lat; F.pos[F.i] = [x, R.heightAt ? R.heightAt(x, z) : R.eleAt(d), z]; F.born[F.i] = t; F.i = (F.i + 1) % 260; F.im.count = Math.max(F.im.count, Math.min(260, F.i || 260)); } }
      for (let i = 0; i < F.im.count; i++) { const P = F.pos[i]; if (!P) continue; const age = t - F.born[i], s = Math.min(1, age / .6) * (age > 60 ? Math.max(0, 1 - (age - 60) / 5) : 1); m4.compose(pv.set(P[0], P[1], P[2]), q, sv.setScalar(s * (1 + .3 * Math.sin(i)))); F.im.setMatrixAt(i, m4); }
      F.im.instanceMatrix.needsUpdate = true; }
    // Leuchtspur
    if (trail) { const T = trail, STEP = .6, h = world.rider.root.rotation.y, H = [rp.x + Math.sin(h) * .8, rp.y + .16, rp.z + Math.cos(h) * .8], A = T.pts;
      const far = A.length ? Math.hypot(H[0] - A[0][0], H[2] - A[0][2]) : 0; if (far > 15) A.length = 0; // gebeamt, neue Runde
      if (!A.length) A.push(H); else for (let g = far; g >= STEP; g -= STEP) { const P = A[0], f = STEP / g; A.unshift([P[0] + (H[0] - P[0]) * f, P[1] + (H[1] - P[1]) * f, P[2] + (H[2] - P[2]) * f]); }
      if (A.length > T.n - 1) A.length = T.n - 1;
      T.w += (.09 + Math.min(1, ftp ? pw / ftp : 0) * .11 - T.w) * Math.min(1, dt * 2); const part = Math.hypot(H[0] - A[0][0], H[2] - A[0][2]) / STEP;
      let nx = Math.cos(h), nz = -Math.sin(h);
      for (let i = 0; i < T.n; i++) { const P = i ? A[Math.min(i - 1, A.length - 1)] : H, Q = i ? A[Math.min(i, A.length - 1)] : A[0], dx = P[0] - Q[0], dz = P[2] - Q[2], l = Math.hypot(dx, dz); if (l > .05) { nx = -dz / l; nz = dx / l; if (nx * Math.cos(h) - nz * Math.sin(h) < 0) { nx = -nx; nz = -nz; } }
        const k = i ? Math.max(0, 1 - (i - 1 + part) / (T.n - 2)) : 1, s = i ? (i - 1 + part) * STEP : 0, w = T.w * (.35 + .65 * k) * (.12 + .88 * Math.min(1, s / 2.5)), o = i * 9, b = k * k * (.35 + .65 * Math.min(1, s / 1.5)); T.p.set([P[0] - nx * w, P[1], P[2] - nz * w, P[0], P[1], P[2], P[0] + nx * w, P[1], P[2] + nz * w], o); T.c[o + 3] = T.c[o + 4] = T.c[o + 5] = b; }
      T.mesh.geometry.attributes.position.needsUpdate = T.mesh.geometry.attributes.color.needsUpdate = true; T.mesh.material.opacity = .75 * Math.min(1, (st.v || 0) / 6); T.mesh.visible = (st.v || 0) > .2; }
  };
  V.dispose = () => { for (const f of V.fw) scene.remove(f.pts); if (V.chalk) scene.remove(V.chalk); if (flowers) scene.remove(flowers.im); if (trail) scene.remove(trail.mesh); };
  return V;
}
