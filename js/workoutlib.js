// Eigene Workout-Bibliothek nach allgemeinen Trainingsprinzipien (Zonen relativ zur FTP).
// Alle Strukturen, Namen und Texte sind für IndooRado selbst erstellt.
const ss = (dur, p, text, cad) => ({ dur, a: p, b: p, text, ...(cad ? { cad } : {}) });
const ramp = (dur, a, b, text) => ({ dur, a, b, text });
const free = (dur, text) => ({ dur, a: null, b: null, text });
const rep = (n, ...segs) => Array.from({ length: n }, () => segs).flat();
const m = x => Math.round(x * 60);
const warm = (min = 10, top = .72) => [ramp(m(min), .45, top, 'Einrollen')];
const opener = () => [ss(45, .95, 'Kurz öffnen, Kadenz 100', 100), ss(75, .55), ss(45, 1.05, 'Noch einmal', 100), ss(75, .55)];
const cool = (min = 6) => [ramp(m(min), .6, .4, 'Ausrollen')];
const W = (id, name, cat, desc, segs) => ({ id: 'l-' + id, name, cat, desc, segs, builtin: true, lib: true });

const L = [];
const add = (...a) => L.push(W(...a));

// ── Erholung ──
add('rec30', 'Beine ausschütteln', 'Erholung', '30 Minuten sehr locker. Für den Tag nach harten Einheiten: Durchblutung fördern, nichts beweisen.', [ramp(m(5), .4, .52), ss(m(20), .52, 'Ganz locker, Kadenz frei'), ramp(m(5), .52, .4)]);
add('rec45', 'Lockerer Spin', 'Erholung', '45 Minuten Zone 1 mit kurzen, leichten Kadenzspielen. Hält die Beine frisch.', [ramp(m(5), .4, .52), ...rep(4, ss(m(7), .54), ss(m(1), .55, 'Kadenz 105, ohne Druck', 105)), ss(m(3), .52), ramp(m(5), .52, .4)]);
add('rec-flush', 'Spülgang', 'Erholung', '40 Minuten Erholung mit fünf ganz kurzen Antritten, damit die Beine nicht einschlafen.', [ramp(m(6), .4, .55), ...rep(5, ss(m(5), .55), ss(10, 1.1, 'Kurz antreten', 100), ss(50, .5)), ramp(m(4), .55, .4)]);

// ── Ausdauer ──
for (const [min, k] of [[45, .66], [60, .67], [75, .68], [90, .68], [120, .67], [150, .66]]) {
  const blocks = Math.max(1, Math.round((min - 15) / 15));
  add('end' + min, `Grundlage ${min}`, 'Ausdauer', `${min} Minuten gleichmäßig in Zone 2. Baut Mitochondrien und Fettstoffwechsel auf – das Fundament für alles andere.`, [...warm(8, .62), ...rep(blocks, ss(m(13), k), ss(m(2), k + .05, 'Etwas zügiger, Kadenz 95', 95)), ...cool(7)]);
}
add('end-wave', 'Wellengang', 'Ausdauer', '70 Minuten Grundlage, die in sanften Wellen zwischen 60 und 75 % FTP auf und ab läuft.', [...warm(8, .62), ...rep(6, ramp(m(4), .6, .75), ramp(m(4), .75, .6), ss(m(1), .62)), ...cool(8)]);
add('end-ladder', 'Kadenzleiter', 'Ausdauer', 'Eine Stunde Zone 2, dabei steigt alle fünf Minuten die Trittfrequenz von 80 bis 105 und wieder zurück.', [...warm(8, .62), ...[80, 85, 90, 95, 100, 105, 100, 95, 90].map(c => ss(m(5), .67, `Kadenz ${c}`, c)), ...cool(7)]);
add('end-tempo-sprinkle', 'Grundlage mit Würze', 'Ausdauer', '80 Minuten Zone 2 mit sechs kurzen Tempoabschnitten. Hält die Stunde kurzweilig.', [...warm(10, .62), ...rep(6, ss(m(8), .67), ss(m(3), .82, 'Tempo, Kadenz 90', 90)), ss(m(3), .66), ...cool(6)]);
add('end-fasted', 'Frühstücksrunde', 'Ausdauer', '50 Minuten niedrige Zone 2 – ideal am Morgen. Ruhig atmen, nur durch die Nase, wenn es geht.', [...warm(6, .6), ss(m(38), .63, 'Ruhig und gleichmäßig'), ...cool(6)]);

