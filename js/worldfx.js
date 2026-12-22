// "Lebendige Welt": Effekte mit sehr wenig Rechenaufwand
// - Wolkenschatten wandern über das Gelände (ein paar Sinus-Zeilen im Gelände-Shader)
// - Bäume und Gras wiegen sich im Wind (Verschiebung im Vertex-Shader, keine zusätzlichen Objekte)
// - nasse Straße glänzt bei Regen, Gegenlicht bei tief stehender Sonne
// - Partikel je Landschaft: Laub im Wald, Pollen auf Wiesen, Staub auf Schotter und Mond, Schnee im Hochgebirge
// - Zuschauer an Gipfeln, die jubeln und hüpfen, wenn du vorbeikommst
import * as THREE from 'three';

export const U = { time: { value: 0 }, wind: { value: 1 }, clouds: { value: 1 }, wet: { value: 0 }, water: { value: .85 }, snow: { value: 0 }, cap: { value: 0 }, warm: { value: 0 } };
// Spiegelnde Fläche: Der Alpha-Wert über 1 sagt der Nachbearbeitung, wie stark hier gespiegelt wird (nur auf deckenden Flächen)
export function mirror(mat, u, key) {
  mat.transparent = false; mat.opacity = 1;
  mat.onBeforeCompile = sh => { sh.uniforms.uMir = u; sh.fragmentShader = 'uniform float uMir;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = 1.0 + uMir;'); };
  mat.customProgramCacheKey = () => 'mirror' + (key || ''); mat.needsUpdate = true;
}
// Häuserfenster leuchten abends, nachts und im Winter warm
export function warmWindows(mat) {
  mat.onBeforeCompile = sh => { sh.uniforms.uWarm = U.warm; sh.vertexShader = 'varying float vHs;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHs = 0.0;\n #ifdef USE_INSTANCING\n vHs = fract(instanceMatrix[3].x * .731 + instanceMatrix[3].z * .377);\n #endif');
    sh.fragmentShader = 'uniform float uWarm;\nvarying float vHs;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float w = 1.0 - smoothstep(.16, .3, texture2D(map, vMapUv).g); vec2 c = floor(vMapUv * 3.2); float on = step(.38, fract(sin(dot(c, vec2(12.9, 78.2)) + vHs * 40.0) * 437.5)); totalEmissiveRadiance += w * on * uWarm * vec3(1.0, .56, .2); }'); };
  mat.customProgramCacheKey = () => 'warmwin'; mat.needsUpdate = true;
}

