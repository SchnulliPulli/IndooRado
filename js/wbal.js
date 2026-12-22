// Akku-Anzeige: wie viel Kraft über der Schwelle (FTP) ist noch da? Modell W′bal nach Skiba (Differentialform):
// über der FTP leert sich der Akku um die Differenz, darunter lädt er sich nach – umso langsamer, je voller er schon ist.
export const W_DEF = 20000; // Joule, üblich sind 10–30 kJ
// Größe des Akkus aus den Bestwerten schätzen: größte Arbeit über der FTP, die zwischen 1 und 12 min schon gelungen ist
export function estimateW(curve, ftp) {
  let w = 0; for (const [k, v] of Object.entries(curve || {})) { const s = +k, p = v?.w ?? v; if (s >= 60 && s <= 720 && p > ftp) w = Math.max(w, (p - ftp) * s); }
  return Math.round(Math.min(40000, Math.max(12000, w * 1.05 || W_DEF)));
}
export const makeW = (ftp, cap = W_DEF) => ({ ftp, cap, w: cap, min: cap });
export function stepW(B, p, dt) {
  if (p > B.ftp) B.w -= (p - B.ftp) * dt; else B.w += (B.ftp - p) * (B.cap - B.w) / B.cap * dt;
  B.w = Math.max(0, Math.min(B.cap, B.w)); B.min = Math.min(B.min, B.w); return B.w;
}
export const fracW = B => B.w / B.cap;
export const colW = f => f > .5 ? '#4fd18b' : f > .25 ? '#f5c542' : '#ef4458';
