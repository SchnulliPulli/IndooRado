// Fahrer und Rad zu wenigen Zeichenaufrufen zusammenfassen: Ein Fahrer besteht aus Dutzenden Einzelteilen (Rohre, Speichen, Arme …),
// die bisher jedes für sich gezeichnet wurden. Hier werden sie zu einem Netz mit „Knochen“ verbunden: Die beweglichen Teile
// (Beine, Arme, Räder, Kopf) steuern es weiter wie bisher, gezeichnet wird alles in ein bis zwei Aufrufen.
import * as THREE from 'three';

const I = new THREE.Matrix4();
export function bakeRider(r) {
  if (r.baked) return r; const g = r.g, bones = [g], idx = new Map([[g, 0]]), bone = o => { if (o && !idx.has(o)) { idx.set(o, bones.length); bones.push(o); } };
  for (const o of [r.torso, r.head, r.helmet, r.headG, r.neck, r.dog, ...r.wheels, ...r.crank, ...(r.gloves || [])]) bone(o);
  for (const a of r.arms) { bone(a.up); bone(a.lo); bone(a.elb); } for (const l of r.legs) { bone(l.th); bone(l.sh); bone(l.knee); bone(l.sock); bone(l.shoe); }
  const sets = new Map(), all = []; g.traverse(o => { if (o.isMesh && !o.isInstancedMesh) all.push(o); });
  const shown = o => { for (let x = o; x && x !== g.parent; x = x.parent) if (!x.visible) return false; return true; };
  for (const m of all) {
    const mt = m.material; if (!mt.isMeshStandardMaterial && !mt.isMeshBasicMaterial) continue; if (!shown(m)) { if (!idx.has(m)) m.removeFromParent(); continue; }
    // Lage relativ zum nächsten beweglichen Teil
    const M = new THREE.Matrix4(); let b = m; while (!idx.has(b)) { b.updateMatrix(); M.premultiply(b.matrix); b = b.parent; }
    const own = mt.map || mt.transparent || mt.wireframe || mt.isMeshBasicMaterial || mt.side !== THREE.FrontSide, k = own ? mt.uuid : mt.metalness > .3 ? 'metal' : 'matt';
    let gm = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); gm.applyMatrix4(M); const e = sets.get(k) || sets.set(k, { mat: own ? mt : null, parts: [], cast: false, metal: k === 'metal' }).get(k);
    e.parts.push({ gm, b: idx.get(b), mt, n: gm.attributes.position.count }); e.cast ||= m.castShadow;
    if (idx.has(m)) m.layers.disableAll(); else if (!m.children.length) m.removeFromParent(); else m.layers.disableAll();
  }
  const sk = new THREE.Skeleton(bones, bones.map(() => I.clone())); r.baked = [];
  for (const e of sets.values()) {
    const n = e.parts.reduce((a, p) => a + p.n, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = e.mat?.map ? new Float32Array(n * 2) : null, C = e.mat ? null : new Float32Array(n * 3), SI = new Uint8Array(n * 4), SW = new Float32Array(n * 4); let o = 0; const rg = [];
    for (const p of e.parts) { P.set(p.gm.attributes.position.array, o * 3); N.set(p.gm.attributes.normal.array, o * 3); if (U && p.gm.attributes.uv) U.set(p.gm.attributes.uv.array, o * 2); for (let i = o; i < o + p.n; i++) { SI[i * 4] = p.b; SW[i * 4] = 1; } rg.push([p.mt, o, p.n]); o += p.n; p.gm.dispose(); }
    const G = new THREE.BufferGeometry(), set = (k, a, s) => G.setAttribute(k, new THREE.BufferAttribute(a, s)); set('position', P, 3); set('normal', N, 3); set('skinIndex', SI, 4); set('skinWeight', SW, 4); if (U) set('uv', U, 2); if (C) set('color', C, 3);
    const rough = e.parts.reduce((a, p) => a + (p.mt.roughness ?? .6) * p.n, 0) / n, mat = e.mat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: e.metal ? .3 : Math.max(.5, rough), metalness: e.metal ? .7 : 0 });
    const m = new THREE.SkinnedMesh(G, mat); m.castShadow = e.cast; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, -.1), 1.75); m.bind(sk, I); g.add(m); r.baked.push({ m, rg: C ? rg : null });
  }
  r.tint = () => { for (const { m, rg } of r.baked) if (rg) { const A = m.geometry.attributes.color, a = A.array; for (const [mt, o, n] of rg) for (let i = o; i < o + n; i++) { a[i * 3] = mt.color.r; a[i * 3 + 1] = mt.color.g; a[i * 3 + 2] = mt.color.b; } A.needsUpdate = true; } };
  r.tint(); return r;
}
