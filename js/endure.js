// Ausdauer-Check: driftet der Puls bei gleicher Leistung weg? Vergleich von Leistung je Pulsschlag in der ersten und zweiten Hälfte.
export function endurance(samples) {
  if (!samples?.length) return null;
  let a = samples.filter(s => s.hr > 60 && s.p != null); if (a.length < samples.length * .8) return null;
  a = a.slice(Math.min(600, Math.round(a.length * .15))); // Einrollen zählt nicht
  if (a.length < 1200) return null;
  const h = a.length >> 1, av = (x, k) => x.reduce((s, q) => s + q[k], 0) / x.length, A = a.slice(0, h), B = a.slice(h), p1 = av(A, 'p'), p2 = av(B, 'p'), h1 = av(A, 'hr'), h2 = av(B, 'hr');
  if (p1 < 40 || p2 < 40) return null;
  const mean = (p1 + p2) / 2, sd = Math.sqrt(a.reduce((s, q) => s + (q.p - mean) ** 2, 0) / a.length);
  return { drift: +((1 - (p2 / h2) / (p1 / h1)) * 100).toFixed(1), p1: Math.round(p1), p2: Math.round(p2), h1: Math.round(h1), h2: Math.round(h2), min: Math.round(a.length / 60), steady: sd / mean < .35 && Math.abs(p2 - p1) / p1 < .15 };
}
export const verdict = d => d < 5 ? ['ok', 'Sehr stabil', 'Dein Puls bleibt bei gleicher Leistung fast gleich. Deine Grundlage trägt diese Dauer gut.'] : d < 10 ? ['mid', 'Leichte Drift', 'Der Puls steigt in der zweiten Hälfte etwas. Normal bei Hitze, wenig Trinken oder Müdigkeit, sonst hilft mehr ruhiges Grundlagentraining.'] : ['bad', 'Deutliche Drift', 'Der Puls läuft bei gleicher Leistung weg. Diese Dauer oder Härte ist gerade noch viel. Fahr ruhiger, trink mehr und nutze einen Ventilator.'];
export function enduranceCard(e) {
  if (!e) return ''; const [c, t, txt] = verdict(e.drift), f = v => String(v).replace('.', ',').replace('-', '−');
  return `<section class="card endur ${c}"><div class="row between"><h2>🫀 Ausdauer-Check</h2><span class="endtag">${t}</span></div>
    <div class="tiles">${[[`${f(e.drift)} %`, 'Puls-Drift'], [`${e.p1} W · ${e.h1}`, 'Erste Hälfte: Watt · Puls'], [`${e.p2} W · ${e.h2}`, 'Zweite Hälfte: Watt · Puls']].map(([v, l]) => `<div class="tile"><b class="num">${v}</b><span>${l}</span></div>`).join('')}</div>
    <p class="small muted">${txt}</p>${e.steady ? '' : '<p class="small muted">Hinweis: Die Leistung war recht ungleichmäßig (Intervalle, Anstiege). Am aussagekräftigsten ist der Wert bei gleichmäßigen Fahrten.</p>'}</section>`;
}
