// Atmosphäre und Bühne (alle Fahrten, je nach Grafikstufe):
// - Luftperspektive: Fernes wird bläulich und blasser; Talnebel am Morgen, nach Regen und als Wolkenmeer unter dem Gipfel
//   (eine kleine Erweiterung des Nebel-Shaders von three.js, kostet praktisch nichts)
// - Lichtstrahlen der Sonne und Regentropfen auf der „Linse“ (nur mit Nachbearbeitung, also Hoch/Ultra; siehe worldpost.js)
// - Tempogefühl: Windlinien, Laub, verwischte Räder, Sichtfeld beim Beschleunigen und Bremsen
// - Natur: Vogelschwarm fliegt vor dem Fahrer auf, Schmetterlinge am Wegrand
// - Wetter: Gischt am Hinterrad bei Nässe, Regenbogen nach dem Regen, Polarlicht in klaren Nächten im Norden
// - Höhepunkte: Wolkenmeer und kurze Zeitlupe am Gipfel, Konfetti im Ziel
// - Kontaktschatten unter dem Rad (auch ohne Schattenberechnung erdet das den Fahrer)
import * as THREE from 'three';

// ---------- Nebel-Erweiterung (global, bevor die ersten Shader gebaut werden) ----------
// atmA: x = Nebelobergrenze (Welthöhe), y = Übergang, z = Anteil, der auch in der Ferne durchscheint (worldground.js), w = Stärke des Bodennebels; atmC: rgb = Dunstfarbe, w = Stärke Luftperspektive.
// Bewusst einfache Objekte statt Vektoren: three.js kopiert sie dann nicht pro Material, alle Materialien teilen dieselben Werte.
const A = { x: -1e5, y: 30, z: 0, w: 0 }, C = { x: .5, y: .6, z: .75, w: 0 };
export const ATM = { A, C };
(function patch() {
  const S = THREE.ShaderChunk; if (S.fog_fragment.includes('atmA')) return;
  const tail = 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );';
  if (!S.fog_fragment.includes(tail)) return; // andere three.js-Version: lieber gar nichts verändern
  S.fog_pars_vertex += '\n#ifdef USE_FOG\n\tvarying float vFogWY;\n#endif';
  S.fog_vertex += '\n#ifdef USE_FOG\n\tvFogWY = ( transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[ 3 ].xyz ) ).y;\n#endif';
  S.fog_pars_fragment += '\n#ifdef USE_FOG\n\tvarying float vFogWY;\n\tuniform vec4 atmA;\n\tuniform vec4 atmC;\n#endif';
  S.fog_fragment = S.fog_fragment.replace(tail, `
	#ifndef FOG_EXP2
	gl_FragColor.rgb = mix( gl_FragColor.rgb, atmC.rgb, atmC.w * smoothstep( fogNear * 0.25, fogFar, vFogDepth ) * ( 1.0 - 0.7 * atmA.z * smoothstep( fogNear, fogFar, vFogDepth ) ) );
	#endif
	float atmMist = atmA.w * ( 1.0 - smoothstep( atmA.x, atmA.x + atmA.y, vFogWY ) ) * smoothstep( 15.0, 240.0, vFogDepth ) * ( 1.0 - min( 1.0, atmA.z * 1.6 ) * smoothstep( 350.0, 1300.0, vFogDepth ) );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, max( fogFactor * ( 1.0 - atmA.z ), atmMist ) );`);
  for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'matcap']) { const u = THREE.ShaderLib[k]?.uniforms; if (u) { u.atmA = { value: A }; u.atmC = { value: C }; } }
})();

