// Boden, auf dem alles steht, und Land bis zum Horizont.
// • installGround: Das Gelände wird als Netz gezeichnet (Punkte alle 5–10 m, dazwischen gerade Flächen). Die Höhenformel der
//   Strecke kennt dagegen jede Welle. Wer Dinge nach der Formel aufstellt, lässt sie an Hängen schweben oder versinken.
//   Darum liefert route.heightAt hier die Höhe der gezeichneten Fläche, samt Straße, Bankett und Böschung.
// • FarLand: grobes Gelände vom Rand der Nahkacheln bis unter die Fernberge, damit unter den Bergen kein Himmel durchscheint.
import * as THREE from 'three';
import { ATM } from './worldatmos.js';

export const CHUNK = 256, BANK = 3; // BANK: Breite der Böschung neben dem Bankett
const lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const shoulder = W => (W < 3 ? .6 : 1.7);
// Höhe des Straßenkörpers relativ zur Streckenhöhe, im Abstand d von der Mitte (null: daneben)
export function roadProfile(d, W) {
  const SH = shoulder(W); if (d <= W) return .1; if (d <= W + SH) return lerp(.08, -.22, (d - W) / SH);
  return d <= W + SH + BANK ? -.22 - (d - W - SH) * .5 : null;
}

export function installGround(R, res) {
  const raw = R.heightRaw ||= R.heightAt, n = res + 1, s = CHUNK / res, tiles = new Map(); let lk = null, lt = null;
  if (!R.branchesRaw) { R.branchesRaw = R.setBranches; R.setBranches = l => { R.branchesRaw(l); R.groundReset?.(); }; }
  R.groundReset = () => { tiles.clear(); lk = lt = null; };
  const tile = R.groundTile = (cx, cz) => {
    const k = (cx + 5e4) * 1e5 + cz + 5e4; if (k === lk) return lt; let t = tiles.get(k);
    if (!t) { if (tiles.size > 700) { let q = 200; for (const o of tiles.keys()) { tiles.delete(o); if (!--q) break; } } tiles.set(k, t = new Float32Array(n * n).fill(NaN)); }
    lk = k; return lt = t;
  };
  const vert = (t, cx, cz, i, j) => { const k = j * n + i, v = t[k]; return v === v ? v : (t[k] = raw(cx * CHUNK + i * s, cz * CHUNK + j * s)); };
  // Höhe der Geländefläche (gleiche Dreiecke wie in world.js buildChunk)
  const meshAt = R.meshAt = (x, z) => {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), t = tile(cx, cz), u = (x - cx * CHUNK) / s, v = (z - cz * CHUNK) / s, i = Math.min(res - 1, Math.floor(u)), j = Math.min(res - 1, Math.floor(v)), f = u - i, g = v - j;
    const b = vert(t, cx, cz, i + 1, j), c = vert(t, cx, cz, i, j + 1);
    if (f + g <= 1) { const a = vert(t, cx, cz, i, j); return a + (b - a) * f + (c - a) * g; }
    const d = vert(t, cx, cz, i + 1, j + 1); return d + (c - d) * (1 - f) + (b - d) * (1 - g);
  };
  // Neigung der Geländefläche (Höhe je Meter): Bäume, Felsen und Büsche sitzen am Hang etwas tiefer
  R.slopeAt = (x, z) => {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), t = tile(cx, cz), i = Math.min(res - 1, Math.floor((x - cx * CHUNK) / s)), j = Math.min(res - 1, Math.floor((z - cz * CHUNK) / s));
    const a = vert(t, cx, cz, i, j), b = vert(t, cx, cz, i + 1, j + 1), c = vert(t, cx, cz, i + 1, j), d = vert(t, cx, cz, i, j + 1); return Math.hypot(b - d + c - a, b - c + d - a) / (2 * s);
  };
  R.heightAt = (x, z) => {
    const h = meshAt(x, z), q = R.nearMain(x, z); if (!q || q.dist > 12) return h;
    const p = roadProfile(q.dist, R.mixed ? R.widthAt((q.i + q.t) * R.step) : R.roadW || 3.3); return p == null ? h : Math.max(h, q.ele + p);
  };
  // Tiefster Punkt unter einer Grundfläche (halbe Breite a, halbe Tiefe b, Drehung wie rotation.y)
  R.lowAt = (x, z, a, b = a, rot = 0) => {
    let m = Infinity; const c = Math.cos(rot), e = Math.sin(rot); for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) m = Math.min(m, R.heightAt(x + c * i * a + e * j * b, z - e * i * a + c * j * b)); return m;
  };
}