// ── Tempo ──
for (const [n, len] of [[2, 15], [3, 12], [2, 20], [4, 10], [3, 15], [1, 40]]) add(`tempo${n}x${len}`, `Tempo ${n}×${len}`, 'Tempo', `${n} Blöcke à ${len} Minuten bei 80–85 % FTP. Zügig, aber ein Gespräch ist noch möglich.`, [...warm(10, .72), ...rep(n, ss(m(len), .83, 'Tempo, Kadenz 90', 90), ss(m(4), .56)), ...cool()]);
add('tempo-lowcad', 'Kraftausdauer flach', 'Tempo', 'Vier Tempoblöcke mit niedriger Trittfrequenz. Stärkt die Muskulatur ohne Bergauf.', [...warm(10, .72), ...rep(4, ss(m(8), .8, 'Kadenz 60–65, ruhiger Oberkörper', 62), ss(m(4), .55)), ...cool()]);
add('tempo-burst', 'Tempo mit Stößen', 'Tempo', 'Drei lange Tempoblöcke, jede zweite Minute ein 10-Sekunden-Stoß. Simuliert unruhiges Gruppenfahren.', [...warm(10, .72), ...rep(3, ...rep(5, ss(110, .82), ss(10, 1.4, 'Stoß!', 105)), ss(m(4), .55)), ...cool()]);

// ── Sweet Spot ──
for (const [n, len, k] of [[3, 12, .9], [4, 10, .89], [2, 25, .88], [3, 15, .9], [5, 8, .91], [1, 45, .87], [6, 6, .92]]) add(`ss${n}x${len}`, `Sweet Spot ${n}×${len}`, 'Sweet Spot', `${n} × ${len} Minuten bei ${Math.round(k * 100)} % FTP. Viel Trainingsreiz bei überschaubarer Ermüdung.`, [...warm(10, .75), ...opener(), ...Array.from({ length: n }, (_, i) => { const c = [90, 95, 85][i % 3]; return [ss(m(len), k, `Sweet Spot, Kadenz ${c}`, c), ss(m(Math.max(3, len / 3)), .55)]; }).flat(), ...cool()]);
add('ss-stairs', 'Sweet-Spot-Treppe', 'Sweet Spot', 'Drei Treppen: jeweils 4 Minuten bei 86, 90 und 94 % ohne Pause dazwischen.', [...warm(10, .75), ...rep(3, ss(m(4), .86), ss(m(4), .9), ss(m(4), .94), ss(m(5), .55)), ...cool()]);
add('ss-surge', 'Sweet Spot mit Spitzen', 'Sweet Spot', 'Drei 12-Minuten-Blöcke; jede dritte Minute beginnt mit 20 Sekunden bei 120 %.', [...warm(10, .75), ...rep(3, ...rep(4, ss(20, 1.2, 'Spitze!', 100), ss(160, .9)), ss(m(5), .55)), ...cool()]);
add('ss-cad', 'Sweet Spot Kadenzwechsel', 'Sweet Spot', 'Zwei 20-Minuten-Blöcke, in denen die Kadenz alle zwei Minuten zwischen 70 und 100 wechselt.', [...warm(10, .75), ...rep(2, ...rep(5, ss(m(2), .89, 'Kadenz 70', 70), ss(m(2), .89, 'Kadenz 100', 100)), ss(m(6), .55)), ...cool()]);
add('ss-short', 'Sweet Spot Express', 'Sweet Spot', 'Nur 40 Minuten, trotzdem 20 Minuten im Sweet Spot – für volle Tage.', [...warm(7, .75), ...rep(2, ss(m(10), .9, 'Sweet Spot, Kadenz 90', 90), ss(m(3), .55)), ...cool(4)]);

