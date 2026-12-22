// Portale: leuchtende Ringe über der Straße, hinter denen eine andere Welt liegt. Hier nur Optik und Weltenliste;
// wann sie kommen, steht in rideadv.js, den Weltwechsel macht ride.js (swapWorld).
import * as THREE from 'three';
import { THEMES, BUILTIN, prepare, getRaw } from './routes.js';
import { tr } from './i18n.js';

// Welt → [Symbol, Name]
export const WORLDS = {
  space: ['🪐', 'Weltall'], candy: ['🍭', 'Zuckerland'], dino: ['🦖', 'Dino-Tal'], deepsea: ['🐠', 'Tiefsee'], mushroom: ['🍄', 'Riesenpilze'], lava: ['🌋', 'Lava-Insel'], clouds: ['☁️', 'Wolkenstraße'],
  moon: ['🌙', 'Mond'], jungle: ['🦜', 'Dschungel'], egypt: ['🐫', 'Ägypten'], winter: ['❄️', 'Winterwald'], sakura: ['🌸', 'Kirschblüte'], medieval: ['🏰', 'Ritterburg'], pirate: ['🏴‍☠️', 'Pirateninsel'], savanna: ['🦒', 'Savanne'],
  toykitchen: ['🍳', 'Riesenküche'], toyroom: ['🧸', 'Riesen-Kinderzimmer'], toygarden: ['🐞', 'Riesengarten'],
};
export const pickWorlds = (n, not = []) => { const L = Object.keys(WORLDS).filter(k => THEMES[k] && !not.includes(k)), o = []; while (o.length < n && L.length) o.push(L.splice(Math.random() * L.length | 0, 1)[0]); return o; };
// Dieselbe Strecke (gleiche Kurven, Höhen, Länge) in einer anderen Landschaft
export async function routeAs(id, key) {
  const raw = await getRaw(id); if (!raw) return null; const src = BUILTIN.find(b => b.theme === key && !b.zones) || BUILTIN.find(b => b.zones?.some(z => z[1] === key));
  const wild = THEMES[key].moon || THEMES[key].underwater || THEMES[key].toy || ['clouds', 'lava', 'mushroom', 'dino', 'candy'].includes(key);
  return prepare({ ...raw, theme: key, zones: undefined, surfaces: undefined, surface: THEMES[key].toy ? 'wood' : src?.surface, towns: wild ? [] : raw.towns, dem: undefined, land: undefined });
}
const label = (ic, name) => { const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 62px "Barlow Condensed", sans-serif'; const t = `${ic} ${name}`; const w = Math.min(490, x.measureText(t).width + 60);
  x.fillStyle = 'rgba(10,14,22,.78)'; x.beginPath(); x.roundRect(256 - w / 2, 30, w, 100, 50); x.fill(); x.fillStyle = '#fff'; x.fillText(t, 256, 82, 460); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; return m; };

// list: [{key, lat, on}] – ein Ring (mitten auf der Straße) oder zwei nebeneinander zur Auswahl
export function makePortal(world, d, list, back) {
  const R = world.route, root = new THREE.Group(), U = { t: { value: 0 } }, h = R.headAt(d); root.position.set(R.xAt(d), R.eleAt(d), R.zAt(d)); root.rotation.y = -h; world.scene.add(root);
  const rings = list.map(o => {
    const th = THEMES[o.key] || {}, two = list.length > 1, r = two ? 2.7 : 3.6, g = new THREE.Group(), c1 = new THREE.Color(th.sky?.[0] || '#4ad'), c2 = new THREE.Color(th.sky?.[1] || '#fff'), c3 = new THREE.Color(th.grass?.[0] || '#4a4'); if (c1.r + c1.g + c1.b < .1) c1.set('#3a1f8f');
    const mat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { t: U.t, a: { value: c1 }, b: { value: c2 }, c: { value: c3 }, k: { value: o.on ? 1 : .25 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float t; uniform vec3 a; uniform vec3 b; uniform vec3 c; uniform float k; varying vec2 p; void main(){ float r = length(p) / ${r.toFixed(2)}, an = atan(p.y, p.x); float s = sin(an * 5.0 + r * 9.0 - t * 4.0) * .5 + .5, q = sin(an * 3.0 - r * 14.0 + t * 6.0) * .5 + .5; vec3 col = mix(mix(a, c, s), b, q * .7 + .3 * (1.0 - r)); col += b * smoothstep(.75, 1.0, r) * .9; gl_FragColor = vec4(col * (.55 + .8 * k), (.35 + .6 * k) * smoothstep(0.0, .15, r + .12)); }` });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 40), mat), rm = new THREE.MeshBasicMaterial({ color: c2.clone().multiplyScalar(1.6) }), ring = new THREE.Mesh(new THREE.TorusGeometry(r, .2, 10, 48), rm), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(back ? '↩️' : WORLDS[o.key]?.[0] || '✨', tr(back ? 'Zurück' : WORLDS[o.key]?.[1] || '')), fog: false, transparent: true, depthWrite: false }));
    sp.scale.set(two ? 4.4 : 5.6, two ? 1.38 : 1.75, 1); sp.position.y = r + 1.1; const orbs = Array.from({ length: 10 }, (_, i) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.13, 0), rm); m.userData.a = i / 10 * 6.283; g.add(m); return m; });
    g.add(disc, ring, sp); g.position.set(o.lat, r * .86, 0); root.add(g); return { g, mat, ring, orbs, r, o, k: o.on ? 1 : .25 };
  });
  return {
    d, list, select(i) { rings.forEach((q, j) => { q.o.on = i === j; }); },
    update(st, dt) { U.t.value += dt; for (const q of rings) { q.k += ((q.o.on ? 1 : .2) - q.k) * Math.min(1, dt * 5); q.mat.uniforms.k.value = q.k; const s = .86 + .14 * q.k + Math.sin(U.t.value * 3) * .015; q.g.scale.setScalar(s); q.ring.rotation.z += dt; q.orbs.forEach((m, i) => { const a = m.userData.a + U.t.value * (1.2 + i % 3 * .3), rr = q.r + .35 + Math.sin(U.t.value * 2 + i) * .2; m.position.set(Math.cos(a) * rr, Math.sin(a) * rr, Math.sin(a * 2) * .4); }); } },
    dispose() { world.scene.remove(root); root.traverse(o => { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.(); }); },
  };
}
