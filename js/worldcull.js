// Sichtauswahl für Bäume, Felsen, Häuser und andere vielfach gezeichnete Dinge: Gezeichnet wird nur, was im Bild liegt (mit Rand)
// oder einen Schatten ins Bild werfen kann. Was weiter weg ist, bekommt ein einfaches Modell mit wenigen Dreiecken.
// Vorher wurden alle Bäume rundum in voller Feinheit gezeichnet, für den Schatten gleich ein zweites Mal.
import * as THREE from 'three';

const SHW = 45 * 1.42; // Schattenbereich um den Fahrer (world.js: sun.shadow.camera ±45 m), Ecke

// Einfaches Modell einfärben: jede Ecke bekommt die Farbe der nächstgelegenen Ecke des feinen Modells
export function tintFrom(far, near) {
  const g = far.index ? far.toNonIndexed() : far, p = g.attributes.position, q = near.attributes.position, c = near.attributes.color, o = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { let b = 0, bd = 1e9; const x = p.getX(i), y = p.getY(i), z = p.getZ(i); for (let j = 0; j < q.count; j++) { const d = (q.getX(j) - x) ** 2 + ((q.getY(j) - y) * 1.6) ** 2 + (q.getZ(j) - z) ** 2; if (d < bd) { bd = d; b = j; } } o[i * 3] = c.getX(b); o[i * 3 + 1] = c.getY(b); o[i * 3 + 2] = c.getZ(b); }
  g.setAttribute('color', new THREE.BufferAttribute(o, 3)); return g;
}

