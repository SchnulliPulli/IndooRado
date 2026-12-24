// Reifenspuren in Schnee und Sand: jeder Fahrer (du, das Feld, echte Mitfahrer) zieht eine Spur, die langsam zuweht.
// Weil jedes Gerät die Spuren aller Fahrer aus deren Position zeichnet, sehen auch die anderen deine Spur.
import * as THREE from 'three';
const SNOWY = new Set(['winter', 'glacier']), SANDY = new Set(['desert', 'egypt', 'pirate']);
export function trackKind(world, d, winter) {
  const R = world.route, th = R.themeAt ? R.themeAt(d) : R.theme, key = R.themeKeyAt ? R.themeKeyAt(d) : R.themeKey; if (th.indoor || th.underwater) return null;
  if (winter || SNOWY.has(key) || world.env?.weather === 'snow' || (th.snow < 9000 && R.eleAt(d) > th.snow)) return 'snow';
  if (SANDY.has(key) || th.moon || (R.mixed ? R.surfaceAt(d) : R.surface) === 'sand') return 'sand';
  return null;
}
const SEG = 260, STEP = .55, LIFE = 150; // Punkte je Fahrer, Abstand in m, Sekunden bis zugeweht
export function makeTracks(world, winter = false) {
  const scene = world.scene, R = world.route, DUST = R.theme?.moon ? [.13, .13, .15] : [.3, .21, .12], T = new Map(), max = world.qKey === 'low' ? 3 : world.qKey === 'medium' ? 6 : 14; let now = 0, film = null, kind0;
  // Alle Spuren teilen sich ein Material; die Deckkraft steckt je Ecke im Alphakanal
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const mk = () => { const g = new THREE.BufferGeometry(), pos = new Float32Array(SEG * 12), col = new Float32Array(SEG * 16), ix = []; for (let i = 0; i < SEG; i++) { const a = i * 4; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return { m, pos, col, born: new Float32Array(SEG).fill(-1e9), k: new Uint8Array(SEG), i: 0, last: null }; };
  const pt = (d, lat, up) => { lat *= R.mixed ? Math.min(1, R.widthAt(d) / 3.3) : world.latK ?? 1; const h = R.headAt(d); return [R.xAt(d) + Math.cos(h) * lat, R.eleAt(d) + up, R.zAt(d) + Math.sin(h) * lat]; };
  const step = (id, d, lat) => {
    let t = T.get(id); if (!t) { if (T.size >= max) return; T.set(id, t = mk()); } t.seen = now;
    if (R.loop) d = ((d % R.total) + R.total) % R.total; if (!t.last) { t.last = [d, lat]; return; }
    const g = d - t.last[0]; if (g < 0 || g > 12) { t.last = [d, lat]; return; } if (g < STEP) return;
    const kind = trackKind(world, d, winter); if (kind) { const w = .045, i = t.i, a = pt(t.last[0], t.last[1] - w, .125), b = pt(t.last[0], t.last[1] + w, .125), c = pt(d, lat - w, .125), e = pt(d, lat + w, .125); t.pos.set([...a, ...b, ...c, ...e], i * 12); t.born[i] = now; t.k[i] = kind === 'snow' ? 1 : 2; t.i = (i + 1) % SEG; t.dirty = true; }
    t.last = [d, lat];
  };
  // Das angefangene Stück unter dem eigenen Rad wächst in jedem Bild mit, sonst springt das Spurende alle 55 cm
  const tip = (d, lat) => {
    const t = T.get('me'); if (!t?.last) return; if (R.loop) d = ((d % R.total) + R.total) % R.total; const g = d - t.last[0], i = t.i; if (g < 0 || g > 12) return;
    const kind = trackKind(world, d, winter), w = .045, C = t.col, s = kind === 'snow' ? [.2, .25, .32, .62] : [...DUST, .5]; if (!kind) s[3] = 0; else t.pos.set([...pt(t.last[0], t.last[1] - w, .125), ...pt(t.last[0], t.last[1] + w, .125), ...pt(d, lat - w, .125), ...pt(d, lat + w, .125)], i * 12);
    for (let k = 0; k < 4; k++) C.set(s, i * 16 + k * 4);
    t.m.geometry.attributes.position.needsUpdate = t.m.geometry.attributes.color.needsUpdate = true;
  };
  let acc = 0;
  return {
    get count() { return T.size; }, kind: () => kind0,
    update(st, dt) {
      now += dt; acc += dt; step('me', st.dist, st.lat ?? 1.5); if (acc < .05) return tip(st.dist, st.lat ?? 1.5); acc = 0;
      st.npcs?.forEach((n, i) => { if (n && Math.abs(n.d - st.dist) < 160) step('n' + i, n.d, n.lat); });
      kind0 = trackKind(world, st.dist, winter);
      for (const [id, t] of T) { if (id !== 'me' && now - t.seen > LIFE) { scene.remove(t.m); t.m.geometry.dispose(); T.delete(id); continue; }
        if ((t.n = (t.n || 0) + 1) % 10 && !t.dirty) continue; const C = t.col; for (let i = 0; i < SEG; i++) { const age = now - t.born[i], al = age > LIFE ? 0 : (t.k[i] === 1 ? .62 : .5) * (1 - age / LIFE), o = i * 16, s = t.k[i] === 1 ? [.2, .25, .32] : DUST; for (let k = 0; k < 4; k++) { C[o + k * 4] = s[0]; C[o + k * 4 + 1] = s[1]; C[o + k * 4 + 2] = s[2]; C[o + k * 4 + 3] = al; } }
        t.m.geometry.attributes.color.needsUpdate = true; if (t.dirty) t.m.geometry.attributes.position.needsUpdate = true; t.dirty = false; }
      tip(st.dist, st.lat ?? 1.5);
    },
    dispose() { for (const t of T.values()) { scene.remove(t.m); t.m.geometry.dispose(); } T.clear(); mat.dispose(); },
  };
}
// Dünne Schnee- oder Sandschicht auf der Fahrbahn, damit man die Spuren sieht (nur ein Band entlang der Straße)
export function roadFilm(world, winter) {
  const R = world.route, N = Math.min(6000, Math.ceil(R.total / 6)), pos = [], col = [], ix = []; let any = false;
  for (let i = 0; i <= N; i++) { const d = i / N * R.total, k = R.tunnelAt?.(d, 5) ? null : trackKind(world, d, winter), h = R.headAt(d), W = (R.mixed ? R.widthAt(d) : R.roadW || 3.3) * .97, x = R.xAt(d), z = R.zAt(d), y = R.eleAt(d) + .115, c = k === 'snow' ? [.9, .94, .98] : [.86, .74, .52], n = .5 + .22 * Math.sin(d * .11) + .16 * Math.sin(d * .037 + 2), al = k ? (k === 'snow' ? .5 + n * .3 : .16 + n * .22) : 0; if (k) any = true;
    for (const [u, f] of [[-1, 1.1], [-.45, .8], [0, 1], [.45, .8], [1, 1.1]]) { pos.push(x + Math.cos(h) * W * u, y, z + Math.sin(h) * W * u); col.push(...c, Math.min(.92, al * f)); } if (i < N) for (let q = 0; q < 4; q++) { const a = i * 5 + q, b = a + 5; ix.push(a, a + 1, b, a + 1, b + 1, b); } }
  if (!any) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); m.receiveShadow = true; m.renderOrder = 1; world.scene.add(m);
  return { dispose() { world.scene.remove(m); g.dispose(); m.material.dispose(); } };
}
