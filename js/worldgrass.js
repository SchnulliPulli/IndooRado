// Grasfeld rund um den Fahrer (nur „Hoch“ und „Ultra“, Teil der „Lebendigen Welt“): echte Halme statt einer glatten Fläche.
// Das Feld besteht aus festen Kacheln, die mit dem Fahrer mitwandern: Was hinten herausfällt, wird vorne neu gesetzt.
// Höhe und Farbe kommen direkt aus dem schon gebauten Gelände, damit die Halme überall genau aufsitzen und zur Wiese passen.
import * as THREE from 'three';
import { U } from './worldfx.js';

const CELL = 4, CHUNK = 256;
function bladeGeo(n) {
  // ein Büschel: n Halme als schmale Dreiecke, leicht nach außen geneigt; uv.y = Höhe am Halm (für Farbe und Wind)
  const pos = [], uv = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = .05 + (i % 3) * .06, x = Math.cos(a) * d, z = Math.sin(a) * d, w = .028 + (i % 2) * .01, h = .75 + ((i * 7) % 5) * .09, wx = Math.cos(a + 1.3) * w, wz = Math.sin(a + 1.3) * w, lx = Math.cos(a) * .16, lz = Math.sin(a) * .16;
    pos.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x + lx, h, z + lz); uv.push(0, 0, 1, 0, .5, 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); // Licht wie der Boden
  return g;
}
export function buildGrass(w) {
  const ultra = w.qKey === 'ultra', RAD = ultra ? 11 : 8, side = RAD * 2 + 1, PER = ultra ? 52 : 40, N = side * side * PER, R = w.route;
  const uC = { value: new THREE.Vector3() }, uR = { value: RAD * CELL };
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uTime: U.time, uWind: U.wind, uC, uR });
    sh.vertexShader = 'uniform float uTime; uniform float uWind; uniform vec3 uC; uniform float uR; varying float vTip;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vTip = uv.y; vec3 ip = instanceMatrix[3].xyz; float fd = distance(ip.xz, uC.xz);
      transformed *= 1.0 - smoothstep(uR * .6, uR * .97, fd);
      float gust = sin(uTime * 1.5 + ip.x * .22 + ip.z * .17) + .5 * sin(uTime * 3.7 + ip.x * .9);
      // Fahrtwind: Halme direkt neben dem Rad biegen sich weg
      vec2 away = ip.xz - uC.xz; float near = (1.0 - smoothstep(1.0, 5.0, fd)) * .3;
      transformed.xz += uv.y * uv.y * (vec2(.10, .06) * gust * uWind + away / max(fd, .1) * near);`);
    // DoubleSide dreht die Normale auf der Rückseite um: hier nicht, sonst wäre die Hälfte der Halme schwarz
    sh.fragmentShader = 'varying float vTip;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(.62, 1.5, vTip);').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  mat.customProgramCacheKey = () => 'grassfield';
  const im = new THREE.InstancedMesh(bladeGeo(ultra ? 6 : 5), mat, N); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true;
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage); im.instanceMatrix.array.fill(0);
  w.scene.add(im);
  const cells = new Int32Array(side * side * 2).fill(1e8), M = im.instanceMatrix.array, K = im.instanceColor.array, tmp = [0, 0, 0, 0];
  // Höhe und Farbe an einer Stelle aus der Geländekachel (gleiche Dreiecke wie die sichtbare Fläche)
  const sample = (x, z) => {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), ch = w.chunks.get(cx + ',' + cz); if (!ch) return null;
    const g = ch.mesh.geometry, P = g.attributes.position.array, C = g.attributes.color.array, n = Math.round(Math.sqrt(P.length / 3)), s = CHUNK / (n - 1);
    const fx = (x - cx * CHUNK) / s, fz = (z - cz * CHUNK) / s, i = Math.min(n - 2, fx | 0), j = Math.min(n - 2, fz | 0), u = fx - i, v = fz - j, a = j * n + i, b = a + 1, c = a + n, d = c + 1, Y = k => P[k * 3 + 1];
    if (g.attributes.normal.array[a * 3 + 1] < .78) return 0;
    tmp[0] = u + v <= 1 ? Y(a) + (Y(b) - Y(a)) * u + (Y(c) - Y(a)) * v : Y(d) + (Y(c) - Y(d)) * (1 - u) + (Y(b) - Y(d)) * (1 - v);
    for (let k = 0; k < 3; k++) tmp[k + 1] = (C[a * 3 + k] * (1 - u) + C[b * 3 + k] * u) * (1 - v) + (C[c * 3 + k] * (1 - u) + C[d * 3 + k] * u) * v;
    return tmp;
  };
  const hash = (a, b, c) => { let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c + 1, 83492791)) | 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const fill = (slot, gx, gz) => {
    const edge = (R.nearest(gx * CELL + 2, gz * CELL + 2)?.dist ?? 99); let ok = true;
    for (let k = 0; k < PER; k++) {
      const o = slot * PER + k, m = o * 16, x = (gx + hash(gx, gz, k * 4 + 1)) * CELL, z = (gz + hash(gx, gz, k * 4 + 2)) * CELL; M[m] = M[m + 5] = M[m + 10] = 0; M[m + 15] = 1;
      let q = sample(x, z); if (q === null) { ok = false; continue; } if (!q) continue;
      const [y, r, g, b] = q, sat = Math.max(r, g) / Math.max(.001, b);
      if (sat < 1.45 || r > g * 1.35 || (R.water != null && y < R.water + 1.6)) continue; // Schnee, Fels, Sand, Wasser: kein Gras
      if (edge < 12) { const d = R.nearest(x, z)?.dist ?? 99; if (d < (R.widthAt ? Math.max(R.roadW || 3.3, 3.3) : 3.3) + 2.3) continue; }
      if (w.grassFree && !w.grassFree(x, z)) continue;
      const h1 = hash(gx, gz, k * 4 + 3), a = h1 * 6.283, h = .22 + hash(gx, gz, k * 4 + 4) * .3, c = Math.cos(a), s = Math.sin(a), wd = .7 + h1 * .6;
      M[m] = c * wd; M[m + 2] = -s * wd; M[m + 5] = h; M[m + 8] = s * wd; M[m + 10] = c * wd; M[m + 12] = x; M[m + 13] = y - .02; M[m + 14] = z;
      const t = .5 * (.85 + h1 * .35); K[o * 3] = r * t * (1 + (h1 - .5) * .25); K[o * 3 + 1] = g * t; K[o * 3 + 2] = b * t;
    }
    return ok;
  };
  const range = (at, a, n) => { if (at.addUpdateRange) at.addUpdateRange(a, n); };
  let lx = 1e6, lz = 1e6, burst = 0, scan = 0;
  return {
    mesh: im,
    update(pos) {
      uC.value.copy(pos); const cx = Math.floor(pos.x / CELL), cz = Math.floor(pos.z / CELL); const jump = Math.abs(cx - lx) + Math.abs(cz - lz) > 5; lx = cx; lz = cz; if (jump) burst = 90; let left = burst > 0 ? (burst--, 80) : ultra ? 14 : 10, dirty = false; // nach Start oder Sprung (Kreuzung, Etappe) zügig füllen
      im.instanceMatrix.clearUpdateRanges?.(); im.instanceColor.clearUpdateRanges?.();
      for (let q = 0; q < side * side && left > 0; q++) {
        const slot = (scan + q) % (side * side), i = slot % side, j = (slot / side) | 0;
        // zu jedem Platz gehört genau eine Kachel im Fenster um den Fahrer (Ringpuffer)
        const gx = cx - RAD + (((i - (cx - RAD)) % side) + side) % side, gz = cz - RAD + (((j - (cz - RAD)) % side) + side) % side;
        if (cells[slot * 2] === gx && cells[slot * 2 + 1] === gz) continue;
        const ok = fill(slot, gx, gz); if (ok) left--; else left -= .2; dirty = true; cells[slot * 2] = ok ? gx : 1e8; cells[slot * 2 + 1] = gz; 
        range(im.instanceMatrix, slot * PER * 16, PER * 16); range(im.instanceColor, slot * PER * 3, PER * 3); if (left <= 0) scan = slot + 1;
      }
      if (dirty) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
    },
  };
}
// Baumkrone aus mehreren geschlossenen Ballen: gemeinsame Ecken werden gemeinsam verschoben, sonst reißt die Krone auf.
// Weiche Normalen und ein Verlauf (unten dunkel, oben hell) geben Volumen, ohne mehr Dreiecke zu brauchen.
export function crown(blobs, hex, rough = .16, soft = .55) {
  const out = [], base = new THREE.Color(hex), y0 = Math.min(...blobs.map(b => b[1] - b[3])), y1 = Math.max(...blobs.map(b => b[1] + b[3]));
  blobs.forEach(([bx, by, bz, r, det], bi) => {
    let g = new THREE.IcosahedronGeometry(r, det); if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, V = new THREE.Vector3();
    const jit = (x, y, z) => { const s = Math.sin(Math.round(x * 50) * 12.9898 + Math.round(y * 50) * 78.233 + Math.round(z * 50) * 37.719 + bi * 5.1) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < p.count; i++) { const k = 1 - rough + jit(p.getX(i), p.getY(i), p.getZ(i)) * rough * 2; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .88, p.getZ(i) * k); }
    g.computeVertexNormals(); const n = g.attributes.normal, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { V.set(p.getX(i), p.getY(i), p.getZ(i)).normalize(); n.setXYZ(i, n.getX(i) * (1 - soft) + V.x * soft, n.getY(i) * (1 - soft) + V.y * soft, n.getZ(i) * (1 - soft) + V.z * soft);
      const t = (p.getY(i) + by - y0) / (y1 - y0), k = .72 + .5 * t; c.set([Math.min(1, base.r * k * (1 + t * .12)), Math.min(1, base.g * k), Math.min(1, base.b * k * (1 - t * .1))], i * 3); }
    g.translate(bx, by, bz); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); out.push(g);
  });
  return out;
}
