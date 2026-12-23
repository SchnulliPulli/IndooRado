// Dinge dicht am Straßenrand (Gräser, Blumen, Steine, Schneestangen, Kristalle …): Was nah vorbeirauscht, macht Tempo sichtbar.
// Ein festes Fenster rund um den Fahrer, gleiche Stelle → gleiches Ding; wenige Instanzen, die immer wieder neu gesetzt werden.
import * as THREE from 'three';

const C = c => new THREE.Color(c);
function paint(g, c) { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), k = C(c); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; }
function join(L) { const n = L.reduce((s, g) => s + g.attributes.position.count, 0), o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let i = 0; for (const g of L) { a.set(g.attributes[k].array, i); i += g.attributes[k].array.length; } o.setAttribute(k, new THREE.BufferAttribute(a, 3)); } return o; }
const cone = (r, h, x, y, z, c, rx = 0, rz = 0, s = 5) => paint(new THREE.ConeGeometry(r, h, s).translate(0, h / 2, 0).rotateX(rx).rotateZ(rz).translate(x, y, z), c);
const cyl = (a, b, h, x, y, z, c, s = 6) => paint(new THREE.CylinderGeometry(a, b, h, s).translate(x, y + h / 2, z), c);
const ball = (r, x, y, z, c, sy = 1) => paint(new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z), c);
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c);

