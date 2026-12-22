// Begleittier: läuft oder fliegt neben dir her und wächst mit den gemeinsamen Kilometern.
import * as THREE from 'three';
export const PETS = { hund: ['🐕', 'Hund'], fuchs: ['🦊', 'Fuchs'], papagei: ['🦜', 'Papagei'], eule: ['🦉', 'Eule'] };
export const PET_NAMES = { hund: 'Bello', fuchs: 'Rusty', papagei: 'Coco', eule: 'Luna' };
export const PET_STEPS = [0, 25, 75, 200, 500, 1000]; // km je Stufe
export const PET_STAGE = ['Baby', 'Jungtier', 'Halbstark', 'Ausgewachsen', 'Champion', 'Legende'];
export const PET_GEAR = ['', '', 'Halsband', 'Halstuch', 'Rennbrille', 'Krone'];
export const petStage = km => { let i = 0; while (i < 5 && km >= PET_STEPS[i + 1]) i++; return i; };

const M = (c, r = .85) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
const at = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; return o; };
const ball = (r, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b), grp = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };
const eye = (h, x, y, z, r = .022) => { for (const s of [-1, 1]) { h.add(at(ball(r, 8, 6), M('#14161a', .2), s * x, y, z)); const l = at(ball(r * .35, 5, 4), new THREE.MeshBasicMaterial({ color: '#fff' }), s * x + r * .3, y + r * .4, z - r * .8); h.add(l); } };

