// Zwei Themenstrecken:
// „wonders“: Weltwunder-Reise (Chinesische Mauer, Petra, Stonehenge, Chichén Itzá, Machu Picchu, Cristo Redentor,
//   Taj Mahal) und als Ehrenwunder die Osterinsel-Figuren – vereinfacht, aber in den typischen Formen und Farben.
//   Kolosseum und Pyramiden gibt es auf den eigenen Strecken „Altes Rom“ und „Ägypten“.
// „peaks“: Fahrt durch Täler mit Blick auf berühmte Berge (Matterhorn, Mount Everest, Kilimandscharo, Fuji, Eiger,
//   Mont Blanc, K2, Denali). Die Berge stehen weit weg (2–3 km) und werden ohne Nebel gezeichnet, mit Dunst-Farbe wie
//   echte ferne Gipfel. An der Straße steht je ein Aussichtspunkt mit Schild (Name und Höhe).
// Alles wird zusätzlich als Wahrzeichen mit Namen für die Karte gemeldet (R.mapMarks).
import * as THREE from 'three';
import { fbm } from './util.js';
import { buildTourLife } from './worldtours.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function buildWonders(w, R, H) {
  const th = R.theme, { colored, merge, labelTex } = H, vc = w.vcMat, scene = w.scene;
  const W = R.roadW || 3.3, EDGE = W + (W < 3 ? .6 : 1.7);
  const at = (d, off) => { const h = R.headAt(d), x = R.xAt(d) + Math.cos(h) * off, z = R.zAt(d) + Math.sin(h) * off; return V3(x, R.heightAt(x, z), z); };
  const B = (w_, h, d, x, y, z, c) => colored(new THREE.BoxGeometry(w_, h, d).translate(x, y, z), c);
  const Cy = (rt, rb, h, x, y, z, c, seg = 12) => colored(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), c);
  const Sp = (rad, x, y, z, c, sx = 1, sy = 1, sz = 1) => colored(new THREE.SphereGeometry(rad, 16, 12).scale(sx, sy, sz).translate(x, y, z), c);
  const Cone = (rad, h, x, y, z, c, seg = 12) => colored(new THREE.ConeGeometry(rad, h, seg).translate(x, y, z), c);
  const marks = (R.mapMarks ||= []);
  // Fels: verbeulte Kugel mit Rauschen (zerklüftet statt Kasten)
  const rock = (sx, sy, sz, x, y, z, c, seed) => { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const vx = p.getX(k), vy = p.getY(k), vz = p.getZ(k), n = 1 + .28 * fbm(vx * 2.2 + seed * 3, vy * 2.2 + vz * 1.7, 4, seed); p.setXYZ(k, vx * n, vy * n, vz * n); }
    g.computeVertexNormals(); return colored(g.scale(sx, sy, sz).translate(x, y, z), c); };
  const clear = (p, r) => (w.clearings ||= []).push({ x: p.x, z: p.z, r2: r * r }); // keine Bäume auf dem Bauplatz
  // Gruppe an der Strecke, +z zeigt zur Straße; steht auf dem tiefsten Punkt des Bauplatzes (Sockel reicht in den Boden)
  const place = (d, off, parts, foot = 20) => {
    const p = at(d, off), h = R.headAt(d), g = new THREE.Group();
    let low = p.y; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) low = Math.min(low, R.heightAt(p.x + a * foot, p.z + b * foot));
    g.position.set(p.x, low, p.z); g.rotation.y = -h + (off > 0 ? -Math.PI / 2 : Math.PI / 2);
    const m = new THREE.Mesh(merge(parts), vc); m.castShadow = m.receiveShadow = true; g.add(m); scene.add(g); clear(p, foot * 1.6); return g;
  };
  // Aussichtsschild an der Straße
  const spots = [], KEY = { 'Chinesische Mauer': 'wall', 'Petra': 'petra', 'Stonehenge': 'stones', 'Chichén Itzá': 'chichen', 'Machu Picchu': 'machu', 'Cristo Redentor': 'cristo', 'Taj Mahal': 'taj', 'Osterinsel': 'moai' };
  const signAt = (d, side, text, sub) => {
    spots.push({ key: KEY[text] || text, d, side });
    const p = at(d, side * (EDGE + 2.5)), g = new THREE.Group(); g.position.copy(p); g.rotation.y = -R.headAt(d) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
    g.add(new THREE.Mesh(merge([B(.14, 2.6, .14, -1.5, 1.3, 0, '#5a4636'), B(.14, 2.6, .14, 1.5, 1.3, 0, '#5a4636'), B(3.6, .1, .6, 0, .45, -1.4, '#7a5a3a'), B(.1, .45, .1, -1.5, .22, -1.4, '#5a4636'), B(.1, .45, .1, 1.5, .22, -1.4, '#5a4636')]), vc));
    const s = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.1), new THREE.MeshLambertMaterial({ map: labelTex(text, { w: 640, h: 206, size: 64, bg: '#2f4a3a', fg: '#f4efe2' }), side: THREE.DoubleSide }));
    s.position.set(0, 2.25, .08); g.add(s);
    if (sub) { const s2 = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .55), new THREE.MeshLambertMaterial({ map: labelTex(sub, { w: 640, h: 104, size: 44, bg: '#f4efe2', fg: '#2f4a3a' }), side: THREE.DoubleSide })); s2.position.set(0, 1.45, .08); g.add(s2); }
    scene.add(g);
  };

  if (th.wonders) wonders(); else if (th.peaks) peaks();
  try { return buildTourLife(w, R, H, spots); } catch (e) { console.warn('Weltreise-Leben', e); return null; }

  /* ======================= Die sieben neuen Weltwunder ======================= */
  function wonders() {
    const L = R.total, stone = '#cfc6b2', sandst = '#c9805e', white = '#f1eee6', gold = '#d9b24a';
    // 1) Chinesische Mauer: zieht sich über die Hügel neben der Strecke, mit Wachtürmen
    { const d0 = L * .04, d1 = L * .12, side = -1, parts = [], pts = [];
      for (let d = d0; d <= d1; d += 25) { const off = side * (EDGE + 55 + 35 * Math.sin(d / 260)), p = at(d, off); pts.push(p); }
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], len = a.distanceTo(b), m = a.clone().add(b).multiplyScalar(.5), yaw = Math.atan2(b.x - a.x, b.z - a.z), pitch = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));
        const seg = merge([B(5.5, 9, len + .4, 0, 0, 0, '#b8ad96'), B(5.7, .5, len + .4, 0, 4.6, 0, '#9e9480'), ...[-1, 1].flatMap(s => [0, 1, 2, 3].map(k => B(.5, 1.2, 1.2, s * 2.6, 5.4, -len / 2 + (k + .5) * len / 4, '#a89e88')))]);
        seg.rotateX(-pitch); seg.rotateY(yaw); seg.translate(m.x, m.y + .5, m.z); parts.push(seg);
        if (i % 6 === 0) { const t = merge([B(9, 13, 9, 0, 6.5, 0, '#b3a88f'), B(9.6, .6, 9.6, 0, 13.2, 0, '#8f8570'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => B(1, 1.4, 1, x * 4.2, 14.2, z * 4.2, '#a59b84')), B(1.4, 2.4, .2, 0, 9, 4.55, '#3a3430')]); t.rotateY(yaw); t.translate(b.x, b.y - 2, b.z); parts.push(t); }
        if (i % 3 === 0) clear(m, 14);
      }
      const mm = new THREE.Mesh(merge(parts), vc); mm.castShadow = mm.receiveShadow = true; scene.add(mm);
      const mid = pts[pts.length >> 1]; marks.push({ x: mid.x, z: mid.z, k: 'big', icon: '🧱', name: 'Chinesische Mauer' }); signAt(L * .06, side, 'Chinesische Mauer', 'China · 21 196 km'); }
    // 2) Petra: Schatzhaus Al-Khazneh, in rosa Sandstein gemeißelt
    { const d = L * .2, side = 1, P = [];
      P.push(rock(62, 62, 24, 0, 22, -34, sandst, 1), rock(48, 66, 26, -50, 24, -40, '#b87050', 2), rock(46, 60, 26, 48, 20, -40, '#c47a58', 3), rock(60, 40, 30, 0, 66, -48, '#b96f4f', 4), rock(40, 45, 30, -90, 14, -44, '#b5684a', 5), rock(40, 42, 30, 86, 12, -44, '#c07352', 6)); // zerklüftete Felswand (Unterkante im Boden)
      P.push(B(30, 22, 4, 0, 11, 0, '#d89a74'), B(32, 2, 5, 0, 22.5, 0, '#c98a66')); // unteres Geschoss
      for (const x of [-12, -6, 6, 12]) P.push(Cy(.9, .9, 18, x, 10, 2.4, '#e0a882'), B(2.4, 1.4, 2.4, x, 19.6, 2.4, '#c98a66'));
      P.push(colored(new THREE.CylinderGeometry(.01, 17, 6, 3, 1).rotateY(Math.PI / 6).scale(1, 1, .25).translate(0, 26, 1), '#c98a66')); // Giebel
      P.push(B(5, 11, .6, 0, 5.5, 2.2, '#4a2e24')); // Eingang
      P.push(Cy(4.5, 4.5, 14, 0, 36, 0, '#d89a74'), Cone(5.2, 5, 0, 45.5, 0, '#c98a66'), Sp(1.2, 0, 49, 0, '#d0905e')); // Tholos mit Urne
      for (const x of [-11, 11]) P.push(B(7, 14, 4, x, 36, -.5, '#d89a74'), colored(new THREE.CylinderGeometry(.01, 4.5, 3, 3, 1).scale(1, 1, .3).translate(x, 44.5, 1), '#c98a66'));
      for (const x of [-3.6, 3.6]) P.push(Cy(.7, .7, 13, x, 36, 4.6, '#e0a882'));
      const g = place(d, side * (EDGE + 70), P, 30); g.scale.setScalar(.9);
      const p = at(d, side * (EDGE + 70)); marks.push({ x: p.x, z: p.z, k: 'big', icon: '🏛️', name: 'Petra' }); signAt(d - 60, side, 'Petra', 'Jordanien · Al-Khazneh'); }
    // 3) Steinkreis (Stonehenge): äußerer Ring aus Sarsen-Steinen mit Decksteinen, innen ein Hufeisen aus fünf hohen Trilithen
    { const d = L * .34, side = -1, P = [], sar = '#a9a395', sar2 = '#9a9486', blue = '#7d8590', N = 30, Rr = 16.5;
      for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, x = Math.cos(a) * Rr, z = Math.sin(a) * Rr, gone = (i * 7) % 11 === 3 || (i > 18 && i < 23);
        if (gone) { if (i % 2) P.push(B(2.1, 1.1, 4.1, x, .55, z, sar2)); continue; } // umgestürzt
        const st = B(2.1, 4.1, 1.1, 0, 2.05, 0, i % 3 ? sar : sar2); st.rotateY(-a + Math.PI / 2); st.translate(x, 0, z); P.push(st);
        if (i % 4 !== 1 && !((i + 1) * 7 % 11 === 3)) { const a2 = (i + .5) / N * Math.PI * 2, lt = B(3.6, .8, 1.1, 0, 4.5, 0, sar2); lt.rotateY(-a2 + Math.PI / 2); lt.translate(Math.cos(a2) * Rr, 0, Math.sin(a2) * Rr); P.push(lt); } }
      for (const [k, h] of [[-2, 6.2], [-1, 6.8], [0, 7.4], [1, 6.8], [2, 6.2]]) { const a = Math.PI / 2 + k * .62, rr = 9, x = Math.cos(a) * rr, z = Math.sin(a) * rr - 1, g = merge([B(1.9, h, 1.3, -1.2, h / 2, 0, sar), B(1.9, h, 1.3, 1.2, h / 2, 0, sar2), B(4.8, 1, 1.4, 0, h + .5, 0, sar2)]); g.rotateY(-a + Math.PI / 2); g.translate(x, 0, z); P.push(g); }
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, rr = 12.5; P.push(B(.8, 2 + (i % 3) * .3, .5, Math.cos(a) * rr, 1, Math.sin(a) * rr, blue)); } // Blausteine
      P.push(B(1, .4, 4.8, 0, .2, 4, '#8a8478')); // Altarstein
      P.push(colored(new THREE.TorusGeometry(26, 1, 6, 48).rotateX(Math.PI / 2).scale(1, 1, 1).translate(0, -.3, 0), '#6f8a4a')); // Graben und Wall
      { const hs = B(2.4, 4.8, 2, 0, 2.4, 34, sar); hs.rotateZ(.18); P.push(hs); } // Fersenstein
      const g = place(d, side * (EDGE + 70), P, 40); g.scale.setScalar(1.8); const p = at(d, side * (EDGE + 70));
      marks.push({ x: p.x, z: p.z, k: 'big', icon: '🪨', name: 'Stonehenge' }); signAt(d - 70, side, 'Stonehenge', 'England · um 2500 v. Chr.'); }
    // 4) Chichén Itzá: Pyramide des Kukulcán, neun Stufen, Treppe mit Schlangenköpfen, Tempel oben
    { const d = L * .47, side = 1, P = [], lime = '#cfc6a8';
      for (let k = 0; k < 9; k++) { const s = 55 - k * 4.2; P.push(B(s, 2.7, s, 0, 1.35 + k * 2.7, 0, k % 2 ? '#c3b996' : lime)); }
      for (const [x, z, ry] of [[0, 1, 0], [0, -1, Math.PI]]) { const st = B(9, 26, 2, 0, 0, 0, '#bdb38f'); st.rotateX(-.78); st.rotateY(ry); st.translate(0, 12, z * 21); P.push(st); P.push(B(2.4, 2, 3, -5.5, 1, z * 29, '#7a8a5a'), B(2.4, 2, 3, 5.5, 1, z * 29, '#7a8a5a')); }
      P.push(B(17, 7, 17, 0, 27.8, 0, '#c9bf9e'), B(18.5, 1.2, 18.5, 0, 31.8, 0, '#b3a985'), B(3.4, 4, .4, 0, 26.3, 8.6, '#3a332c'));
      const g = place(d, side * (EDGE + 65), P, 32); const p = at(d, side * (EDGE + 65));
      marks.push({ x: p.x, z: p.z, k: 'big', icon: '🔺', name: 'Chichén Itzá' }); signAt(d - 60, side, 'Chichén Itzá', 'Mexiko · El Castillo'); }
    // 5) Machu Picchu: Terrassen und Steinhäuser auf einem Bergsattel, dahinter der spitze Huayna Picchu
    { const d = L * .6, side = -1, P = [], green = '#5f8f45';
      P.push(colored(new THREE.ConeGeometry(70, 70, 24).translate(0, 35, -10), '#6f7d58')); // Bergsattel
      P.push(colored(new THREE.ConeGeometry(38, 120, 10).translate(0, 60, -95), '#4f6a3e'), colored(new THREE.ConeGeometry(20, 50, 10).translate(0, 95, -95), '#5a6650'));
      for (let k = 0; k < 7; k++) { const r = 66 - k * 7, y = 4 + k * 7; P.push(colored(new THREE.CylinderGeometry(r - 2, r, 3, 24, 1, false, -Math.PI * .35, Math.PI * .7).translate(0, y, -10), k % 2 ? green : '#6e9a4f'), colored(new THREE.CylinderGeometry(r, r, 3.4, 24, 1, true, -Math.PI * .35, Math.PI * .7).translate(0, y - .2, -10), '#8a8478')); }
      for (let i = 0; i < 14; i++) { const a = -1 + (i % 7) * .32, rr = 18 + (i >> 3) * 9, x = Math.sin(a) * rr, z = Math.cos(a) * rr - 10, y = 50 + (i >> 3) * 3; P.push(B(5, 3, 4, x, y + 1.5, z, '#9a9283'), colored(new THREE.CylinderGeometry(.01, 4, 2.6, 4, 1).rotateY(Math.PI / 4).translate(x, y + 4.3, z), '#a08a50')); }
      const g = place(d, side * (EDGE + 160), P, 45); const p = at(d, side * (EDGE + 160));
      marks.push({ x: p.x, z: p.z, k: 'big', icon: '⛰️', name: 'Machu Picchu' }); signAt(d - 80, side, 'Machu Picchu', 'Peru · Inka-Stadt'); }
    // 6) Cristo Redentor auf dem Corcovado
    { const d = L * .72, side = 1, P = [], wh = '#e9e6dd';
      P.push(colored(new THREE.ConeGeometry(110, 150, 20).translate(0, 75, -20), '#4f7a3e'), colored(new THREE.CylinderGeometry(14, 30, 30, 14).translate(0, 145, -20), '#7a7466'));
      const top = 160; P.push(B(8, 8, 8, 0, top + 4, -20, '#cfcabd'), Cy(2.4, 4.2, 20, 0, top + 18, -20, wh, 16), B(30, 3, 3, 0, top + 25, -20, wh), Sp(2, 0, top + 30, -20, wh), B(3.4, 6, 3, 0, top + 24, -20, wh));
      const g = place(d, side * (EDGE + 230), P, 60); const p = at(d, side * (EDGE + 230));
      marks.push({ x: p.x, z: p.z, k: 'big', icon: '✝️', name: 'Cristo Redentor' }); signAt(d - 90, side, 'Cristo Redentor', 'Rio de Janeiro · 38 m'); }
    // 7) Taj Mahal mit Wasserbecken und Minaretten
    { const d = L * .84, side = -1, P = [], wh = '#f4f1ea', sh = '#e4dfd2';
      P.push(B(100, 6, 100, 0, 3, -30, wh)); // Plattform
      P.push(B(56, 32, 56, 0, 22, -30, wh)); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.push(B(14, 32, 14, x * 24, 22, -30 + z * 24, sh));
      P.push(B(18, 24, 1, 0, 19, -1.6, '#d9d2c0'), colored(new THREE.CylinderGeometry(8, 8, 1, 3, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 31, -1.4), '#d9d2c0'), B(9, 15, .6, 0, 13.5, -.9, '#5a5248'));
      P.push(Cy(14, 14, 8, 0, 42, -30, wh, 24), Sp(17, 0, 54, -30, wh, 1, 1.25, 1), Cone(4, 10, 0, 76, -30, wh, 16), Cy(.4, .4, 8, 0, 80, -30, gold, 8));
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { P.push(Cy(4, 4, 5, x * 17, 40.5, -30 + z * 17, wh, 12), Sp(4.6, x * 17, 45, -30 + z * 17, wh, 1, 1.1, 1)); P.push(Cy(2.2, 2.8, 42, x * 46, 27, -30 + z * 46, wh, 12), Cy(3.4, 3.4, 1.2, x * 46, 34, -30 + z * 46, sh, 12), Cy(3.4, 3.4, 1.2, x * 46, 44, -30 + z * 46, sh, 12), Sp(3, x * 46, 50, -30 + z * 46, wh)); }
      P.push(B(10, .4, 64, 0, .2, 40, '#3f7fb0'), B(14, .3, 68, 0, .1, 40, '#e9e4d6'));
      for (let k = 0; k < 7; k++) for (const s of [-1, 1]) P.push(Cone(1.6, 9, s * 11, 4.5, 14 + k * 9, '#2f5a32', 8));
      const g = place(d, side * (EDGE + 95), P, 55); const p = at(d, side * (EDGE + 95));
      marks.push({ x: p.x, z: p.z, k: 'big', icon: '🕌', name: 'Taj Mahal' }); signAt(d - 70, side, 'Taj Mahal', 'Agra, Indien · 1648'); }
    // Ehrenwunder: Steinfiguren der Osterinsel (Moai) auf ihrer Plattform (Ahu), mit dem Rücken zum Meer
    { const d = L * .94, side = 1, P = [], tuff = '#6e6258', tuff2 = '#5f544b', red = '#9a4a32', n = 7;
      P.push(B(n * 5.2 + 4, 2.4, 6.5, 0, 1.2, 0, '#7d776c'), B(n * 5.2 + 6, .6, 8, 0, .3, 0, '#8a8478')); // Ahu
      for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 5.2, hh = 7.5 + ((i * 5) % 3) * .8, c = i % 2 ? tuff : tuff2;
        P.push(B(3.2, hh * .52, 2.2, x, 2.4 + hh * .26, 0, c)); // Rumpf
        P.push(B(3.4, hh * .42, 2.6, x, 2.4 + hh * .52 + hh * .21, -.1, c)); // Kopf
        P.push(B(3.6, .9, 2.9, x, 2.4 + hh * .52 + hh * .08, -.2, c)); // Kinn
        P.push(B(3.5, .7, 1.2, x, 2.4 + hh * .9, .9, tuff2)); // Brauenwulst
        P.push(B(.9, hh * .26, 1.1, x, 2.4 + hh * .72, 1.55, c)); // Nase
        P.push(B(.5, hh * .3, .6, x - 1.8, 2.4 + hh * .72, 0, c), B(.5, hh * .3, .6, x + 1.8, 2.4 + hh * .72, 0, c)); // Ohren
        P.push(B(2.6, .3, .3, x, 2.4 + hh * .3, 1.12, tuff2)); // Hände
        if (i % 3 === 1) P.push(Cy(1.4, 1.5, 1.4, x, 2.4 + hh * .94 + .7, -.2, red, 12)); // roter Haarknoten (Pukao)
      }
      for (let k = 0; k < 5; k++) P.push(B(1.6, 1.4, 4, 30 + k * 4, .7, 8 - k * 3, tuff2)); // umgestürzte Figur
      const g = place(d, side * (EDGE + 60), P, 34); g.scale.setScalar(1.35); const p = at(d, side * (EDGE + 60));
      marks.push({ x: p.x, z: p.z, k: 'big', icon: '🗿', name: 'Osterinsel' }); signAt(d - 110, side, 'Osterinsel', 'Rapa Nui · Ehrenwunder'); }
  }

  /* ======================= Berühmte Berge ======================= */
  function peaks() {
    const sky = new THREE.Color(th.sky[1]);
    // Höhenfeld je Berg: f(x, z) in Metern (Mitte = 0,0), Radius r. Farben: Wald unten, Fels, Schnee je nach Höhe und Steilheit
    const LIST = [
      { name: 'Matterhorn', h: 4478, icon: '🏔️', land: 'Schweiz', H: 1250, r: 1150, snow: .5, shape: 'horn', tilt: .22 },
      { name: 'Mount Everest', h: 8849, icon: '🏔️', land: 'Nepal · Tibet', H: 1500, r: 1900, snow: .38, shape: 'everest' },
      { name: 'Kilimandscharo', h: 5895, icon: '🏔️', land: 'Tansania', H: 1100, r: 2300, snow: .88, shape: 'kibo', base: '#8a7a4a' },
      { name: 'Fuji', h: 3776, icon: '🗻', land: 'Japan', H: 1050, r: 1900, snow: .66, shape: 'fuji', base: '#55704a' },
      { name: 'Eiger', h: 3967, icon: '🏔️', land: 'Schweiz · Nordwand', H: 1050, r: 1500, snow: .62, shape: 'eiger' },
      { name: 'Mont Blanc', h: 4806, icon: '🏔️', land: 'Frankreich · Italien', H: 1200, r: 2100, snow: .32, shape: 'dome' },
      { name: 'K2', h: 8611, icon: '🏔️', land: 'Pakistan · China', H: 1450, r: 1500, snow: .45, shape: 'horn', tilt: -.08 },
      { name: 'Denali', h: 6190, icon: '🏔️', land: 'Alaska', H: 1250, r: 2200, snow: .2, shape: 'massif' },
    ];
    const pos = (q, x, z, h, r) => h * Math.max(0, 1 - Math.hypot(x - q[0], z - q[1]) / r);
    const SH = {
      horn: (x, z, P) => { const t = P.tilt * P.r, ax = x + t, rr = (Math.max(Math.abs(ax), Math.abs(z)) * .7 + Math.hypot(ax, z) * .3) / P.r; return P.H * Math.pow(Math.max(0, 1 - rr), 1.55) + P.H * .18 * Math.max(0, 1 - Math.hypot(x, z) / P.r); },
      everest: (x, z, P) => Math.max(P.H * Math.pow(pos([0, 0], x, z, 1, P.r * .55), 1.35), P.H * .93 * Math.pow(pos([P.r * .42, P.r * .18], x, z, 1, P.r * .45), 1.35), P.H * .82 * Math.pow(pos([-P.r * .45, P.r * .25], x, z, 1, P.r * .5), 1.3), P.H * .5 * pos([0, 0], x, z, 1, P.r)),
      kibo: (x, z, P) => { const r = Math.hypot(x, z) / P.r; return r < .16 ? P.H * (.96 - (r < .1 ? .04 : 0)) : P.H * .96 * Math.pow(Math.max(0, 1 - (r - .16) / .84), 1.15); },
      fuji: (x, z, P) => { const r = Math.hypot(x, z) / P.r; return r < .05 ? P.H * .97 : P.H * Math.pow(Math.max(0, 1 - (r - .05) / .95), 1.9); },
      eiger: (x, z, P) => { const rx = x / P.r, rz = z / (P.r * .38), d = Math.hypot(rx, rz * (rz > 0 ? 1 : .55)); return P.H * Math.pow(Math.max(0, 1 - d), 1.1) * (1 - .25 * Math.abs(rx)); },
      dome: (x, z, P) => Math.max(P.H * Math.max(0, 1 - (Math.hypot(x, z) / (P.r * .7)) ** 2), P.H * .78 * Math.pow(pos([P.r * .5, -P.r * .2], x, z, 1, P.r * .4), 1.3), P.H * .7 * Math.pow(pos([-P.r * .55, P.r * .15], x, z, 1, P.r * .38), 1.4), P.H * .4 * pos([0, 0], x, z, 1, P.r)),
      massif: (x, z, P) => Math.max(P.H * Math.max(0, 1 - (Math.hypot(x, z * 1.3) / (P.r * .6)) ** 1.6), P.H * .85 * Math.pow(pos([P.r * .35, P.r * .3], x, z, 1, P.r * .45), 1.2), P.H * .45 * pos([0, 0], x, z, 1, P.r)),
    };
    const n = LIST.length;
    LIST.forEach((P, i) => {
      // schräg vor dem Fahrer (man fährt auf den Berg zu), nie auf der Strecke: so weit zur Seite, bis genug Abstand ist
      const d = R.total * (i + .35) / n, side = i % 2 ? 1 : -1, hd = R.headAt(d), lx = Math.cos(hd) * side, lz = Math.sin(hd) * side;
      let fx = R.xAt(Math.min(R.total, d + 50)) - R.xAt(d), fz = R.zAt(Math.min(R.total, d + 50)) - R.zAt(d); const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
      const far = (x, z) => { let m = 1e18; for (let q = 0; q <= R.N; q += 8) m = Math.min(m, (R.x[q] - x) ** 2 + (R.z[q] - z) ** 2); return Math.sqrt(m); };
      let cx = 0, cz = 0; for (let lat = 1100; lat < 6000; lat += 250) { cx = R.xAt(d) + fx * 2600 + lx * lat; cz = R.zAt(d) + fz * 2600 + lz * lat; if (far(cx, cz) > P.r * .85 + 250) break; }
      const base = R.heightAt(R.xAt(d), R.zAt(d)) - 160;
      const seg = 72, g = new THREE.PlaneGeometry(P.r * 2, P.r * 2, seg, seg).rotateX(-Math.PI / 2), pa = g.attributes.position, f = SH[P.shape];
      P.H *= 1.35; P.r *= 1.15;
      for (let k = 0; k < pa.count; k++) { const x = pa.getX(k), z = pa.getZ(k), y0 = f(x, z, P), env = Math.min(1, y0 / (P.H * .15)); pa.setY(k, y0 > 0 ? y0 + env * P.H * .06 * fbm(x / (P.r * .12) + i * 7, z / (P.r * .12), 4, 40 + i) : -60); }
      g.computeVertexNormals();
      const nor = g.attributes.normal, colr = new Float32Array(pa.count * 3), c = new THREE.Color(), rock = new THREE.Color('#6f6a66'), dark = new THREE.Color('#4f4b48'), snow = new THREE.Color('#f4f7fb'), low = new THREE.Color(P.base || '#4f6a3e');
      for (let k = 0; k < pa.count; k++) {
        const y = pa.getY(k), t = y / P.H, ny = nor.getY(k), n2 = fbm(pa.getX(k) / 90, pa.getZ(k) / 90, 2, 9 + i) * .5 + .5;
        c.copy(rock).lerp(dark, n2 * .6);
        if (t < .22) c.lerp(low, Math.min(1, (.22 - t) / .12));
        const sn = t > P.snow + (n2 - .5) * .12 ? Math.min(1, (t - P.snow) / .08 + .4) * (ny > .45 ? 1 : ny > .3 ? .5 : .15) : 0; c.lerp(snow, Math.max(0, Math.min(1, sn)));
        c.lerp(sky, .16); // Dunst der Ferne
        colr[k * 3] = c.r; colr[k * 3 + 1] = c.g; colr[k * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colr, 3));
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, flatShading: true }));
      m.position.set(cx, base, cz); m.rotation.y = i * 1.3; scene.add(m);
      marks.push({ x: cx, z: cz, k: 'big', icon: P.icon, name: `${P.name} ${P.h.toLocaleString('de-DE')} m` });
      signAt(d + 300, side, P.name, `${P.land} · ${P.h.toLocaleString('de-DE')} m`);
    });
  }
}
