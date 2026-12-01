// Farbschema, Akzentfarbe und Barrierefreiheit anwenden (beim Start und aus den Einstellungen)
import { profile } from './state.js';

export function applyAppTheme() {
  const t = profile.appTheme || 'dark', acc = profile.appAccent || '#ff6a3d';
  const eff = t === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : t;
  document.documentElement.dataset.theme = eff; document.documentElement.style.setProperty('--acc', acc); document.documentElement.style.setProperty('--acc2', `color-mix(in srgb, ${acc} 78%, ${eff === 'light' ? '#000' : '#fff'})`);
  // Barrierefreiheit: Schriftgröße, hoher Kontrast, weniger Bewegung
  const de = document.documentElement; de.style.setProperty('--fs', profile.fontScale || 1);
  de.classList.toggle('hc', !!profile.highContrast); de.classList.toggle('calm', profile.reduceMotion === true || (profile.reduceMotion !== false && matchMedia('(prefers-reduced-motion: reduce)').matches));
  try { localStorage.setItem('vvTheme', JSON.stringify({ theme: eff, acc, fs: profile.fontScale || 1, hc: !!profile.highContrast })); } catch (e) { }
}
