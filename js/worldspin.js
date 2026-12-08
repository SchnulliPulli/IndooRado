// Spinning-Klasse XXL: eine endlose, völlig überzeichnete Fitnesshalle. Die ganze Klasse fährt mit dir mit
// (auf rollenden Spinningrädern), vorne brüllt der Trainer auf seinem fahrenden Podest, Neonbögen blinken im Musiktakt,
// Discokugeln drehen sich, Spiegelwände, Ventilatoren, Motivationsbanner und Konfettikanonen.
import * as THREE from 'three';
import { tr } from './i18n.js';

export const SPIN_SHOUTS = [
  '🎤 UND HOCH AUS DEM SATTEL! … nein, doch nicht, wieder runter!',
  '🎤 Ich will SCHWEISS sehen! Literweise!',
  '🎤 Noch 30 Sekunden! … das war gelogen, noch 3 Minuten!',
  '🎤 Stellt euch vor: Mont Ventoux. Rückwärts. Im Sturm.',
  '🎤 Wer lächelt, hat noch Reserven!',
  '🎤 Die Musik ist zu langsam? Dann tretet SCHNELLER als die Musik!',
  '🎤 Atmen nicht vergessen! … Okay, optional.',
  '🎤 Woooo! Ich hab Gänsehaut! Oder Zugluft. Egal!',
  '🎤 Alle Hände hoch! … LENKER WIEDER FESTHALTEN!',
  '🎤 Euer Schweiß ist Gold wert. Bitte trotzdem nicht auf den Boden.',
  '🎤 Das Licht wird rot – das heißt: NOCH MEHR!',
  '🎤 Ich zähle bis drei: 1 … 2 … 2½ … 2¾ …',
  '🎤 Kalorien sind nur Angst, die den Körper verlässt!',
  '🎤 Ich sehe dich da hinten! Ja, DICH!',
  '🎤 Widerstand eine Umdrehung rauf. Noch eine. Noch eine. Ich mach das schon für dich.',
  '🎤 Konfettiii! Weil ihr es verdient habt! Oder weil ich es lustig finde!',
];
export const SPIN_BANNERS = ['NO PAIN NO GAIN', 'OKAY, EIN BISSCHEN PAIN', 'HIER WIRD NICHT GEWEINT', 'NUR GESCHWITZT', 'SMILE! DU BIST AUF KAMERA', 'BEAST MODE: AN', 'SATTEL IST FÜR SCHWÄCHLINGE', 'HANDTUCH-PFLICHT!', 'KEIN AUSGANG', 'NOCH EIN SONG!', 'WATT IST DAS?', 'SCHWEISS IST GLITZER'];

const lam = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };

// Ein Teilnehmer auf einem rollenden Spinningrad (lokal: −z = vorn); Oberkörper wippt im Tritt
function spinner(r, look) {
  const g = new THREE.Group(), frame = lam('#e8e8ee'), dark = lam('#222'), shirt = lam(look.shirt), skin = lam(look.skin);
  g.add(box(.18, .9, .18, frame, 0, .55, .1), box(.18, .18, 1.1, frame, 0, .12, 0), box(.5, .12, .2, frame, 0, 1.18, -.45), box(.12, .6, .12, frame, 0, .9, -.4));
  const fly = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .12, 14), lam('#d33')); fly.rotation.z = Math.PI / 2; fly.position.set(0, .45, -.45); g.add(fly);
  for (const z of [-.5, .5]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .1, 10), dark); w.rotation.z = Math.PI / 2; w.position.set(0, .12, z); g.add(w); } // kleine Rollen, damit es fährt
  const up = new THREE.Group(); up.position.set(0, 1.05, .1);
  const torso = box(.42, .62, .26, shirt, 0, .38, 0); torso.rotation.x = -.45; up.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.15, 10, 8), skin); head.position.set(0, .78, -.28); up.add(head);
  up.add(box(.34, .07, .3, lam(look.band), 0, .86, -.28)); // Stirnband
  if (look.towel) { const t = box(.06, .04, .55, lam('#fff'), .16, .95, -.3); t.rotation.z = -.4; up.add(t); g.userData.towel = t; }
  const lg = [-1, 1].map(s => { const l = box(.12, .55, .14, dark, s * .12, -.2, -.05); up.add(l); return l; });
  const arms = [-1, 1].map(s => { const a = box(.1, .5, .1, skin, s * .25, .45, -.25); a.rotation.x = -1.1; up.add(a); return a; });
  g.add(up); g.userData = { ...g.userData, up, lg, arms, fly, ph: r() * 6 };
  return g;
}

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

