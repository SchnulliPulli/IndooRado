// Abzweige mit Wahl (nur freie Fahrten): Vor einer Gabelung fragt die App „Hauptstraße oder Panoramaweg?“.
// Der Panoramaweg schlängelt sich in Kurven neben der Strecke her, führt über eine Holzbrücke und kommt wieder zurück.
// Er folgt dem Höhenprofil der Hauptstraße an derselben Stelle: Strecke, Steigung und Wertung bleiben gleich.
import * as THREE from 'three';
import { pathTexture } from './world.js';

const NOFORK = new Set(['space', 'clouds', 'spin', 'deepsea', 'moon', 'toykitchen', 'toyroom', 'toygarden']);
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Gabelungen festlegen (vor dem Bau der Welt). Gleiche Strecke → gleiche Stellen.
export function planForks(R) {
  if (!R || NOFORK.has(R.themeKey) || R.theme?.indoor || R.theme?.underwater || R.video || R.total < 2600) return [];
  const fr = R.total > 6000 ? [.3, .68] : [.45], out = [];
  for (const f of fr) {
    const L = Math.min(1100, Math.max(650, R.total * .08));
    for (let k = 0; k < 24; k++) {
      const d0 = R.total * f + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 60, d1 = d0 + L; if (d0 < 400 || d1 > R.total - 300) continue;
      if (out.some(o => d0 < o.d1 + 300 && d1 > o.d0 - 300)) continue;
      let ok = true; for (let d = d0 - 60; d <= d1 + 60; d += 20) if (R.tunnelAt?.(d, 40) || R.townAt?.(d) || Math.abs(R.gradeAt(d)) > 6) { ok = false; break; } if (!ok) continue;
      for (const side of [1, -1]) {
        const A = 34, off = d => { const u = (d - d0) / L, env = sm(0, .2, u) * (1 - sm(.8, 1, u)); return side * env * (A + 8 * Math.sin(u * Math.PI * 6)); };
        let good = true;
        for (let d = d0 + L * .15; d < d1 - L * .1; d += 25) { const h = R.headAt(d), o = off(d), px = R.xAt(d) + Math.cos(h) * o, pz = R.zAt(d) + Math.sin(h) * o, n = R.nearMain(px, pz);
          if (!n || n.dist < Math.abs(o) - 6) { good = false; break; } // andere Straßenteile zu nah
          if (R.water != null && R.heightAt(px, pz) < R.water + 1.5) { good = false; break; } }
        if (good) { out.push({ d0, d1, L, side, off, bridge: d0 + L * .5 }); break; }
      }
      if (out.length && out.at(-1).d0 === d0) break;
    }
  }
  return out;
}

