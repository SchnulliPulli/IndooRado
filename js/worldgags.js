// Kleine Überraschungen in der Welt:
//  • Mittelalter: Märchenorte am Wegesrand (Turm mit langem Zopf, Lebkuchenhaus, Brunnen mit Froschkönig,
//    Rotkäppchen und Wolf, Zwergenhaus, Tier-Turm der Stadtmusikanten, Rosenhecke, gläserner Schuh, Gänseliesel)
//  • ganz selten bei freier Fahrt: Polizeikontrolle mit Radarmessung (nur in modernen Welten)
//  • Dschungel: ab und zu springt ein Affe gegen „die Scheibe“ und rutscht langsam herunter
//  • Wiesen und Felder: eine Maus flitzt über den Weg – überfahren ruckelt Rad und Bild (der Maus geht es gut)
//  • Mond: ein UFO beamt einen Mitfahrer (oder Astronauten) vor dir nach oben, Aliens am Weg winken
import * as THREE from 'three';
import { vehicleGeos } from './vehicles.js';

const HIST = ['viking', 'medieval', 'rome', 'pirate', 'egypt', 'jungle', 'moon', 'space', 'deepsea', 'candy', 'lava', 'mushroom', 'clouds', 'dino', 'toykitchen', 'toyroom', 'toygarden'];
const MOUSE = ['meadow', 'farm', 'plains', 'lake', 'autumn', 'tuscany', 'lavender', 'sakura', 'forest', 'ridge', 'rome', 'medieval', 'alpine'];