// Wolkenschatten im Gelände
export function cloudShadows(mat) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.time; sh.uniforms.uClouds = U.clouds; sh.uniforms.uSnow = U.snow;
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vWp;\nuniform float uTime;\nuniform float uClouds;
uniform float uSnow;
      float mH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float mN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(mH(i), mH(i+vec2(1.0,0.0)), f.x), mix(mH(i+vec2(0.0,1.0)), mH(i+vec2(1.0,1.0)), f.x), f.y); }
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      // Wiese lebendiger: große und kleine Flecken, trockenere Stellen leicht gelblich; Schnee und Fels bleiben ruhig
      { float grn = clamp((max(vColor.r, vColor.g) / max(vColor.b, .01) - 1.15) * 1.6, 0.0, 1.0);
        float a = mN(vWp.xz * .055), b = mN(vWp.xz * .31 + 7.0), d = mN(vWp.xz * 1.7);
        diffuseColor.rgb *= mix(1.0, 1.3 * (.78 + .24 * a + .16 * b + .14 * d), grn);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.22, 1.06, .72), grn * smoothstep(.5, .85, a * .6 + b * .4) * .8); }`).replace('#include <opaque_fragment>', `#include <opaque_fragment>
      vec2 cp = vWp.xz * 0.0045 + vec2(uTime * 0.018, uTime * 0.011);
      float c = sin(cp.x) * sin(cp.y * 1.3) + 0.55 * sin(cp.x * 2.3 + cp.y * 1.7 + 1.3) + 0.3 * sin(cp.y * 3.7 - cp.x * 1.1);
      gl_FragColor.rgb *= mix(1.0, 0.74, smoothstep(0.45, 0.95, c) * uClouds);
      // Schnee: heller, bläulich in den Senken, dazu feine Windwellen und Glitzer, der beim Vorbeifahren aufblitzt
      { float sn = uSnow * smoothstep(.55, .78, min(vColor.r, vColor.b));
        if (sn > .01) { float w = mN(vWp.xz * vec2(.22, .6)) * .6 + mN(vWp.xz * 1.6) * .4, d = length(vViewPosition);
          gl_FragColor.rgb *= mix(vec3(1.0), mix(vec3(1.02, 1.14, 1.34), vec3(1.46, 1.44, 1.42), smoothstep(.25, .72, w)), sn);
          vec2 g = vWp.xz * 9.0, id = floor(g); float r = mH(id), tw = fract(r * 7.0 + dot(normalize(vViewPosition), vec3(5.0, 9.0, 3.0)) * 2.2 + uTime * .05);
          float sp = step(.965, r) * smoothstep(.09, .0, abs(tw - .5)) * smoothstep(.34, .06, length(fract(g) - .5)) * smoothstep(26.0, 5.0, d); gl_FragColor.rgb += sn * sp * vec3(2.6, 2.8, 3.2); } }`);
  };
  mat.customProgramCacheKey = () => 'cloudshadow';
  mat.needsUpdate = true;
}
// Wind: je höher über dem Boden, desto mehr Ausschlag; jede Pflanze schwingt etwas anders
export function windSway(mat) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.time; sh.uniforms.uWind = U.wind; sh.uniforms.uCap = U.cap;
    sh.vertexShader = 'uniform float uTime;\nuniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.17 + instanceMatrix[3].z * 0.13;
        float hh = max(position.y - 0.6, 0.0);
        transformed.x += (sin(uTime * 1.7 + ph) + 0.4 * sin(uTime * 4.1 + ph * 2.0)) * hh * 0.022 * uWind;
        transformed.z += cos(uTime * 1.3 + ph) * hh * 0.014 * uWind;
      #endif
      vSnY = normalize(mat3(modelMatrix) * normal).y; vSnH = position.y;`).replace('#include <common>', '#include <common>\nvarying float vSnY;\nvarying float vSnH;');
    // Schneehauben: was nach oben zeigt, ist weiß
    sh.fragmentShader = 'uniform float uCap;\nvarying float vSnY;\nvarying float vSnH;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .97, 1.0), uCap * smoothstep(.12, .5, vSnY) * step(.8, vSnH));').replace('#include <opaque_fragment>', 'outgoingLight *= 1.0 + uCap * .35 * smoothstep(.12, .5, vSnY);\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'windsway';
  mat.needsUpdate = true;
}

// Gegenlicht: zwei weiche Leuchtflecken in Richtung Sonne
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,240,210,1)'); g.addColorStop(.25, 'rgba(255,220,170,.45)'); g.addColorStop(1, 'rgba(255,200,150,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function makeFlare(scene) {
  const tex = glowTex(), mk = (s, o) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, transparent: true, opacity: o, depthWrite: false, depthTest: false, fog: false })); sp.scale.set(s, s, 1); sp.renderOrder = 10; scene.add(sp); return sp; };
  return { main: mk(520, .55), ghost: mk(140, .25), ghost2: mk(70, .2) };
}
export function updateFlare(F, cam, sunDir, on) {
  const v = new THREE.Vector3(), fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
  const k = on ? Math.max(0, fwd.dot(sunDir) - .55) / .45 : 0;
  for (const s of [F.main, F.ghost, F.ghost2]) s.visible = k > .01;
  if (k <= .01) return;
  v.copy(cam.position).addScaledVector(sunDir, 3000); F.main.position.copy(v); F.main.material.opacity = .6 * k;
  // Geisterflecken auf der Linie Sonne → Bildmitte
  const center = cam.position.clone().addScaledVector(fwd, 3000);
  F.ghost.position.copy(v).lerp(center, 1.45); F.ghost.material.opacity = .22 * k;
  F.ghost2.position.copy(v).lerp(center, 1.8); F.ghost2.material.opacity = .18 * k;
}

