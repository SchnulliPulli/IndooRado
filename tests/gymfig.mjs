// Prüft alle Übungsanimationen: kein Körperteil im Boden, keine Sprünge zwischen zwei Bildern, Knie knicken nicht nach vorn.
import { EX } from '../js/gym/data.js';
import { PAT, patOf, _test } from '../js/gym/fig.js';
const { solve, joints, lerpP } = _test, bad = [], nrm = d => ((d + 180) % 360 + 360) % 360 - 180;
for (const e of Object.values(EX)) {
  const P = PAT[patOf(e)]; if (!P) { bad.push(`${e.id}: keine Bewegung`); continue; }
  const K = P.k.map(solve);
  K.forEach((k, i) => { if (!k.front && !k.ql1 && k.ft1 !== undefined) for (const n of [1, 2]) { const b = nrm(k['s' + n] - k['l' + n]) * -k.c; if (b < -14 && e.id !== 'legcurl' && e.id !== 'scorpion') bad.push(`${e.id}: Knie falsch gebeugt (Pose ${i})`); } });
  for (let i = 0; i < K.length; i++) {
    let last = null, low = 99, jump = 0;
    for (let q = 0; q <= 20; q++) {
      const j = joints(lerpP(K[i], K[(i + 1) % K.length], q / 20)), pts = [j.W1, j.W2, j.A1, j.A2, j.K1, j.K2];
      j.seg.forEach(s => s.forEach(r => { low = Math.min(low, r[1]); if (!Number.isFinite(r[0] + r[1])) low = -99; }));
      if (last) jump = Math.max(jump, ...pts.map((r, n) => Math.hypot(r[0] - last[n][0], r[1] - last[n][1])));
      last = pts;
    }
    if (low < 2) bad.push(`${e.id}: im Boden (${low.toFixed(1)}, Pose ${i})`);
    if (jump > 7) bad.push(`${e.id}: Sprung (${jump.toFixed(1)}, Pose ${i})`);
  }
}
console.log(`${Object.keys(EX).length} Übungsanimationen geprüft, ${bad.length} Fehler`);
if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