export function buildSpin(world, opt = {}) {
  const R = world.route, scene = world.scene, root = new THREE.Group(); scene.add(root);
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const HW = 21, HH = 13, step = 8, N = Math.ceil(R.total / step) + 1;
  // Wände (Spiegel) und Decke als Bänder entlang der Strecke
  const wallPos = [], ceilPos = [], stripePos = [];
  const P = (d, lat, y) => { const h = R.headAt(d); return [R.xAt(d) + Math.cos(h) * lat, R.eleAt(d) + y, R.zAt(d) + Math.sin(h) * lat]; };
  for (let i = 0; i < N; i++) {
    const d = Math.min(R.total, i * step);
    for (const s of [-1, 1]) wallPos.push(...P(d, s * HW, -2), ...P(d, s * HW, HH));
    ceilPos.push(...P(d, -HW, HH), ...P(d, HW, HH));
    for (const s of [-1, 1]) stripePos.push(...P(d, s * (HW - .05), 2.6), ...P(d, s * (HW - .05), 3.2));
  }
  const strip = (pos, pairs) => { const idx = []; for (let i = 0; i < N - 1; i++) for (let k = 0; k < pairs; k++) { const a = (i * pairs + k) * 2, b = ((i + 1) * pairs + k) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const wallMat = new THREE.MeshPhongMaterial({ color: 0x6d6790, specular: 0xffffff, shininess: 90, side: THREE.DoubleSide });
  const walls = new THREE.Mesh(strip(wallPos, 2), wallMat), ceil = new THREE.Mesh(strip(ceilPos, 1), new THREE.MeshLambertMaterial({ color: 0x1a1030, side: THREE.DoubleSide }));
  const neonMat = new THREE.MeshBasicMaterial({ color: 0xff3fd0, side: THREE.DoubleSide }), stripe = new THREE.Mesh(strip(stripePos, 2), neonMat);
  for (const m of [walls, ceil, stripe]) { m.frustumCulled = false; root.add(m); }
  // Neonbögen über die Fahrbahn (Instanzen, Farbe wechselt im Takt)
  const archGeo = new THREE.TorusGeometry(9, .22, 6, 28, Math.PI), nA = Math.floor(R.total / 30);
  const archMat = new THREE.MeshBasicMaterial({ color: 0xffffff }), arches = new THREE.InstancedMesh(archGeo, archMat, nA), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  const COLS = ['#ff3fd0', '#3fd6ff', '#ffe23f', '#7cff5a', '#ff7a2f', '#a45bff'].map(c => new THREE.Color(c));
  for (let i = 0; i < nA; i++) { const d = (i + .5) * 30, [x, y, z] = P(d, 0, 0); e.set(0, -R.headAt(d), 0); q.setFromEuler(e); m4.compose(v.set(x, y + .2, z), q, one); arches.setMatrixAt(i, m4); arches.setColorAt(i, COLS[i % COLS.length]); }
  root.add(arches);
  // Discokugeln
  const discoMat = new THREE.MeshPhongMaterial({ color: 0xdfe6ff, specular: 0xffffff, shininess: 120, flatShading: true }), balls = [];
  for (let d = 60; d < R.total; d += 140) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 1), discoMat); const [x, y, z] = P(d, 0, HH - 2.6); b.position.set(x, y, z); root.add(b); balls.push(b); }
  // Motivationsbanner an den Wänden
  const bannerGeo = new THREE.PlaneGeometry(16, 3.2);
  SPIN_BANNERS.forEach((txt, i) => {
    const t = canvasTex(1024, 205, (x, w, h) => { x.fillStyle = ['#ff2d95', '#14d2ff', '#ffd21f', '#8b5bff'][i % 4]; x.fillRect(0, 0, w, h); x.fillStyle = '#10061f'; x.font = '900 110px "Barlow Condensed", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(tr(txt) || txt, w / 2, h / 2 + 6, w - 40); });
    const mat = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
    for (let d = 120 + i * 260; d < R.total; d += SPIN_BANNERS.length * 260) { const s = (i % 2 ? 1 : -1), b = new THREE.Mesh(bannerGeo, mat), [x, y, z] = P(d, s * (HW - .3), 7.5); b.position.set(x, y, z); b.rotation.y = -R.headAt(d) + (s > 0 ? -Math.PI / 2 : Math.PI / 2); root.add(b); }
  });
  // Riesenventilatoren an der Decke
  const fans = [], bladeMat = lam('#cfd3da');
  for (let d = 95; d < R.total; d += 190) { const f = new THREE.Group(); for (let k = 0; k < 4; k++) { const b = box(5, .1, .8, bladeMat, 2.5, 0, 0); const h = new THREE.Group(); h.rotation.y = k * Math.PI / 2; h.add(b); f.add(h); } const [x, y, z] = P(d, (fans.length % 2 ? 1 : -1) * 10, HH - .6); f.position.set(x, y, z); root.add(f); fans.push(f); }
  // Stehende Spinningräder mit Teilnehmern in Reihen an den Seiten (statisch, aber wippend über eine geteilte Animation)
  const LOOKS = () => ({ shirt: ['#ff3fa4', '#3fd6ff', '#ffe23f', '#7cff5a', '#ff7a2f', '#a45bff', '#f2f2f2', '#222'][Math.floor(r() * 8)], skin: ['#f1c7a5', '#d9a27c', '#a86f4c', '#6b4429'][Math.floor(r() * 4)], band: ['#ff2d55', '#2dd4ff', '#ffe600', '#fff'][Math.floor(r() * 4)], towel: r() < .35 });
  // Die Klasse fährt mit: Teilnehmer in festen Plätzen um dich herum, der Trainer vorne auf dem Podest, mit Blick zu dir
  const cls = [], slots = [];
  for (const dz of [-14, -9, -4, 5, 10]) for (const lat of [-7.5, -4.5, 4.5, 7.5]) slots.push([dz, lat]);
  for (const [dz, lat] of slots) { const m = spinner(r, LOOKS()); root.add(m); cls.push({ m, dz: -dz, lat: lat + (r() - .5) * .6, ph: r() * 6, k: .85 + r() * .4 }); }
  const coach = spinner(r, { shirt: '#111', skin: '#e9b48f', band: '#ff2d95', towel: true }); coach.scale.setScalar(2.4);
  const stage = new THREE.Group(); stage.add(box(6, .8, 4.4, lam('#2b1d4a'), 0, .4, 0), box(6.1, .12, 4.5, new THREE.MeshBasicMaterial({ color: 0x3fd6ff }), 0, .82, 0)); coach.position.y = .85; stage.add(coach);
  const mic = box(.08, .08, .3, lam('#111'), .12, .84, -.38); coach.userData.up.add(mic);
  root.add(stage);
  // Konfetti (eine Punktwolke, nur bei Bedarf sichtbar)
  const nC = 320, cg = new THREE.BufferGeometry(), cp = new Float32Array(nC * 3), cc = new Float32Array(nC * 3), cv = new Float32Array(nC * 3);
  for (let i = 0; i < nC; i++) { const c = COLS[i % COLS.length]; cc.set([c.r, c.g, c.b], i * 3); }
  cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  const confetti = new THREE.Points(cg, new THREE.PointsMaterial({ size: .22, vertexColors: true })); confetti.visible = false; confetti.frustumCulled = false; root.add(confetti);
  let confT = -1, shoutAt = 8, shoutI = Math.floor(r() * SPIN_SHOUTS.length), t = 0;
  const lastCol = new THREE.Color();
  const wrap = d => ((d % R.total) + R.total) % R.total;

  function place(o, d, lat, back) { const h = R.headAt(d); o.position.set(R.xAt(d) + Math.cos(h) * lat, R.eleAt(d) + .05, R.zAt(d) + Math.sin(h) * lat); o.rotation.set(0, -h + (back ? Math.PI : 0), 0); }
  function anim(m, crank, k) { const u = m.userData; u.up.position.y = 1.05 + Math.abs(Math.sin(crank)) * .06 * k; u.up.rotation.z = Math.sin(crank) * .06 * k; u.lg[0].rotation.x = Math.sin(crank) * .7; u.lg[1].rotation.x = -Math.sin(crank) * .7; u.fly.rotation.x = crank * 2; if (u.towel) u.towel.rotation.y = crank * 1.5; }

  return {
    shouts: SPIN_SHOUTS,
    update(st, dt) {
      t += dt || 0; const d0 = st.dist, crank = st.crank || t * 9, bpm = +st.bpm > 40 && +st.bpm < 260 ? +st.bpm : 128, beat = Math.pow(1 - ((t * bpm / 60) % 1), 3); // 1 auf dem Schlag, fällt ab
      world.beatK = beat;
      for (const c of cls) { place(c.m, wrap(d0 + c.dz), c.lat, false); anim(c.m, crank * c.k + c.ph, 1); }
      place(stage, wrap(d0 + 16), -1.5, true); anim(coach, crank * 1.15, 1.6);
      const cu = coach.userData; cu.arms[0].rotation.x = -1.1 - Math.max(0, Math.sin(t * 2.3)) * 1.6; cu.arms[1].rotation.x = -1.1 - Math.max(0, Math.sin(t * 2.3 + 2)) * 1.6; // fuchtelt wild
      // Licht im Takt: Bögen wechseln die Farbe pro Takt, Neonstreifen pulsiert
      const bar = Math.floor(t * bpm / 60) || 0;
      if (bar !== this.lastBar) { this.lastBar = bar; for (let i = 0; i < nA; i++) arches.setColorAt(i, COLS[(((i + bar) % COLS.length) + COLS.length) % COLS.length]); arches.instanceColor.needsUpdate = true; lastCol.copy(COLS[((bar % COLS.length) + COLS.length) % COLS.length]); }
      neonMat.color.copy(lastCol).multiplyScalar(.55 + beat * .9); archMat.color.setScalar(.6 + beat * .8);
      for (const b of balls) b.rotation.y += dt * .8;
      for (const f of fans) f.rotation.y += dt * 4;
      // Trainer brüllt regelmäßig etwas Überzeichnetes
      if (t > shoutAt && (st.v || 0) > .5) { shoutAt = t + 22 + r() * 14; const s = SPIN_SHOUTS[shoutI++ % SPIN_SHOUTS.length]; world.onSet?.('spin', s); if (/Konfetti/.test(s)) confT = 0; }
      if ((st.power || 0) > (st.ftp || 1e9) * 1.2 && confT < 0 && t > (this.nextConf || 0)) { this.nextConf = t + 40; confT = 0; }
      if (confT >= 0) { confT += dt; confetti.visible = true;
        if (confT < dt * 1.5) { const [x, y, z] = P(wrap(d0 + 8), 0, 1); for (let i = 0; i < nC; i++) { cp.set([x + (r() - .5) * 2, y, z + (r() - .5) * 2], i * 3); cv.set([(r() - .5) * 14, 9 + r() * 9, (r() - .5) * 14], i * 3); } }
        for (let i = 0; i < nC; i++) { cv[i * 3 + 1] -= 9.8 * dt * .6; cp[i * 3] += cv[i * 3] * dt; cp[i * 3 + 1] += cv[i * 3 + 1] * dt; cp[i * 3 + 2] += cv[i * 3 + 2] * dt; cv[i * 3] *= .98; cv[i * 3 + 2] *= .98; }
        cg.attributes.position.needsUpdate = true; if (confT > 5) { confT = -1; confetti.visible = false; } }
    },
    dispose() { scene.remove(root); root.traverse(o => { o.geometry?.dispose?.(); }); },
  };
}
