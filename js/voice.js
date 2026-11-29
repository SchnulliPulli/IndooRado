// Sprachansagen über die eingebaute Sprachausgabe des Browsers (Web Speech API, läuft offline auf dem Gerät).
// Einstellungen: profile.voiceOn, voiceKm (Ansage alle n km, 0 = aus), voiceRate, voiceName, voiceWhat (Liste der Themen)
import { profile } from './state.js';
const SS = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
export const voiceAvailable = !!SS;
export const VOICE_TOPICS = { workout: 'Intervalle im Workout', climb: 'Anstiege, Sprints und Gipfelzeiten', km: 'Zwischenstand (Kilometer)', record: 'Neue Bestleistungen', lap: 'Runden und Ziel', mp: 'Mitspieler (Beitritt, Ride On)' };
import { tr, trExact, lang, locale } from './i18n.js';
const mine = v => v.lang.slice(0, 2).toLowerCase() === lang();
export const voices = () => (SS?.getVoices() || []).filter(mine).concat((SS?.getVoices() || []).filter(v => !mine(v)));
let last = '', lastT = 0;
// Text vorlesbar machen: Emojis weg, Einheiten ausschreiben, Zeiten als Minuten/Sekunden
// Ansagen in anderen Sprachen: Sätze mit Namen und Zahlen über Muster übersetzen (das Wörterbuch kennt nur feste Texte),
// danach Zeiten und Einheiten in Worten der jeweiligen Sprache
const L5 = (en, es, fr, it, nl) => ({ en, es, fr, it, nl });
const VT = [
  [/^Ride On von (.+)$/, L5('Ride On from $1', 'Ride On de $1', 'Ride On de $1', 'Ride On da $1', 'Ride On van $1')],
  [/^Du hast (.+) überholt$/, L5('You passed $1', 'Has adelantado a $1', 'Tu as dépassé $1', 'Hai superato $1', 'Je hebt $1 ingehaald')],
  [/^Runde (\d+)$/, L5('Lap $1', 'Vuelta $1', 'Tour $1', 'Giro $1', 'Ronde $1')],
  [/^Letzte Runde in ([\d:]+)$/, L5('Last lap in $1', 'Última vuelta en $1', 'Dernier tour en $1', 'Ultimo giro in $1', 'Laatste ronde in $1')],
  [/^Ziel erreicht!?$/, L5('Finish!', '¡Meta!', 'Arrivée !', 'Traguardo!', 'Finish!')],
  [/^(\S+) km in (.+)$/, L5('$1 km in $2', '$1 km en $2', '$1 km en $2', '$1 km in $2', '$1 km in $2')],
  [/^Kilometer (\d+)$/, L5('Kilometer $1', 'Kilómetro $1', 'Kilomètre $1', 'Chilometro $1', 'Kilometer $1')],
  [/^Zeit ([\d:]+)$/, L5('time $1', 'tiempo $1', 'temps $1', 'tempo $1', 'tijd $1')],
  [/^Schnitt (\d+) W und (\S+) km\/h$/, L5('average $1 W and $2 km/h', 'media $1 W y $2 km/h', 'moyenne $1 W et $2 km/h', 'media $1 W e $2 km/h', 'gemiddeld $1 W en $2 km/h')],
  [/^Puls (\d+)$/, L5('heart rate $1', 'pulso $1', 'pouls $1', 'battito $1', 'hartslag $1')],
  [/^(Gipfel erreicht|Sprint geschafft) in ([\d:]+)$/, m => L5(`${m[1][0] === 'G' ? 'Summit reached' : 'Sprint done'} in ${m[2]}`, `${m[1][0] === 'G' ? 'Cima alcanzada' : 'Sprint completado'} en ${m[2]}`, `${m[1][0] === 'G' ? 'Sommet atteint' : 'Sprint réussi'} en ${m[2]}`, `${m[1][0] === 'G' ? 'Vetta raggiunta' : 'Sprint completato'} in ${m[2]}`, `${m[1][0] === 'G' ? 'Top bereikt' : 'Sprint gehaald'} in ${m[2]}`)],
  [/^Platz (\d+)$/, L5('place $1', 'puesto $1', 'place $1', 'posto $1', 'plaats $1')],
  [/^Neue Bestzeit!?$/, L5('New best time!', '¡Nuevo récord!', 'Nouveau record !', 'Nuovo record!', 'Nieuwe beste tijd!')],
  [/^Nächstes Intervall: (.+)$/, m => L5('Next interval: ' + vt(m[1]), 'Siguiente intervalo: ' + vt(m[1]), 'Intervalle suivant : ' + vt(m[1]), 'Prossimo intervallo: ' + vt(m[1]), 'Volgend interval: ' + vt(m[1]))],
  [/^(\d+) bis (\d+) W für (.+)$/, L5('$1 to $2 W for $3', '$1 a $2 W durante $3', '$1 à $2 W pendant $3', 'da $1 a $2 W per $3', '$1 tot $2 W gedurende $3')],
  [/^schalte hoch$/, L5('shift up', 'sube de marcha', 'passe une vitesse', 'cambia più duro', 'schakel op')],
  [/^(\d+) W für (.+)$/, L5('$1 W for $2', '$1 W durante $2', '$1 W pendant $2', '$1 W per $2', '$1 W gedurende $2')],
  [/^Letztes Intervall: (.+)$/, m => L5('Last interval: ' + vt(m[1]), 'Último intervalo: ' + vt(m[1]), 'Dernier intervalle : ' + vt(m[1]), 'Ultimo intervallo: ' + vt(m[1]), 'Laatste interval: ' + vt(m[1]))],
  [/^Danach (\d+) W$/, L5('Then $1 W', 'Después $1 W', 'Ensuite $1 W', 'Poi $1 W', 'Daarna $1 W')],
  [/^Danach frei fahren$/, L5('Then ride freely', 'Después rueda libre', 'Ensuite roule librement', 'Poi pedala libero', 'Daarna vrij rijden')],
  [/^(.+?) (\d+(?: bis \d+)?) W für (.+)$/, m => { const w = m[2].replace(' bis ', ' → '); return L5(`${tr(m[1])} ${w} W for ${m[3]}`, `${tr(m[1])} ${w} W durante ${m[3]}`, `${tr(m[1])} ${w} W pendant ${m[3]}`, `${tr(m[1])} ${w} W per ${m[3]}`, `${tr(m[1])} ${w} W gedurende ${m[3]}`); }],
  [/^🤝?\s*([^:]+): (.+)$/, m => { const x = `${m[1]}: ${tr(m[2])}`; return L5(x, x, x, x, x); }],
];
function vtm(p) { const l = lang(); for (const [re, out] of VT) { const m = p.match(re); if (m) { const o = typeof out === 'function' ? out(m) : out; return (o[l] || o.en).replace(/\$(\d)/g, (_, i) => m[+i] ?? ''); } } return null; }
const vt = p => vtm(p) ?? tr(p);
const UNITS = { en: ['minute', 'minutes', 'second', 'seconds', 'watts', 'kilometers per hour', 'kilometers', 'percent', '.', 'to'], es: ['minuto', 'minutos', 'segundo', 'segundos', 'vatios', 'kilómetros por hora', 'kilómetros', 'por ciento', ',', 'a'], fr: ['minute', 'minutes', 'seconde', 'secondes', 'watts', 'kilomètres heure', 'kilomètres', 'pour cent', ',', 'à'], it: ['minuto', 'minuti', 'secondo', 'secondi', 'watt', 'chilometri orari', 'chilometri', 'per cento', ',', 'a'], nl: ['minuut', 'minuten', 'seconde', 'seconden', 'watt', 'kilometer per uur', 'kilometer', 'procent', ',', 'tot'] };
function spoken(t) {
  const U = UNITS[lang()] || UNITS.en, pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  return t.replace(/(\d+):(\d\d)/g, (_, m, s) => [+m ? pl(+m, U[0], U[1]) : '', +s ? pl(+s, U[2], U[3]) : ''].filter(Boolean).join(' '))
    .replace(/(\d),(\d)/g, `$1${U[8]}$2`).replace(/km\/h/g, U[5]).replace(/(\d)\s?W\b/g, `$1 ${U[4]}`).replace(/(\d)\s?km\b/g, `$1 ${U[6]}`).replace(/(\d)\s?%/g, `$1 ${U[7]}`).replace(/→/g, ` ${U[9]} `);
}
export function speakable(t) {
  if (lang() !== 'de') { const clean = String(t).replace(/[\p{Extended_Pictographic}️‍]/gu, '').replace(/[·|]/g, ',').replace(/\s+/g, ' ').trim();
    // erst ganze Sätze (nicht nach Initialen wie „M.“), nur wenn das nichts bringt, die Teile zwischen Kommas
    const one = p => { const q0 = p.replace(/[.]$/, ''), pm = vtm(q0); if (pm != null) return pm + (p.endsWith('.') ? '.' : ''); const ex = trExact(p) ?? trExact(q0); if (ex != null) return ex; const whole = tr(p); if (whole !== p && !q0.includes(', ')) return whole; const q = q0, r = vt(q); if (r !== q || !q.includes(', ')) return r + (p.endsWith('.') ? '.' : ''); return q.split(', ').map(vt).join(', ') + (p.endsWith('.') ? '.' : ''); };
    const parts = clean.split(/(?<![A-ZÄÖÜ][.])(?<=[.!?])\s+/);
    return spoken(parts.map(one).join(' ')).replace(/\s+/g, ' ').replace(/\s+([,.!?:])/g, '$1').trim(); }
  return String(t)
    .replace(/(\d+):(\d\d):(\d\d)/g, (_, h, m, s) => `${+h} Stunden ${+m} Minuten`)
    .replace(/(\d+):(\d\d)/g, (_, m, s) => (+m ? `${+m} Minute${+m === 1 ? '' : 'n'}` : '') + (+s ? ` ${+s} Sekunden` : ''))
    .replace(/(\d)\s?W\b/g, '$1 Watt').replace(/km\/h/g, 'Kilometer pro Stunde').replace(/(\d)\s?km\b/g, '$1 Kilometer').replace(/(\d)\s?hm\b/g, '$1 Höhenmeter').replace(/(\d)\s?bpm\b/gi, '$1 Schläge').replace(/(\d)\s?%/g, '$1 Prozent').replace(/(\d)\s?min\b/g, '$1 Minuten').replace(/(\d)\s?s\b/g, '$1 Sekunden')
    .replace(/[\p{Extended_Pictographic}️‍]/gu, '').replace(/[·|]/g, ',').replace(/\s+/g, ' ').replace(/\s+([,.!?:])/g, '$1').trim();
}
export const topicOn = topic => profile.voiceOn && voiceAvailable && (profile.voiceWhat?.[topic] ?? true);
// Gewählte Stimme: eindeutig über voiceURI (Namen können doppelt vorkommen), sonst über den Namen; sonst die erste Stimme der App-Sprache
export const voiceId = v => v.voiceURI || v.name;
export function pickVoice() { const all = voices(), id = profile.voiceName; return (id && (all.find(v => voiceId(v) === id) || all.find(v => v.name === id))) || all.find(mine) || null; }
export function say(text, topic = 'workout', { urgent = false, force = false } = {}) {
  if (!voiceAvailable || (!topicOn(topic) && !force)) return false;
  const t = speakable(text); if (!t || (!force && t === last && performance.now() - lastT < 8000)) return false;
  last = t; lastT = performance.now();
  if (urgent || force) SS.cancel();
  const u = new SpeechSynthesisUtterance(t); u.lang = document.documentElement.lang; u.rate = +profile.voiceRate || 1.05; u.volume = Math.min(1, (profile.volMaster ?? 1) * 1.2);
  const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; }
  SS.speak(u); return true;
}
export const hush = () => SS?.cancel();
