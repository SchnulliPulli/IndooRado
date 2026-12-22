// Nachbearbeitung („Post-Processing“) wie in PC-/Konsolenspielen: Bloom (Leuchten heller Stellen), Farbstimmung
// pro Strecke, Vignette und im Sprint Tempolinien am Bildrand. Nur auf „Hoch“ und „Ultra“, abschaltbar.
// Die Szene wird linear in ein Float-Ziel gerendert; Tonemapping (ACES) und sRGB macht hier der Abschluss-Shader.
// Der Himmel schreibt Alpha 0 und wird unverändert übernommen (er war schon immer „roh“ auf dem Bildschirm).
import * as THREE from 'three';

// Farbstimmung: tint (Multiplikator), sat (Sättigung), con (Kontrast), warm (+ wärmer / − kühler), bloom (Stärke)
export const GRADES = {
  tuscany: { tint: [1.05, 1.0, .9], sat: 1.08, con: 1.04, bloom: .5 },
  lavender: { tint: [1.03, .97, 1.05], sat: 1.1, con: 1.02, bloom: .55 },
  sakura: { tint: [1.04, .98, 1.02], sat: 1.06, con: 1.0, bloom: .6 },
  desert: { tint: [1.07, 1.0, .86], sat: 1.05, con: 1.06, bloom: .45 },
  egypt: { tint: [1.08, 1.0, .85], sat: 1.06, con: 1.06, bloom: .45 },
  savanna: { tint: [1.07, .99, .87], sat: 1.08, con: 1.05, bloom: .45 },
  fjord: { tint: [.94, 1.0, 1.07], sat: .95, con: 1.05, bloom: .35 },
  viking: { tint: [.93, .99, 1.06], sat: .9, con: 1.08, bloom: .3 },
  winter: { tint: [.95, 1.0, 1.08], sat: .92, con: 1.03, bloom: .45 },
  himalaya: { tint: [.96, 1.0, 1.06], sat: .95, con: 1.06, bloom: .45 },
  glacier: { tint: [.94, 1.0, 1.08], sat: .95, con: 1.04, bloom: .45 },
  jungle: { tint: [.97, 1.04, .94], sat: 1.15, con: 1.05, bloom: .35 },
  tropical: { tint: [1.0, 1.03, 1.0], sat: 1.15, con: 1.04, bloom: .45 },
  pirate: { tint: [1.03, 1.02, .96], sat: 1.12, con: 1.04, bloom: .45 },
  coast: { tint: [.99, 1.01, 1.03], sat: 1.08, con: 1.03, bloom: .4 },
  candy: { tint: [1.04, .98, 1.04], sat: 1.22, con: 1.0, bloom: .7 },
  mushroom: { tint: [1.03, .97, 1.05], sat: 1.18, con: 1.02, bloom: .7 },
  clouds: { tint: [1.02, 1.0, 1.03], sat: 1.0, con: .98, bloom: .75 },
  lava: { tint: [1.1, .96, .86], sat: 1.12, con: 1.1, bloom: .9 },
  dino: { tint: [1.03, 1.03, .92], sat: 1.1, con: 1.06, bloom: .4 },
  space: { tint: [.96, .98, 1.08], sat: 1.05, con: 1.1, bloom: .85 },
  moon: { tint: [.97, .99, 1.04], sat: .8, con: 1.12, bloom: .6 },
  deepsea: { tint: [.88, 1.02, 1.1], sat: 1.05, con: 1.02, bloom: .8 },
  medieval: { tint: [1.04, 1.0, .92], sat: .98, con: 1.06, bloom: .35 },
  rome: { tint: [1.06, 1.0, .9], sat: 1.04, con: 1.05, bloom: .45 },
  autumn: { tint: [1.07, .99, .88], sat: 1.12, con: 1.05, bloom: .4 },
  spin: { tint: [1.04, .96, 1.08], sat: 1.15, con: 1.06, bloom: 1 },
  wonders: { tint: [1.03, 1.0, .96], sat: 1.08, con: 1.04, bloom: .5 },
};
const DEF = { tint: [1.01, 1.0, .98], sat: 1.06, con: 1.03, bloom: .4 };
export const gradeFor = key => GRADES[key] || DEF;

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// Abbildung linear → Bildschirm wie im Renderer (ACES Filmic von three.js, dann sRGB); Himmel (Alpha 0) bleibt roh
const MAP = `
vec3 pRRT(vec3 v){ vec3 a = v*(v+0.0245786)-0.000090537; vec3 b = v*(0.983729*v+0.4329510)+0.238081; return a/b; }
vec3 pAces(vec3 c){ const mat3 I = mat3(vec3(0.59719,0.07600,0.02840),vec3(0.35458,0.90834,0.13383),vec3(0.04823,0.01566,0.83777));
  const mat3 O = mat3(vec3(1.60475,-0.10208,-0.00327),vec3(-0.53108,1.10813,-0.07276),vec3(-0.07367,-0.00605,1.07602));
  c *= expo/0.6; c = I*c; c = pRRT(c); c = O*c; return clamp(c,0.0,1.0); }
vec3 pSrgb(vec3 c){ return mix(c*12.92, pow(c, vec3(1.0/2.4))*1.055-0.055, step(vec3(0.0031308), c)); }
vec3 pDisp(vec4 s){ vec3 m = pSrgb(pAces(max(s.rgb, 0.0))); return mix(s.rgb, m, clamp(s.a, 0.0, 1.0)); }`;