// ── Schwelle ──
for (const [n, len, k] of [[3, 10, .98], [2, 20, .96], [4, 8, 1.0], [3, 12, .97], [1, 30, .95], [5, 6, 1.02]]) add(`thr${n}x${len}`, `Schwelle ${n}×${len}`, 'Schwelle', `${n} × ${len} Minuten bei ${Math.round(k * 100)} % FTP. Hebt die Leistung, die du eine Stunde halten kannst.`, [...warm(12, .78), ...opener(), ...rep(n, ss(m(len), k, 'Schwelle, gleichmäßig, Kadenz 92', 92), ss(m(Math.max(4, len / 2)), .55)), ...cool()]);
for (const [n, sets, lo, hi] of [[3, 3, .93, 1.06], [4, 3, .92, 1.08], [5, 2, .95, 1.05], [3, 4, .9, 1.1]]) add(`ou${n}x${sets}-${Math.round(hi * 100)}`, `Über-Unter ${sets}×${n * 3}`, 'Schwelle', `${sets} Sätze mit je ${n} Wechseln: 2 Minuten bei ${Math.round(lo * 100)} %, 1 Minute bei ${Math.round(hi * 100)} %. Trainiert den Laktatabbau unter Last.`, [...warm(12, .78), ...rep(sets, ...rep(n, ss(m(2), lo, 'Unter', 90), ss(m(1), hi, 'Über!', 98)), ss(m(5), .55)), ...cool()]);
add('thr-float', 'Schwelle mit Schwebe', 'Schwelle', 'Drei Blöcke: 4 Minuten an der Schwelle, 2 Minuten „schweben“ bei 88 %, das Ganze dreimal ohne Pause.', [...warm(12, .78), ...rep(3, ...rep(3, ss(m(4), 1.0, 'Schwelle'), ss(m(2), .88, 'Schweben')), ss(m(6), .55)), ...cool()]);
add('thr-climb', 'Langer Pass', 'Schwelle', 'Simulierter 35-Minuten-Anstieg: steigt von Sweet Spot zur Schwelle, mit Antritt am Gipfel.', [...warm(12, .76), ramp(m(10), .85, .92, 'Anstieg beginnt, Kadenz 80'), ss(m(10), .94, 'Steiler, Kadenz 75', 75), ss(m(10), .98, 'Letzte Rampe, Kadenz 75', 75), ss(m(4), 1.02), ss(m(1), 1.25, 'Gipfelsprint!', 95), ...cool(10)]);

// ── VO2max ──
for (const [n, sec, k] of [[5, 180, 1.15], [6, 120, 1.2], [4, 240, 1.12], [8, 90, 1.22], [5, 300, 1.08], [3, 360, 1.06]]) add(`vo${n}x${sec}`, `VO2max ${n}×${sec >= 120 ? sec / 60 + ' min' : sec + ' s'}`, 'VO2max', `${n} Intervalle à ${sec >= 120 ? sec / 60 + ' Minuten' : sec + ' Sekunden'} bei ${Math.round(k * 100)} % FTP, gleich lange Pausen. Hebt die maximale Sauerstoffaufnahme.`, [...warm(12, .76), ...opener(), ...rep(n, ss(sec, k, 'Hart! Kadenz 100+', 102), ss(sec, .5)), ...cool(8)]);
for (const [on, off, n, sets, k] of [[30, 30, 10, 2, 1.25], [40, 20, 8, 3, 1.2], [30, 15, 10, 3, 1.18], [15, 15, 15, 2, 1.35], [20, 40, 10, 3, 1.4]]) add(`mi${on}${off}x${sets}`, `${on}/${off} × ${sets}`, 'VO2max', `${sets} Sätze aus ${n} Wiederholungen: ${on} Sekunden bei ${Math.round(k * 100)} %, ${off} Sekunden locker. Kurze Pausen halten die Sauerstoffaufnahme oben.`, [...warm(12, .76), ...rep(sets, ...rep(n, ss(on, k, 'Drauf!', 105), ss(off, .5)), ss(m(5), .55)), ...cool()]);
add('vo-pyr', 'VO2-Pyramide', 'VO2max', 'Intervalle mit 1, 2, 3, 4, 3, 2, 1 Minute bei 115–125 %, Pausen so lang wie das Intervall.', [...warm(12, .76), ...[[1, 1.25], [2, 1.2], [3, 1.15], [4, 1.12], [3, 1.15], [2, 1.2], [1, 1.25]].flatMap(([d, k]) => [ss(m(d), k, 'Hart', 100), ss(m(d), .5)]), ...cool()]);
add('vo-hardstart', 'Harter Start', 'VO2max', 'Fünf 4-Minuten-Intervalle, die mit 30 Sekunden bei 150 % beginnen und dann bei 110 % weiterlaufen.', [...warm(12, .76), ...rep(5, ss(30, 1.5, 'Losschießen!', 105), ss(210, 1.1, 'Halten, Kadenz 100', 100), ss(m(4), .5)), ...cool()]);

