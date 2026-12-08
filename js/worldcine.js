// TV-Regie: In passenden Momenten wechselt die Kamera selbst die Einstellung, wie bei einer Radsport-Übertragung.
// Hubschrauber (seitlich hoch, zieht auf), Straßenrand (feste Kamera, Fahrer rauscht vorbei), Kurve (seitlich mitgezogen),
// tiefe Abfahrtskamera, Motorrad von vorn bei Attacken. Harte Schnitte hinein und heraus, dazwischen die gewählte Ansicht.
// In Workouts und Gruppenfahrten seltener und nur ruhige Einstellungen. Abschaltbar (profile.tvCam).
import * as THREE from 'three';

const DUR = { heli: 8, roadside: 8, curve: 5, low: 6, moto: 5, summit: 7.5 };
const ang = (a, b) => { let x = a - b; while (x > Math.PI) x -= 2 * Math.PI; while (x < -Math.PI) x += 2 * Math.PI; return x; };

export function buildDirector(world) {
  const R = world.route, th = R.theme || {}, W = R.roadW || 3.3, D = {};
  let shot = null, cool = 25, lastKind = null, forced = null;
  const end = () => { if (shot) { shot = null; world.camInit = false; world.tvFov = 0; } };
  const pick = (st, d) => {
    const g = R.gradeAt(d), v = st.v || 0, turn = ang(R.headAt(Math.min(R.total, d + 30)), R.headAt(d)), calm = st.free === false, open = !th.indoor && !th.underwater && !R.townAt?.(d);
    const c = [];
    if (!calm && g < -3.5 && v > 9) c.push('low', 'low', 'low');
    if (Math.abs(turn) > .3) c.push('curve', 'curve');
    if (!calm && (st.power || 0) > (st.ftp || 220) * 1.05 && g > 1.5) c.push('moto', 'moto');
    c.push('roadside');
    if (!calm && open) c.push('heli', 'heli');
    const pool = c.filter(k => k !== lastKind); const k = (pool.length ? pool : c)[Math.floor(Math.random() * (pool.length || c.length))];
    return { kind: k, t: 0, s: k === 'curve' ? (turn > 0 ? -1 : 1) : Math.random() < .5 ? -1 : 1, d0: d };
  };
  // Erzwungene Einstellung (z. B. Gipfel)
  D.force = kind => { forced = kind; };
  D.cancel = () => end();
  // Liefert {cp, look} für diese Bildfolge oder null (dann normale Kamera)
  D.camera = (st, dt, d, L, pt, rp, h) => {
    if (world.profile?.tvCam === false) { end(); return null; }
    const v = st.v || 0;
    if (!shot) {
      cool -= dt;
      if (forced && v > 1) { shot = { kind: forced, t: 0, s: Math.random() < .5 ? -1 : 1, d0: d }; forced = null; world.camInit = false; }
      else if (cool <= 0 && v > 2.5 && !R.tunnelAt?.(d + 40, 80)) { shot = pick(st, d); world.camInit = false; }
      if (!shot) return null;
      lastKind = shot.kind; cool = st.free === false ? 55 + Math.random() * 35 : 20 + Math.random() * 18;
      if (shot.kind === 'roadside') { const dd = d + 38 + v * 1.8; shot.P = pt(dd, shot.s * (W + 2.6), 1.25); shot.end = dd + 14; }
    }
    const S = shot; S.t += dt; const u = Math.min(1, S.t / DUR[S.kind]);
    if (u >= 1 || R.tunnelAt?.(d, 30) || v < .5 || (S.end && d > S.end)) { end(); return null; }
    const fwd = new THREE.Vector3(Math.sin(h), 0, -Math.cos(h)), right = new THREE.Vector3(Math.cos(h), 0, Math.sin(h)), up = new THREE.Vector3(0, 1, 0);
    let cp, look; world.tvFov = 0;
    switch (S.kind) {
      case 'heli': cp = pt(d - 26 + 38 * u, L + S.s * (18 + 20 * u), 7 + 9 * u); look = rp.clone().addScaledVector(up, 1).addScaledVector(fwd, 4); break;
      case 'summit': cp = pt(d - 14 + 30 * u, L + S.s * (14 + 30 * u), 5 + 15 * u); look = rp.clone().addScaledVector(up, 1).addScaledVector(fwd, 10 * u); break;
      case 'roadside': cp = S.P.clone(); look = rp.clone().addScaledVector(up, 1); world.tvFov = -16 * Math.min(1, Math.max(0, (S.P.distanceTo(rp) - 8) / 35)); break; // Teleobjektiv aus der Ferne
      case 'curve': cp = rp.clone().addScaledVector(right, S.s * 5.5).addScaledVector(fwd, 3.5 - 4 * u).addScaledVector(up, 1.3); look = rp.clone().addScaledVector(up, .9); break;
      case 'low': cp = pt(d - 2.8, L + .75, .85); look = pt(d + 14, L, .75); world.tvFov = 8; break;
      case 'moto': cp = pt(d + 4.6 - u * .8, L - .3, 1.45); look = pt(d - .5, L, 1.1); world.tvFov = -6; break;
    }
    return { cp, look };
  };
  D.active = () => !!shot;
  return D;
}