export class Post {
  // Farbstimmung zwischen zwei Landschaften mischen (Kombi-Strecken)
  setGrade(ka, kb, k) {
    const A = gradeFor(ka), B = gradeFor(kb), u = this.mFinal.uniforms, L = (a, b) => a + (b - a) * k;
    u.tint.value.set(L(A.tint[0], B.tint[0]), L(A.tint[1], B.tint[1]), L(A.tint[2], B.tint[2])); u.sat.value = L(A.sat, B.sat); u.con.value = L(A.con, B.con); u.bloom.value = L(A.bloom, B.bloom);
  }
  constructor(renderer, themeKey, opt = {}) {
    this.r = renderer; this.g = gradeFor(themeKey); this.ok = true;
    const ms = opt.aa ? 4 : 0, hf = { type: THREE.HalfFloatType, depthBuffer: true, samples: ms };
    this.rt = new THREE.WebGLRenderTarget(4, 4, hf);
    // Umgebungsverdeckung (weiche Kontaktschatten) braucht die Tiefe des Bildes
    this.aoOn = opt.ao !== false; this.aoK = 1;
    if (this.aoOn) { this.rt.depthTexture = new THREE.DepthTexture(4, 4); this.rt.depthTexture.type = THREE.UnsignedIntType; const ao = { type: THREE.HalfFloatType, depthBuffer: false }; this.a1 = new THREE.WebGLRenderTarget(4, 4, ao); this.a2 = new THREE.WebGLRenderTarget(4, 4, ao); }
    const lo = { type: THREE.HalfFloatType, depthBuffer: false };
    this.b1 = new THREE.WebGLRenderTarget(4, 4, lo); this.b2 = new THREE.WebGLRenderTarget(4, 4, lo); this.b3 = new THREE.WebGLRenderTarget(4, 4, lo);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad);
    const U = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
    // Hellpass (Viertelauflösung): nur was nach dem Tonemapping fast weiß ist, leuchtet
    this.mBright = new THREE.ShaderMaterial({ uniforms: U({ tex: null, expo: 1.05, thr: .78 }), vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
      fragmentShader: `uniform sampler2D tex; uniform float expo; uniform float thr; varying vec2 vUv; ${MAP}
        void main(){ vec3 c = pDisp(texture2D(tex, vUv)); float l = dot(c, vec3(.2126,.7152,.0722)); gl_FragColor = vec4(c * smoothstep(thr, 1.0, l), 1.0); }` });
    // Weichzeichner, getrennt waagerecht/senkrecht (9 Abgriffe über lineare Filterung)
    this.mBlur = new THREE.ShaderMaterial({ uniforms: U({ tex: null, dir: new THREE.Vector2() }), vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
      fragmentShader: `uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
        void main(){ vec3 c = texture2D(tex, vUv).rgb * .227;
          c += (texture2D(tex, vUv + dir*1.385).rgb + texture2D(tex, vUv - dir*1.385).rgb) * .316;
          c += (texture2D(tex, vUv + dir*3.231).rgb + texture2D(tex, vUv - dir*3.231).rgb) * .070;
          gl_FragColor = vec4(c, 1.0); }` });
    // Lichtstrahlen: vom Sonnenpunkt aus radial weichzeichnen, was Himmel ist (Alpha 0) – Bäume, Berge und Fahrer werfen so Strahlen
    this.mRays = new THREE.ShaderMaterial({ uniforms: U({ tex: null, sunP: new THREE.Vector2(.5, .5), aspect: 1 }), vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
      fragmentShader: `uniform sampler2D tex; uniform vec2 sunP; uniform float aspect; varying vec2 vUv;
        void main(){ vec2 dl = (vUv - sunP) * (0.85 / 32.0), uv = vUv; float acc = 0.0, w = 1.0;
          for (int i = 0; i < 32; i++) { float sky = 1.0 - clamp(texture2D(tex, uv).a, 0.0, 1.0); acc += sky * w; w *= 0.95; uv -= dl; }
          vec2 q = (vUv - sunP) * vec2(aspect, 1.0); float fall = exp(-dot(q, q) * 2.2);
          gl_FragColor = vec4(vec3(acc / 14.0 * fall), 1.0); }` });
    // Umgebungsverdeckung (halbe Auflösung): Punkte rund um jedes Pixel prüfen, wie sehr sie ihn verdecken; r = Licht, g = Entfernung
    this.mAo = new THREE.ShaderMaterial({ defines: { N: opt.aoN || 9 }, uniforms: U({ dep: null, nf: new THREE.Vector2(.1, 1000), prj: new THREE.Vector2(1, 1), px: new THREE.Vector2(), rad: 1.1 }), vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
      fragmentShader: `uniform sampler2D dep; uniform vec2 nf; uniform vec2 prj; uniform vec2 px; uniform float rad; varying vec2 vUv;
        float lin(float d){ return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }
        vec3 pos(vec2 uv){ float z = lin(texture2D(dep, uv).x); return vec3((uv * 2.0 - 1.0) / prj * z, -z); }
        void main(){ vec3 P = pos(vUv); float z = -P.z; if (z > 130.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
          vec3 ax = pos(vUv + vec2(px.x, 0.0)) - P, bx = P - pos(vUv - vec2(px.x, 0.0)), ay = pos(vUv + vec2(0.0, px.y)) - P, by = P - pos(vUv - vec2(0.0, px.y));
          vec3 n = normalize(cross(abs(ax.z) < abs(bx.z) ? ax : bx, abs(ay.z) < abs(by.z) ? ay : by));
          float rot = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, R = rad * (1.0 + z * .02), acc = 0.0;
          vec2 sc = min(vec2(.12), prj * R / z * .5);
          for (int i = 0; i < N; i++) { float k = (float(i) + .5) / float(N), a = rot + float(i) * 2.399963; vec3 v = pos(vUv + vec2(cos(a), sin(a)) * sc * sqrt(k)) - P;
            float vv = dot(v, v), f = max(0.0, 1.0 - vv / (R * R)); acc += f * f * max(0.0, dot(v, n) - .02 - z * .002) / (sqrt(vv) + .05); }
          float o = clamp(1.0 - acc * 2.3 / float(N), 0.0, 1.0); gl_FragColor = vec4(mix(o, 1.0, smoothstep(60.0, 130.0, z)), z, 0.0, 1.0); }` });
    // glätten, ohne über Kanten zu wischen
    this.mAoB = new THREE.ShaderMaterial({ uniforms: U({ tex: null, px: new THREE.Vector2() }), vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
      fragmentShader: `uniform sampler2D tex; uniform vec2 px; varying vec2 vUv;
        void main(){ vec2 c = texture2D(tex, vUv).rg; float s = 0.0, w = 0.0;
          for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec2 t = texture2D(tex, vUv + vec2(float(x), float(y)) * px).rg; float k = max(.001, 1.0 - abs(t.g - c.g) / (.15 + c.g * .04)); s += t.r * k; w += k; }
          gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }` });
    const g = this.g;
    this.mFinal = new THREE.ShaderMaterial({
      uniforms: U({ aoT: null, aoK: 0, shp: opt.sharp ?? .22, tpx: new THREE.Vector2(), tex: null, bloomT: null, expo: 1.05, bloom: g.bloom, tint: new THREE.Vector3(...g.tint), sat: g.sat, con: g.con, vig: .32, speed: 0, time: 0, aspect: 1, dark: 0, pulse: 0, raysT: null, raysK: 0, raysC: new THREE.Vector3(1, .9, .75), drops: 0 }),
      vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
      fragmentShader: `uniform sampler2D aoT; uniform float aoK; uniform float shp; uniform vec2 tpx; uniform sampler2D tex; uniform sampler2D bloomT; uniform float expo; uniform float bloom; uniform vec3 tint; uniform float sat; uniform float con;
        uniform float vig; uniform float speed; uniform float time; uniform float aspect; uniform float dark; uniform float pulse; uniform sampler2D raysT; uniform float raysK; uniform vec3 raysC; uniform float drops; varying vec2 vUv; ${MAP}
        float h1(float n){ return fract(sin(n)*43758.5453); }
        void main(){
          vec2 uv = vUv, p = uv - .5;
          // Regentropfen auf der Linse: kleine Linsen, die das Bild verzerren und langsam abrinnen
          float dropL = 0.0;
          if (drops > .01) { vec2 gq = vec2(uv.x * aspect, uv.y) * 6.0; vec2 id = floor(gq); float rn = h1(id.x * 13.1 + id.y * 71.7);
            float life = fract(time * (.06 + rn * .08) + rn * 5.0); vec2 c = vec2(h1(rn * 91.3) - .5, h1(rn * 37.9) - .5) * .5; c.y -= life * life * .35 * step(.55, rn);
            vec2 dd = fract(gq) - .5 - c; float rad = .09 + .09 * h1(rn * 17.3), m = smoothstep(rad, rad * .55, length(dd)) * step(.42, rn) * (1.0 - life) * drops;
            uv -= dd * m * .06; dropL = m; }
          // Sprint: leichte radiale Unschärfe zum Rand hin
          vec4 s = texture2D(tex, uv);
          if (speed > .01) { vec2 dv = p * .014 * speed; s = s*.4 + texture2D(tex, uv - dv)*.3 + texture2D(tex, uv - dv*2.0)*.3; }
          if (aoK > .01) { float ao = mix(1.0, texture2D(aoT, uv).r, aoK * clamp(s.a, 0.0, 1.0)); s.rgb *= ao; }
          vec3 bc = pDisp(s);
          // leicht nachschärfen (nur Oberflächen, nicht im Sprint; begrenzt, damit keine hellen Säume entstehen)
          if (shp > .01 && speed < .01) { vec3 nb = (pDisp(texture2D(tex, uv + vec2(tpx.x, 0.0))) + pDisp(texture2D(tex, uv - vec2(tpx.x, 0.0))) + pDisp(texture2D(tex, uv + vec2(0.0, tpx.y))) + pDisp(texture2D(tex, uv - vec2(0.0, tpx.y)))) * .25; bc += clamp((bc - nb) * shp, -.05, .05) * clamp(s.a, 0.0, 1.0); }
          vec3 c = bc + texture2D(bloomT, uv).rgb * bloom * (1.0 + pulse * .9); c *= 1.0 + pulse * .06;
          if (raysK > .01) c += texture2D(raysT, uv).r * raysK * raysC * .55;
          c += dropL * .06;
          // Farbstimmung
          float ga = mix(.35, 1.0, clamp(s.a, 0.0, 1.0)); c *= mix(vec3(1.0), tint, ga); float l = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(l), c, mix(1.0, sat, ga)); c = (c - .5) * con + .5;
          // Vignette (nachts etwas stärker)
          vec2 q = p * vec2(aspect, 1.0); float r = length(q);
          c *= 1.0 - (vig + dark*.12) * smoothstep(.45, 1.05, r);
          // Tempolinien: helle Striche, die vom Rand nach außen fliegen
          if (speed > .01) { float a = atan(q.y, q.x), seg = floor(a * 38.0), rnd = h1(seg);
            float ph = fract(time * (1.4 + rnd) + rnd * 7.0), rr = .42 + ph * .5;
            float line = smoothstep(1.0, 0.0, abs(r - rr) / (.05 + rnd*.08)) * step(.72, rnd) * smoothstep(.36, .6, r);
            float w = 1.0 - smoothstep(.04, .16, abs(fract(a * 38.0) - .5));
            c = mix(c, vec3(1.0), line * w * speed * .5); }
          gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }` });
    this.sp = 0; this.t = 0;
  }
  setSize() {
    const v = this.r.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(4, v.x), h = Math.max(4, v.y);
    if (w === this.w && h === this.h) return; this.w = w; this.h = h;
    this.rt.setSize(w, h); const bw = Math.max(2, w >> 2), bh = Math.max(2, h >> 2);
    if (this.aoOn) { const aw = Math.max(2, w >> 1), ah = Math.max(2, h >> 1); this.a1.setSize(aw, ah); this.a2.setSize(aw, ah); this.mAo.uniforms.px.value.set(1 / aw, 1 / ah); this.mAoB.uniforms.px.value.set(1 / aw, 1 / ah); }
    this.mFinal.uniforms.tpx.value.set(1 / w, 1 / h);
    this.b1.setSize(bw, bh); this.b2.setSize(bw, bh); this.b3.setSize(bw, bh); this.mFinal.uniforms.aspect.value = w / h; this.mRays.uniforms.aspect.value = w / h;
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.cam); }
  // o: { sprint 0..1, dt, dark 0..1 }
  render(scene, camera, o = {}) {
    const r = this.r; this.setSize();
    const dt = Math.min(.1, o.dt || .016); this.t += dt; this.sp += ((o.sprint || 0) - this.sp) * Math.min(1, dt * 3);
    r.setRenderTarget(this.rt); r.render(scene, camera);
    const ex = r.toneMappingExposure, B = this.mBright.uniforms, L = this.mBlur.uniforms, F = this.mFinal.uniforms;
    B.tex.value = this.rt.texture; B.expo.value = ex; this.pass(this.mBright, this.b1);
    for (let i = 0; i < 2; i++) {
      L.tex.value = this.b1.texture; L.dir.value.set((1 + i) / this.b1.width, 0); this.pass(this.mBlur, this.b2);
      L.tex.value = this.b2.texture; L.dir.value.set(0, (1 + i) / this.b1.height); this.pass(this.mBlur, this.b1);
    }
    if (this.aoOn && this.aoK > .01 && camera.isPerspectiveCamera) { const AU = this.mAo.uniforms, pe = camera.projectionMatrix.elements; AU.dep.value = this.rt.depthTexture; AU.nf.value.set(camera.near, camera.far); AU.prj.value.set(pe[0], pe[5]); this.pass(this.mAo, this.a1);
      this.mAoB.uniforms.tex.value = this.a1.texture; this.pass(this.mAoB, this.a2); F.aoT.value = this.a2.texture; F.aoK.value = this.aoK; } else F.aoK.value = 0;
    const ry = o.rays; F.raysK.value = ry && ry.k > .01 ? ry.k : 0;
    if (F.raysK.value) { const RU = this.mRays.uniforms; RU.tex.value = this.rt.texture; RU.sunP.value.set(ry.x, ry.y); this.pass(this.mRays, this.b3); F.raysT.value = this.b3.texture; if (ry.c) F.raysC.value.set(ry.c.r, ry.c.g * .95, ry.c.b * .85); }
    F.drops.value = o.drops || 0;
    F.tex.value = this.rt.texture; F.bloomT.value = this.b1.texture; F.expo.value = ex; F.speed.value = this.sp < .01 ? 0 : this.sp; F.time.value = this.t; F.dark.value = o.dark || 0; F.pulse.value = o.pulse || 0;
    this.pass(this.mFinal, null);
  }
  dispose() {
    for (const x of [this.a1, this.a2, this.rt.depthTexture, this.mAo, this.mAoB, this.rt, this.b1, this.b2, this.b3, this.mRays, this.mBright, this.mBlur, this.mFinal, this.quad.geometry]) x?.dispose();
  }
}