// ── Anaerob & Sprint ──
add('an-1min', 'Minutenmaschine', 'Anaerob', 'Acht Mal eine Minute bei 130 % mit drei Minuten Pause. Säuretoleranz für Attacken.', [...warm(12, .76), ...opener(), ...rep(8, ss(m(1), 1.3, 'Volle Minute!', 105), ss(m(3), .5)), ...cool()]);
add('an-tabata', 'Acht mal Zwanzig', 'Anaerob', 'Drei Sätze: achtmal 20 Sekunden fast alles, 10 Sekunden Pause. Kurz, brutal, effektiv.', [...warm(12, .76), ...rep(3, ...rep(8, ss(20, 1.6, 'Alles!', 110), ss(10, .4)), ss(m(5), .5)), ...cool()]);
add('an-attack', 'Attacken', 'Anaerob', 'Tempofahren, aus dem sechs Mal heraus 45 Sekunden attackiert wird – danach weiter im Tempo, nicht ausruhen.', [...warm(12, .76), ...rep(6, ss(m(3), .82, 'Im Feld mitrollen'), ss(45, 1.4, 'Attacke!', 100), ss(m(1), .85, 'Weiter, nicht nachlassen')), ...cool()]);
for (const [n, sec] of [[8, 15], [6, 20], [10, 10], [5, 30]]) add(`spr${n}x${sec}`, `Sprints ${n}×${sec} s`, 'Sprint', `${n} Sprints à ${sec} Sekunden mit voller Erholung. Frei fahren: maximal antreten, im Sattel oder im Wiegetritt.`, [...warm(12, .76), ...rep(n, free(sec, 'Sprint! Alles geben'), ss(m(4) - sec, .5)), ...cool()]);
add('spr-lead', 'Zielsprint', 'Sprint', 'Fünf Rennfinale: 2 Minuten Anfahrt bei Schwelle, dann 15 Sekunden Sprint.', [...warm(12, .76), ...rep(5, ramp(m(2), .9, 1.05, 'Anfahrt, Position halten'), free(15, 'Sprint!'), ss(m(5), .5)), ...cool()]);
add('spr-standing', 'Standstarts', 'Sprint', 'Acht Antritte aus sehr langsamer Fahrt mit hohem Gang. Maximalkraft für den Antritt.', [...warm(12, .76), ...rep(8, ss(20, .4, 'Fast stehen, schweren Gang wählen', 50), free(10, 'Antreten!'), ss(m(3), .5)), ...cool()]);