// Additiv überblenden, Alpha unverändert lassen: der Himmel bleibt für die Nachbearbeitung „Himmel“ (Alpha 0)
const addMat = o => Object.assign(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, ...o }), { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const NORTH = new Set(['fjord', 'viking', 'winter', 'glacier', 'himalaya', 'alps', 'arctic']);
const COLD = new Set(['winter', 'glacier', 'himalaya', 'moon', 'arctic']);

export function buildAtmos(world) {
  const R = world.route, th = R.theme || {}, scene = world.scene, key = R.themeKey, low = world.qKey === 'low', W = R.roadW || 3.3;
  const nat = !(th.indoor || th.underwater || th.moon || th.gravity || th.spin) && !['space', 'clouds', 'deepsea', 'spin'].includes(key);
  const earthly = nat && !(th.candy || th.lava);
  const calm = () => world.profile?.reduceMotion === true || (world.profile?.reduceMotion !== false && matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const root = new THREE.Group(); scene.add(root);
  let seed = 777 + Math.round(R.total); const q = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const relief = (R.maxE ?? 0) - (R.minE ?? 0), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const T = { rays: { x: .5, y: .5, k: 0 }, drops: 0, speedK: 0 };
  let env = { time: 'day', weather: 'clear' }, wasWet = false, rainbowT = 0, mistBoost = 0, sea = 0, seaY = 0, baseMist = 0, slowT = 0;
  const mistY = (R.minE ?? 0) + Math.max(5, relief * .12), mistR = Math.max(12, relief * .08), mistS = relief < 60 ? .5 : 1;

  // Tageszeit/Wetter (aus world.setEnv)
  T.env = (time, weather) => {
    const wet = weather === 'rain' || weather === 'storm';
    if (wasWet && !wet && time !== 'night' && earthly) { rainbowT = 80; mistBoost = 1; }
    wasWet = wet; env = { time, weather };
    C.w = !nat || weather === 'fog' ? 0 : time === 'night' ? .1 : time === 'day' ? .3 : .22;
    baseMist = !earthly || weather === 'fog' || weather === 'snow' ? 0 : (time === 'morning' ? .65 : time === 'evening' ? .28 : wet ? .3 : 0) * mistS;
    const top = world.skyMat.uniforms.top.value, hor = world.skyMat.uniforms.hor.value, c = hor.clone().lerp(top, .45).lerp(new THREE.Color(.42, .58, .85), .25);
    if (time === 'night') c.multiplyScalar(.5);
    C.x = c.r; C.y = c.g; C.z = c.b;
  };

  // ---------- Kontaktschatten unter dem Rad ----------
  const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(.55, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: world.Q.shadow ? .32 : .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, fog: false }));
  blob.scale.set(.75, 1, 2.1); blob.position.y = -.075; blob.renderOrder = 2; world.rider.root.add(blob);

  // ---------- Verwischte Räder ----------
  const discs = [], discGeo = new THREE.CircleGeometry(.3, 24);
  const discMat = new THREE.MeshBasicMaterial({ color: 0x9aa0a8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  for (const w of world.rider.wheels || []) { const m = new THREE.Mesh(discGeo, discMat); m.rotation.y = Math.PI / 2; w.add(m); discs.push(m); }

  // ---------- Windlinien ----------
  const NS = low ? 0 : 36, sPos = new Float32Array(NS * 6), streak = []; let lines = null;
  if (NS) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false })); lines.frustumCulled = false; lines.visible = false; root.add(lines); for (let i = 0; i < NS; i++) streak.push({ p: V(0, -1e4, 0) }); }

  // ---------- Laub (Böen und hohes Tempo) ----------
  const leafy = earthly && !COLD.has(key) && !th.dry && !th.cactus && !['desert', 'egypt', 'savanna'].includes(key);
  const NL = leafy && !low ? 26 : 0, leaves = []; let leafIM = null;
  if (NL) { const lc = key === 'autumn' ? ['#d9822b', '#c4452a', '#e8b33c', '#8c4a22'] : ['#6f9a3a', '#9fbf4a', '#c9b13c', '#5e7f2f'];
    leafIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(.13, .09), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), NL); leafIM.frustumCulled = false; const c3 = new THREE.Color();
    for (let i = 0; i < NL; i++) { leafIM.setColorAt(i, c3.set(lc[i % lc.length])); leaves.push({ p: V(0, -1e4, 0), v: V(), r: V(q() * 6, q() * 6, q() * 6), s: V(2 + q() * 5, 1 + q() * 4, 2 + q() * 4), on: false }); }
    leafIM.visible = false; root.add(leafIM); }
  let gustT = 12 + q() * 20, gust = 0;

  // ---------- Gischt am Hinterrad ----------
  const NP = low ? 0 : 70, spP = new Float32Array(NP * 3), spV = []; let spray = null, spI = 0;
  if (NP) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(spP, 3)); spray = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd7e3ee, size: .07, transparent: true, opacity: .55, depthWrite: false })); spray.frustumCulled = false; spray.visible = false; root.add(spray); for (let i = 0; i < NP; i++) { spV.push(V(0, 0, 0)); spP[i * 3 + 1] = -1e4; } }

  // ---------- Regenbogen ----------
  let bow = null;
  if (earthly) {
    bow = new THREE.Mesh(new THREE.RingGeometry(1040, 1150, 96, 1, 0, Math.PI), addMat({ uniforms: { k: { value: 0 } },
      vertexShader: 'varying float vR; void main(){ vR = (length(position.xy) - 1040.0) / 110.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float k; varying float vR; vec3 hsv(float h){ return clamp(abs(mod(h*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0,0.0,1.0); } void main(){ float a = sin(3.14159*clamp(vR,0.0,1.0)); gl_FragColor = vec4(hsv((1.0-vR)*0.78) * a * k * 0.6, 0.0); }' }));
    bow.renderOrder = -8; bow.visible = false; bow.frustumCulled = false; root.add(bow);
  }

  // ---------- Polarlicht ----------
  let aurora = null;
  if (NORTH.has(key) || (R.lat != null && Math.abs(R.lat) > 56)) {
    aurora = new THREE.Mesh(new THREE.CylinderGeometry(2600, 2600, 1600, 96, 1, true), addMat({ uniforms: { t: { value: 0 }, k: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float t; uniform float k; varying vec2 vU;
        void main(){ float x = vU.x * 40.0, y = vU.y;
          float b = sin(x + t * .25 + sin(x * .37 + t * .13) * 3.0) * .5 + .5; b = pow(b, 3.0) + .35 * (sin(x * 3.1 - t * .6) * .5 + .5);
          float h = smoothstep(.12, .3, y) * pow(1.0 - y, 1.6) * (0.35 + 0.65 * smoothstep(-.2, 1.0, sin(vU.x * 12.566 + t * .05)));
          vec3 c = mix(vec3(.15, 1.0, .55), vec3(.55, .3, 1.0), smoothstep(.35, .85, y));
          gl_FragColor = vec4(c * b * h * k * 1.5, 0.0); }` }));
    aurora.renderOrder = -9; aurora.visible = false; aurora.frustumCulled = false; root.add(aurora);
  }

  // ---------- Vogelschwarm am Wegrand, der beim Näherkommen auffliegt ----------
  const flockSpots = [];
  if (earthly && !low && !['desert', 'egypt'].includes(key)) for (let d = 900 + q() * 600; d < R.total - 200; d += 1300 + q() * 1200) if (!R.tunnelAt?.(d, 40) && !R.townAt?.(d)) flockSpots.push({ d, s: q() < .5 ? -1 : 1, done: -1 });
  const birds = [];
  if (flockSpots.length) {
    const bm = new THREE.MeshLambertMaterial({ color: key === 'coast' || key === 'pirate' ? '#e9edf0' : '#3a3530', side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) { const g = new THREE.Group(), body = new THREE.Mesh(new THREE.ConeGeometry(.06, .26, 5).rotateX(-Math.PI / 2), bm); g.add(body);
      const wl = new THREE.Mesh(new THREE.PlaneGeometry(.24, .1).translate(-.12, 0, 0).rotateX(-Math.PI / 2), bm), wr = wl.clone(); wr.scale.x = -1; g.add(wl, wr); g.userData = { wl, wr, o: V(q() * 2 - 1, 0, q() * 3 - 1.5), ph: q() * 6, v: V() }; g.scale.setScalar(1.6); g.visible = false; root.add(g); birds.push(g); }
  }
  let flock = null; T.spots = flockSpots;

  // ---------- Schmetterlinge ----------
  const NB = earthly && !low && !COLD.has(key) && !th.dry ? 8 : 0, flies = [];
  for (let i = 0; i < NB; i++) { const m = new THREE.MeshBasicMaterial({ color: ['#f5c542', '#ffffff', '#ff8a3d', '#7fb8ff', '#ff6fb1'][i % 5], side: THREE.DoubleSide }), g = new THREE.Group();
    const wl = new THREE.Mesh(new THREE.PlaneGeometry(.09, .07).translate(-.045, 0, 0), m), wr = wl.clone(); wr.scale.x = -1; g.add(wl, wr); g.userData = { wl, wr, ph: q() * 6, d: -1e9, lat: 0, y: 0 }; g.visible = false; root.add(g); flies.push(g); }

  // ---------- Konfetti im Ziel ----------
  const NC = low ? 90 : 220, cP = new Float32Array(NC * 3), cC = new Float32Array(NC * 3), cV = []; const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.BufferAttribute(cP, 3)); cg.setAttribute('color', new THREE.BufferAttribute(cC, 3));
  const conf = new THREE.Points(cg, new THREE.PointsMaterial({ size: .22, vertexColors: true, transparent: true, opacity: 1, depthWrite: false })); conf.visible = false; conf.frustumCulled = false; root.add(conf); let confT = 0;
  { const c3 = new THREE.Color(), cols = ['#ef4458', '#f5c542', '#3fa7f5', '#4fd18b', '#ffffff', '#b06cf0']; for (let i = 0; i < NC; i++) { c3.set(cols[i % cols.length]); cC.set([c3.r, c3.g, c3.b], i * 3); cV.push(V()); } }
  const finishD = R.loop ? 8 : R.total - 6;
  const confetti = d => { const h = R.headAt(d), x = R.xAt(d), z = R.zAt(d), y = R.eleAt(d) + 4.6;
    for (let i = 0; i < NC; i++) { const u = (q() - .5) * 10, w = (q() - .5) * 14; cP.set([x + Math.cos(h) * u + Math.sin(h) * w, y + q() * 1.5, z + Math.sin(h) * u - Math.cos(h) * w], i * 3); cV[i].set((q() - .5) * 3, 1 + q() * 3, (q() - .5) * 3); }
    cg.attributes.position.needsUpdate = true; conf.visible = true; confT = 0; };

  // ---------- Höhepunkt Gipfel ----------
  T.summit = (st, c) => {
    const e = R.eleAt(c?.to ?? st.dist);
    if (earthly && relief > 220) { sea = 1; seaY = e - Math.max(70, Math.min(260, relief * .3)); } // Wolkenmeer unter dir
    if (st?.free !== false && !calm()) slowT = 2.6; // kurze Zeitlupe (nur freie Fahrt)
  };

  let prevD = null, prevV = 0, accS = 0, t = 0;
  const fwd = V(), side = V(), tmp = V(), cam = V(), m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), one = V(1, 1, 1);
  T.update = (st, dt, inTun) => {
    dt = Math.min(dt || 0, .1); t += dt; const v = st.v || 0, d = st.dist, dm = R.loop ? ((d % R.total) + R.total) % R.total : d, h = R.headAt(dm), night = env.time === 'night';
    const wet = env.weather === 'rain' || env.weather === 'storm', reduce = calm();
    fwd.set(Math.sin(h), 0, -Math.cos(h)); side.set(Math.cos(h), 0, Math.sin(h)); cam.copy(world.camera.position);
    // Nebel und Dunst
    mistBoost = Math.max(0, mistBoost - dt / 90); sea = Math.max(0, sea - dt / 40);
    const mist = Math.max(baseMist + mistBoost * .35 * mistS, sea * .9);
    A.w = inTun ? 0 : mist; A.x = sea * .9 > baseMist + mistBoost * .35 * mistS ? seaY : mistY; A.y = sea > 0 ? 45 : mistR;
    // Zeitlupe am Gipfel
    if (slowT > 0) { slowT -= dt / Math.max(.3, world.slowmo || 1); const u = 1 - Math.max(0, slowT) / 2.6; world.slowmo = 1 - .55 * Math.sin(Math.PI * u); if (slowT <= 0) world.slowmo = 1; }
    // Tempo: Beschleunigung/Bremsen → Sichtfeld, Abfahrt → Tempolinien
    const acc = dt > 0 ? (v - prevV) / dt : 0; prevV = v; accS += (Math.max(-3, Math.min(3, acc)) - accS) * Math.min(1, dt * 3);
    world.accK = reduce ? 0 : Math.max(-3, Math.min(3.5, accS * 1.6));
    T.speedK = reduce ? 0 : sm(11, 17, v) * .45;
    // Lichtstrahlen
    let rk = 0;
    if (world.post && !inTun && !night && !th.indoor && !th.underwater && (env.weather === 'clear' || env.weather === 'cloudy')) {
      tmp.copy(cam).addScaledVector(world.sunDir, 1000).project(world.camera);
      if (tmp.z < 1) { rk = sm(1.6, .85, Math.max(Math.abs(tmp.x), Math.abs(tmp.y))) * (env.time === 'day' ? .5 : .95) * (env.weather === 'cloudy' ? .45 : 1); T.rays.x = tmp.x * .5 + .5; T.rays.y = tmp.y * .5 + .5; }
    }
    T.rays.k += (rk - T.rays.k) * Math.min(1, dt * 2.5); T.rays.c = world.sun.color;
    // Regentropfen auf der Linse
    const dk = wet && !inTun && world.view !== 4 ? (env.weather === 'storm' ? 1 : .7) : 0; T.drops += (dk - T.drops) * Math.min(1, dt * (dk ? .5 : 1.5));
    // Kontaktschatten, Räder
    blob.visible = world.rider.root.visible; discMat.opacity = sm(4, 11, v) * .38;
    // Windlinien
    if (lines) { const sk = Math.max(T.speedK * 2, gust * .6); lines.visible = sk > .02 && !inTun;
      if (lines.visible) { lines.material.opacity = sk * .35; const len = .4 + v * .07;
        for (let i = 0; i < NS; i++) { const s = streak[i], rel = tmp.copy(s.p).sub(cam), ah = rel.dot(fwd);
          if (ah < -2 || ah > 45 || Math.abs(rel.dot(side)) > 9) s.p.copy(cam).addScaledVector(fwd, 15 + q() * 30).addScaledVector(side, (q() < .5 ? -1 : 1) * (1.2 + q() * 6)).setY(cam.y - 1 + q() * 3.2);
          s.p.addScaledVector(fwd, -4 * dt);
          sPos.set([s.p.x, s.p.y, s.p.z, s.p.x - fwd.x * len, s.p.y, s.p.z - fwd.z * len], i * 6); }
        lines.geometry.attributes.position.needsUpdate = true; } }
    // Böen mit Laub
    gustT -= dt; if (gustT <= 0) { gustT = 18 + q() * 30; gust = 1; } gust = Math.max(0, gust - dt / 5);
    if (leafIM) { const on = !inTun && (T.speedK > .05 || gust > .05) && !night; let any = false;
      for (let i = 0; i < NL; i++) { const L = leaves[i], rel = tmp.copy(L.p).sub(cam), ah = rel.dot(fwd);
        if (on && (!L.on || ah < -3 || ah > 40 || L.p.y < R.eleAt(dm) - 2)) { L.on = true; L.p.copy(cam).addScaledVector(fwd, 6 + q() * 26).addScaledVector(side, (q() - .5) * 14).setY(cam.y + 1 + q() * 3); L.v.copy(side).multiplyScalar((q() < .5 ? -1 : 1) * (1 + gust * 3)).setY(-.6 - q() * .5); }
        else if (!on && (ah < -3 || ah > 40)) L.on = false;
        if (!L.on) { m4.makeScale(0, 0, 0); leafIM.setMatrixAt(i, m4); continue; }
        any = true; L.p.addScaledVector(L.v, dt); L.p.y += Math.sin(t * 3 + L.r.x) * .4 * dt; L.r.addScaledVector(L.s, dt);
        m4.compose(L.p, qt.setFromEuler(eu.set(L.r.x, L.r.y, L.r.z)), one); leafIM.setMatrixAt(i, m4); }
      leafIM.visible = any; if (any) leafIM.instanceMatrix.needsUpdate = true; }
    // Gischt am Hinterrad
    if (spray) { const on = wet && v > 3 && !inTun && (R.surface || 'asphalt') !== 'gym' && world.rider.root.visible;
      if (on) { const n = Math.min(4, Math.round(v * .35)); for (let k = 0; k < n; k++) { const i = spI++ % NP; tmp.set((q() - .5) * .08, .08, .6); world.rider.root.localToWorld(tmp); spP.set([tmp.x, tmp.y, tmp.z], i * 3); spV[i].copy(fwd).multiplyScalar(-(v * .25 + q() * 1.5)).addScaledVector(side, (q() - .5) * .8).setY(1.2 + q() * 1.6); } }
      if (on || spray.visible) { let alive = false; for (let i = 0; i < NP; i++) { if (spP[i * 3 + 1] < -1e3) continue; spV[i].y -= 9.8 * dt; spP[i * 3] += spV[i].x * dt; spP[i * 3 + 1] += spV[i].y * dt; spP[i * 3 + 2] += spV[i].z * dt; if (spV[i].y < -4) spP[i * 3 + 1] = -1e4; else alive = true; }
        spray.visible = alive; spray.geometry.attributes.position.needsUpdate = true; } }
    // Regenbogen
    if (bow) { rainbowT = Math.max(0, rainbowT - dt); const k = sm(80, 70, rainbowT) * sm(0, 15, rainbowT) * (inTun || night ? 0 : 1); bow.visible = k > .01;
      if (bow.visible) { bow.material.uniforms.k.value = k; tmp.set(-world.sunDir.x, 0, -world.sunDir.z).normalize(); bow.position.copy(cam).addScaledVector(tmp, 1700); bow.position.y -= 260; bow.lookAt(cam); } } // Gegenpunkt der Sonne knapp unter dem Horizont: ein großer, gut sichtbarer Bogen
    // Polarlicht
    if (aurora) { const k = night && env.weather === 'clear' && !inTun ? 1 : 0, u = aurora.material.uniforms; u.k.value += (k - u.k.value) * Math.min(1, dt); aurora.visible = u.k.value > .01; u.t.value = t;
      if (aurora.visible) { aurora.position.set(cam.x, cam.y + 620, cam.z); } }
    // Vogelschwarm
    if (birds.length) {
      if (!flock) { const f = flockSpots.find(f => f.done !== Math.floor((st.odo ?? d) / R.total) && f.d - dm > 20 && f.d - dm < 140); if (f) { flock = { f, state: 0, t: 0 }; const fh = R.headAt(f.d);
        birds.forEach((b, i) => { const U = b.userData, lat = f.s * (W + 1.3 + U.o.x * .9), dd = f.d + U.o.z * 2; b.position.set(R.xAt(dd) + Math.cos(fh) * lat, R.heightAt(R.xAt(dd) + Math.cos(fh) * lat, R.zAt(dd) + Math.sin(fh) * lat) + .05, R.zAt(dd) + Math.sin(fh) * lat); b.rotation.set(0, -fh + (q() - .5) * 2, 0); b.visible = true; const aw = f.s * (2 + q() * 2); U.v.set(Math.cos(fh) * aw, 3 + q() * 2.5, Math.sin(fh) * aw).addScaledVector(V(Math.sin(fh), 0, -Math.cos(fh)), 4 + q() * 4); }); } }
      if (flock) { const F = flock; F.t += dt; const gap = F.f.d - dm;
        if (F.state === 0 && gap < 22) { F.state = 1; F.t = 0; world.onSet?.('flock', .9); }
        birds.forEach(b => { const U = b.userData;
          if (F.state === 0) { b.position.y += Math.sin(t * 9 + U.ph) > .9 ? .004 : 0; U.wl.rotation.z = U.wr.rotation.z = 0; }
          else { U.v.y += .4 * dt; b.position.addScaledVector(U.v, dt); b.rotation.y = Math.atan2(-U.v.x, -U.v.z); const fl = Math.sin(t * 22 + U.ph) * .9; U.wl.rotation.z = fl; U.wr.rotation.z = -fl; } });
        if (gap < -60 || F.t > 9 || gap > 200) { birds.forEach(b => { b.visible = false; }); F.f.done = Math.floor((st.odo ?? d) / R.total); flock = null; } }
    }
    // Schmetterlinge
    if (NB) { const on = env.time !== 'night' && !wet && env.weather !== 'snow' && !inTun;
      flies.forEach((f, i) => { const U = f.userData; if (!on) { f.visible = false; return; }
        if (U.d < dm - 8 || U.d > dm + 90) { U.d = dm + 25 + q() * 60; U.lat = (q() < .5 ? -1 : 1) * (W + 1 + q() * 5); U.y = .4 + q() * 1.1; }
        const dd = U.d + Math.sin(t * .7 + U.ph) * 1.5, hh = R.headAt(dd), lat = U.lat + Math.sin(t * 1.1 + U.ph * 2) * .8, x = R.xAt(dd) + Math.cos(hh) * lat, z = R.zAt(dd) + Math.sin(hh) * lat;
        f.position.set(x, R.heightAt(x, z) + U.y + Math.sin(t * 2.3 + U.ph) * .25, z); f.rotation.y = t * .6 + U.ph; const fl = Math.sin(t * 18 + U.ph) * 1.1; U.wl.rotation.y = fl; U.wr.rotation.y = -fl; f.visible = true; }); }
    // Konfetti im Ziel
    if (prevD != null && d > prevD && d - prevD < 40) { const tg = finishD - 14; // kurz vor dem Bogen auslösen: du fährst durch den Konfettiregen
      const hit = R.loop ? Math.floor((prevD - tg) / R.total) < Math.floor((d - tg) / R.total) && (st.odo ?? d) > R.total * .5 : prevD < tg && d >= tg;
      if (hit) confetti(finishD); }
    prevD = d;
    if (conf.visible) { confT += dt; for (let i = 0; i < NC; i++) { const vv = cV[i]; vv.y = Math.max(-1.3, vv.y - 3 * dt); cP[i * 3] += (vv.x + Math.sin(t * 4 + i) * .6) * dt; cP[i * 3 + 1] += vv.y * dt; cP[i * 3 + 2] += (vv.z + Math.cos(t * 3 + i) * .6) * dt; }
      cg.attributes.position.needsUpdate = true; conf.material.opacity = Math.max(0, 1 - Math.max(0, confT - 4) / 2); if (confT > 6) conf.visible = false; }
  };
  T.dispose = () => { A.w = 0; C.w = 0; world.accK = 0; scene.remove(root); world.rider?.root.remove(blob); for (const m of discs) m.parent?.remove(m); blob.geometry.dispose(); blob.material.dispose(); blobTex.dispose(); discMat.dispose(); discGeo.dispose();
    root.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); };
  return T;
}