export function buildGags(w, R, { colored, merge, labelTex }) {
  const egg = (/[?&]egg=(\w+)/.exec(location.search) || [])[1]; // Test: ?egg=monkey|police|ufo|mouse
  const sc = w.scene, vc = w.vcMat, key = R.themeKey, upd = [], r = Math.random;
  const B = (x, y, z, px, py, pz, c) => colored(new THREE.BoxGeometry(x, y, z).translate(px, py, pz), c);
  const Sp = (rad, px, py, pz, c, sx = 1, sy = 1, sz = 1) => colored(new THREE.SphereGeometry(rad, 10, 8).scale(sx, sy, sz).translate(px, py, pz), c);
  const Cy = (r1, r2, h, px, py, pz, c, n = 10) => colored(new THREE.CylinderGeometry(r1, r2, h, n).translate(px, py, pz), c);
  const Co = (rad, h, px, py, pz, c, n = 10) => colored(new THREE.ConeGeometry(rad, h, n).translate(px, py, pz), c);
  const at = (d, lat) => { d = Math.max(0, Math.min(R.total, d)); const h = R.headAt(d), x = R.xAt(d) + Math.cos(h) * lat, z = R.zAt(d) + Math.sin(h) * lat; return new THREE.Vector3(x, R.heightAt(x, z), z); };
  const label = (txt, wd = 3.2) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(txt, { w: 512, h: 80, size: 40, bg: 'rgba(60,40,20,.85)', fg: '#ffe9b0' }), depthWrite: false, transparent: true })); s.scale.set(wd, wd * 80 / 512, 1); return s; };
  const putScene = (d, side, geos, txt, extra) => {
    const lat = side * ((R.roadW || 3.3) + 7 + r() * 4), p = at(d, lat), g = new THREE.Group();
    g.position.copy(p); g.rotation.y = -R.headAt(d) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
    const m = new THREE.Mesh(merge(geos), vc); m.castShadow = m.receiveShadow = true; g.add(m);
    if (txt) { const l = label(txt); l.position.set(0, 5.2, 0); g.add(l); }
    extra?.(g); sc.add(g); return g;
  };

  // ── Märchen im Mittelalter ──
  if (R.theme.medieval) {
    const skin = '#f1c9a5', tales = [
      ['Der Turm mit dem langen Zopf', () => [Cy(1.6, 1.9, 12, 0, 6, 0, '#a89c88'), Co(2.2, 3.2, 0, 13.6, 0, '#7a2f2a'), B(.9, 1.2, .1, 0, 10, 1.7, '#3a2a1a'), Sp(.32, 0, 10.4, 1.85, skin), Sp(.36, 0, 10.6, 1.75, '#f2c230'), ...Array.from({ length: 11 }, (_, i) => Sp(.2, Math.sin(i * .9) * .08, 9.6 - i * .9, 1.95 + i * .01, '#f2c230', 1, 1.6, 1))]],
      ['Das Lebkuchenhaus', () => [B(4, 2.8, 3.4, 0, 1.4, 0, '#9a5a2a'), ...[-1, 1].map(s => colored(new THREE.BoxGeometry(4.4, .3, 2.6).rotateX(s * .7).translate(0, 3.3, s * .9), '#f4efe6')), ...Array.from({ length: 16 }, (_, i) => Sp(.16, -1.7 + (i % 8) * .48, .6 + Math.floor(i / 8) * 1.4, 1.72, ['#e8392f', '#2fa866', '#f2c230', '#3fa7f5', '#ff9ccf'][i % 5])), B(.9, 1.5, .1, 0, .75, 1.72, '#5a3418'), Cy(.25, .25, .1, 1.3, 2.2, 1.73, '#ff9ccf'), Cy(.25, .25, .1, -1.3, 2.2, 1.73, '#ff9ccf'), Cy(.3, .3, 1.2, -1.5, 4.3, 0, '#e8e0d0'), Sp(.35, -2.6, .35, 2, '#3a3a3a'), Cy(.05, .05, 1.4, -2.4, .8, 2.2, '#5a3a1a')]],
      ['Der Brunnen des Froschkönigs', () => [Cy(1.1, 1.2, 1, 0, .5, 0, '#8f8a7c', 14), Cy(.95, .95, .05, 0, 1.02, 0, '#3f6a9a', 14), ...[-1, 1].map(s => B(.15, 2.2, .15, s * 1, 1.6, 0, '#5a3a1a')), colored(new THREE.ConeGeometry(1.5, .9, 4).rotateY(Math.PI / 4).translate(0, 3.1, 0), '#7a2f2a'), Sp(.28, .6, 1.25, .5, '#4fa83a', 1, .7, 1.2), Sp(.07, .5, 1.42, .72, '#fff'), Sp(.07, .7, 1.42, .72, '#fff'), ...[0, 1, 2, 3, 4].map(i => Co(.04, .15, .45 + i * .06, 1.5, .5, '#f2c230', 4)), Sp(.18, -.6, 1.15, .6, '#f2c230')]],
      ['Rotkäppchen und der Wolf', () => [Co(.35, 1, 0, .5, 0, '#d8322f'), Sp(.2, 0, 1.15, 0, skin), Co(.26, .4, 0, 1.38, 0, '#d8322f'), B(.4, .25, .3, .35, .7, .2, '#c9a477'), Sp(.4, 1.8, .7, 0, '#7a7a80', 1.6, .8, .8), Sp(.24, 2.6, 1, 0, '#7a7a80', 1.2, 1, 1), Co(.12, .3, 2.6, 1.3, .1, '#6a6a70', 4), Co(.12, .3, 2.6, 1.3, -.1, '#6a6a70', 4), ...[[1.4, .15], [1.4, -.15], [2.2, .15], [2.2, -.15]].map(([x, z]) => B(.1, .5, .1, x, .25, z, '#6a6a70')), Co(.08, .6, .9, .8, 0, '#7a7a80', 5), ...Array.from({ length: 4 }, (_, i) => Cy(.25, .35, 3.5, -3 + i * .5, 1.75, -2 - i, '#5a3a22'))]],
      ['Das Haus der sieben Zwerge', () => [B(3.4, 1.8, 2.6, 0, .9, 0, '#c9a477'), colored(new THREE.ConeGeometry(2.6, 1.6, 4).rotateY(Math.PI / 4).translate(0, 2.6, 0), '#5a7a3a'), B(.6, 1, .1, 0, .5, 1.32, '#5a3418'), ...Array.from({ length: 7 }, (_, i) => [Co(.18, .45, -2.1 + i * .7, .23, 2.2, ['#d8322f', '#2f6fd6', '#2fa866', '#f2c230', '#b06cf0', '#ff8a1a', '#3fa7f5'][i]), Sp(.13, -2.1 + i * .7, .55, 2.2, skin), Sp(.1, -2.1 + i * .7, .45, 2.3, '#eeeeee', 1, 1.2, .6), Co(.12, .35, -2.1 + i * .7, .8, 2.2, ['#d8322f', '#2f6fd6', '#2fa866', '#f2c230', '#b06cf0', '#ff8a1a', '#3fa7f5'][i], 6)]).flat()]],
      ['Die vier Stadtmusikanten', () => [Sp(.5, 0, 1.1, 0, '#8a8580', 1.6, .9, .8), Sp(.28, .95, 1.5, 0, '#8a8580', 1.4, 1, .9), ...[[-.4, .12], [.4, .12], [-.4, -.12], [.4, -.12]].map(([x, z]) => B(.14, .8, .14, x, .4, z, '#6a6560')), Co(.08, .4, 1, 1.9, .1, '#6a6560', 4), Co(.08, .4, 1, 1.9, -.1, '#6a6560', 4), Sp(.35, 0, 1.85, 0, '#b08850', 1.4, .8, .8), Sp(.18, .5, 2.05, 0, '#b08850'), Sp(.25, 0, 2.4, 0, '#3a3a3a', 1.3, .9, .8), Sp(.13, .3, 2.6, 0, '#3a3a3a'), Co(.05, .14, .32, 2.75, .06, '#3a3a3a', 4), Sp(.17, 0, 2.85, 0, '#e8d8b0'), Sp(.09, .14, 3.02, 0, '#e8d8b0'), Co(.06, .15, .14, 3.15, 0, '#d8322f', 4), Co(.04, .1, .25, 3, 0, '#f2c230', 4)]],
      ['Die Rosenhecke', () => [...Array.from({ length: 9 }, (_, i) => Sp(.9, -4 + i, .8, 0, '#2f5a2a', 1, 1, .8)), ...Array.from({ length: 22 }, () => Sp(.14, -4.3 + r() * 8.6, .3 + r() * 1.4, .65, ['#d8322f', '#ff6a8a', '#c8102e'][(r() * 3) | 0])), Cy(1, 1.2, 8, 0, 4, -2.5, '#a89c88'), Co(1.4, 2.4, 0, 9.2, -2.5, '#5f3a6a')]],
      ['Der gläserne Schuh', () => [...[0, 1, 2, 3].map(i => B(4 - i * .6, .3, 1, 0, .15 + i * .3, -i * .9, '#d8d0c0')), Sp(.18, .3, 1.32, -1.4, '#bfe8ff', 1.6, .6, .7), Co(.05, .3, .5, 1.2, -1.4, '#bfe8ff', 6)]],
      ['Die Gänseliesel', () => [Co(.35, 1.1, 0, .55, 0, '#3f6a9a'), Sp(.2, 0, 1.25, 0, skin), Sp(.22, 0, 1.32, -.05, '#f2c230'), ...[0, 1, 2, 3].map(i => [Sp(.25, 1 + i * .7, .3, .4 + (i % 2) * .4, '#ffffff', 1.4, 1, 1), Sp(.1, 1.3 + i * .7, .6, .4 + (i % 2) * .4, '#ffffff'), Co(.04, .12, 1.42 + i * .7, .6, .4 + (i % 2) * .4, '#ff8a1a', 4)]).flat()]],
    ];
    const n = tales.length, step = R.total / (n + 1);
    tales.forEach(([t, g], i) => { try { putScene(step * (i + .7 + r() * .6), i % 2 ? 1 : -1, g(), t); } catch (e) { } });
  }

  // ── Aliens, die winken (Mond und Weltall) ──
  if (key === 'moon' || key === 'space') {
    const alien = c => { const g = new THREE.Group(); g.add(new THREE.Mesh(merge([B(.34, .5, .24, 0, .55, 0, c), Sp(.3, 0, 1.05, 0, c, 1, 1.15, 1), Sp(.1, -.12, 1.1, .24, '#111', 1, 1.4, .5), Sp(.1, .12, 1.1, .24, '#111', 1, 1.4, .5), B(.08, .5, .08, -.1, .15, 0, c), B(.08, .5, .08, .1, .15, 0, c), Cy(.015, .015, .35, -.1, 1.45, 0, c, 4), Cy(.015, .015, .35, .1, 1.45, 0, c, 4), Sp(.05, -.1, 1.65, 0, '#f5c542'), Sp(.05, .1, 1.65, 0, '#f5c542')]), vc));
      const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * .2, .75, 0); a.add(new THREE.Mesh(merge([B(.07, .45, .07, 0, .22, 0, c), Sp(.07, 0, .47, 0, c)]), vc)); g.add(a); return a; }); g.userData.arms = arms; return g; };
    const groups = [];
    for (let i = 0; i < 7; i++) { const d = R.total * (i + .5) / 7, side = i % 2 ? 1 : -1, g = putScene(d, side, [Cy(1.4, 1.5, .1, 0, .05, 0, '#6a6c70', 16)], i === 0 ? 'Willkommen, Erdling!' : null, gg => { for (let k = 0; k < 3; k++) { const a = alien(['#7bd389', '#9be37a', '#6fc8a0'][k]); a.position.set(-1 + k, .1, 0); a.rotation.y = Math.PI; gg.add(a); } }); groups.push({ g, d }); }
    upd.push((t, st) => { for (const { g, d } of groups) { const near = Math.abs(d - st.dist) < 90; g.children.forEach((a, k) => { const arms = a.userData.arms; if (!arms) return; arms[1].rotation.z = near ? -2.4 + Math.sin(t * 9 + k) * .5 : -.2; arms[0].rotation.z = near && k === 1 ? 2.4 - Math.sin(t * 9) * .5 : .2; a.position.y = .1 + (near ? Math.abs(Math.sin(t * 5 + k)) * .25 : 0); }); } });
  }

  // ── UFO beamt jemanden vor dir nach oben (Mond) ──
  if (key === 'moon') {
    const ufo = new THREE.Group(); ufo.add(new THREE.Mesh(merge([Sp(3, 0, 0, 0, '#aab2ba', 1, .25, 1), Sp(1.3, 0, .55, 0, '#8fe0ff', 1, .8, 1)]), vc));
    for (let i = 0; i < 8; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(.15, 6, 4), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff3b6b : 0x6fff8a })); l.position.set(Math.cos(i * .785) * 2.9, 0, Math.sin(i * .785) * 2.9); ufo.add(l); }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.9, 2, 1, 18, 1, true).translate(0, -.5, 0), new THREE.MeshBasicMaterial({ color: 0xcfffb0, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    ufo.add(beam); ufo.visible = false; sc.add(ufo);
    const astro = new THREE.Mesh(merge([B(.5, .7, .35, 0, 1.05, 0, '#f4f4f0'), B(.4, .5, .25, 0, 1.15, -.28, '#d9dde0'), Sp(.26, 0, 1.6, 0, '#f4f4f0'), Sp(.2, 0, 1.6, .1, '#c9a13a', 1, .8, .7), B(.16, .7, .16, -.13, .35, 0, '#f4f4f0'), B(.16, .7, .16, .13, .35, 0, '#f4f4f0')]), vc); astro.visible = false; sc.add(astro);
    const U = { next: egg === 'ufo' ? 5 : 40 + r() * 60, on: null };
    upd.push((t, st, dt) => {
      if (!U.on) { U.next -= dt; if (U.next > 0) return;
        const cand = (w.npcs || []).filter(o => o.rider.root.visible && !o.remote).map(o => ({ o, gap: o.rider.root.position.distanceTo(w.rider.root.position) })).filter(x => x.gap > 18 && x.gap < 70);
        U.on = { t: 0, npc: cand[0]?.o || null, d: st.dist + 35 }; U.next = 120 + r() * 120;
        if (!U.on.npc) { astro.visible = true; astro.position.copy(at(U.on.d, -.5)); }
        w.onEgg?.(U.on.npc ? '🛸 Ein UFO! Es beamt einen Mitfahrer nach oben …' : '🛸 Ein UFO beamt einen Astronauten weg!');
      }
      const A = U.on; if (!A) return; A.t += dt;
      const target = A.npc ? A.npc.rider.root : astro, base = A.npc ? target.position.clone() : at(A.d, -.5);
      const lift = Math.max(0, Math.min(1, (A.t - 2) / 4)), hgt = 14;
      ufo.visible = true; ufo.position.set(base.x, base.y + hgt + Math.sin(t * 2) * .3 - (A.t < 2 ? (2 - A.t) * 8 : 0) + (A.t > 7 ? (A.t - 7) * 30 : 0), base.z); ufo.rotation.y = t * 1.5;
      beam.visible = A.t > 1.5 && A.t < 6.8; beam.scale.y = hgt; beam.material.opacity = .25 + Math.sin(t * 20) * .08;
      if (A.npc) { if (A.t < 6.5) { target.position.y += lift * (hgt - 1); target.rotation.y += lift * A.t * 3; } else target.visible = false; }
      else { astro.position.copy(base); astro.position.y += lift * (hgt - 1); astro.rotation.y = A.t * 3; if (A.t > 6.5) astro.visible = false; }
      if (A.t > 9) { ufo.visible = false; U.on = null; }
    });
  }

  // ── Affe gegen die Scheibe (Dschungel) ──
  if (key === 'jungle') {
    const M = { next: egg === 'monkey' ? 4 : 70 + r() * 90 };
    upd.push((t, st, dt) => { M.next -= dt; if (M.next > 0 || st.v < 1.5) return; M.next = 180 + r() * 240; splatMonkey(w); });
  }

  // ── Maus über den Weg ──
  if (MOUSE.includes(key)) {
    const mouse = new THREE.Mesh(merge([Sp(.09, 0, .08, 0, '#8a8580', .8, .7, 1.4), Sp(.05, 0, .1, -.13, '#8a8580'), Sp(.03, -.04, .16, -.12, '#c9a8a0'), Sp(.03, .04, .16, -.12, '#c9a8a0'), colored(new THREE.CylinderGeometry(.008, .008, .2, 4).rotateX(Math.PI / 2).translate(0, .06, .21), '#c9a8a0')]), vc);
    mouse.scale.setScalar(1.5); mouse.visible = false; sc.add(mouse);
    const Mo = { next: egg === 'mouse' ? 3 : 300 + r() * 400, on: null, hop: 0 };
    upd.push((t, st, dt) => {
      if (!Mo.on) { Mo.next -= dt; if (Mo.next > 0 || st.v < 3) return; Mo.next = 600 + r() * 600;
        const lat = st.lat ?? 1.5, speed = 3.2, from = lat - 4 * (r() < .5 ? 1 : -1), tCross = Math.abs(lat - from) / speed;
        Mo.on = { d: st.dist + st.v * tCross, lat: from, dir: Math.sign(lat - from), speed, t: 0, hit: false }; mouse.visible = true; }
      const A = Mo.on; if (A) {
        A.t += dt; A.lat += A.dir * A.speed * dt;
        const p = at(A.d, A.lat); mouse.position.copy(p); mouse.position.y += Math.abs(Math.sin(A.t * 25)) * .04; mouse.rotation.y = -R.headAt(A.d) + (A.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
        if (!A.hit && Math.abs(A.d - st.dist) < .9 && Math.abs(A.lat - (st.lat ?? 1.5)) < .45) { A.hit = true; Mo.hop = .5; w.shake = 1.4; A.speed = 7; mouse.rotation.z = Math.PI; w.onEgg?.('🐭 Holper! Eine Maus – keine Sorge, sie flitzt quietschfidel weiter.'); }
        if (A.hit) mouse.rotation.z = Math.max(0, mouse.rotation.z - dt * 6);
        if (A.t > 4) { mouse.visible = false; Mo.on = null; }
      }
      // Rad hüpft kurz und wackelt
      if (Mo.hop > 0) { Mo.hop = Math.max(0, Mo.hop - dt); const k = Mo.hop / .5; w.rider.root.position.y += Math.sin((1 - k) * Math.PI * 3) * .12 * k; w.rider.root.rotation.z += Math.sin((1 - k) * 30) * .06 * k; }
    });
  }

  // ── Polizeikontrolle: ganz selten, nur bei freier Fahrt in modernen Welten ──
  if (!HIST.includes(key) && (r() < .2 || egg === 'police')) {
    const P = { at: egg === 'police' ? 250 : 1500 + r() * Math.min(15000, Math.max(2000, R.total - 1500)), built: null, done: false };
    upd.push((t, st) => {
      if (P.done || !st.free) return;
      const gap = P.at - st.dist; if (R.loop && gap < -100) P.at += R.total;
      if (!P.built && gap < 160 && gap > 20) {
        const g = new THREE.Group(), side = 1, lat = (R.roadW || 3.3) + 1.6, d = P.at;
        const v = vehicleGeos('sedan'), car = new THREE.Group(); car.add(new THREE.Mesh(v.body, new THREE.MeshLambertMaterial({ vertexColors: true, color: '#e8eef2' })), new THREE.Mesh(v.parts, vc));
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.9, .18, 4.3), new THREE.MeshLambertMaterial({ color: '#1f6fd0' })); stripe.position.y = .75; car.add(stripe);
        const lights = [new THREE.Mesh(new THREE.BoxGeometry(.4, .14, .25), new THREE.MeshBasicMaterial({ color: 0x2a6bff })), new THREE.Mesh(new THREE.BoxGeometry(.4, .14, .25), new THREE.MeshBasicMaterial({ color: 0x2a6bff }))];
        lights[0].position.set(-.25, 1.55, 0); lights[1].position.set(.25, 1.55, 0); car.add(...lights);
        const glow = new THREE.PointLight(0x3a7bff, 0, 18); glow.position.set(0, 2, 0); car.add(glow);
        car.position.copy(at(d + 6, lat + 1.2)); car.rotation.y = -R.headAt(d); g.add(car);
        // Polizistin mit Kelle und Radarpistole
        const cop = new THREE.Group(); cop.add(new THREE.Mesh(merge([B(.42, .6, .26, 0, 1.1, 0, '#1f3a6a'), B(.44, .12, .28, 0, 1.3, 0, '#d8e83a'), B(.16, .8, .16, -.1, .4, 0, '#1a2a4a'), B(.16, .8, .16, .1, .4, 0, '#1a2a4a'), Sp(.17, 0, 1.6, 0, '#e0b48f'), Cy(.2, .2, .1, 0, 1.75, 0, '#1f3a6a'), Cy(.13, .15, .12, 0, 1.82, 0, '#1f3a6a')]), vc));
        const arm = new THREE.Group(); arm.position.set(-.27, 1.35, 0); arm.add(new THREE.Mesh(merge([B(.1, .5, .1, 0, -.25, 0, '#1f3a6a'), Cy(.012, .012, .35, 0, -.6, 0, '#222', 4), Cy(.12, .12, .03, 0, -.82, 0, '#e8392f', 12), Cy(.08, .08, .035, 0, -.82, 0, '#ffffff', 12)]), vc)); cop.add(arm);
        cop.position.copy(at(d, lat - .3)); cop.rotation.y = -R.headAt(d) - Math.PI / 2; g.add(cop);
        const sign = label('POLIZEI · Kontrolle', 2.6); sign.position.copy(at(d - 40, lat + .5)); sign.position.y += 2.2; g.add(sign);
        sc.add(g); P.built = { g, lights, glow, arm };
        w.onEgg?.('🚓 Achtung, da vorne steht die Polizei!');
      }
      if (P.built) {
        const { lights, glow, arm } = P.built, on = Math.floor(t * 6) % 2;
        lights[0].visible = !!on; lights[1].visible = !on; glow.intensity = 6 + on * 10;
        arm.rotation.x = gap < 40 && gap > -10 ? -1.6 + Math.sin(t * 6) * .25 : -.1; arm.rotation.z = gap < 40 && gap > -10 ? .3 : 0;
        if (gap < 0 && !P.msg) {
          P.msg = true; const kmh = Math.round((st.v || 0) * 3.6);
          w.canvas.style.transition = 'filter .08s'; w.canvas.style.filter = 'brightness(2.2)'; setTimeout(() => { w.canvas.style.filter = ''; }, 140);
          w.onEgg?.(kmh > 45 ? `📸 Geblitzt mit ${kmh} km/h! Heute nur eine Verwarnung – Respekt für die Beine. 😄` : `🚓 Radarkontrolle: ${kmh} km/h. Alles in Ordnung, gute Fahrt!`);
        }
        if (gap < -120) { sc.remove(P.built.g); P.built = null; P.done = true; }
      }
    });
  }

  if (!upd.length) return null;
  return { update: (st, dt) => { if (!st) return; const t = performance.now() / 1000; dt = Math.min(dt, .1); for (const f of upd) f(t, st, dt); } };
}