// ── Kadenz & Technik ──
add('tech-spin', 'Kurbelkreis', 'Technik', 'Rundes Treten: Abschnitte mit hoher Kadenz bei wenig Last. Locker in den Hüften bleiben.', [...warm(8, .62), ...rep(6, ss(m(2), .6, 'Kadenz 110', 110), ss(m(1), .6, 'Kadenz 120, ruhig sitzen', 120), ss(m(2), .62, 'Kadenz 90', 90)), ...cool()]);
add('tech-single', 'Spinups', 'Technik', 'Zehn Spinups: in 30 Sekunden die Kadenz so weit steigern, wie es ohne Hüpfen geht.', [...warm(8, .62), ...rep(10, ramp(30, .55, .65, 'Kadenz steigern bis kurz vorm Hüpfen'), ss(90, .6)), ss(m(8), .68), ...cool()]);
add('tech-torque', 'Drehmoment', 'Kraft', 'Sechs Mal 5 Minuten mit Kadenz 50–55 im Tempobereich. Wie Krafttraining auf dem Rad.', [...warm(10, .72), ...rep(6, ss(m(5), .8, 'Kadenz 50–55, Rumpf fest', 52), ss(m(3), .55, 'Locker kurbeln', 95)), ...cool()]);
add('tech-hill', 'Bergkraft', 'Kraft', 'Vier simulierte Anstiege bei Sweet Spot mit niedriger Kadenz, oben 30 Sekunden im Wiegetritt.', [...warm(10, .74), ...rep(4, ss(m(7), .88, 'Bergauf, Kadenz 65', 65), ss(30, 1.1, 'Wiegetritt!', 70), ss(m(4), .55)), ...cool()]);

// ── Gemischt & Rennsimulation ──
add('mix-race', 'Rennsimulation', 'Rennen', '75 Minuten wie ein Straßenrennen: unruhiger Start, Tempo, Anstiege, Attacken und Zielsprint.', [...warm(10, .75), ss(m(2), 1.05, 'Start: rein ins Feld'), ...rep(4, ss(m(5), .78), ss(30, 1.3, 'Lücke schließen!'), ss(m(2), .85)), ss(m(8), .92, 'Anstieg, Kadenz 75', 75), ss(m(3), .65, 'Abfahrt'), ...rep(3, ss(m(3), .85), ss(m(1), 1.15, 'Attacke')), ramp(m(2), .9, 1.05, 'Finale'), free(20, 'Zielsprint!'), ...cool(8)]);
add('mix-crit', 'Rundkurs', 'Rennen', 'Kriterium-Gefühl: 25 Runden mit je einem Antritt aus der Kurve und kurzer Erholung.', [...warm(12, .76), ...rep(25, ss(12, 1.5, 'Aus der Kurve!', 105), ss(48, .72)), ...cool()]);
add('mix-tt', 'Zeitfahren 20', 'Rennen', '20 Minuten Einzelzeitfahren: kontrolliert starten, steigern, die letzten 3 Minuten alles.', [...warm(12, .78), ...opener(), ss(m(5), .98, 'Kontrolliert'), ss(m(12), 1.02, 'Rhythmus halten'), ramp(m(3), 1.05, 1.15, 'Alles!'), ...cool(10)]);
add('mix-fondo', 'Marathonblock', 'Rennen', 'Zwei Stunden wie ein Radmarathon: drei lange Anstiege bei Sweet Spot, dazwischen Grundlage.', [...warm(10, .65), ...rep(3, ss(m(18), .7, 'Grundlage im Tal'), ss(m(15), .88, 'Anstieg, Kadenz 75', 75), ss(m(5), .55, 'Abfahrt')), ...cool(8)]);
add('mix-gravel', 'Schotterrennen', 'Rennen', 'Unrhythmisch wie auf Schotter: kurze Rampen, Tempoabschnitte, Gegenwind.', [...warm(10, .72), ...rep(6, ss(m(4), .78), ss(m(1), 1.1, 'Rampe!', 80), ss(m(3), .88, 'Gegenwind'), ss(m(2), .6)), ...cool()]);
add('mix-mixer', 'Allrounder', 'Gemischt', 'Von allem etwas: Tempo, Sweet Spot, Schwelle, VO2max und Sprints in einer Stunde.', [...warm(10, .74), ss(m(8), .82, 'Tempo'), ss(m(3), .55), ss(m(8), .9, 'Sweet Spot'), ss(m(3), .55), ss(m(5), 1.0, 'Schwelle'), ss(m(3), .55), ...rep(3, ss(m(1), 1.2, 'VO2max'), ss(m(1), .5)), ...rep(3, free(10, 'Sprint!'), ss(50, .5)), ...cool()]);
add('mix-steps', 'Stufenlauf', 'Gemischt', 'Jede Stufe 3 Minuten, von 70 bis 110 % in 5-%-Schritten, dann zurück auf 75 %.', [...warm(8, .65), ...[.7, .75, .8, .85, .9, .95, 1, 1.05, 1.1].map(k => ss(m(3), k)), ss(m(5), .75), ...cool()]);
add('mix-hour', 'Die Stunde', 'Gemischt', 'Genau 60 Minuten, Hauptteil 3 × 10 Minuten im Wechsel Tempo – Sweet Spot – Schwelle.', [...warm(10, .72), ss(m(10), .82, 'Tempo'), ss(m(3), .55), ss(m(10), .9, 'Sweet Spot'), ss(m(3), .55), ss(m(10), .97, 'Schwelle'), ss(m(4), .55), ...cool(10)]);