const G = {
  blades: (a = '#5f9a3a', b = '#7db84a') => join(Array.from({ length: 11 }, (_, i) => cone(.035, .5 + (i % 4) * .13, Math.cos(i * 2.4) * .22, 0, Math.sin(i * 2.4) * .22, i % 2 ? a : b, Math.sin(i) * .3, Math.cos(i * 1.7) * .35, 3))),
  flowers: (cs = ['#ffd23f', '#ff6f91', '#ffffff', '#b48cff']) => join([0, 1, 2, 3, 4].flatMap(i => { const x = Math.cos(i * 1.9) * .3, z = Math.sin(i * 1.9) * .3, h = .4 + (i % 3) * .14; return [cone(.02, h, x, 0, z, '#4f8a35', 0, 0, 3), ball(.085, x, h, z, cs[i % cs.length], .6), ball(.035, x, h + .05, z, '#ffb300')]; })),
  stone: (c = '#8f8d86') => join([ball(.42, 0, .12, 0, c, .62), ball(.24, .45, .06, .2, c, .7)]),
  mile: () => join([box(.34, .72, .22, 0, 0, 0, '#f1efe8'), box(.36, .16, .24, 0, .62, 0, '#e94b3c')]),
  bush: (a = '#4f8a35', b = '#65a040') => join([ball(.42, 0, .3, 0, a, .8), ball(.32, .38, .24, .1, b, .8), ball(.28, -.3, .22, .2, b, .8)]),
  fence: (c = '#8a6a48') => join([box(.12, 1, .12, 0, 0, -1.7, c), box(.12, 1, .12, 0, 0, 1.7, c), box(.06, .12, 3.6, 0, .42, 0, c), box(.06, .12, 3.6, 0, .76, 0, c)]),
  stake: () => join([cyl(.035, .035, 1.9, 0, 0, 0, '#e8472e'), cyl(.04, .04, .3, 0, 1.2, 0, '#fff'), cyl(.04, .04, .3, 0, .5, 0, '#fff'), ball(.09, 0, 1.92, 0, '#ffffff', .6)]),
  heap: () => join([ball(.65, 0, .05, 0, '#f4f8fc', .5), ball(.4, .6, .02, .2, '#e8f0f7', .5)]),
  snowbush: () => join([ball(.4, 0, .28, 0, '#5a7a66', .8), ball(.42, 0, .42, 0, '#f7fbff', .62), ball(.28, .35, .2, .1, '#eef5fb', .8)]),
  dry: () => join(Array.from({ length: 12 }, (_, i) => cone(.022, .55, 0, 0, 0, i % 2 ? '#a8894f' : '#c2a566', Math.sin(i * 2.1) * .9, Math.cos(i * 2.1) * .9, 3))),
  shroom: () => join([[0, 0, 1], [.35, .2, .6], [-.25, .3, .5]].flatMap(([x, z, s]) => [cyl(.07 * s, .1 * s, .45 * s, x, 0, z, '#f5ead6'), ball(.26 * s, x, .45 * s, z, '#e33d3d', .6), ball(.05 * s, x + .1 * s, .6 * s, z + .08 * s, '#fff'), ball(.05 * s, x - .1 * s, .58 * s, z - .1 * s, '#fff')])),
  lolly: () => join([cyl(.03, .03, .9, 0, 0, 0, '#fff'), ball(.26, 0, 1.05, 0, '#ff4fa3'), cyl(.025, .025, .6, .35, 0, .2, '#fff'), ball(.17, .35, .7, .2, '#6fe0ff')]),
  gum: () => join([ball(.3, 0, .1, 0, '#5affb0', 1.2), ball(.24, .5, .08, .1, '#ffd23f', 1.2), ball(.2, .15, .06, .45, '#ff5aa8', 1.2)]),
  crystal: (a = '#7fe0ff', b = '#b48cff') => join([cone(.16, 1.1, 0, 0, 0, a, 0, .1, 5), cone(.12, .7, .2, 0, .1, b, .2, -.4, 5), cone(.1, .55, -.2, 0, .05, a, -.3, .5, 5)]),
  coral: () => join([cone(.09, .8, 0, 0, 0, '#ff6f61', 0, .2), cone(.08, .7, 0, 0, 0, '#ff8f70', .3, -.4), cone(.07, .6, 0, 0, 0, '#ff6f61', -.4, .5), ball(.18, .4, .08, .2, '#ffd166')]),
  fern: () => join(Array.from({ length: 9 }, (_, i) => paint(new THREE.ConeGeometry(.13, 1, 3).scale(1, 1, .2).translate(0, .5, 0).rotateX(.85).rotateY(i / 9 * 6.28), i % 2 ? '#3f8a35' : '#5aa845'))),
  ember: () => join([ball(.4, 0, .1, 0, '#2a2220', .7), ball(.2, .05, .32, .1, '#ff6a1a', .4), ball(.24, .5, .05, .2, '#3a2f2b', .7)]),
  puff: () => join([ball(.45, 0, .2, 0, '#ffffff', .7), ball(.3, .45, .15, .1, '#ffe6f4', .7)]),
  brick: () => join([box(.8, .4, .5, 0, 0, 0, '#e53935'), ...[-.2, .2].flatMap(x => [-.12, .12].map(z => cyl(.08, .08, .08, x, .4, z, '#e53935', 8))), box(.5, .4, .5, .1, .4, 0, '#1e88e5')]),
  pencil: () => join([paint(new THREE.CylinderGeometry(.11, .11, 2, 6).rotateX(Math.PI / 2).translate(0, .12, 0), '#fdd835'), paint(new THREE.ConeGeometry(.11, .3, 6).rotateX(-Math.PI / 2).translate(0, .12, -1.15), '#f3d3a2'), paint(new THREE.CylinderGeometry(.115, .115, .2, 6).rotateX(Math.PI / 2).translate(0, .12, 1.05), '#ef6c9a')]),
  dice: () => join([box(.6, .6, .6, 0, 0, 0, '#fafafa'), ball(.06, 0, .61, 0, '#222'), ball(.06, .31, .42, .14, '#222'), ball(.06, .31, .18, -.14, '#222')]),
};
// Landschaft → [Ding, Häufigkeit] (zusammen höchstens 1)
function setFor(th, key, winterly) {
  if (th.toy === 'garden') return [[() => G.blades('#4f9a36', '#7cc04a'), .5], [G.shroom, .2], [() => G.stone(), .1]];
  if (th.toy === 'kitchen') return [[G.dice, 0], [() => G.gum(), .1]];
  if (th.toy) return [[G.brick, .25], [G.pencil, .15], [G.dice, .12]];
  if (winterly) return [[G.stake, .3, 1], [G.heap, .3], [G.snowbush, .25]];
  if (th.underwater) return [[G.coral, .4], [() => G.blades('#2f7a44', '#3f9a52'), .4]];
  if (th.moon) return [[G.stone, .3], [G.crystal, th.crystals ? .4 : 0]];
  if (th.candy) return [[G.lolly, .35], [G.gum, .4]];
  if (th.mushrooms) return [[G.shroom, .5], [() => G.blades(), .35]];
  if (th.lava) return [[G.ember, .55]]; if (key === 'lava') return [[G.ember, .55]];
  if (key === 'clouds') return [[G.puff, .45]];
  if (th.jungle || th.dinos) return [[G.fern, .55], [() => G.flowers(['#ff5a5a', '#ffb300', '#ff7ad9']), .15]];
  if (th.dry || th.cactus || th.pirate) return [[G.dry, .35], [() => G.stone('#b89a6c'), .2]];
  return [[() => G.blades(), .42], [() => G.flowers(key === 'lavender' ? ['#8a6cc8', '#a98be0'] : undefined), .25], [G.bush, .12], [G.mile, .05, 1], [G.fence, .08, 1]];
}
export function buildNear(world) {
  const R = world.route, th = R.theme; if (th.indoor || world.qKey === 'low' || R.video) return null;
  const SP = world.qKey === 'medium' ? 5 : 3.4, AH = 105, BACK = 12, n = Math.ceil((AH + BACK) / SP) * 2 + 4, mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: th.jungle || th.dinos ? THREE.DoubleSide : THREE.FrontSide });
  const zones = R.zones ? R.zones.map(z => [z.theme, z.key]) : [[th, R.themeKey]];
  const sets = zones.map(([t, k]) => setFor(t, k, t.particles === 'snow').filter(x => x[1] > 0).map(([mk, p, straight]) => { const im = new THREE.InstancedMesh(mk(), mat, n); im.count = 0; im.frustumCulled = false; im.castShadow = world.qKey !== 'medium'; world.scene.add(im); im.geometry.computeBoundingBox(); const b = im.geometry.boundingBox; return { im, p, straight, wide: !straight && Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > .9 }; }));
  const h = (k, s) => { const v = Math.sin(k * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(), T = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(); let last = null;
  return {
    update(st) {
      const k0 = Math.floor((st.dist - BACK) / SP); if (k0 === last) return; last = k0; for (const Z of sets) for (const s of Z) s.im.count = 0;
      for (let k = k0; k < k0 + (AH + BACK) / SP; k++) for (const sd of [-1, 1]) {
        let d = (k + h(k, sd + 3) * .8) * SP; if (R.loop) d = ((d % R.total) + R.total) % R.total; else if (d < 2 || d > R.total - 2) continue;
        if (R.townAt(d) || R.tunnelAt(d, 30)) continue; const Z = R.zones ? sets[R.zoneAt(d).i] : sets[0]; let u = h(k, sd * 7 + 1), s = null; for (const x of Z) { if (u < x.p) { s = x; break; } u -= x.p; } if (!s) continue;
        const W = (R.mixed ? R.widthAt(d) : R.roadW || 3.3) + 1.3, off = sd * (W + (s.straight ? .5 : h(k, sd + 11) * h(k, sd + 11) * 3.2)), a = R.headAt(d), x = R.xAt(d) + Math.cos(a) * off, z = R.zAt(d) + Math.sin(a) * off;
        if (world.forks?.forks?.some(f => Math.sign(f.off((f.d0 + f.d1) / 2)) === sd && d > f.d0 - 5 && d < f.d1 + 5)) continue;
        const y = R.heightAt(x, z); if (R.water != null && y < R.water + .4) continue; const q = .75 + h(k, sd + 5) * .6;
        if (s.wide) { const gx = (R.heightAt(x + .6, z) - R.heightAt(x - .6, z)) / 1.2, gz = (R.heightAt(x, z + .6) - R.heightAt(x, z - .6)) / 1.2; let edge = false; for (let i = 0; i < 8 && !edge; i++) { const u = Math.cos(i * .7854) * 1.5, v = Math.sin(i * .7854) * 1.5; edge = R.heightAt(x + u, z + v) < y + gx * u + gz * v - .18; } if (edge) continue; } // Geländekante: Langes würde überstehen
        E.set(s.straight ? Math.atan((R.gradeAt(d) || 0) / 100) : 0, s.straight ? -a : h(k, sd + 9) * 6.3, 0); M.compose(P.set(x, y - .03, z), (Q.setFromEuler(E), s.wide && Q.premultiply(T.setFromUnitVectors(UP, V.set(R.heightAt(x - .6, z) - R.heightAt(x + .6, z), 1.2, R.heightAt(x, z - .6) - R.heightAt(x, z + .6)).normalize())), Q), S.setScalar(s.straight ? 1 : q)); if (s.im.count < n) s.im.setMatrixAt(s.im.count++, M);
      }
      for (const Z of sets) for (const s of Z) s.im.instanceMatrix.needsUpdate = true;
    },
    dispose() { for (const Z of sets) for (const s of Z) { world.scene.remove(s.im); s.im.geometry.dispose(); s.im.dispose(); } mat.dispose(); },
  };
}