// Affe klatscht von außen gegen den Bildschirm, rutscht langsam herunter und fällt ab
function splatMonkey(w) {
  const host = w.canvas.parentElement; if (!host || host.querySelector('.monkeysplat')) return;
  const el = document.createElement('div'); el.className = 'monkeysplat'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg viewBox="0 0 400 400"><g class="ms-hands"><g transform="translate(40 150) rotate(-25)"><ellipse cx="0" cy="0" rx="46" ry="40" fill="#d9b48c"/>${[-34, -14, 6, 26].map(x => `<ellipse cx="${x}" cy="-52" rx="11" ry="26" fill="#d9b48c"/>`).join('')}<ellipse cx="44" cy="-6" rx="11" ry="22" fill="#d9b48c" transform="rotate(50 44 -6)"/></g><g transform="translate(360 150) rotate(25) scale(-1 1)"><ellipse cx="0" cy="0" rx="46" ry="40" fill="#d9b48c"/>${[-34, -14, 6, 26].map(x => `<ellipse cx="${x}" cy="-52" rx="11" ry="26" fill="#d9b48c"/>`).join('')}<ellipse cx="44" cy="-6" rx="11" ry="22" fill="#d9b48c" transform="rotate(50 44 -6)"/></g></g>
    <ellipse cx="200" cy="210" rx="150" ry="140" fill="#6b4a2e"/><ellipse cx="75" cy="200" rx="40" ry="48" fill="#6b4a2e"/><ellipse cx="325" cy="200" rx="40" ry="48" fill="#6b4a2e"/><ellipse cx="75" cy="200" rx="22" ry="28" fill="#d9b48c"/><ellipse cx="325" cy="200" rx="22" ry="28" fill="#d9b48c"/>
    <path d="M110 190 Q200 110 290 190 Q330 300 200 330 Q70 300 110 190Z" fill="#e8c9a2"/>
    <ellipse cx="160" cy="185" rx="30" ry="24" fill="#fff"/><ellipse cx="240" cy="185" rx="30" ry="24" fill="#fff"/><circle cx="166" cy="188" r="11" fill="#222"/><circle cx="234" cy="188" r="11" fill="#222"/>
    <ellipse cx="200" cy="245" rx="58" ry="30" fill="#d9a888"/><ellipse cx="185" cy="242" rx="9" ry="6" fill="#5a3a2a"/><ellipse cx="215" cy="242" rx="9" ry="6" fill="#5a3a2a"/>
    <path d="M150 288 Q200 312 250 288" stroke="#5a3a2a" stroke-width="7" fill="none" stroke-linecap="round"/>
    <ellipse cx="200" cy="212" rx="170" ry="160" fill="rgba(255,255,255,.08)"/><path d="M95 120 L120 100 M300 110 L320 135" stroke="rgba(255,255,255,.6)" stroke-width="6" stroke-linecap="round"/></svg>
    <i class="ms-smear"></i>`;
  host.appendChild(el);
  w.shake = 1.6; try { navigator.vibrate?.([30, 30, 60]); } catch (e) { }
  w.onEgg?.('🐒 Klatsch! Ein Affe hat sich verschätzt …');
  setTimeout(() => el.remove(), 7600);
}