// ── Kurz (unter 35 Minuten) ──
add('k-20', '20-Minuten-Knaller', 'Kurz', 'Wenig Zeit? 20 Minuten mit 6 × 1 Minute hart.', [ramp(m(5), .45, .75), ...rep(6, ss(m(1), 1.15, 'Hart', 100), ss(m(1), .5)), ramp(m(3), .6, .4)]);
add('k-30ss', 'Halbe Stunde Sweet Spot', 'Kurz', '30 Minuten, davon 2 × 8 Minuten Sweet Spot.', [ramp(m(6), .45, .75), ...rep(2, ss(m(8), .9, 'Sweet Spot', 90), ss(m(2), .55)), ramp(m(4), .6, .4)]);
add('k-30tempo', 'Mittagspause', 'Kurz', '30 Minuten Tempo am Stück nach kurzem Einrollen – passt in jede Mittagspause.', [ramp(m(5), .45, .75), ss(m(20), .8, 'Tempo, Kadenz 90', 90), ramp(m(5), .6, .4)]);
add('k-25spr', 'Sprintsnack', 'Kurz', '25 Minuten mit sechs 10-Sekunden-Sprints.', [ramp(m(6), .45, .75), ...rep(6, free(10, 'Sprint!'), ss(110, .55)), ramp(m(7), .6, .4)]);
add('k-30vo', 'VO2 kompakt', 'Kurz', '30 Minuten: 2 Sätze 30/30 mit je acht Wiederholungen.', [ramp(m(6), .45, .75), ...rep(2, ...rep(8, ss(30, 1.25, 'Hart', 105), ss(30, .5)), ss(m(3), .55)), ramp(m(2), .6, .4)]);

// ── Tests ──
add('t-5min', '5-Minuten-Test', 'Test', 'Misst deine VO2max-Leistung: nach dem Aufwärmen 5 Minuten so hart wie gleichmäßig möglich.', [...warm(12, .76), ...opener(), ss(m(5), .55), free(m(5), '5 Minuten maximal und gleichmäßig'), ...cool(10)]);
add('t-1min', '1-Minuten-Test', 'Test', 'Anaerobe Kapazität: eine Minute alles, was geht.', [...warm(12, .76), ...opener(), ss(m(4), .55), free(m(1), 'Eine Minute alles!'), ...cool(10)]);
add('t-sprint', 'Sprinttest', 'Test', 'Drei maximale 10-Sekunden-Sprints mit langer Pause. Gewertet wird der beste.', [...warm(12, .76), ...rep(3, free(10, 'Maximal sprinten!'), ss(m(5), .5)), ...cool()]);
add('t-8min', 'Doppel-8-Test', 'Test', 'Zwei Mal 8 Minuten maximal mit 10 Minuten Pause. FTP ≈ 90 % des Mittelwerts.', [...warm(12, .76), ...opener(), ss(m(4), .55), free(m(8), '8 Minuten so hart wie möglich'), ss(m(10), .5), free(m(8), 'Noch einmal 8 Minuten'), ...cool(10)]);

export const LIB_W = L;