export function buildForks(world, forks) {
  const R = world.route, scene = world.scene, root = new THREE.Group(); scene.add(root);
  const BW = 1.6, BL = 18, tex = pathTexture('gravel'), mat = new THREE.MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const edge = new THREE.MeshLambertMaterial({ color: R.theme?.grass?.[0] || '#5a7a3a', polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const wood = new THREE.MeshLambertMaterial({ color: '#8a5a32', flatShading: true }), water = new THREE.MeshLambertMaterial({ color: '#3d8fd1', transparent: true, opacity: .85 });
  const hump = (f, d) => { const u = (d - (f.bridge - BL / 2)) / BL; return u > 0 && u < 1 ? Math.sin(Math.PI * u) * .8 : 0; };
  for (const f of forks) {
    // Weg als Band mit Böschung, Brücke etwas angehoben
    const pts = []; for (let d = f.d0 + 4; d <= f.d1 - 4; d += 2) { const h = R.headAt(d), o = f.off(d); pts.push([R.xAt(d) + Math.cos(h) * o, R.eleAt(d) + .1 + hump(f, d), R.zAt(d) + Math.sin(h) * o, d]); }
    const n = pts.length, pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), sp = new Float32Array(n * 12), idx = [], sidx = [];
    for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], tx = b[0] - a[0], tz = b[2] - a[2], l = Math.hypot(tx, tz) || 1, rx = -tz / l, rz = tx / l, [x, y, z, d] = pts[i];
      const w = BW * (.35 + .65 * sm(f.d0, f.d0 + 40, d) * (1 - sm(f.d1 - 40, f.d1, d)));
      pos.set([x - rx * w, y, z - rz * w, x + rx * w, y, z + rz * w], i * 6); uv.set([0, i * .25, 1, i * .25], i * 4);
      sp.set([x - rx * (w + 1), y - .5, z - rz * (w + 1), x - rx * w, y - .03, z - rz * w, x + rx * w, y - .03, z + rz * w, x + rx * (w + 1), y - .5, z + rz * (w + 1)], i * 12);
      if (i < n - 1) { const p = i * 2; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); const s = i * 4, t = s + 4; sidx.push(s, s + 1, t, s + 1, t + 1, t, s + 2, s + 3, t + 2, s + 3, t + 3, t + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; root.add(m);
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(sp, 3)); g2.setIndex(sidx); g2.computeVertexNormals(); root.add(new THREE.Mesh(g2, edge));
    // Bach unter der Brücke und die Brücke selbst
    { const d = f.bridge, h = R.headAt(d), o = f.off(d), x = R.xAt(d) + Math.cos(h) * o, z = R.zAt(d) + Math.sin(h) * o, y = R.eleAt(d);
      const creek = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 70), water); creek.rotation.set(-Math.PI / 2, 0, -h); creek.position.set(x, y - .45, z); creek.renderOrder = 1; root.add(creek);
      const lt = [Math.cos(h), Math.sin(h)];
      for (let k = 0; k <= 8; k++) { const dd = d - BL / 2 + k * BL / 8, yy = R.eleAt(dd) + .1 + hump(f, dd), oo = f.off(dd), bx = R.xAt(dd) + Math.cos(R.headAt(dd)) * oo, bz = R.zAt(dd) + Math.sin(R.headAt(dd)) * oo;
        if (k < 8) { const d2 = dd + BL / 16, y2 = R.eleAt(d2) + .1 + hump(f, d2), o2 = f.off(d2), h2 = R.headAt(d2), pl = new THREE.Mesh(new THREE.BoxGeometry(BW * 2 + .3, .14, BL / 8 + .15), wood); pl.position.set(R.xAt(d2) + Math.cos(h2) * o2, y2 - .02, R.zAt(d2) + Math.sin(h2) * o2); pl.rotation.order = 'YXZ'; pl.rotation.y = -h2; pl.rotation.x = Math.atan2(hump(f, d2 + 1) - hump(f, d2 - 1), 2); root.add(pl); }
        for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.14, 1.1, .14), wood); post.position.set(bx + lt[0] * s * (BW + .1), yy + .55, bz + lt[1] * s * (BW + .1)); root.add(post); } }
      for (const s of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, BL), wood); rail.position.set(x + lt[0] * s * (BW + .1), y + .1 + .4 + 1.05, z + lt[1] * s * (BW + .1)); rail.rotation.y = -h; root.add(rail); } }
    // Wegweiser an der Gabelung
    { const d = f.d0 - 25, h = R.headAt(d), o = f.side * ((R.roadW || 3.3) + 2.2), x = R.xAt(d) + Math.cos(h) * o, z = R.zAt(d) + Math.sin(h) * o;
      const c = document.createElement('canvas'); c.width = 512; c.height = 160; const q = c.getContext('2d'); q.fillStyle = '#2f6b3a'; q.fillRect(0, 0, 512, 160); q.strokeStyle = '#fff'; q.lineWidth = 8; q.strokeRect(8, 8, 496, 144);
      q.fillStyle = '#fff'; q.font = '800 64px "Barlow Condensed", Impact, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(f.side > 0 ? 'Panoramaweg ➜' : '⬅ Panoramaweg', 256, 84, 470);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sg = new THREE.Group(), b = new THREE.Mesh(new THREE.PlaneGeometry(3, .95), new THREE.MeshLambertMaterial({ map: t })); b.position.y = 2.3;
      const p = new THREE.Mesh(new THREE.BoxGeometry(.14, 2.4, .14), wood); p.position.y = 1.2; sg.add(b, p); sg.position.set(x, R.heightAt(x, z), z); sg.rotation.y = -h; root.add(sg); }
  }
  let pick = null; // gewählter Abzweig (oder null = Hauptstraße)
  const F = {
    forks,
    upcoming(dist, ahead = 280) { const dm = R.loop ? ((dist % R.total) + R.total) % R.total : dist; return forks.find(f => dm > f.d0 - ahead && dm < f.d0 - 3) || null; },
    choose(f, on) { if (on) pick = f; else if (pick === f) pick = null; },
    chosen: f => pick === f,
    active(dist) { if (!pick) return null; const dm = R.loop ? ((dist % R.total) + R.total) % R.total : dist; return dm >= pick.d0 && dm <= pick.d1 ? pick : null; },
    // Versatz, Höhe und Drehung des Fahrers auf dem Panoramaweg
    at(d) { const f = this.active(d); if (!f) return null; const dm = R.loop ? ((d % R.total) + R.total) % R.total : d; const o = f.off(dm), s = (f.off(dm + 1) - f.off(dm - 1)) / 2; return { off: o, y: hump(f, dm), yaw: Math.atan(s) }; },
    done(dist) { if (pick && (R.loop ? ((dist % R.total) + R.total) % R.total : dist) > pick.d1) { const f = pick; pick = null; return f; } return null; },
    dispose() { scene.remove(root); root.traverse(o => { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.(); }); },
  };
  return F;
}
