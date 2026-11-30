// Gemeinsame Handy-Steuerung für die Spiele: Neigen (Lagesensor), Wischen, Tippen, Vibration, kleine Töne.
// tilt(): −1 … +1 (links … rechts), im Hoch- und Querformat richtig ausgerichtet. Nullpunkt = Haltung beim Start.
let permAsked = false;
// iOS fragt nur nach einer Berührung nach dem Lagesensor: beim Klick auf „Spielen“ aufrufen
export async function askTilt() {
  if (permAsked) return true; permAsked = true;
  try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) return (await DeviceOrientationEvent.requestPermission()) === 'granted'; } catch (e) { return false; }
  return true;
}
let actx = null;
export function beep(f = 660, ms = 70, vol = .06, type = 'square') {
  try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.value = f; g.gain.value = vol; g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + ms / 1000); o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + ms / 1000 + .02); } catch (e) { }
}
export function controls(host, { opts = {}, onSwipe, onTap, keys = {} } = {}) {
  let raw = 0, zero = null, tiltOn = !!opts.tilt;
  const sens = { low: 35, mid: 24, high: 15 }[opts.tiltSens || 'mid'];
  const ori = e => {
    if (e.gamma == null) return;
    const ang = (screen.orientation?.angle ?? window.orientation ?? 0) % 360;
    const v = ang === 90 ? e.beta : ang === 270 || ang === -90 ? -e.beta : e.gamma; // Querformat: Kippen um die lange Achse
    if (zero == null) zero = v; raw = v - zero;
  };
  if (tiltOn) addEventListener('deviceorientation', ori);
  // Wischen und Tippen (Daumen irgendwo auf dem Bild)
  let sx = null, sy = null, st = 0;
  const down = e => { if (e.target.closest('button,.gameover')) return; sx = e.clientX; sy = e.clientY; st = performance.now(); };
  const up = e => {
    if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) { if (performance.now() - st < 400) onTap?.(e); return; }
    onSwipe?.(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'l' : 'r') : (dy < 0 ? 'u' : 'd'));
  };
  host.addEventListener('pointerdown', down); host.addEventListener('pointerup', up);
  const key = e => { const f = keys[e.key] || keys[e.code]; if (!f) return; e.preventDefault(); f(e); };
  addEventListener('keydown', key);
  return {
    tilt: () => tiltOn ? Math.max(-1, Math.min(1, raw / sens)) : 0,
    tiltOn: () => tiltOn,
    recenter: () => { zero = null; },
    buzz: (ms = 30) => { if (opts.haptic !== false) try { navigator.vibrate?.(ms); } catch (e) { } },
    beep: (...a) => { if (opts.sound !== false) beep(...a); },
    off: () => { removeEventListener('deviceorientation', ori); removeEventListener('keydown', key); host.removeEventListener('pointerdown', down); host.removeEventListener('pointerup', up); },
  };
}
// Schwierigkeit: Tempo- und Dichtefaktor
export const DIFF = { easy: { v: .8, n: .7, l: 'Leicht' }, normal: { v: 1, n: 1, l: 'Normal' }, hard: { v: 1.2, n: 1.35, l: 'Schwer' } };
