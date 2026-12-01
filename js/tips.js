// Tipps, Tricks und Fakten rund ums Radeln und Indoor-Training – erscheinen unter Ladeanzeigen, damit die Wartezeit
// kurzweilig wird. Ein Beobachter hängt sie an große Ladeanzeigen (Seiten, Fahrt, Spiele) und wechselt alle 6 s.
export const TIPS = [
  '💡 Indoor schwitzt du bis zu doppelt so viel wie draußen – ein Ventilator bringt oft mehr Leistung als jedes Upgrade.',
  '💧 Faustregel: etwa eine Flasche (500–750 ml) pro Stunde Training, bei Hitze mehr.',
  '🧠 Wer im Training mit Musik fährt, empfindet die Anstrengung oft als leichter.',
  '⚡ Die FTP ist die Leistung, die du etwa eine Stunde lang halten kannst. Teste sie alle 6–8 Wochen neu.',
  '🔄 85–95 Umdrehungen pro Minute sind für die meisten ein guter Trittfrequenz-Bereich.',
  '🛌 Muskeln wachsen in der Erholung, nicht im Training – Schlaf ist dein bester Trainingspartner.',
  '🍝 Bei Einheiten über 90 Minuten helfen 30–60 g Kohlenhydrate pro Stunde.',
  '🚲 Das erste Fahrrad (Laufmaschine) erfand Karl Drais 1817 in Mannheim – ganz ohne Pedale.',
  '🏔️ Der höchste asphaltierte Pass der Alpen ist der Col de l’Iseran mit 2770 m.',
  '📈 80 % locker, 20 % hart: So trainieren viele Ausdauerprofis (polarisiertes Training).',
  '🦵 Ein Sweet-Spot-Intervall liegt bei etwa 88–94 % deiner FTP – viel Wirkung bei überschaubarer Ermüdung.',
  '🧊 Nach einem harten Workout: 10 Minuten locker ausrollen hilft, das Laktat abzubauen.',
  '🎯 Kleine Schritte: 1–2 % mehr FTP pro Monat sind ein toller Fortschritt.',
  '🪑 Ein zu tief eingestellter Sattel kostet Kraft und belastet die Knie.',
  '🌬️ Draußen verbraucht der Luftwiderstand ab etwa 25 km/h den Großteil deiner Kraft – im Windschatten sparst du bis zu 30 %.',
  '🔋 Kalibriere deinen Trainer ab und zu (Spindown), vor allem nach Transport oder Temperaturwechseln.',
  '🧘 Lockere Schultern und Hände sparen Energie – die Kraft kommt aus Beinen und Rumpf.',
  '🍌 Eine Banane liefert etwa 25 g Kohlenhydrate – perfekt für unterwegs.',
  '❤️ Dein Puls steigt bei Hitze und Müdigkeit – Leistung (Watt) ist der verlässlichere Wert.',
  '🏆 Der Stundenweltrekord auf der Bahn liegt bei über 56 km in einer Stunde.',
  '🛞 Ein Profi tritt bei der Tour de France rund 25.000 bis 30.000 Kurbelumdrehungen am Tag.',
  '🧬 Kurze, harte Intervalle (z. B. 30/30) verbessern deine VO2max besonders effektiv.',
  '📅 Plane pro Woche mindestens einen Ruhetag ein – Pausen machen dich schneller.',
  '🥤 Elektrolyte im Getränk helfen bei langen, schweißtreibenden Einheiten.',
  '🎵 Wähle in den Fahrt-Einstellungen Musik, die sich deiner Intensität anpasst.',
  '🗺️ Mit dem Routenplaner fährst du echte Strecken samt Gelände, Wald und Seen nach.',
  '👻 Fahr gegen deinen eigenen Geist – dein bester Gegner bist du selbst.',
  '⌨️ In der Fahrt: Leertaste pausiert, ↑/↓ schaltet, M schaltet den Ton stumm.',
  '🚴 Im Stehen fahren entlastet den Sitz und trainiert andere Muskeln – ab und zu einbauen!',
  '🌡️ Die ideale Raumtemperatur fürs Indoor-Training liegt eher bei 16–18 °C.',
  '🦶 Unten am Pedal ziehen, oben schieben: Ein runder Tritt verteilt die Kraft besser.',
  '📊 Normalisierte Leistung (NP) bildet die Belastung bei wechselnder Intensität besser ab als der Durchschnitt.',
  '🔁 Konstanz schlägt Intensität: Lieber regelmäßig fahren als selten und extrem.',
  '🧂 Wer stark schwitzt, verliert pro Liter Schweiß rund 0,5–1 g Natrium.',
  '🌍 Mit dem Rad zur Arbeit spart pro 10 km Strecke etwa 2 kg CO₂ gegenüber dem Auto.',
  '⛰️ Am Berg zählt das Verhältnis aus Watt und Gewicht (W/kg) mehr als die reinen Watt.',
  '🎮 In den Spielen bestimmen deine echten Watt das Tempo – Training mit Spaßfaktor.',
  '😴 Schon 20 Minuten Mittagsschlaf können die Leistungsfähigkeit spürbar steigern.',
];
const pick = () => TIPS[Math.floor(Math.random() * TIPS.length)];
function attach(el) {
  if (el.dataset.tip) return; el.dataset.tip = '1';
  const p = document.createElement('p'); p.className = 'loadtip'; p.textContent = pick(); el.appendChild(p);
  const t = setInterval(() => { if (!p.isConnected) return clearInterval(t); p.classList.add('out'); setTimeout(() => { p.textContent = pick(); p.classList.remove('out'); }, 300); }, 6500);
}
// Große Ladeanzeigen: Seiten (#view), Fahrt (#load), Spiele (.gamehost)
const SEL = '#view > .pageload, .combo > .pageload, #load, .gamehost > .pageload';
export function watchLoaders() {
  const scan = () => document.querySelectorAll(SEL).forEach(attach);
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true }); scan();
}