// Partikel rund um die Kamera
const PK = { leaves: ['#d98a2b', '#b5651d', '#8fae3a', '#e0b030'], pollen: ['#ffffff', '#fff6c8'], dust: ['#b9a689', '#a08a6a'], moon: ['#c8cacf'], snow: ['#ffffff'], bubbles: ['#cfefff', '#a8e4ff'], petals: ['#ffc1db', '#ffd6e7', '#ffffff'], autumn: ['#e2762a', '#c9452a', '#e8b12f', '#a85a2a'], sprinkles: ['#ff4fa3', '#ffd23f', '#6fe0ff', '#9a7bff', '#5affb0'] };
export function makeParticles(scene, kind, n = 260) {
  if (!kind) return null;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), vel = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n; i++) { pos.set([(Math.random() - .5) * 40, Math.random() * 12, (Math.random() - .5) * 40], i * 3); c.set(PK[kind][i % PK[kind].length]); col.set([c.r, c.g, c.b], i * 3); vel.set([(Math.random() - .5) * .6, kind === 'leaves' ? -.5 - Math.random() * .5 : kind === 'snow' ? -.8 : kind === 'bubbles' ? .6 + Math.random() * .9 : kind === 'petals' || kind === 'autumn' ? -.35 - Math.random() * .35 : kind === 'sprinkles' ? -.35 - Math.random() * .3 : (Math.random() - .3) * .25, (Math.random() - .5) * .6], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // runde, weiche Punkte statt Quadrate
  const dot = document.createElement('canvas'); dot.width = dot.height = 32; { const x = dot.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(kind === 'bubbles' ? .55 : .6, kind === 'bubbles' ? 'rgba(255,255,255,.25)' : '#fff'); gr.addColorStop(kind === 'bubbles' ? .8 : .75, kind === 'bubbles' ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); }
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), alphaTest: .02, size: kind === 'leaves' || kind === 'autumn' ? .13 : kind === 'petals' ? .1 : kind === 'pollen' ? .05 : kind === 'bubbles' ? .1 : kind === 'sprinkles' ? .09 : .07, vertexColors: true, transparent: true, opacity: kind === 'dust' || kind === 'moon' ? .55 : .9, depthWrite: false }));
  pts.frustumCulled = false; scene.add(pts);
  return { pts, vel, n, kind, base: new THREE.Vector3(), t: 0 };
}
export function updateParticles(P, cam, dt, v, ground) {
  if (!P) return;
  const a = P.pts.geometry.attributes.position.array, cx = cam.position.x, cy = ground ?? cam.position.y - 2, cz = cam.position.z; P.t += dt;
  for (let i = 0; i < P.n; i++) {
    const k = i * 3;
    a[k] += (P.vel[k] + Math.sin(P.t * 1.3 + i) * .3) * dt; a[k + 1] += P.vel[k + 1] * dt; a[k + 2] += (P.vel[k + 2] + Math.cos(P.t + i * .7) * .3) * dt;
    // aus dem Würfel um die Kamera gefallen: auf der anderen Seite neu einsetzen
    let x = a[k] - cx, y = a[k + 1] - cy, z = a[k + 2] - cz;
    if (x > 20) a[k] -= 40; else if (x < -20) a[k] += 40;
    if (z > 20) a[k + 2] -= 40; else if (z < -20) a[k + 2] += 40;
    if (y < -.5) a[k + 1] = cy + (P.kind === 'dust' || P.kind === 'moon' ? Math.random() * 1.5 : 8 + Math.random() * 4); else if (y > 14) a[k + 1] = cy + Math.random();
  }
  P.pts.geometry.attributes.position.needsUpdate = true;
  // Staub nur bei Fahrt sichtbar, je schneller desto mehr
  if (P.kind === 'dust' || P.kind === 'moon') P.pts.material.opacity = Math.min(.6, .1 + v * .05);
}
export const particleKind = th => th.particles || (th.underwater ? 'bubbles' : th.candy ? 'sprinkles' : th.moon ? 'moon' : th.cactus || th.dry ? 'dust' : th.snow < 2000 ? 'snow' : th.trees >= .8 ? 'leaves' : 'pollen');