const SKIRT = 60;
export class FarLand {
  constructor(w) {
    const th = w.route.theme; this.w = w; this.key = '';
    this.g = new THREE.Group(); w.scene.add(this.g);
    const c = x => new THREE.Color(x), low = w.qKey === 'low', far = 4700;
    this.pal = t => ({ a: c(t.grass[0]), b: c(t.grass[1]), c: c(t.grass[2]), r: c(t.rock || '#7d7a74'), snow: t.snow }); this.P = this.pal(th); this.ZP = w.route.zones?.map(z => this.pal(z.theme)); this.sc = c('#f3f6f8'); this.sand = c('#d8c99a');
    // zwei Stufen: innen feiner, außen grob
    this.L = [this.level(low ? 128 : 64, 2304, null), this.level(low ? 256 : 128, Math.ceil(far / 512) * 512, 2304)];
  }
  level(s, half, inner) {
    const n = half * 2 / s + 1, N = n * n, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), nor = new Float32Array(N * 6), col = new Float32Array(N * 6), uv = new Float32Array(N * 4);
    for (const [k, a, q] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.BufferAttribute(a, q));
    const m = new THREE.Mesh(g, this.w.terrainMat); m.frustumCulled = false; m.visible = false; this.g.add(m);
    return { s, half, inner, n, N, m, H: new Map(), at: null, job: null };
  }
  height(L, i, j) { const k = (i + 5e5) * 1e6 + j + 5e5; let h = L.H.get(k); if (h === undefined) { h = this.w.route.heightRaw(i * L.s, j * L.s); L.H.set(k, h); } return h; }
  // Netz für einen neuen Mittelpunkt füllen, höchstens ms Millisekunden je Aufruf; true = fertig
  fill(L, ms) {
    const { s, n, N } = L, J = L.job, t0 = performance.now(), i0 = J.x / s - (n - 1) / 2, j0 = J.z / s - (n - 1) / 2;
    while (J.k < N) { this.height(L, i0 + J.k % n, j0 + (J.k / n | 0)); J.k++; if (!(J.k & 15) && performance.now() - t0 > ms) return false; }
    const R = this.w.route, a = L.m.geometry.attributes, pos = a.position.array, nor = a.normal.array, col = a.color.array, uv = a.uv.array, C = new THREE.Color();
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = (i0 + i) * s, z = (j0 + j) * s, y = this.height(L, i0 + i, j0 + j);
      const nx = (i ? this.height(L, i0 + i - 1, j0 + j) : y) - (i < n - 1 ? this.height(L, i0 + i + 1, j0 + j) : y), nz = (j ? this.height(L, i0 + i, j0 + j - 1) : y) - (j < n - 1 ? this.height(L, i0 + i, j0 + j + 1) : y), l = Math.hypot(nx, 2 * s, nz), ny = 2 * s / l;
      const P = this.ZP ? this.ZP[R.zoneMixXZ(x, z)[0].i] || this.P : this.P, v = Math.sin(x * .0067 + Math.sin(z * .0041) * 2) * Math.cos(z * .0083) * .5 + .5;
      C.copy(P.a).lerp(P.b, v).lerp(P.c, .25 * (1 - v)); if (ny < .88) C.lerp(P.r, smooth(.88, .66, ny)); if (y > P.snow) C.lerp(this.sc, smooth(P.snow, P.snow + 90, y)); if (R.water != null && y < R.water + 2.2) C.lerp(this.sand, .6);
      for (const o of [k, k + N]) { pos[o * 3] = x; pos[o * 3 + 1] = o === k ? y : y - SKIRT; pos[o * 3 + 2] = z; nor[o * 3] = nx / l; nor[o * 3 + 1] = ny; nor[o * 3 + 2] = nz / l; col[o * 3] = C.r; col[o * 3 + 1] = C.g; col[o * 3 + 2] = C.b; uv[o * 2] = x / 7; uv[o * 2 + 1] = z / 7; }
    }
    for (const k in a) a[k].needsUpdate = true; L.at = [J.x, J.z]; L.job = null; if (L.H.size > N * 3) L.H.clear(); return true;
  }
  // Dreiecke: alles außer den schon geladenen Nahkacheln bzw. der feineren Stufe; an der Grenze eine Schürze nach unten gegen Ritzen
  index(L) {
    const { s, n, N } = L, x0 = L.at[0] - L.half, z0 = L.at[1] - L.half, ch = this.w.chunks, I = [], A = this.L[0].at, hid = new Uint8Array((n - 1) * (n - 1));
    const inn = L.inner ? (x, z) => A && Math.abs(x - A[0]) < L.inner && Math.abs(z - A[1]) < L.inner : (x, z) => ch.has(Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK));
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) hid[j * (n - 1) + i] = inn(x0 + (i + .5) * s, z0 + (j + .5) * s) ? 1 : 0;
    const H = (i, j) => i >= 0 && j >= 0 && i < n - 1 && j < n - 1 && hid[j * (n - 1) + i], sk = (p, q) => I.push(p, q, p + N, q, q + N, p + N, p, p + N, q, q, p + N, q + N);
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      if (H(i, j)) continue; const a = j * n + i, b = a + 1, c = a + n, d = c + 1; I.push(a, c, b, b, c, d);
      if (H(i - 1, j)) sk(a, c); if (H(i + 1, j)) sk(b, d); if (H(i, j - 1)) sk(a, b); if (H(i, j + 1)) sk(c, d);
    }
    L.m.geometry.setIndex(I); L.m.visible = true;
  }
  update(x, z, ms = 2) {
    let re = false;
    for (const L of this.L) { const g = 512, cx = Math.round(x / g) * g, cz = Math.round(z / g) * g; if (!L.job && (!L.at || Math.abs(x - L.at[0]) > 380 || Math.abs(z - L.at[1]) > 380)) L.job = { x: cx, z: cz, k: 0 }; if (L.job && this.fill(L, ms)) re = true; }
    const v = this.w.chunkVer || 0; if ((re || v !== this.ver) && this.L[0].at) { this.ver = v; for (const L of this.L) if (L.at && (re || !L.inner)) this.index(L); }
  }
}
// Dunst: klares Wetter lässt ferne Landschaft etwas durchscheinen, sonst sähe das Land bis zu den Bergen wie heller Himmel aus
export const farHaze = (w, on) => {
  ATM.A.z = on ? .9 * smooth(400, 620, w.scene.fog.far) : 0;
  // Nebelwetter: auch die Berge am Horizont verschwinden (weicher Übergang), sonst stünden sie klar hinter dem Nebel
  const t = on && w.env?.weather === 'fog' ? 1 : 0; HZ.k.value = Math.abs(t - HZ.k.value) < .004 ? t : HZ.k.value + (t - HZ.k.value) * .03;
};
const HZ = { k: { value: 0 } };
export const hazy = m => { m.onBeforeCompile = sh => { sh.uniforms.hzK = HZ.k; sh.fragmentShader = 'uniform float hzK;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n\tif ( hzK > 0.0 && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) < hzK ) discard;'); }; m.customProgramCacheKey = () => 'hazy'; return m; };