export class Culler {
  // near: ab dieser Entfernung (m) das einfache Modell
  constructor(scene, near) { this.scene = scene; this.near = near; this.L = []; this.cells = []; this.dirty = true; this.on = true; this.p0 = new THREE.Vector3(1e9, 0, 0); this.r0 = new THREE.Vector3(1e9, 0, 0); this.f0 = new THREE.Vector3(); this.u0 = new THREE.Vector3(); this.s0 = new THREE.Vector3(); this.fov0 = 0; this.stat = { near: 0, far: 0, shadow: 0, runs: 0 }; }
  // im: InstancedMesh (volle Feinheit). opt: far (Geometrie des einfachen Modells), max (Sichtweite m), cap (höchstens so viele insgesamt, nahe zuerst), nearK
  layer(im, opt = {}) {
    im.geometry.computeBoundingSphere(); const s = im.geometry.boundingSphere, l = { im, y: s.center.y, r: s.radius + Math.hypot(s.center.x, s.center.z), max: opt.max || Infinity, cap: opt.cap || Infinity, near: opt.near ?? this.near, far: null, seen: 0, i: this.L.length, tmp: [] };
    im.frustumCulled = false; im.count = 0; l.sh = 0;
    if (opt.far) { const f = l.far = new THREE.InstancedMesh(opt.far, im.material, opt.farCap || im.instanceMatrix.count); if (im.instanceColor) f.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(f.instanceMatrix.count * 3), 3); f.count = 0; f.frustumCulled = false; f.castShadow = false; f.receiveShadow = im.receiveShadow; this.scene.add(f); }
    // Im Schattendurchgang nur die ersten l.sh zeichnen (die, deren Schatten in den Bereich fällt)
    if (im.castShadow) { im.onBeforeShadow = () => { l.cnt = im.count; im.count = l.sh; }; im.onAfterShadow = () => { im.count = l.cnt; }; }
    this.L.push(l); return l;
  }
  // Fertige Lage einmalig ablegen: list = [{ l, m: Float32Array(16n), c: Float32Array(3n)|null, n }]
  cell(list) {
    const c = { parts: [], x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, y0: 1e9, y1: -1e9, r: 0 };
    for (const q of list) { if (!q.n) continue; const s = new Float32Array(q.n);
      for (let i = 0, o = 0; i < q.n; i++, o += 16) { const m = q.m, k = Math.sqrt(Math.max(m[o] ** 2 + m[o + 1] ** 2 + m[o + 2] ** 2, m[o + 4] ** 2 + m[o + 5] ** 2 + m[o + 6] ** 2, m[o + 8] ** 2 + m[o + 9] ** 2 + m[o + 10] ** 2)); s[i] = k; const x = m[o + 12], y = m[o + 13], z = m[o + 14]; if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y; if (z < c.z0) c.z0 = z; if (z > c.z1) c.z1 = z; c.r = Math.max(c.r, k * (q.l.r + q.l.y)); }
      c.parts.push({ l: q.l, m: q.m, c: q.c, n: q.n, s }); }
    c.cx = (c.x0 + c.x1) / 2; c.cy = (c.y0 + c.y1) / 2; c.cz = (c.z0 + c.z1) / 2; c.r += Math.hypot(c.x1 - c.x0, c.y1 - c.y0, c.z1 - c.z0) / 2; if (!c.parts.length) c.r = 0; return c;
  }
  // Fest gebautes InstancedMesh übernehmen und in Kacheln von 160 m zerlegen
  adopt(im, opt = {}) {
    const n = im.count, M = im.instanceMatrix.array.slice(0, n * 16), C = im.instanceColor?.array.slice(0, n * 3), l = this.layer(im, opt), G = new Map(); (this.fixed ||= []);
    for (let i = 0; i < n; i++) { const k = Math.floor(M[i * 16 + 12] / 160) + ',' + Math.floor(M[i * 16 + 14] / 160); (G.get(k) || G.set(k, []).get(k)).push(i); }
    for (const ids of G.values()) { const m = new Float32Array(ids.length * 16), c = C && new Float32Array(ids.length * 3); ids.forEach((i, j) => { m.set(M.subarray(i * 16, i * 16 + 16), j * 16); c?.set(C.subarray(i * 3, i * 3 + 3), j * 3); }); this.fixed.push(this.cell([{ l, m, c, n: ids.length }])); }
    this.dirty = true; return l;
  }
  // Vor dem Zeichnen: rechnet nur neu, wenn sich Kamera, Fahrer oder Kacheln merklich geändert haben
  update(cam, rp, sun) {
    cam.updateMatrixWorld(); const e = cam.matrixWorld.elements, F = this._f ||= new THREE.Vector3(), U = this._u ||= new THREE.Vector3(), R = this._r ||= new THREE.Vector3(), P = cam.position; R.set(e[0], e[1], e[2]); U.set(e[4], e[5], e[6]); F.set(-e[8], -e[9], -e[10]);
    if (!this.dirty && this.p0.distanceToSquared(P) < 12 && this.r0.distanceToSquared(rp) < 12 && this.f0.dot(F) > .9962 && this.u0.dot(U) > .9962 && Math.abs(this.fov0 - cam.fov) < 3 && this.as0 === cam.aspect && this.s0.dot(sun) > .9995) return;
    this.dirty = false; this.p0.copy(P); this.r0.copy(rp); this.f0.copy(F); this.u0.copy(U); this.s0.copy(sun); this.fov0 = cam.fov; this.as0 = cam.aspect; this.stat.runs++;
    // Vier Seitenebenen des Bildausschnitts, 7° weiter als das echte Bild; dazu 4 m Luft für die Bewegung bis zur nächsten Auswahl
    const hv = Math.min(1.5, cam.fov * Math.PI / 360 + .12), hh = Math.min(1.5, Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) + .12), ch = Math.cos(hh), sh = Math.sin(hh), cv = Math.cos(hv), sv = Math.sin(hv), SL = 4;
    const N = [[R.x * ch + F.x * sh, R.y * ch + F.y * sh, R.z * ch + F.z * sh], [-R.x * ch + F.x * sh, -R.y * ch + F.y * sh, -R.z * ch + F.z * sh], [U.x * cv + F.x * sv, U.y * cv + F.y * sv, U.z * cv + F.z * sv], [-U.x * cv + F.x * sv, -U.y * cv + F.y * sv, -U.z * cv + F.z * sv]];
    const inView = (x, y, z, r) => { for (const n of N) if (x * n[0] + y * n[1] + z * n[2] < -r) return false; return true; };
    const sx = sun.x, sy = sun.y, sz = sun.z, wide = SHW + SL; // Abstand zur Sonnenlinie durch den Fahrer: nur diese Schatten landen im Bereich
    const inSun = (x, y, z, r) => { const t = x * sx + y * sy + z * sz; return x * x + y * y + z * z - t * t < (wide + r) ** 2; };
    const px = P.x, py = P.y, pz = P.z, qx = rp.x, qy = rp.y, qz = rp.z, zk = Math.max(1, 1 / Math.tan(cam.fov * Math.PI / 360) * .6); // Zoom: länger das feine Modell
    for (const l of this.L) { l.seen = l.n = l.f = 0; l.tmp.length = 0; }
    const run = c => {
      if (!c.r) return; const vis = !this.on || inView(c.cx - px, c.cy - py, c.cz - pz, c.r + SL), sunny = inSun(c.cx - qx, c.cy - qy, c.cz - qz, c.r);
      for (const q of c.parts) {
        const l = q.l, room = l.cap - l.seen, n = Math.min(q.n, room), im = l.im, cast = im.castShadow, A = im.instanceMatrix.array, AC = im.instanceColor?.array, capN = im.instanceMatrix.count; if (n <= 0) continue; l.seen += n; if (!vis && !(cast && sunny)) continue;
        const f = l.far, B = f?.instanceMatrix.array, BC = f?.instanceColor?.array, capF = f ? f.instanceMatrix.count : 0, nd = (l.near * zk) ** 2, md = l.max ** 2, m = q.m;
        for (let i = 0, o = 0; i < n; i++, o += 16) {
          const k = q.s[i], r = l.r * k, y = m[o + 13] + l.y * k, dx = m[o + 12] - px, dy = y - py, dz = m[o + 14] - pz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > md) continue;
          const v = vis && (!this.on || inView(dx, dy, dz, r + SL)), s = cast && sunny && inSun(m[o + 12] - qx, y - qy, m[o + 14] - qz, r); if (!v && !s) continue;
          if (s) { if (l.n < capN) { A.set(m.subarray(o, o + 16), l.n * 16); if (AC && q.c) { AC[l.n * 3] = q.c[i * 3]; AC[l.n * 3 + 1] = q.c[i * 3 + 1]; AC[l.n * 3 + 2] = q.c[i * 3 + 2]; } l.n++; } }
          else if (f && d2 > nd) { if (l.f < capF) { B.set(m.subarray(o, o + 16), l.f * 16); if (BC && q.c) { BC[l.f * 3] = q.c[i * 3]; BC[l.f * 3 + 1] = q.c[i * 3 + 1]; BC[l.f * 3 + 2] = q.c[i * 3 + 2]; } l.f++; } }
          else l.tmp.push(q, i);
        }
      }
    };
    for (const c of this.cells) run(c); if (this.fixed) for (const c of this.fixed) run(c);
    const up = (a, n, w) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * w); a.needsUpdate = true; }; this.stat.near = this.stat.far = this.stat.shadow = 0;
    for (const l of this.L) {
      const im = l.im, A = im.instanceMatrix.array, AC = im.instanceColor?.array, capN = im.instanceMatrix.count; l.sh = l.n;
      for (let j = 0; j < l.tmp.length && l.n < capN; j += 2) { const q = l.tmp[j], i = l.tmp[j + 1]; A.set(q.m.subarray(i * 16, i * 16 + 16), l.n * 16); if (AC && q.c) AC.set(q.c.subarray(i * 3, i * 3 + 3), l.n * 3); l.n++; }
      im.count = l.n; im.visible = l.n > 0; if (l.n) { up(im.instanceMatrix, l.n, 16); if (AC) up(im.instanceColor, l.n, 3); }
      if (l.far) { const f = l.far; f.count = l.f; f.visible = l.f > 0; if (l.f) { up(f.instanceMatrix, l.f, 16); if (f.instanceColor) up(f.instanceColor, l.f, 3); } }
      this.stat.near += l.n; this.stat.far += l.f; this.stat.shadow += l.sh;
    }
  }
}