// Zuschauer an den letzten 300 m jedes Anstiegs
export function makeSpectators(world, R, mat) {
  const fin = R.loop ? R.total : R.total - 6, W = R.roadW || 3.3; // Zielspalier: zum Ziel hin dichter und enger an der Straße
  if (!R.climbs.length && R.total < 1500) return null;
  const body = new THREE.CapsuleGeometry(.22, .7, 3, 6).translate(0, .62, 0), head = new THREE.SphereGeometry(.17, 8, 6).translate(0, 1.38, 0);
  const merged = mergeGeo([body, head]);
  const list = [];
  for (const c of R.climbs) for (let d = Math.max(c.from, c.to - 300); d < c.to; d += 7 + Math.random() * 6) for (const s of [-1, 1]) if (Math.random() < .8) list.push({ d, lat: s * (4.4 + Math.random() * 2.2) });
  if (R.total >= 1500 && !R.theme?.indoor && !R.theme?.underwater) for (let d = fin - 170; d < fin - 2; ) { const u = (fin - d) / 170; for (const s of [-1, 1]) for (let r = 0; r < (u < .4 ? 2 : 1); r++) if (Math.random() < .85) list.push({ d, lat: s * (W + .9 + u * 2.4 + r * .75 + Math.random() * .3) }); d += 2.2 + u * 4; }
  if (!list.length) return null;
  const im = new THREE.InstancedMesh(merged, new THREE.MeshLambertMaterial(), list.length), m4 = new THREE.Matrix4(), cols = ['#ef4458', '#3fa7f5', '#f5c542', '#4fd18b', '#ff6a3d', '#f2f4f6', '#7b4fd6', '#1b1e22'];
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
  const c3 = new THREE.Color();
  list.forEach((p, i) => { const x = R.xAt(p.d), z = R.zAt(p.d), h = R.headAt(p.d), px = x + Math.cos(h) * p.lat, pz = z + Math.sin(h) * p.lat; p.pos = new THREE.Vector3(px, R.heightAt(px, pz), pz); p.ph = Math.random() * 6; m4.makeTranslation(p.pos.x, p.pos.y, p.pos.z); im.setMatrixAt(i, m4); im.setColorAt(i, c3.set(cols[i % cols.length])); });
  im.castShadow = true; world.scene.add(im);
  return { im, list };
}
export function updateSpectators(SP, d, t, k = 0) {
  if (!SP) return;
  const m4 = new THREE.Matrix4(); let dirty = false;
  for (const [i, p] of SP.list.entries()) {
    const near = Math.abs(p.d - d) < 45 + k * 25, j = near ? Math.abs(Math.sin(t * (7 + k * 4) + p.ph)) * (.35 + k * .45) : 0; // mehr Watt → höhere Sprünge
    if (!near && !p.j) continue;
    p.j = j; m4.makeTranslation(p.pos.x, p.pos.y + j, p.pos.z); SP.im.setMatrixAt(i, m4); dirty = true;
  }
  if (dirty) SP.im.instanceMatrix.needsUpdate = true;
}
function mergeGeo(geos) {
  // einfache Zusammenführung ohne Zusatzbibliothek (nur Position und Normale)
  let n = 0, ni = 0; for (const g of geos) { n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = new Uint32Array(ni); let o = 0, oi = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    const I = g.index ? g.index.array : [...Array(g.attributes.position.count).keys()]; for (let k = 0; k < I.length; k++) idx[oi + k] = I[k] + o;
    o += g.attributes.position.count; oi += I.length;
  }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.setIndex(new THREE.BufferAttribute(idx, 1)); return m;
}