// Breite Bauten am Hang: so weit absenken, dass auch die talseitige Kante den Boden berührt (höchstens 35 cm, den Rest übernimmt drape).
// Nur für Objekte, die am Boden stehen; Schwebendes und Schmales (Tiere, Pfosten) bleibt unverändert.
export function settle(R, o, geo) {
  if (!R.lowAt || !geo?.attributes?.position) return o; if (!geo.boundingBox) geo.computeBoundingBox(); const b = geo.boundingBox, s = o.scale.x, hx = Math.max(-b.min.x, b.max.x) * s, hz = Math.max(-b.min.z, b.max.z) * s;
  if (Math.max(hx, hz) < 2.2 || Math.max(hx, hz) > 40) return o;
  const p = o.position; if (Math.abs(p.y - R.heightAt(p.x, p.z)) > .7) return o;
  const gap = p.y + b.min.y * s - R.lowAt(p.x, p.z, hx * .9, hz * .9, o.rotation.y); if (gap > .05 && Math.abs(b.min.y * s) <= .6) p.y -= Math.min(.35, gap); o.updateMatrix(); const m = o.isMesh ? o : o.children.find(c => c.geometry === geo); if (m) drape(R, m, o.matrix); return o;
}

// Unterkanten bis in den Boden ziehen: jedes zusammenhängende Teil (Wand, Pfosten, Sockel), das auf einer Seite aufsitzt,
// bekommt dort, wo das Gelände abfällt, längere Wände. mat = Weltmatrix; low = nur Teile an der Unterkante des Objekts.
export function drape(R, m, mat, low = true, max = 6, touch = .12) {
  if (!R.heightAt || !m.geometry?.attributes.position) return; const src = m.geometry.attributes.position, n = src.count, id = m.geometry.index?.array, U = new Int32Array(n), H = new Map(), f = i => { while (U[i] !== i) i = U[i] = U[U[i]]; return i; };
  let y0 = Infinity; for (let i = 0; i < n; i++) { y0 = Math.min(y0, src.getY(i)); U[i] = i; const k = Math.round(src.getX(i) * 100) + '_' + Math.round(src.getY(i) * 100) + '_' + Math.round(src.getZ(i) * 100), o = H.get(k); if (o === undefined) H.set(k, i); else U[i] = f(o); }
  const N = id ? id.length : n, ix = t => id ? id[t] : t; for (let t = 0; t + 2 < N; t += 3) { U[f(ix(t))] = f(ix(t + 1)); U[f(ix(t + 1))] = f(ix(t + 2)); }
  const G = new Map(); for (let i = 0; i < n; i++) { const r = f(i), g = G.get(r), y = src.getY(i); if (!g) G.set(r, { lo: y, v: [i] }); else { g.lo = Math.min(g.lo, y); g.v.push(i); } }
  const v = new THREE.Vector3(), inv = mat.clone().invert(), base = Math.max(y0, 0); let pos = null; // Teile ab Höhe 0 zählen als Unterkante, auch wenn ein Sockel tiefer reicht
  for (const g of G.values()) {
    if (low && g.lo > base + .35) continue; const b = g.v.filter(i => src.getY(i) < g.lo + .02); if (new Set(b.map(i => Math.round(src.getX(i) * 50) + '_' + Math.round(src.getZ(i) * 50))).size < 3) continue; // Räder, Spitzen
    const gap = b.map(i => { v.fromBufferAttribute(src, i).applyMatrix4(mat); return v.y - R.heightAt(v.x, v.z); }), hi = Math.max(...gap), lo = Math.min(...gap); if (hi < .02 || hi > max || lo > (low && g.lo < base + .12 ? .5 : touch)) continue;
    if (!pos) { if (low) m.geometry = m.geometry.clone(); pos = m.geometry.attributes.position; }
    b.forEach((i, k) => { if (gap[k] > -.1) { v.fromBufferAttribute(src, i).applyMatrix4(mat); v.y -= gap[k] + .12; v.applyMatrix4(inv); pos.setXYZ(i, v.x, v.y, v.z); } });
  }
  if (pos) { pos.needsUpdate = true; m.geometry.computeBoundingSphere(); m.geometry.boundingBox = null; }
}
// Längliches (Krokodil) liegt mit der Neigung des Bodens statt waagerecht. L = halbe Länge
export function lean(R, m, L = 1.6) {
  const s = Math.sin(m.rotation.y) * L, c = Math.cos(m.rotation.y) * L, w = R.water ?? -1e9, p = m.position, a = Math.max(w, R.heightAt(p.x + s, p.z + c)), b = Math.max(w, R.heightAt(p.x - s, p.z - c));
  m.rotation.order = 'YXZ'; m.rotation.x = -Math.atan2(a - b, 2 * L); p.y = Math.min(p.y, (a + b) / 2 + .05); return m;
}
