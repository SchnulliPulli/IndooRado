// Bildtakt der Fahrt: höchstens so viele Bilder wie eingestellt (Standard: rund 60 pro Sekunde, auch auf 120-Hz-Bildschirmen),
// im Stand und in der Pause halb so viele. Misst nebenbei, wie flüssig die Fahrt lief, und schlägt danach eine Grafikstufe vor.
export const Q_ORDER = ['low', 'medium', 'high', 'ultra'], Q_NAME = { low: 'Niedrig', medium: 'Mittel', high: 'Hoch', ultra: 'Ultra' };

export class Pace {
  constructor(cap = 'auto') { this.cap = cap; this.last = 0; this.d = []; this.r = 16.7; this.k = 0; this.idle = 0; this.n = 0; this.ms = 0; this.slow = 0; this.res = 0; this.prev = 0; this.div = 1; }
  // Abstand zweier Bildschirmbilder schätzen (schnelle Hälfte der letzten Werte, damit Ruckler nicht zählen)
  screen(dt) { if (dt < 3 || dt > 60) return; this.d.push(dt); if (this.d.length >= 40) { this.d.sort((a, b) => a - b); this.r = this.d[12]; this.d.length = 0; } }
  // true: dieses Bildschirmbild auslassen. moving = es wird gefahren
  skip(now, moving) {
    const dt = now - this.last; this.last = now; this.screen(dt); if (moving) this.idle = now; const rest = now - this.idle > 4000;
    const want = this.cap === '30' || this.calm ? 33.4 : rest ? 33.4 : this.cap === 'max' ? 0 : 16.7;
    this.div = Math.max(1, Math.floor(want / this.r + .12)); if (++this.k < this.div) return true; this.k = 0;
    if (moving && this.prev) { const f = now - this.prev; if (f < 1000) { this.n++; this.ms += f; if (f > this.target * 1.7) this.slow++; } } this.prev = moving ? now : 0; return false;
  }
  get target() { return Math.max(this.div * this.r, 6); }
  // Ergebnis der Fahrt; res = mittlerer Anteil der vollen Auflösung (0…1)
  result(q, res) {
    if (this.ms < 120e3) return null; const fps = this.n / this.ms * 1000, goal = Math.min(60, 1000 / this.target), slow = this.slow / this.n, i = Q_ORDER.indexOf(q);
    const bad = fps < goal * .8 || res < .72 || slow > .12, top = fps > goal * .97 && res > .985 && slow < .01; let to = null; if (bad && i > 0) to = Q_ORDER[i - 1]; else if (top && i >= 0 && i < 3) to = Q_ORDER[i + 1];
    return { fps: Math.round(fps), slow: Math.round(slow * 1000) / 10, res: Math.round(res * 100), q, to, up: !!to && !bad, ok: !bad };
  }
}
