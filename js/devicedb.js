// Bekannte Rollentrainer: Erkennung am Bluetooth-Namen, passende Voreinstellungen (vor allem die maximale Leistung).
// Werte nach Herstellerangaben (gerundet). Unbekannte Geräte: was der Trainer selbst meldet, sonst die bisherigen
// Einstellungen. Alles lässt sich unter Geräte › Geräte-Einstellungen von Hand überschreiben.
import { profile, saveProfile } from './state.js';
import { bus } from './util.js';

// type: direct = Direktantrieb (Kassette am Trainer), wheel = Rolle mit Reifen, bike = Smartbike
export const TRAINERS = [
  { id: 'd100', re: /van\s*rysel.*d\s*100|\bd\s?100\b/i, name: 'Van Rysel D100', maxW: 600 },
  { id: 'kickr-core', re: /kickr\s*core/i, name: 'Wahoo KICKR CORE', maxW: 1800, type: 'direct' },
  { id: 'kickr-snap', re: /kickr\s*snap/i, name: 'Wahoo KICKR SNAP', maxW: 1500, type: 'wheel' },
  { id: 'kickr-move', re: /kickr\s*move/i, name: 'Wahoo KICKR MOVE', maxW: 2200, type: 'direct' },
  { id: 'kickr-bike', re: /kickr\s*bike/i, name: 'Wahoo KICKR BIKE', maxW: 2200, type: 'bike' },
  { id: 'kickr', re: /kickr/i, name: 'Wahoo KICKR', maxW: 2200, type: 'direct' },
  { id: 'neo-bike', re: /neo\s*bike/i, name: 'Tacx NEO Bike', maxW: 2200, type: 'bike' },
  { id: 'neo', re: /\bneo\b/i, name: 'Tacx NEO (2T / 3M)', maxW: 2200, type: 'direct' },
  { id: 'flux2', re: /flux\s*2/i, name: 'Tacx FLUX 2', maxW: 2000, type: 'direct' },
  { id: 'fluxs', re: /flux/i, name: 'Tacx FLUX S', maxW: 1500, type: 'direct' },
  { id: 'flow', re: /\bflow\b/i, name: 'Tacx Flow Smart', maxW: 800, type: 'wheel' },
  { id: 'vortex', re: /vortex/i, name: 'Tacx Vortex Smart', maxW: 950, type: 'wheel' },
  { id: 'suito', re: /suito/i, name: 'Elite Suito', maxW: 1900, type: 'direct' },
  { id: 'direto', re: /direto/i, name: 'Elite Direto XR', maxW: 2300, type: 'direct' },
  { id: 'justo', re: /justo/i, name: 'Elite Justo', maxW: 2200, type: 'direct' },
  { id: 'zumo', re: /zumo/i, name: 'Elite Zumo', maxW: 1500, type: 'direct' },
  { id: 'zwift-hub', re: /zwift\s*hub/i, name: 'Zwift Hub', maxW: 1800, type: 'direct' },
  { id: 'saris-h3', re: /\bh3\b|hammer/i, name: 'Saris H3', maxW: 2000, type: 'direct' },
  { id: 'saris-m2', re: /\bm2\b/i, name: 'Saris M2', maxW: 1500, type: 'wheel' },
  { id: 'volt', re: /\bvolt\b|jetblack/i, name: 'JetBlack Volt', maxW: 1800, type: 'direct' },
];
export const TYPE_L = { direct: 'Direktantrieb', wheel: 'Rolle mit Reifen', bike: 'Smartbike' };
export const TYPE_TIPS = {
  wheel: 'Reifendruck immer gleich halten und den Anpressdruck nicht verändern – sonst stimmen Watt und Widerstand nicht. Vor jeder Fahrt 10 Minuten warmfahren und die Spindown-Kalibrierung in der Hersteller-App machen. Bei hohen Watt hilft eine höhere Trittfrequenz.',
  direct: 'Gelegentlich die Spindown-Kalibrierung in der Hersteller-App machen, besonders nach Transport oder starken Temperaturwechseln.',
  bike: 'Smartbikes sind ab Werk kalibriert; die Sitzposition kannst du am Gerät einstellen.',
};
export const byId = id => TRAINERS.find(t => t.id === id) || null;
export const detect = name => name ? TRAINERS.find(t => t.re.test(name)) || null : null;

// Beim Verbinden: Modell erkennen und Voreinstellungen übernehmen (außer der Nutzer hat sie von Hand festgelegt)
export function onTrainer(name, T) {
  profile.trainerName = name || '';
  const manual = profile.trainerModel && profile.trainerModel !== 'auto' ? byId(profile.trainerModel) : null;
  const t = manual || detect(name);
  profile.trainerDetected = t?.id || 'unknown';
  if (!profile.maxWManual) {
    if (t) profile.maxW = t.maxW;
    else if (T?.powRange?.max >= 300) profile.maxW = Math.min(2500, T.powRange.max); // unbekannt: was der Trainer selbst meldet
  }
  saveProfile(); bus.emit('trainerInfo');
  return t;
}