// lokal: −z = Fahrtrichtung. Baby: großer Kopf, kurze Beine
export function buildPet(kind, stage = 0) {
  const g = new THREE.Group(), u = g.userData = { legs: [], wings: [] }, baby = 1 - Math.min(1, stage / 3), hs = 1 + baby * .3;
  if (kind === 'papagei' || kind === 'eule') {
    const P = kind === 'papagei', c = P ? ['#e23b32', '#f5c542', '#2f7fe0'] : ['#9a7048', '#e8d6b4', '#6b4a2e'], a = M(c[0]), b = M(c[1]), w = M(c[2]); u.fly = true;
    const body = at(ball(.17), a, 0, 0, 0); body.scale.set(.85, .85, 1.35); g.add(body); const be = at(ball(.14), b, 0, -.05, -.05); be.scale.set(.8, .8, 1.1); g.add(be);
    const h = u.head = grp(0, .15, -.22); h.scale.setScalar(hs); g.add(h); h.add(at(ball(P ? .11 : .14), a));
    if (P) { const k = at(new THREE.ConeGeometry(.045, .12, 8), M('#2a2622'), 0, -.02, -.13); k.rotation.x = -2; h.add(k); for (const s of [-1, 1]) h.add(at(ball(.05), M('#fff'), s * .065, .02, -.065)); eye(h, .085, .03, -.095, .02); const cr = at(new THREE.ConeGeometry(.03, .14, 5), b, 0, .13, .03); cr.rotation.x = .6; h.add(cr); }
    else { for (const s of [-1, 1]) { const d = at(ball(.07), b, s * .06, .01, -.09); d.scale.z = .5; h.add(d); const e = at(new THREE.ConeGeometry(.035, .1, 5), w, s * .085, .14, 0); e.rotation.z = -s * .3; h.add(e); } eye(h, .06, .015, -.125, .032); const k = at(new THREE.ConeGeometry(.022, .06, 6), M('#e8a030'), 0, -.03, -.14); k.rotation.x = -2.4; h.add(k); }
    for (const s of [-1, 1]) { const W = grp(s * .12, .06, 0), f = at(new THREE.BoxGeometry(.42, .025, .22), a, s * .21, 0, 0), tip = grp(s * .42, 0, 0), f2 = at(new THREE.BoxGeometry(.32, .02, .17), w, s * .15, 0, .02); tip.add(f2); W.add(f, tip); g.add(W); u.wings.push([W, tip, s]); }
    const t = at(new THREE.BoxGeometry(.1, .02, P ? .42 : .2), w, 0, 0, P ? .4 : .3); t.rotation.x = -.12; g.add(t); u.neck = [0, .06, -.15, .13];
  } else {
    const F = kind === 'fuchs', a = M(F ? '#d9662a' : '#b9854f'), b = M(F ? '#f6efe6' : '#e8d3b0'), d = M(F ? '#2b2220' : '#6e4a2c'), leg = .3 - baby * .09, by = leg + .14;
    const body = at(new THREE.CapsuleGeometry(.13, .36, 5, 10).rotateX(Math.PI / 2), a, 0, by, 0); g.add(body); const be = at(new THREE.CapsuleGeometry(.105, .26, 4, 8).rotateX(Math.PI / 2), b, 0, by - .045, -.04); g.add(be); const cst = at(ball(.12), b, 0, by + .01, -.24); g.add(cst);
    const h = u.head = grp(0, by + .24, -.36); h.scale.setScalar(hs); g.add(h); h.add(at(ball(.125), a)); const sn = at(new THREE.CapsuleGeometry(F ? .045 : .058, .1, 4, 8).rotateX(Math.PI / 2), b, 0, -.035, -.14); h.add(sn, at(ball(.026, 8, 6), M('#14161a', .3), 0, -.015, F ? -.24 : -.245)); eye(h, .058, .035, -.105);
    u.tongue = at(new THREE.BoxGeometry(.045, .012, .1), M('#ff7a8a'), 0, -.085, -.19); h.add(u.tongue);
    for (const s of [-1, 1]) { if (F) { const e = at(new THREE.ConeGeometry(.05, .15, 4), a, s * .08, .14, .02); e.rotation.z = -s * .15; h.add(e); const e2 = at(new THREE.ConeGeometry(.028, .08, 4), d, s * .08, .15, -.005); e2.rotation.z = -s * .15; h.add(e2); } else { const e = at(ball(.06, 8, 6), d, s * .12, .03, .02); e.scale.set(.45, 1.35, .8); e.rotation.z = s * .35; h.add(e); (u.ears ||= []).push([e, s]); } }
    const T = u.tail = grp(0, by + .07, .28); g.add(T); if (F) { const t = at(ball(.095), a, 0, .04, .2); t.scale.set(.9, .9, 2.4); const tt = at(ball(.065), b, 0, .06, .42); tt.scale.z = 1.4; T.add(t, tt); } else { const t = at(new THREE.CapsuleGeometry(.03, .24, 4, 6).rotateX(Math.PI / 2), a, 0, .05, .14); t.rotation.x = .7; T.add(t); }
    for (const [x, z] of [[-.075, -.2], [.075, -.2], [-.075, .2], [.075, .2]]) { const l = grp(x, by - .05, z); l.add(at(new THREE.CapsuleGeometry(.034, leg - .02, 3, 6), F ? d : a, 0, -leg / 2, 0), at(ball(.043, 8, 6), F ? d : b, 0, -leg - .04, -.015)); g.add(l); u.legs.push(l); }
    u.neck = [0, by + .13, -.28, .115];
  }
  // Ausstattung je Stufe
  const [nx, ny, nz, nr] = u.neck; if (stage >= 2) { const r = at(new THREE.TorusGeometry(nr, .018, 6, 18), M('#ef4458', .5), nx, ny, nz); r.rotation.x = u.fly ? .5 : .95; g.add(r); }
  if (stage >= 3) { const s = at(new THREE.ConeGeometry(.12, .15, 3), M('#ff6a3d'), 0, ny - .09, nz - .07); s.rotation.set(Math.PI + .3, Math.PI, 0); s.scale.z = .35; g.add(s); }
  if (stage >= 4) for (const s of [-1, 1]) { const y = u.fly ? .02 : .037, z = u.fly ? -.13 : -.118, l = at(ball(.045, 10, 8), new THREE.MeshStandardMaterial({ color: '#19b5d8', roughness: .1, metalness: .6 }), s * .058, y, z); l.scale.z = .45; u.head.add(l); }
  if (stage >= 5) { const gold = new THREE.MeshStandardMaterial({ color: '#f0c84a', roughness: .25, metalness: .7 }), c = grp(0, .13, .01); c.add(at(new THREE.CylinderGeometry(.075, .065, .04, 12, 1), gold)); for (let i = 0; i < 6; i++) c.add(at(new THREE.ConeGeometry(.018, .06, 4), gold, Math.sin(i * 1.047) * .066, .045, Math.cos(i * 1.047) * .066)); u.head.add(c); }
  g.scale.setScalar([.68, .78, .88, .97, 1.05, 1.12][stage] * (u.fly ? 1.1 : 1)); return g;
}
export function animPet(g, t, v, dt) {
  const u = g.userData, k = Math.min(1, v / 5); u.ph = (u.ph || 0) + dt * (u.fly ? 9 + v * .25 : v < .4 ? 0 : 5 + Math.min(v, 14) * 1.1);
  const p = u.ph;
  if (u.fly) { u.wings.forEach(([w, tip, s]) => { w.rotation.z = s * Math.sin(p) * .65; tip.rotation.z = s * Math.sin(p - .7) * .5; }); g.rotation.z = Math.sin(t * .9) * .12; }
  else { u.legs.forEach((l, i) => { l.rotation.x = Math.sin(p + (i < 2 ? 0 : 2.2) + (i % 2) * .5) * (.25 + k * .65) * (v < .4 ? 0 : 1); }); g.rotation.x += v < .4 ? 0 : Math.sin(p + 1) * .09 * k; if (u.tail) { u.tail.rotation.y = Math.sin(t * (v < .4 ? 11 : 6)) * .5; } u.ears?.forEach(([e, s]) => { e.rotation.z = s * (.35 + k * .35 + Math.sin(p) * .15 * k); }); if (u.tongue) u.tongue.visible = v > 3 || t % 8 < 4; }
  if (u.head) { u.head.rotation.y = v < .4 ? Math.sin(t * .7) * .6 : Math.sin(t * .5) * .22; u.head.rotation.x = Math.sin(t * 1.1) * .06; }
}
export function makePet(world, kind, km, spec = {}) {
  const R = world.route; let stage = petStage(km), g = buildPet(kind, stage), t = 0, d0 = null, joy = 0; world.scene.add(g);
  return {
    kind, get stage() { return stage; }, joy(sec = 3) { joy = sec; },
    setKm(k) { const s = petStage(k); if (s === stage) return false; stage = s; world.scene.remove(g); free(g); g = buildPet(kind, stage); world.scene.add(g); joy = 6; return true; },
    update(st, dt) {
      dt = Math.min(dt, .1); t += dt; const fly = g.userData.fly, v = st.v || 0, L = st.lat ?? 1.5;
      // läuft rechts neben dir, mal etwas vor, mal etwas zurück
      const off = fly ? 2.4 + Math.sin(t * .37) * 1.5 : 1.1 + Math.sin(t * .31) * 1.1 * Math.min(1, v / 3); let d = st.dist + off; if (R.loop) d = ((d % R.total) + R.total) % R.total; else d = Math.min(d, R.total);
      const side = fly ? L + .9 + Math.sin(t * .53) * .7 : Math.min((R.roadW || 3.3) + .3, L + 1.25 + Math.sin(t * .23) * .2);
      world.place(g, d, side); g.position.y += fly ? 1.9 + Math.sin(t * 1.4) * .22 : -.06; joy = Math.max(0, joy - dt);
      if (joy > 0) { if (fly) g.rotation.y += t * 6; else g.position.y += Math.abs(Math.sin(t * 9)) * .45; } else if (!fly && v > 2) g.position.y += Math.abs(Math.sin((g.userData.ph || 0) + .6)) * .05;
      animPet(g, t, v, dt); g.visible = !R.tunnelAt?.(d, 0) || !fly;
    },
    dispose() { world.scene.remove(g); free(g); },
  };
}
const free = g => g.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
