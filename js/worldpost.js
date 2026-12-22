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
  toykitchen: { tint: [1.03, 1.0, .95], sat: 1.08, con: 1.02, bloom: .5 },
  toyroom: { tint: [1.02, 1.0, 1.0], sat: 1.12, con: 1.0, bloom: .5 },
  toygarden: { tint: [1.02, 1.02, .97], sat: 1.12, con: 1.02, bloom: .5 },
  clouds: { tint: [1.02, 1.0, 1.03], sat: 1.0, con: .98, bloom: .75 },
  lava: { tint: [1.1, .96, .86], sat: 1.12, con: 1.1, bloom: .9 },
  dino: { tint: [1.03, 1.0, .9], sat: .9, con: 1.02, bloom: .45 },
  space: { tint: [.96, .98, 1.08], sat: 1.05, con: 1.1, bloom: .85 },
  moon: { tint: [.97, .99, 1.04], sat: .8, con: 1.12, bloom: .6 },
  deepsea: { tint: [.88, 1.02, 1.1], sat: 1.05, con: 1.02, bloom: .8 },
  medieval: { tint: [1.04, 1.0, .92], sat: .98, con: 1.06, bloom: .35 },
  rome: { tint: [1.06, 1.0, .9], sat: 1.04, con: 1.05, bloom: .45 },
  autumn: { tint: [1.07, .99, .88], sat: 1.12, con: 1.05, bloom: .4 },
  spin: { tint: [1.04, .96, 1.08], sat: 1.15, con: 1.06, bloom: 1 },
  wonders: { tint: [1.03, 1.0, .96], sat: 1.08, con: 1.04, bloom: .5 },
};
// Grafikstile zum Umschalten (0 = normal). Laufen als letzter Schritt im Abschluss-Shader, auch auf „Mittel“.
export const STYLES = { none: 0, comic: 1, pixel: 2, neon: 3, aqua: 4, mini: 5, film: 6 };
export const STYLE_N = { none: 'Normal', comic: '💥 Comic', pixel: '👾 Retro-Pixel', neon: '🌃 Neon', aqua: '🎨 Aquarell', mini: '🔍 Miniatur', film: '🎞️ Stummfilm' };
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
    this.r = renderer; this.g = gradeFor(themeKey); this.ok = true; this.lite = !!opt.lite; // lite: nur für einen Grafikstil auf schwächeren Geräten, ohne Leuchten und Schatten
    this.mb = opt.mb !== false && !this.lite; this.ssr = opt.ssr !== false && !this.lite;
    const ms = opt.aa ? 4 : 0, hf = { type: THREE.HalfFloatType, depthBuffer: true, samples: ms };
    this.rt = new THREE.WebGLRenderTarget(4, 4, hf);
    // Umgebungsverdeckung (weiche Kontaktschatten) braucht die Tiefe des Bildes
    this.aoOn = opt.ao !== false && !this.lite; this.aoK = 1;
    // Tiefe auch für Spiegelungen, Unschärfen und Konturen der Grafikstile
    this.rt.depthTexture = new THREE.DepthTexture(4, 4); this.rt.depthTexture.type = THREE.UnsignedIntType;
    if (this.aoOn) { const ao = { type: THREE.HalfFloatType, depthBuffer: false }; this.a1 = new THREE.WebGLRenderTarget(4, 4, ao); this.a2 = new THREE.WebGLRenderTarget(4, 4, ao); }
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
      uniforms: U({ aoT: null, aoK: 0, shp: opt.sharp ?? .22, tpx: new THREE.Vector2(), tex: null, bloomT: null, expo: 1.05, bloom: g.bloom, tint: new THREE.Vector3(...g.tint), sat: g.sat, con: g.con, vig: .32, speed: 0, time: 0, aspect: 1, dark: 0, pulse: 0, raysT: null, raysK: 0, raysC: new THREE.Vector3(1, .9, .75), drops: 0,
        dep: null, nf: new THREE.Vector2(.1, 1000), prj: new THREE.Vector2(1, 1), upV: new THREE.Vector3(0, 1, 0), skyT: new THREE.Vector3(), skyH: new THREE.Vector3(), camW: new THREE.Matrix4(), ssr: 0, mb: 0, preVP: new THREE.Matrix4(), rid: new THREE.Vector3(0, 0, -5), dof: 0, foc: 5, flow: 0 }), defines: { STYLE: 0 },
      vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
      fragmentShader: `uniform sampler2D aoT; uniform float aoK; uniform float shp; uniform vec2 tpx; uniform sampler2D tex; uniform sampler2D bloomT; uniform float expo; uniform float bloom; uniform vec3 tint; uniform float sat; uniform float con;
        uniform float vig; uniform float speed; uniform float time; uniform float aspect; uniform float dark; uniform float pulse; uniform sampler2D raysT; uniform float raysK; uniform vec3 raysC; uniform float drops; varying vec2 vUv; ${MAP}
        uniform sampler2D dep; uniform vec2 nf; uniform vec2 prj; uniform vec3 upV; uniform vec3 skyT; uniform vec3 skyH; uniform mat4 camW; uniform float ssr; uniform float mb; uniform mat4 preVP; uniform vec3 rid; uniform float dof; uniform float foc; uniform float flow;
        float h1(float n){ return fract(sin(n)*43758.5453); }
        float h2(vec2 n){ return fract(sin(dot(n, vec2(12.9898, 78.233)))*43758.5453); }
        float lin(float d){ return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }
        float dz(vec2 uv){ return lin(texture2D(dep, uv).x); }
        vec3 vp(vec2 uv){ float z = dz(uv); return vec3((uv * 2.0 - 1.0) / prj * z, -z); }
        float coc(float z){ return clamp((abs(z - foc) - foc * .22) / max(z, .5) * 1.5, 0.0, 1.0) * dof; }
        // Spiegelung im Bild selbst suchen (Screen-Space Reflections): Strahl in Schritten durch die Tiefe verfolgen
        vec3 mirror(vec2 uv, vec3 P, out float f){
          vec3 V = normalize(P), W = (camW * vec4(P, 1.0)).xyz; float far = smoothstep(90.0, 12.0, -P.z);
          vec3 rip = vec3(sin(W.x*1.7 + time*1.3) + sin(W.z*2.3 - time*1.1 + W.x*.6), 0.0, sin(W.z*1.9 + time*1.2) + sin(W.x*2.7 + time*.9)) * .011 * far;
          vec3 n = normalize(upV + (vec4(rip, 0.0) * camW).xyz), r = reflect(V, n);
          f = .04 + .96 * pow(1.0 - clamp(dot(-V, n), 0.0, 1.0), 4.0);
          float up = clamp(dot(r, upV), 0.0, 1.0); vec3 miss = mix(skyH, skyT, pow(up, .55));
          float st = max(.35, -P.z * .035) * (.75 + .5 * h2(gl_FragCoord.xy)); vec3 q = P;
          for (int i = 0; i < 26; i++) { q += r * st; st *= 1.17; if (q.z > -.2) break; vec2 t = q.xy * prj / -q.z * .5 + .5; if (t.x < 0.0 || t.x > 1.0 || t.y > 1.0 || t.y < 0.0) break;
            float z = dz(t), dd = -q.z - z; if (dd > 0.0 && dd < st * 2.2 + .4 && z < nf.y * .8) { float e = smoothstep(0.0, .08, t.x) * smoothstep(1.0, .92, t.x) * smoothstep(1.0, .9, t.y); return mix(miss, pDisp(texture2D(tex, t)), e); } }
          return miss; }
        void main(){
          vec2 uv = vUv, p = uv - .5;
          #if STYLE == 2
          vec2 pq = vec2(floor(200.0 * aspect), 200.0); if (aspect < 1.0) pq = vec2(200.0, floor(200.0 / aspect)); vec2 cell = floor(uv * pq); uv = (cell + .5) / pq;
          #endif
          // Regentropfen auf der Linse: kleine Linsen, die das Bild verzerren und langsam abrinnen
          float dropL = 0.0;
          if (drops > .01) { vec2 gq = vec2(uv.x * aspect, uv.y) * 6.0; vec2 id = floor(gq); float rn = h1(id.x * 13.1 + id.y * 71.7);
            float life = fract(time * (.06 + rn * .08) + rn * 5.0); vec2 c = vec2(h1(rn * 91.3) - .5, h1(rn * 37.9) - .5) * .5; c.y -= life * life * .35 * step(.55, rn);
            vec2 dd = fract(gq) - .5 - c; float rad = .09 + .09 * h1(rn * 17.3), m = smoothstep(rad, rad * .55, length(dd)) * step(.42, rn) * (1.0 - life) * drops;
            uv -= dd * m * .06; dropL = m; }
          // Bewegungsunschärfe wie bei einer Kamera: Wohin hat sich dieser Punkt seit dem letzten Bild bewegt? Der Fahrer bleibt scharf.
          // Sprint: leichte radiale Unschärfe zum Rand hin
          vec4 s = texture2D(tex, uv);
          if (speed > .01) { vec2 dv = p * .014 * speed; s = s*.4 + texture2D(tex, uv - dv)*.3 + texture2D(tex, uv - dv*2.0)*.3; }
          vec3 P = vec3(0.0); if (ssr + mb + dof > .01) P = vp(uv);
          if (mb > .001) { vec4 o = preVP * (camW * vec4(P, 1.0)); vec2 vel = (uv - (o.xy / o.w * .5 + .5)) * mb; float l = length(vel); vel *= min(1.0, .035 / max(l, 1e-5)) * smoothstep(1.2, 2.6, distance(P, rid));
            if (o.w > 0.0 && l > .0006) { vec4 a = s; float j = h2(gl_FragCoord.xy) - .5; for (int i = 1; i < 7; i++) a += texture2D(tex, uv - vel * ((float(i) + j) / 6.0 - .5)); s = a / 7.0; } }
          if (dof > .01) { float c0 = coc(-P.z); vec4 a = s; float w = 1.0; for (int i = 0; i < 20; i++) { float k = (float(i) + .5) / 20.0, an = float(i) * 2.39996; vec2 t = uv + vec2(cos(an) / aspect, sin(an)) * sqrt(k) * .021 * dof; float z = dz(t), c = coc(z), g = z > -P.z ? min(c, c0) : c; g = smoothstep(sqrt(k) * .8 - .1, sqrt(k) * .8 + .12, g) ; vec4 q = texture2D(tex, t); g *= 1.0 + 2.0 * smoothstep(.8, 2.0, max(q.r, max(q.g, q.b))); a += q * g; w += g; } s = a / w; }
          #if STYLE == 5
          { float b = smoothstep(.1, .5, abs(uv.y - .42)); vec4 a = s; for (int i = 0; i < 16; i++) { float k = (float(i) + .5) / 16.0, an = float(i) * 2.39996; a += texture2D(tex, uv + vec2(cos(an) / aspect, sin(an)) * sqrt(k) * .013 * b); } s = a / 17.0; }
          #endif
          if (aoK > .01) { float ao = mix(1.0, texture2D(aoT, uv).r, aoK * clamp(s.a, 0.0, 1.0)); s.rgb *= ao; }
          vec3 bc = pDisp(s);
          if (ssr > .01 && s.a > 1.02) { float f; vec3 m = mirror(uv, P, f); bc = mix(bc, m, clamp(f * (s.a - 1.0) * ssr, 0.0, .92)); }
          // leicht nachschärfen (nur Oberflächen, nicht im Sprint; begrenzt, damit keine hellen Säume entstehen)
          if (shp > .01 && speed < .01 && dof < .01 && STYLE == 0) { vec3 nb = (pDisp(texture2D(tex, uv + vec2(tpx.x, 0.0))) + pDisp(texture2D(tex, uv - vec2(tpx.x, 0.0))) + pDisp(texture2D(tex, uv + vec2(0.0, tpx.y))) + pDisp(texture2D(tex, uv - vec2(0.0, tpx.y)))) * .25; bc += clamp((bc - nb) * shp, -.05, .05) * clamp(s.a, 0.0, 1.0); }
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
          // Flow: goldener Schimmer vom Rand her, die Farben werden satter
          if (flow > .01) { float fl = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(fl), c, 1.0 + flow * .28); c += vec3(1.0, .74, .3) * flow * (.07 + .05 * sin(time * 3.0 + uv.y * 6.0)) * smoothstep(.25, .95, r); }
          c = clamp(c, 0.0, 1.0);
          #if STYLE == 1 || STYLE == 3 || STYLE == 4
          vec2 e1 = tpx * max(1.0, 1.0 / (tpx.y * 900.0)); float z0 = dz(uv), zl = dz(uv - vec2(e1.x, 0.0)), zr = dz(uv + vec2(e1.x, 0.0)), zu = dz(uv + vec2(0.0, e1.y)), zd = dz(uv - vec2(0.0, e1.y));
          float ed = smoothstep(.02, .06, (abs(zl + zr - 2.0*z0) + abs(zu + zd - 2.0*z0)) / z0) * smoothstep(700.0, 120.0, z0);
          #endif
          float L0 = dot(c, vec3(.299, .587, .114));
          #if STYLE == 1
          { float b = floor(L0 * 5.0 + .5) / 5.0; vec3 q = c * (max(b, .12) / max(L0, .04)); q = mix(vec3(dot(q, vec3(.333))), q, 1.35);
            vec2 hp = mat2(.707, -.707, .707, .707) * gl_FragCoord.xy / max(4.0, 1.0 / tpx.y / 170.0); float dt = length(fract(hp) - .5); q *= 1.0 - .28 * step(dt, .42 * smoothstep(.36, .06, L0));
            c = mix(q, vec3(.03, .03, .07), ed); }
          #elif STYLE == 2
          { vec2 m = mod(cell, 4.0); float bay = (4.0 * mod(2.0 * mod(m.x, 2.0) + 3.0 * mod(m.y, 2.0), 4.0) + mod(2.0 * floor(m.x / 2.0) + 3.0 * floor(m.y / 2.0), 4.0)) / 16.0;
            c = mix(vec3(L0), c, 1.25); c = floor(c * 6.0 + bay * .85) / 6.0; }
          #elif STYLE == 3
          { vec3 k = mix(vec3(.05, .01, .13), vec3(.16, .03, .28), clamp(uv.y, 0.0, 1.0)) + c * c * .3; vec3 hue = .5 + .5 * cos(6.2832 * (vec3(.0, .33, .67) + z0 * .012 + time * .03)); vec3 lc = pow(max(c, .02), vec3(.6)); lc = mix(hue, lc / max(max(lc.r, lc.g), lc.b), .35);
            float el = smoothstep(.05, .22, length(c - clamp(pDisp(texture2D(tex, uv + e1 * 1.5)), 0.0, 1.0))); c = k + lc * (ed * 1.15 + el * .75); c += pow(max(0.0, L0 - .72), 1.2) * vec3(1.0, .3, .8); }
          #elif STYLE == 4
          { vec3 best = c; float bv = 1e9; vec2 k = tpx * max(1.5, 1.0 / tpx.y / 420.0);
            for (int q = 0; q < 4; q++) { vec2 d = vec2(q == 0 || q == 2 ? -1.0 : 1.0, q < 2 ? -1.0 : 1.0); vec3 a = vec3(0.0), b = vec3(0.0); for (int x = 0; x < 3; x++) for (int y = 0; y < 3; y++) { vec3 t = clamp(pDisp(texture2D(tex, uv + d * vec2(float(x), float(y)) * k)), 0.0, 1.0); a += t; b += t * t; } a /= 9.0; b = abs(b / 9.0 - a * a); float v = b.r + b.g + b.b; if (v < bv) { bv = v; best = a; } }
            best *= tint; float g = h2(floor(gl_FragCoord.xy * .5)) * .5 + h2(floor(gl_FragCoord.xy * .17)) * .5, wsh = .5 + .5 * sin(uv.x * 9.0 + sin(uv.y * 7.0) * 2.0) * sin(uv.y * 11.0 + uv.x * 3.0);
            best = pow(best, vec3(.86)); best = mix(best, vec3(.985, .965, .92), .13 + .13 * wsh); best *= .955 + .07 * g; best = mix(best, best * vec3(.42, .4, .5), ed * .55); best = mix(best, vec3(.985, .965, .92), smoothstep(.42, .53, max(abs(p.x), abs(p.y)) + .022 * sin(uv.y * 40.0) * sin(uv.x * 33.0))); c = best; }
          #elif STYLE == 5
          c = mix(vec3(L0), c, 1.4); c = (c - .5) * 1.12 + .52;
          #elif STYLE == 6
          { float t0 = floor(time * 16.0), g = h2(gl_FragCoord.xy + t0) - .5; float v = smoothstep(.0, 1.0, L0) * (1.0 + .06 * (h1(t0) - .5)) + g * .13; v = mix(v, 1.0, .35 * step(.9965, h1(floor(uv.x * 260.0) + floor(time * 3.0))) ); c = vec3(v) * vec3(1.04, .95, .8); c *= smoothstep(.86, .5, length(p * vec2(1.0, 1.05))); }
          #endif
          gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }` });
    this.setStyle(opt.style || 'none'); this.pm = new THREE.Matrix4(); this.vpNow = new THREE.Matrix4(); this.pos0 = new THREE.Vector3();
    this.sp = 0; this.t = 0;
  }
  setStyle(k) { const n = STYLES[k] || 0; if (this.mFinal.defines.STYLE !== n) { this.mFinal.defines.STYLE = n; this.mFinal.needsUpdate = true; } this.style = n; }
  setSize() {
    const v = this.r.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(4, v.x), h = Math.max(4, v.y);
    if (w === this.w && h === this.h) return; this.w = w; this.h = h;
    this.rt.setSize(w, h); const bw = Math.max(2, w >> 2), bh = Math.max(2, h >> 2);
    if (this.aoOn) { const aw = Math.max(2, w >> 1), ah = Math.max(2, h >> 1); this.a1.setSize(aw, ah); this.a2.setSize(aw, ah); this.mAo.uniforms.px.value.set(1 / aw, 1 / ah); this.mAoB.uniforms.px.value.set(1 / aw, 1 / ah); }
    this.mFinal.uniforms.tpx.value.set(1 / w, 1 / h);
    this.b1.setSize(bw, bh); this.b2.setSize(bw, bh); this.b3.setSize(bw, bh); this.mFinal.uniforms.aspect.value = w / h; this.mRays.uniforms.aspect.value = w / h;
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.cam); }
  warm() { const r = this.r, L = []; for (const [m, t] of [[this.mBright, this.b1], [this.mBlur, this.b1], [this.aoOn && this.mAo, this.a1], [this.aoOn && this.mAoB, this.a2], [this.mRays, this.b3], [this.mFinal, null]]) if (m) { this.quad.material = m; r.setRenderTarget(t); L.push(r.compileAsync(this.qs, this.cam)); } r.setRenderTarget(null); return L; }
  // o: { sprint 0..1, dt, dark 0..1 }
  render(scene, camera, o = {}) {
    const r = this.r; this.setSize();
    const dt = Math.min(.1, o.dt || .016); this.t += dt; this.sp += ((o.sprint || 0) - this.sp) * Math.min(1, dt * 3);
    r.setRenderTarget(this.rt); r.render(scene, camera);
    const ex = r.toneMappingExposure, B = this.mBright.uniforms, L = this.mBlur.uniforms, F = this.mFinal.uniforms;
    if (!this.lite) { B.tex.value = this.rt.texture; B.expo.value = ex; this.pass(this.mBright, this.b1); } else if (!this.lit0) { this.lit0 = true; r.setRenderTarget(this.b1); r.setClearColor(0, 1); r.clear(); }
    for (let i = 0; i < 2 && !this.lite; i++) {
      L.tex.value = this.b1.texture; L.dir.value.set((1 + i) / this.b1.width, 0); this.pass(this.mBlur, this.b2);
      L.tex.value = this.b2.texture; L.dir.value.set(0, (1 + i) / this.b1.height); this.pass(this.mBlur, this.b1);
    }
    if (this.aoOn && this.aoK > .01 && camera.isPerspectiveCamera) { const AU = this.mAo.uniforms, pe = camera.projectionMatrix.elements; AU.dep.value = this.rt.depthTexture; AU.nf.value.set(camera.near, camera.far); AU.prj.value.set(pe[0], pe[5]); this.pass(this.mAo, this.a1);
      this.mAoB.uniforms.tex.value = this.a1.texture; this.pass(this.mAoB, this.a2); F.aoT.value = this.a2.texture; F.aoK.value = this.aoK; } else F.aoK.value = 0;
    const ry = o.rays; F.raysK.value = ry && ry.k > .01 ? ry.k : 0;
    if (F.raysK.value) { const RU = this.mRays.uniforms; RU.tex.value = this.rt.texture; RU.sunP.value.set(ry.x, ry.y); this.pass(this.mRays, this.b3); F.raysT.value = this.b3.texture; if (ry.c) F.raysC.value.set(ry.c.r, ry.c.g * .95, ry.c.b * .85); }
    // Tiefe, Spiegelung, Bewegungs- und Tiefenunschärfe
    const pe2 = camera.projectionMatrix.elements; F.dep.value = this.rt.depthTexture; F.nf.value.set(camera.near, camera.far); F.prj.value.set(pe2[0], pe2[5]); F.camW.value.copy(camera.matrixWorld);
    F.upV.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse); F.ssr.value = this.ssr ? 1 : 0;
    if (o.sky) { const a = o.sky.top.value, b = o.sky.hor.value; F.skyT.value.set(a.r, a.g, a.b); F.skyH.value.set(b.r, b.g, b.b); }
    this.vpNow.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const jump = camera.position.distanceTo(this.pos0) > Math.max(2.5, dt * 40);
    F.preVP.value.copy(this.pm); F.mb.value = this.mb && o.mb && !jump && this.t > .5 ? Math.min(1.6, o.mb * .022 / Math.max(.006, dt)) : 0; this.pm.copy(this.vpNow); this.pos0.copy(camera.position);
    if (o.rider) F.rid.value.copy(o.rider).applyMatrix4(camera.matrixWorldInverse);
    this.dofS = (this.dofS || 0) + ((o.dof || 0) - (this.dofS || 0)) * Math.min(1, dt * 4); F.dof.value = this.dofS < .02 ? 0 : this.dofS; if (o.foc) F.foc.value += (o.foc - F.foc.value) * Math.min(1, dt * 6); F.flow.value = o.flow || 0;
    F.drops.value = o.drops || 0;
    F.tex.value = this.rt.texture; F.bloomT.value = this.b1.texture; F.expo.value = ex; F.speed.value = this.sp < .01 ? 0 : this.sp; F.time.value = this.t; F.dark.value = o.dark || 0; F.pulse.value = o.pulse || 0;
    this.pass(this.mFinal, null);
  }
  dispose() {
    for (const x of [this.a1, this.a2, this.rt.depthTexture, this.mAo, this.mAoB, this.rt, this.b1, this.b2, this.b3, this.mRays, this.mBright, this.mBlur, this.mFinal, this.quad.geometry]) x?.dispose();
  }
}
