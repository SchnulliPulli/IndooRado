// Ersatzmodi ohne Wattmesser: jeder einzeln in den Einstellungen einschaltbar (Standard: aus).
//  • estHr  – Watt aus dem Puls schätzen (Herzfrequenz-Reserve, FTP; Puls reagiert verzögert)
//  • estCad – Watt aus der Trittfrequenz schätzen (Rolle ohne Leistungsmessung; „Watt bei 90 U/min“ einstellbar)
//  • estPw  – nur Watt: fehlt ein Trittfrequenzsensor, wird die Trittfrequenz aus den Watt geschätzt
// Greift nur, wenn keine echten Watt ankommen. Geschätzte Werte sind gekennzeichnet (live.est, Hinweis „≈“ in der Fahrt).
import { live, profile } from './state.js';
import { bus } from './util.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let realT = 0, ema = null, timer = null, lastMode = '';

// Watt aus Puls: Anteil der Herzfrequenz-Reserve → Anteil der FTP (bei ~85 % HFR etwa FTP)
export function wattFromHr(hr, p = profile) {
  const rest = +p.hrRest || 55, max = +p.hrMax || 190; if (!hr || max <= rest) return 0;
  const f = (hr - rest) / (max - rest);
  return Math.round(clamp((f - .2) * 1.6, 0, 1.6) * (+p.ftp || 200));
}
// Watt aus Trittfrequenz: Rollenkennlinie P ~ U/min^2,3, festgelegt durch „Watt bei 90 U/min“
export function wattFromCad(cad, p = profile) { if (!cad || cad < 15) return 0; return Math.round((+p.estW90 || 150) * Math.pow(cad / 90, 2.3)); }
// Trittfrequenz aus Watt (nur Anzeige und Animation): typisches Verhalten 70–95 U/min
export function cadFromWatt(w) { return w < 15 ? 0 : Math.round(clamp(72 + w / 25, 70, 96)); }

export const anyOn = () => !!(profile.estHr || profile.estCad || profile.estPw);
function tick() {
  const now = performance.now();
  // echte Watt erkennen: Zeitstempel kommt nicht von hier
  if (live.powerT && live.powerT !== live.estT && now - live.powerT < 3000) realT = live.powerT;
  const haveReal = now - realT < 3000;
  let mode = '';
  if (!haveReal) {
    const cadReal = live.cadSensor != null && now - live.cadT < 4000 ? live.cadSensor : null, hr = live.heart;
    let w = null;
    if (profile.estCad && cadReal != null) { w = wattFromCad(cadReal); mode = 'cad'; }
    else if (profile.estHr && hr) { w = wattFromHr(hr); if (cadReal === 0) w = 0; mode = 'hr'; }
    if (w != null) {
      ema = ema == null ? w : ema + (w - ema) * (mode === 'hr' ? .12 : .35);
      live.power = Math.max(0, Math.round(ema)); live.powerT = live.estT = now; bus.emit('data');
    } else ema = null;
  } else ema = null;
  // Nur Watt: Trittfrequenz schätzen, wenn kein Sensor und der Trainer keine liefert
  if (profile.estPw && haveReal && (live.cadSensor == null || now - live.cadT > 4000) && !(now - (live.cadTrainerT || 0) < 4000)) { live.cadTrainer = cadFromWatt(live.power); live.cadEst = true; if (!mode) mode = 'pw'; }
  else if (live.cadEst && (!profile.estPw || !haveReal)) { live.cadEst = false; live.cadTrainer = null; }
  live.est = mode || null;
  if (mode !== lastMode) { lastMode = mode; bus.emit('estimate', mode); }
}
export function startEstimates() { if (timer) return; timer = setInterval(() => { try { if (anyOn() || live.est || live.cadEst) tick(); } catch (e) { } }, 250); }
export const EST_L = { hr: 'Watt aus Puls geschätzt', cad: 'Watt aus Trittfrequenz geschätzt', pw: 'Trittfrequenz aus Watt geschätzt' };
