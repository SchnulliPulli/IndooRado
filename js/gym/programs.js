// Gym-Begleiter: fertige Trainingspläne. Ein Plan hat Blöcke (Wochen) mit Einheiten, die der Reihe nach wechseln.
// Einträge: [Übung, Dosierung, Pause in s (optional)]. Dosierung wie „3×8–12“, „3×30 s“ oder „5×5“.
export const PROGRAMS = [
  {
    id: 'fb-start', n: 'Ganzkörper für Einsteiger', ico: '🌱', place: 'gym', lvl: 1, perWeek: 3,
    desc: 'Drei Einheiten pro Woche im Studio, A und B im Wechsel. Lernt die Grundübungen sauber und baut Kraft in allen Muskelgruppen auf.',
    tips: ['Zwischen zwei Einheiten mindestens einen Tag Pause.', 'Wenn alle Sätze das obere Ende der Wiederholungen erreichen, beim nächsten Mal etwas mehr Gewicht.'],
    blocks: [{ weeks: 8, sessions: [
      { n: 'Ganzkörper A', items: [['goblet', '3×10–12'], ['dbbench', '3×8–12'], ['latpull', '3×10–12'], ['dbrdl', '3×10–12'], ['latraise', '2×12–15', 60], ['plank', '3×30–45 s']] },
      { n: 'Ganzkörper B', items: [['legpress', '3×10–12'], ['incline', '3×8–12'], ['cablerow', '3×10–12'], ['bridge', '3×12–15'], ['facepull', '2×12–15', 60], ['deadbug', '3×10']] },
    ] }],
  },
  {
    id: 'home-bw', n: 'Zuhause ohne Geräte', ico: '🏠', place: 'home', lvl: 1, perWeek: 3,
    desc: 'Ganzkörpertraining nur mit dem eigenen Körpergewicht und einer Matte. Ideal für Tage ohne Studio oder auf Reisen.',
    tips: ['Wird es leicht, die Wiederholungen langsamer machen oder eine schwerere Variante wählen.'],
    blocks: [{ weeks: 6, sessions: [
      { n: 'Zuhause A', items: [['bwsquat', '3×15–20', 60], ['pushup', '3×8–15'], ['superman', '3×10–12', 45], ['lunge', '3×10–12'], ['plank', '3×30–60 s'], ['bridge', '3×15', 45]] },
      { n: 'Zuhause B', items: [['jumpsquat', '3×10'], ['pike', '3×6–10'], ['birddog', '3×10', 45], ['sideplank', '3×20–40 s'], ['mountain', '3×30 s'], ['burpee', '3×8–10']] },
    ] }],
  },
  {
    id: 'home-db', n: 'Kurzhanteln zuhause', ico: '🏋️', place: 'home', lvl: 2, perWeek: 3,
    desc: 'Mit einem Paar Kurzhanteln und einem Stuhl oder einer Bank den ganzen Körper trainieren. Drei Einheiten im Wechsel.',
    tips: ['Verstellbare Hanteln sind ideal, weil die Gewichte mitwachsen.'],
    blocks: [{ weeks: 8, sessions: [
      { n: 'Beine & Drücken', items: [['goblet', '4×10–12'], ['dbbench', '3×8–12'], ['bulgarian', '3×8–10'], ['dbpress', '3×8–12'], ['ohext', '3×10–12', 60], ['plank', '3×45 s']] },
      { n: 'Hüfte & Ziehen', items: [['dbrdl', '4×10–12'], ['dbrow', '4×10–12'], ['stepup', '3×10'], ['rearfly', '3×12–15', 60], ['hammer', '3×10–12', 60], ['deadbug', '3×10']] },
      { n: 'Ganzkörper Zirkel', items: [['thruster', '3×10–12'], ['lunge', '3×10'], ['pushup', '3×10–15'], ['dbrow', '3×12'], ['latraise', '3×15', 45], ['twist', '3×20', 45]] },
    ] }],
  },
  {
    id: 'ppl', n: 'Push / Pull / Beine', ico: '🔁', place: 'gym', lvl: 2, perWeek: 6,
    desc: 'Klassischer Split für Fortgeschrittene: Drücken, Ziehen und Beine. Drei- oder sechsmal pro Woche, jede Muskelgruppe ein- bis zweimal.',
    tips: ['Bei sechs Einheiten pro Woche auf genug Schlaf und Eiweiß achten.'],
    blocks: [{ weeks: 10, sessions: [
      { n: 'Push', items: [['bench', '4×6–8'], ['dbpress', '3×8–12'], ['incline', '3×8–12'], ['latraise', '3×12–15', 60], ['pushdown', '3×10–15', 60], ['dips', '2×8–12']] },
      { n: 'Pull', items: [['deadlift', '3×5', 180], ['pullup', '3×6–10'], ['cablerow', '3×10–12'], ['facepull', '3×15', 60], ['curl', '3×10–12', 60], ['hammer', '2×12', 60]] },
      { n: 'Beine', items: [['squat', '4×6–8'], ['rdl', '3×8–10'], ['legpress', '3×10–12'], ['legcurl', '3×10–12', 60], ['calf', '4×12–15', 45], ['hangraise', '3×10–12']] },
    ] }],
  },
  {
    id: 'ul', n: 'Oberkörper / Unterkörper', ico: '↕️', place: 'gym', lvl: 2, perWeek: 4,
    desc: 'Vier Einheiten pro Woche: zweimal Oberkörper, zweimal Beine und Rumpf. Guter Mix aus Kraft und Muskelaufbau.',
    tips: ['Typische Woche: Mo Oberkörper, Di Unterkörper, Do Oberkörper, Fr Unterkörper.'],
    blocks: [{ weeks: 10, sessions: [
      { n: 'Oberkörper A', items: [['bench', '4×6–8'], ['bbrow', '4×8–10'], ['dbpress', '3×8–12'], ['latpull', '3×10–12'], ['curl', '3×10–12', 60], ['pushdown', '3×10–12', 60]] },
      { n: 'Unterkörper A', items: [['squat', '4×6–8'], ['rdl', '3×8–10'], ['lunge', '3×10'], ['legcurl', '3×10–12', 60], ['calf', '4×12–15', 45], ['plank', '3×45–60 s']] },
      { n: 'Oberkörper B', items: [['incline', '4×8–10'], ['pullup', '4×6–10'], ['arnold', '3×10–12'], ['cablerow', '3×10–12'], ['latraise', '3×12–15', 60], ['skull', '3×10–12', 60]] },
      { n: 'Unterkörper B', items: [['deadlift', '3×5', 180], ['legpress', '3×10–12'], ['bulgarian', '3×8–10'], ['hipthrust', '3×8–12'], ['calf', '3×15', 45], ['abwheel', '3×8–12']] },
    ] }],
  },
  {
    id: '5x5', n: 'Kraft 5×5', ico: '🦍', place: 'gym', lvl: 3, perWeek: 3,
    desc: 'Einfacher, bewährter Kraftplan mit Langhantel. Drei Einheiten pro Woche, A und B im Wechsel, jedes Mal ein kleines bisschen mehr Gewicht.',
    tips: ['Mit leichtem Gewicht beginnen: etwa 50 % dessen, was du fünfmal schaffst.', 'Schaffst du zweimal hintereinander nicht alle Wiederholungen, das Gewicht um 10 % senken.'],
    blocks: [{ weeks: 12, sessions: [
      { n: '5×5 A', items: [['squat', '5×5', 180], ['bench', '5×5', 180], ['bbrow', '5×5', 150]] },
      { n: '5×5 B', items: [['squat', '5×5', 180], ['ohp', '5×5', 180], ['deadlift', '1×5', 180]] },
    ] }],
  },
  {
    id: 'core', n: 'Rumpf & Rücken', ico: '🧱', place: 'home', lvl: 1, perWeek: 3,
    desc: 'Zwanzig Minuten für einen starken Rumpf und einen schmerzfreien Rücken – die perfekte Ergänzung zum Radfahren.',
    tips: ['Auch an Tagen mit einer kurzen Radeinheit gut machbar.'],
    blocks: [{ weeks: 6, sessions: [
      { n: 'Rumpf A', items: [['plank', '3×30–60 s', 30], ['deadbug', '3×10', 30], ['birddog', '3×10', 30], ['bridge', '3×15', 30], ['sideplank', '2×30 s', 30]] },
      { n: 'Rumpf B', items: [['hollow', '3×20–40 s', 30], ['superman', '3×12', 30], ['bicycle', '3×20', 30], ['pallof', '3×10', 30], ['catcow', '2×10', 15]] },
    ] }],
  },
  {
    id: 'hiit', n: 'Zirkel & HIIT', ico: '🔥', place: 'home', lvl: 2, perWeek: 2,
    desc: 'Kurz und intensiv: Übungen ohne große Pausen nacheinander, mehrere Runden. Ideal mit dem Intervall-Timer unter Werkzeuge.',
    tips: ['Pausen kurz halten, Technik trotzdem sauber.'],
    blocks: [{ weeks: 6, sessions: [
      { n: 'HIIT 20', items: [['jack', '3×40 s', 20], ['jumpsquat', '3×12', 20], ['pushup', '3×10', 20], ['mountain', '3×30 s', 20], ['burpee', '3×8', 20], ['plank', '3×30 s', 20]] },
      { n: 'Kraft-Zirkel', items: [['thruster', '3×12', 30], ['swing', '3×15', 30], ['lunge', '3×10', 30], ['invrow', '3×10', 30], ['highknees', '3×30 s', 30]] },
    ] }],
  },
  {
    id: 'mobility', n: 'Beweglichkeit für Radfahrer', ico: '🧘', place: 'home', lvl: 1, perWeek: 3,
    desc: 'Lange Stunden im Sattel verkürzen Hüftbeuger, Brust und Oberschenkel. Zehn bis fünfzehn Minuten nach der Fahrt reichen.',
    tips: ['Nicht wippen, ruhig atmen und in die Dehnung hinein entspannen.'],
    blocks: [{ weeks: 4, sessions: [
      { n: 'Nach der Fahrt', items: [['hipflex', '2×45 s', 10], ['quadst', '2×30 s', 10], ['hamstretch', '2×45 s', 10], ['chestst', '2×30 s', 10], ['tspine', '2×8', 10], ['catcow', '2×10', 10], ['child', '1×60 s', 0]] },
    ] }],
  },
  {
    id: 'reha-mid', n: 'Schulter-Reha · mittlere Phase', ico: '🩹', place: 'reha', lvl: 1, perWeek: 3, reha: true,
    desc: 'Übungen 1–12 und 25–36 der Vorlage: Rotatorenmanschette, Schulterblatt, Schultergelenk und Haltung. Pro Einheit 6 Übungen, nach drei Wochen kommen neue dazu.',
    tips: ['Tempo: 2 Sekunden heben, 1–2 Sekunden halten, 3 Sekunden absenken.', 'Steigerung: erst mehr Wiederholungen, dann mehr Widerstand, dann eine instabilere Unterlage.', 'Die Freigaben von Operateur und Physio haben immer Vorrang.'],
    blocks: [
      { weeks: 3, n: 'Woche 1–3 · Teil A und B', sessions: [
        { n: 'Reha 1 · Rotatoren & Schulterblatt', items: [['r1', '3×12–15'], ['r2', '3×12–15'], ['r5', '3×10'], ['r7', '3×12–15'], ['r8', '3×15'], ['r11', '3×12']] },
        { n: 'Reha 2 · Rotatoren & Schulterblatt', items: [['r3', '3×12'], ['r4', '2×8'], ['r6', '3×12'], ['r9', '3×10–12'], ['r10', '3×10'], ['r12', '3×10']] },
      ] },
      { weeks: 3, n: 'Woche 4–6 · Teil E und F', sessions: [
        { n: 'Reha 3 · Schultergelenk & Haltung', items: [['r25', '6×10 s'], ['r26', '3×10'], ['r27', '3×10–12'], ['r31', '3×12'], ['r32', '3×12–15'], ['r35', '3×15'], ['r1', '3×12–15']] },
        { n: 'Reha 4 · Schultergelenk & Haltung', items: [['r28', '3×10'], ['r29', '3×20–30 s'], ['r30', '3×10'], ['r33', '3×10'], ['r34', '3×10–12'], ['r36', '3×8'], ['r8', '3×15']] },
      ] },
    ],
  },
  {
    id: 'reha-late', n: 'Schulter-Reha · späte Phase', ico: '💪', place: 'reha', lvl: 2, perWeek: 3, reha: true,
    desc: 'Übungen 13–24 und 37–48 der Vorlage: Stütz, Stabilität, Kraft, Überkopf und Reaktivität. Erst nach Freigabe für die späte Phase.',
    tips: ['Übungen 20 und 44 nach einer Stabilisierungs-OP nur mit Freigabe.', 'Übung 22 nur bei schmerzfreier Überkopfbewegung.', 'Warnzeichen: stechender Gelenkschmerz, Instabilitätsgefühl, Nachtschmerz oder Schwellung – dann Belastung reduzieren und mit Arzt oder Physio sprechen.'],
    blocks: [
      { weeks: 3, n: 'Woche 1–3 · Teil C und D', sessions: [
        { n: 'Reha 5 · Stütz & Kraft', items: [['r13', '3×8'], ['r14', '3×30 s'], ['r15', '3×20–30 s'], ['r17', '3×6–12'], ['r19', '3×30 s'], ['r21', '3×10'], ['r23', '3×20–30']] },
        { n: 'Reha 6 · Stütz & Kraft', items: [['r16', '3×5–8'], ['r18', '3×15–30 s'], ['r20', '3×10'], ['r22', '3×8–10'], ['r24', '3×20 s'], ['r7', '3×12–15']] },
      ] },
      { weeks: 3, n: 'Woche 4–6 · Teil G und H', sessions: [
        { n: 'Reha 7 · Kontrolle & Überkopf', items: [['r37', '3×6'], ['r38', '3×10'], ['r39', '3×6–10'], ['r40', '3×6'], ['r43', '3×8'], ['r45', '3×12']] },
        { n: 'Reha 8 · Kontrolle & Reaktivität', items: [['r41', '3×8'], ['r42', '3×8–10'], ['r44', '3×10'], ['r46', '3×10'], ['r47', '3×3–5'], ['r48', '3×20 s']] },
      ] },
    ],
  },
  // ---------- Für Radfahrer ----------
  {
    id: 'bike-winter', n: 'Winter-Kraft für Radfahrer', ico: '❄️', place: 'bike', lvl: 2, perWeek: 2,
    desc: 'Klassische Periodisierung für die Wintermonate: erst Anpassung, dann Maximalkraft, zum Schluss Umwandlung in Tretkraft und Antritt. Zwei Einheiten pro Woche neben dem Radtraining.',
    tips: ['Krafteinheit nach der Radeinheit am selben Tag oder mit 48 h Abstand vor harten Intervallen.', 'In der Maximalkraft-Phase lange Pausen (2–3 min) – es geht um Qualität, nicht um Erschöpfung.', 'Ab Woche 9 schnelle, explosive Wiederholungen: das Gewicht bewusst leichter wählen.'],
    blocks: [
      { weeks: 3, n: 'Woche 1–3 · Anpassung', sessions: [
        { n: 'Anpassung A', items: [['goblet', '3×12–15', 60], ['slrdl', '3×10–12', 60], ['stepup', '3×10', 60], ['dbrow', '3×12', 60], ['sidelegraise', '2×15', 30], ['plank', '3×40 s', 30]] },
        { n: 'Anpassung B', items: [['legpress', '3×12–15', 60], ['bridge', '3×15', 45], ['bulgarian', '2×10', 60], ['pushup', '3×10–15', 60], ['pallof', '3×10', 30], ['deadbug', '3×10', 30]] },
      ] },
      { weeks: 5, n: 'Woche 4–8 · Maximalkraft', sessions: [
        { n: 'Maximalkraft A', items: [['squat', '4×4–6', 180], ['rdl', '3×5–6', 150], ['bulgarian', '3×6', 120], ['pullup', '3×5–8', 120], ['copenhagen', '2×20 s', 45], ['sideplank', '2×30 s', 30]] },
        { n: 'Maximalkraft B', items: [['trapbar', '4×4–6', 180], ['legpress', '3×6–8', 150], ['hipthrust', '3×6–8', 120], ['ohp', '3×5–6', 120], ['calf', '3×10', 60], ['pallof', '3×10', 30]] },
      ] },
      { weeks: 4, n: 'Woche 9–12 · Umwandlung in Tretkraft', sessions: [
        { n: 'Power A', items: [['boxjump', '4×4', 120], ['squat', '3×4', 180], ['swing', '3×10', 90], ['slhop', '3×4', 60], ['mbslam', '3×6', 60]] },
        { n: 'Power B', items: [['hangclean', '4×3', 150], ['jumpsquat', '3×5', 90], ['stepup', '3×6', 90], ['latbound', '3×5', 60], ['mbrotate', '3×5', 60]] },
      ] },
    ],
  },
  {
    id: 'bike-season', n: 'Kraft erhalten in der Saison', ico: '🌞', place: 'bike', lvl: 1, perWeek: 1,
    desc: 'Eine kurze Einheit (30–40 min) pro Woche hält die Winterkraft über die Saison – ohne die Beine für das Radtraining zu ermüden.',
    tips: ['Schwer, aber wenige Wiederholungen und kein Muskelversagen.', 'Am besten nach einer lockeren Ausfahrt oder am Tag nach einem harten Rennen.'],
    blocks: [{ weeks: 16, sessions: [
      { n: 'Erhalt A', items: [['squat', '3×3–5', 180], ['slrdl', '2×6', 90], ['pullup', '2×5–8', 90], ['pallof', '2×10', 30], ['couch', '1×60 s', 15]] },
      { n: 'Erhalt B', items: [['trapbar', '3×3–5', 180], ['bulgarian', '2×6', 90], ['pushup', '2×10–15', 60], ['sideplank', '2×30 s', 30], ['foamquad', '1×60 s', 15]] },
    ] }],
  },
  {
    id: 'bike-sprint', n: 'Sprint- und Antrittskraft', ico: '⚡', place: 'bike', lvl: 3, perWeek: 2,
    desc: 'Schnellkraft für Sprints, Antritte und kurze Anstiege: Sprünge, olympische Vorstufen und schwere Grundübungen.',
    tips: ['Nur erholt trainieren – Schnellkraft leidet unter Müdigkeit.', 'Jede Wiederholung maximal schnell, lieber Satz beenden als langsam werden.'],
    blocks: [{ weeks: 6, sessions: [
      { n: 'Sprint A', items: [['pogo', '3×20 s', 60], ['depthjump', '4×4', 120], ['powerclean', '5×2–3', 180], ['squat', '3×3', 180], ['mbslam', '3×6', 60]] },
      { n: 'Sprint B', items: [['broadjump', '4×4', 90], ['dbsnatch', '4×4', 90], ['trapbar', '3×3', 180], ['latbound', '3×5', 60], ['kbswing1', '3×8', 60]] },
    ] }],
  },
  {
    id: 'bike-climb', n: 'Bergfahrer: Rumpf und Rücken', ico: '⛰️', place: 'bike', lvl: 1, perWeek: 2,
    desc: 'Für lange Anstiege und viele Stunden im Sattel: ein stabiler Rumpf, kräftiger Rücken und freie Hüften verhindern Rücken- und Nackenschmerzen.',
    tips: ['Ideal auch an Ruhetagen – belastet die Beine kaum.', 'Gegen Ende jeder Einheit die Dehnungen nicht auslassen.'],
    blocks: [{ weeks: 8, sessions: [
      { n: 'Rumpf A', items: [['deadbug', '3×10', 30], ['pallof', '3×10', 30], ['birddog', '3×10', 30], ['backext', '3×12', 45], ['proneY', '3×10', 30], ['couch', '2×60 s', 15]] },
      { n: 'Rumpf B', items: [['sideplank', '3×30–45 s', 30], ['suitcase', '3×30 m', 45], ['mcgill', '3×5', 30], ['facepull', '3×15', 45], ['chintuck', '2×10', 15], ['pigeon', '2×45 s', 15]] },
    ] }],
  },
  // ---------- Prozent-Programme (vom geschätzten Maximalgewicht) ----------
  {
    id: 'pct-wave', n: 'Kraft-Wellen nach Prozent', ico: '📈', place: 'pct', lvl: 3, perWeek: 3, pct: true,
    desc: 'Vier-Wochen-Wellen mit festen Prozentsätzen vom Trainingsmaximum (90 % deines geschätzten 1RM): 5er-, 3er- und 1er-Woche, danach Entlastung. Der letzte Satz ist ein „so viele wie möglich“-Satz (+).',
    tips: ['Das Trainingsmaximum kommt automatisch aus deinen bisherigen Sätzen. Neu? Erst einen schweren Satz mit 3–5 Wiederholungen eintragen.', 'Im +-Satz mit 1–2 Wiederholungen im Tank aufhören – sauber vor viel.', 'Nach jeder Welle steigt das Maximum über deine neuen Bestwerte mit.'],
    blocks: [1, 2, 3].map(c => ({ weeks: 4, n: `Welle ${c}`, sessions: [
      { n: 'Kniebeuge-Tag', items: [['squat', '3×5+ @75%', 180], ['bulgarian', '3×8–10', 90], ['legcurl', '3×10–12', 60], ['plank', '3×45 s', 30]] },
      { n: 'Bankdrücken-Tag', items: [['bench', '3×5+ @75%', 180], ['bbrow', '3×8–10', 90], ['dbpress', '3×8–12', 90], ['facepull', '3×15', 45]] },
      { n: 'Kreuzheben-Tag', items: [['deadlift', '3×5+ @75%', 180], ['ohp', '3×5+ @75%', 150], ['pullup', '3×6–10', 90], ['pallof', '3×10', 30]] },
    ] })),
  },
  {
    id: 'pct-linear', n: '3×5 mit Prozent-Steigerung', ico: '🎯', place: 'pct', lvl: 2, perWeek: 3, pct: true,
    desc: 'Einfache lineare Steigerung für fortgeschrittene Einsteiger: jede Woche ein paar Prozent mehr vom Trainingsmaximum, drei Grundübungen pro Einheit.',
    tips: ['Klappt ein Satz nicht mehr sauber, in der Woche danach 10 % zurück und neu steigern.'],
    blocks: [70, 75, 80, 85, 65, 75, 80, 87].map((p, w) => ({ weeks: 1, n: `Woche ${w + 1} · ${p} %${p === 65 ? ' (Entlastung)' : ''}`, sessions: [
      { n: 'Einheit A', items: [['squat', `3×5 @${p}%`, 180], ['bench', `3×5 @${p}%`, 180], ['bbrow', '3×8', 90]] },
      { n: 'Einheit B', items: [['squat', `3×5 @${p}%`, 180], ['ohp', `3×5 @${p}%`, 150], ['deadlift', `1×5 @${p}%`, 180]] },
    ] })),
  },
  // ---------- Reha und Prävention ----------
  {
    id: 'pre-knee', n: 'Knie: Patellasehne & Läuferknie', ico: '🦵', place: 'prehab', lvl: 1, perWeek: 3, reha: true,
    desc: 'Für Radfahrer mit Schmerzen vorne am Knie oder an der Außenseite: isometrisch beginnen, dann langsam und schwer. Plus Hüftkraft, damit das Knie beim Treten sauber läuft.',
    tips: ['Schmerz bis 3 von 10 ist während der Übungen in Ordnung, wenn er bis zum nächsten Morgen abklingt.', 'Sattelhöhe und Pedalplatten prüfen lassen – oft die eigentliche Ursache.', 'Bei Schwellung, Instabilität oder nächtlichen Schmerzen ärztlich abklären lassen.'],
    blocks: [
      { weeks: 2, n: 'Woche 1–2 · Halten', sessions: [{ n: 'Knie isometrisch', items: [['spanish', '5×45 s', 60], ['wallsit1', '3×30 s', 45], ['tke', '3×15', 30], ['clamshell', '3×15', 30], ['sidelegraise', '3×15', 30], ['foamit', '1×60 s', 15]] }] },
      { weeks: 4, n: 'Woche 3–6 · Langsam und schwer', sessions: [
        { n: 'Knie Kraft A', items: [['declinesq', '3×15', 60], ['petersen', '3×12', 45], ['legext', '4×8 (3 s runter)', 90], ['monster', '3×12', 30], ['copenhagen', '2×20 s', 45]] },
        { n: 'Knie Kraft B', items: [['spanish', '4×45 s', 60], ['stepdown', '3×10', 45], ['slbridge', '3×12', 45], ['sidelegraise', '3×15', 30], ['couch', '2×60 s', 15]] },
      ] },
    ],
  },
  {
    id: 'pre-back', n: 'Unterer Rücken', ico: '🧱', place: 'prehab', lvl: 1, perWeek: 3, reha: true,
    desc: 'Sanftes Programm bei Rückenschmerzen vom Sitzen und Radfahren: Rumpfspannung ohne Belastung der Bandscheiben, Hüftbeuge lernen, Hüften mobilisieren.',
    tips: ['Bewegung hilft – aber ohne ausstrahlende Schmerzen ins Bein. Dann ärztlich abklären.', 'Täglich die Mobilisation, Kraftübungen 3× pro Woche.'],
    blocks: [{ weeks: 6, sessions: [
      { n: 'Rücken A', items: [['catcow', '2×10', 15], ['ptilt', '2×15', 15], ['mcgill', '3×5', 30], ['birddog', '3×8', 30], ['sideplank', '3×20 s', 30], ['hipflex', '2×45 s', 15]] },
      { n: 'Rücken B', items: [['hingedrill', '3×10', 30], ['bridge', '3×12', 30], ['deadbug', '3×10', 30], ['pallof', '3×10', 30], ['pigeon', '2×45 s', 15], ['child', '2×45 s', 15]] },
    ] }],
  },
  {
    id: 'pre-neck', n: 'Nacken und Haltung für Radfahrer', ico: '🧣', place: 'prehab', lvl: 1, perWeek: 3, reha: true,
    desc: 'Gegen Nackenverspannung und runde Schultern nach langen Ausfahrten in Aero-Haltung oder am Schreibtisch.',
    tips: ['Kurz und oft: die Übungen passen auch in die Mittagspause.', 'Bei Taubheit oder Kribbeln in den Händen ärztlich abklären lassen.'],
    blocks: [{ weeks: 6, sessions: [
      { n: 'Nacken A', items: [['chintuck', '3×10', 15], ['neckiso', '2×4', 15], ['proneY', '3×10', 30], ['facepull', '3×15', 45], ['tspine', '2×10', 15], ['chestst', '2×45 s', 15]] },
      { n: 'Nacken B', items: [['chintuck', '3×10', 15], ['snowangel', '3×10', 30], ['bandrow', '3×15', 45], ['openbook', '2×10', 15], ['neckst', '2×30 s', 15], ['needle', '2×8', 15]] },
    ] }],
  },
  {
    id: 'pre-hip', n: 'Hüfte und IT-Band', ico: '🍑', place: 'prehab', lvl: 1, perWeek: 3, reha: true,
    desc: 'Für steife Hüften und Spannung an der Oberschenkel-Außenseite: Gesäßmuskeln kräftigen, Hüftbeuger dehnen, Gewebe lockern.',
    tips: ['Die Faszienrolle ersetzt keine Kräftigung – der Gesäßmuskel ist der Schlüssel.', 'Nach jeder längeren Ausfahrt mindestens den Couch-Stretch.'],
    blocks: [{ weeks: 6, sessions: [
      { n: 'Hüfte A', items: [['foamit', '1×60 s', 15], ['clamshell', '3×15', 30], ['sidelegraise', '3×15', 30], ['monster', '3×12', 30], ['couch', '2×60 s', 15], ['hip9090', '2×8', 15]] },
      { n: 'Hüfte B', items: [['foamquad', '1×60 s', 15], ['slbridge', '3×12', 30], ['hydrant', '3×12', 30], ['copenhagen', '2×20 s', 45], ['pigeon', '2×60 s', 15], ['fig4', '2×45 s', 15]] },
    ] }],
  },
  {
    id: 'split5', n: 'Muskelaufbau 5er-Split', ico: '💪', place: 'gym', lvl: 2, perWeek: 5,
    desc: 'Klassischer Bodybuilding-Split: jeden Tag eine Muskelgruppe mit viel Volumen. Für Fortgeschrittene mit Zeit für fünf Einheiten.',
    tips: ['Jede Muskelgruppe nur einmal pro Woche – deshalb in jeder Einheit wirklich nah ans Muskelversagen.'],
    blocks: [
      { weeks: 10, sessions: [
        { n: 'Brust', items: [['bench', '4×6–8', 150], ['incline', '3×8–12'], ['cablefly', '3×12–15', 60], ['squeeze', '3×10–12', 60], ['dips', '3×8–12']] },
        { n: 'Rücken', items: [['deadlift', '3×5', 180], ['pullup', '4×6–10'], ['sealrow', '3×8–12'], ['meadows', '3×8–10 pro Seite'], ['straightarm', '3×12–15', 60]] },
        { n: 'Schultern', items: [['ohp', '4×6–8', 150], ['latraise', '4×12–15', 45], ['cablerev', '3×12–15', 60], ['landmine', '3×8–10 pro Seite'], ['shrug', '3×10–12', 60]] },
        { n: 'Beine', items: [['squat', '4×6–8', 180], ['rdl', '3×8–10'], ['sllegpress', '3×10–12 pro Seite'], ['legcurl', '3×10–12', 60], ['legext', '3×12–15', 60], ['calf', '4×12–15', 45]] },
        { n: 'Arme und Bauch', items: [['bayes', '3×10–12 pro Seite'], ['jmpress', '3×8–10'], ['spider', '3×10–12'], ['ropeext', '3×12–15', 60], ['hangraise', '3×10–12'], ['hollowrock', '3×15–20']] },
      ] },
    ],
  },
  {
    id: 'fb2', n: 'Ganzkörper 2× pro Woche', ico: '⏱️', place: 'gym', lvl: 1, perWeek: 2,
    desc: 'Für alle mit wenig Zeit: zwei kompakte Einheiten mit den wichtigsten Grundübungen bringen schon viel Kraft und Muskeln.',
    tips: ['Zwei bis drei Tage Abstand zwischen den Einheiten, z. B. Montag und Donnerstag.'],
    blocks: [
      { weeks: 12, sessions: [
        { n: 'Ganzkörper A', items: [['squat', '3×6–8', 150], ['bench', '3×6–8', 150], ['cablerow', '3×10–12'], ['hipthrust', '3×8–12'], ['plank', '3×45 s', 30]] },
        { n: 'Ganzkörper B', items: [['deadlift', '3×5', 180], ['ohp', '3×6–8', 150], ['latpull', '3×10–12'], ['bulgarian', '2×8–10'], ['pallof', '3×10', 30]] },
      ] },
    ],
  },
  {
    id: 'glute', n: 'Po und Beine', ico: '🍑', place: 'gym', lvl: 2, perWeek: 3,
    desc: 'Schwerpunkt auf einem starken Gesäß: Hip Thrusts, Hüftbeugen und einbeinige Übungen, dazu ein Oberkörper-Tag für die Balance.',
    tips: ['Beim Hip Thrust oben eine Sekunde halten und das Gesäß fest anspannen.'],
    blocks: [
      { weeks: 10, sessions: [
        { n: 'Po schwer', items: [['hipthrust', '4×6–10', 120], ['rdl', '3×8–10'], ['bulgarian', '3×8–10'], ['abduct', '3×15', 45], ['frogpump', '2×25', 30]] },
        { n: 'Oberkörper', items: [['incline', '3×8–12'], ['latpull', '3×10–12'], ['dbpress', '3×10–12'], ['cablerow', '3×10–12'], ['pullapart', '2×15', 30], ['plank', '3×40 s', 30]] },
        { n: 'Po und Beine Volumen', items: [['bstance', '3×10 pro Seite'], ['deficitrev', '3×8 pro Seite'], ['cablekick', '3×12–15', 45], ['legcurl', '3×12', 60], ['monster', '2×12', 30], ['sidelegraise', '2×15', 30]] },
      ] },
    ],
  },
  {
    id: 'armsh', n: 'Arme und Schultern Spezial', ico: '🦾', place: 'gym', lvl: 2, perWeek: 2,
    desc: 'Zwei Zusatzeinheiten pro Woche für Bizeps, Trizeps und runde Schultern – ideal als Ergänzung zu einem Ganzkörperplan.',
    tips: ['Kurze Pausen von 45–60 Sekunden – die Muskeln sind klein und erholen sich schnell.'],
    blocks: [
      { weeks: 8, sessions: [
        { n: 'Arme', items: [['bbcurl', '3×8–10', 60], ['cgbench', '3×8–10', 90], ['inclinecurl', '3×10–12', 60], ['ropeext', '3×12–15', 45], ['hammer', '2×12', 45], ['kickback', '2×15', 45]] },
        { n: 'Schultern', items: [['arnold', '3×8–12', 90], ['latraise', '4×12–15', 45], ['cablerev', '3×15', 45], ['uprow', '3×10–12', 60], ['cuban', '2×10', 45], ['facepull', '3×15', 45]] },
      ] },
    ],
  },
  {
    id: 'machine', n: 'Nur Maschinen für Einsteiger', ico: '⚙️', place: 'gym', lvl: 1, perWeek: 3,
    desc: 'Sicherer Einstieg ins Studio: geführte Bewegungen an Maschinen und Kabelzug, ohne freie Gewichte. Nach acht Wochen ist die Basis für freie Hanteln gelegt.',
    tips: ['Sitz und Polster an jeder Maschine einstellen – die Werte als Notiz bei der Übung anpinnen.'],
    blocks: [
      { weeks: 8, sessions: [
        { n: 'Maschinen A', items: [['legpress', '3×10–12'], ['chestpress', '3×10–12'], ['latpull', '3×10–12'], ['legcurl', '3×10–12', 60], ['mshoulder', '2×10–12'], ['cablecrunch', '3×12', 45]] },
        { n: 'Maschinen B', items: [['smithsquat', '3×8–10'], ['mrow', '3×10–12'], ['pecdeck', '3×12', 60], ['legext', '3×12', 60], ['assistpull', '3×6–10'], ['abduct', '2×15', 45]] },
      ] },
    ],
  },
  {
    id: 'powerb', n: 'Powerbuilding: Kraft und Masse', ico: '🏗️', place: 'gym', lvl: 3, perWeek: 4,
    desc: 'Schwere Grundübungen am Anfang jeder Einheit für Kraft, danach Zusatzübungen mit mehr Wiederholungen für Muskelaufbau. Vier Einheiten Ober- und Unterkörper.',
    tips: ['Bei den Hauptübungen 1–2 Wiederholungen im Tank lassen, bei den Zusatzübungen bis kurz vor Versagen.'],
    blocks: [
      { weeks: 4, n: 'Woche 1–4 · Volumen', sessions: [
        { n: 'Kniebeuge schwer', items: [['squat', '5×5', 180], ['pausesq', '2×5', 150], ['bulgarian', '3×8–10'], ['legcurl', '3×10–12', 60], ['calf', '3×12–15', 45]] },
        { n: 'Bankdrücken schwer', items: [['bench', '5×5', 180], ['sealrow', '4×8–10'], ['incline', '3×8–12'], ['facepull', '3×15', 45], ['jmpress', '3×8–10']] },
        { n: 'Kreuzheben schwer', items: [['deadlift', '4×4', 210], ['zercher', '3×6–8'], ['hipthrust', '3×8–12'], ['ghr', '3×5–8'], ['hangraise', '3×10–12']] },
        { n: 'Überkopf schwer', items: [['ohp', '5×5', 180], ['pullup', '4×6–10'], ['dbbench', '3×10–12'], ['latraise', '4×12–15', 45], ['bbcurl', '3×8–10', 60]] },
      ] },
      { weeks: 4, n: 'Woche 5–8 · Intensität', sessions: [
        { n: 'Kniebeuge schwer', items: [['squat', '5×3', 210], ['pausesq', '2×4', 150], ['sllegpress', '3×10 pro Seite'], ['legcurl', '3×8–10', 60], ['calf', '3×12', 45]] },
        { n: 'Bankdrücken schwer', items: [['bench', '5×3', 210], ['sealrow', '4×6–8'], ['incline', '3×6–10'], ['facepull', '3×15', 45], ['jmpress', '3×6–8']] },
        { n: 'Kreuzheben schwer', items: [['deadlift', '5×2', 240], ['zercher', '3×5'], ['hipthrust', '3×6–10'], ['ghr', '3×5–6'], ['dragonflag', '3×4–6']] },
        { n: 'Überkopf schwer', items: [['ohp', '5×3', 210], ['pullup', '4×5–8'], ['dbbench', '3×8–10'], ['latraise', '4×12–15', 45], ['bbcurl', '3×6–8', 60]] },
      ] },
    ],
  },
  {
    id: 'kbonly', n: 'Nur Kettlebell', ico: '🔔', place: 'home', lvl: 2, perWeek: 3,
    desc: 'Mit einer einzigen Kettlebell den ganzen Körper trainieren: Swings, Drücken, Kniebeugen und Get-ups. Wenig Platz, große Wirkung.',
    tips: ['Typische Startgewichte: 12–16 kg für Frauen, 16–24 kg für Männer.'],
    blocks: [
      { weeks: 8, sessions: [
        { n: 'Kettlebell A', items: [['swing', '5×15', 60], ['goblet', '4×10'], ['bottomsup', '3×6 pro Seite'], ['dbrow', '3×10 pro Seite'], ['windmill', '2×5 pro Seite']] },
        { n: 'Kettlebell B', items: [['kbclean', '4×6 pro Seite'], ['tgu', '3×2 pro Seite'], ['revlunge', '3×8 pro Seite'], ['kbswing1', '3×10 pro Seite'], ['kbhalo', '2×8', 45]] },
        { n: 'Kettlebell Zirkel', items: [['swing', '4×20', 30], ['thruster', '4×10', 30], ['kbsnatch', '4×6 pro Seite'], ['carry', '4×40 s', 30], ['plank', '3×45 s', 30]] },
      ] },
    ],
  },
  {
    id: 'bandonly', n: 'Nur Widerstandsband', ico: '➰', place: 'home', lvl: 1, perWeek: 3,
    desc: 'Ganzkörpertraining nur mit Bändern – passt in jede Tasche und schont die Gelenke. Ideal für zuhause, im Urlaub oder als Einstieg.',
    tips: ['Wird es leicht, ein stärkeres Band nehmen oder es kürzer greifen.'],
    blocks: [
      { weeks: 8, sessions: [
        { n: 'Band A', items: [['bwsquat', '3×15–20', 45], ['bandpush', '3×10–15'], ['bandrow', '3×12–15'], ['bandohp', '3×10–12'], ['pullapart', '3×15–20', 30], ['pallof', '3×10', 30]] },
        { n: 'Band B', items: [['monster', '3×12', 30], ['bridge', '3×15', 45], ['bandcurl', '3×12–15', 45], ['bandpush2', '3×12–15', 45], ['dislocate', '2×10', 30], ['deadbug', '3×10', 30]] },
      ] },
    ],
  },
  {
    id: 'travel', n: 'Hotel und Reise: 20 Minuten', ico: '🧳', place: 'home', lvl: 1, perWeek: 3,
    desc: 'Kurze Einheiten ohne Geräte für unterwegs: auf dem Hotelzimmer, im Ferienhaus oder vor dem Frühstück.',
    tips: ['Ein Rucksack mit Büchern oder Wasserflaschen ersetzt die Hantel.'],
    blocks: [
      { weeks: 4, sessions: [
        { n: 'Reise A', items: [['inchworm', '2×6', 30], ['bwsquat', '3×20', 30], ['pushup', '3×10–15', 45], ['revlunge', '3×10 pro Seite'], ['plank', '3×40 s', 30]] },
        { n: 'Reise B', items: [['jack', '2×40 s', 20], ['skatersq', '3×6 pro Seite'], ['pikeelev', '3×6–10'], ['slbridge', '3×10 pro Seite'], ['hollowrock', '3×15', 30]] },
        { n: 'Reise C', items: [['burpee', '4×8', 45], ['jumplunge', '3×10', 45], ['benchdip', '3×10–15', 45], ['superman', '3×12', 30], ['mountain', '3×30 s', 30]] },
      ] },
    ],
  },
  {
    id: 'calisth', n: 'Calisthenics-Aufbau', ico: '🤸', place: 'home', lvl: 2, perWeek: 3,
    desc: 'Vom Einsteiger zu Klimmzug, Dip und L-Sitz: mit der Klimmzugstange und dem eigenen Körper Schritt für Schritt stärker werden.',
    tips: ['Schaffst du alle Sätze sauber, nimm die nächste schwerere Variante.'],
    blocks: [
      { weeks: 4, n: 'Woche 1–4 · Grundlagen', sessions: [
        { n: 'Ziehen und Beine', items: [['scappull', '3×8–10'], ['negpull', '3×3–5', 90], ['invrow', '3×8–12'], ['bwsquat', '3×20', 45], ['slbridge', '3×10 pro Seite'], ['hollow', '3×20–30 s', 30]] },
        { n: 'Drücken und Rumpf', items: [['pushup', '4×8–15'], ['benchdip', '3×10–15'], ['pike', '3×6–10'], ['lunge', '3×10 pro Seite'], ['hollowrock', '3×15', 30], ['sideplank', '3×20–40 s', 30]] },
      ] },
      { weeks: 6, n: 'Woche 5–10 · Aufbau', sessions: [
        { n: 'Ziehen und Beine', items: [['pullup', '4×4–8', 120], ['chinup', '3×4–8', 120], ['invrow', '3×10–15'], ['skatersq', '3×6 pro Seite'], ['nordic', '3×3–5', 90], ['lsit', '4×10–20 s']] },
        { n: 'Drücken und Rumpf', items: [['dips', '4×6–10', 120], ['archerpush', '3×5 pro Seite'], ['pikeelev', '3×6–10'], ['pseudopl', '3×6–10'], ['jumpsquat', '3×10', 60], ['dragonflag', '3×4–6']] },
      ] },
    ],
  },
  {
    id: 'abs8', n: 'Bauch in 8 Wochen', ico: '🍫', place: 'home', lvl: 1, perWeek: 3,
    desc: 'Ein fester Rumpf in drei kurzen Einheiten pro Woche: vorne, seitlich und tief. Steigert sich von Woche zu Woche.',
    tips: ['Sichtbare Bauchmuskeln entstehen vor allem durch Ernährung – das Training macht sie stark.'],
    blocks: [
      { weeks: 4, n: 'Woche 1–4', sessions: [
        { n: 'Bauch A', items: [['deadbug', '3×10', 30], ['plank', '3×30–45 s', 30], ['revcrunch', '3×12', 30], ['sideplank', '3×20–30 s', 30], ['birddog', '2×10', 30]] },
        { n: 'Bauch B', items: [['hollow', '3×20–30 s', 30], ['plankreach', '3×8 pro Seite'], ['bicycle', '3×20', 30], ['sidebend', '3×12 pro Seite'], ['mcgill', '3×3', 30]] },
      ] },
      { weeks: 4, n: 'Woche 5–8', sessions: [
        { n: 'Bauch A', items: [['hollowrock', '3×20', 30], ['legraise', '3×12–15', 30], ['plankjack', '3×20', 30], ['copenhagen', '3×20 s pro Seite'], ['stirpot', '3×8', 30]] },
        { n: 'Bauch B', items: [['abwheel', '3×8–12'], ['vup', '3×10–12', 30], ['wiper', '3×10', 30], ['suitcase', '3×30 s pro Seite', 30], ['pallof', '3×12', 30]] },
      ] },
    ],
  },
  {
    id: 'bike-mtb', n: 'Mountainbike: Oberkörper und Kontrolle', ico: '🚵', place: 'bike', lvl: 2, perWeek: 2,
    desc: 'Für Trails und Abfahrten: kräftiger Griff, stabile Schultern und ein Rumpf, der Schläge abfängt. Dazu einbeinige Beinkraft für steile Rampen.',
    tips: ['Griffkraft lässt die Unterarme auf langen Abfahrten weniger zumachen.'],
    blocks: [
      { weeks: 8, sessions: [
        { n: 'MTB A', items: [['trapbar', '4×5', 150], ['pullup', '3×6–10'], ['bulgarian', '3×8 pro Seite'], ['pushup', '3×12–15'], ['deadhang', '3×30–45 s', 60], ['renegade', '3×6 pro Seite']] },
        { n: 'MTB B', items: [['kbswing1', '3×10 pro Seite'], ['landmine', '3×8 pro Seite'], ['lstepup', '3×10 pro Seite'], ['krocrow', '2×15 pro Seite'], ['tgu', '2×2 pro Seite'], ['carry', '3×40 s', 60]] },
      ] },
    ],
  },
  {
    id: 'bike-tt', n: 'Zeitfahrer: Aero-Haltung halten', ico: '🚴‍♂️', place: 'bike', lvl: 1, perWeek: 2,
    desc: 'Wer lange flach auf dem Rad liegt, braucht einen starken Nacken, einen ausdauernden Rücken und offene Hüften. Kurz, aber regelmäßig.',
    tips: ['Die Dehnungen auch nach jeder Zeitfahreinheit machen.'],
    blocks: [
      { weeks: 8, sessions: [
        { n: 'Aero A', items: [['neckiso', '2×10 s', 30], ['chintuck', '2×10', 20], ['backext', '3×12–15', 60], ['proneY', '3×10', 30], ['plank', '3×45–60 s', 30], ['couch', '2×45 s', 20]] },
        { n: 'Aero B', items: [['rdl', '3×8–10'], ['sealrow', '3×10–12'], ['birddog', '3×10', 30], ['wallslide', '2×10', 30], ['lizard', '2×30 s pro Seite'], ['scorpion', '2×6 pro Seite']] },
      ] },
    ],
  },
  {
    id: 'runner', n: 'Läufer: Kraft und Verletzungsschutz', ico: '🏃', place: 'sport', lvl: 1, perWeek: 2,
    desc: 'Starke Waden, Hüften und Füße schützen vor den typischen Laufverletzungen. Zwei kurze Einheiten neben dem Lauftraining.',
    tips: ['Nicht direkt vor einem harten Lauf trainieren.'],
    blocks: [
      { weeks: 8, sessions: [
        { n: 'Läufer A', items: [['slcalf', '3×12–15 pro Seite'], ['bulgarian', '3×8 pro Seite'], ['slrdl', '3×8 pro Seite'], ['lstepup', '3×10 pro Seite'], ['pogo', '3×20', 60], ['sideplank', '3×30 s', 30]] },
        { n: 'Läufer B', items: [['askip', '4×20 s', 40], ['tibraise', '3×15', 30], ['hipthrust', '3×10–12'], ['copenhagen', '3×15 s pro Seite'], ['slhop', '3×5 pro Seite'], ['deadbug', '3×10', 30]] },
      ] },
    ],
  },
  {
    id: 'ski', n: 'Ski-Vorbereitung', ico: '🎿', place: 'sport', lvl: 2, perWeek: 2,
    desc: 'Acht Wochen vor dem Skiurlaub: kräftige Oberschenkel, stabile Knie und Sprungkraft für lange Pistentage ohne Muskelkater.',
    tips: ['In den letzten zwei Wochen vor der Reise die Menge halbieren.'],
    blocks: [
      { weeks: 8, sessions: [
        { n: 'Ski A', items: [['goblet', '4×10–12'], ['wallsit', '3×45–60 s', 60], ['cossack', '3×6 pro Seite'], ['skijump', '4×30 s', 45], ['slbalance', '3×30 s pro Seite'], ['pallof', '3×10', 30]] },
        { n: 'Ski B', items: [['bulgarian', '3×8–10 pro Seite'], ['boxjump', '4×5', 90], ['latbound', '3×6 pro Seite'], ['nordic', '3×3–5', 90], ['tke', '3×15', 30], ['woodchop', '3×10 pro Seite']] },
      ] },
    ],
  },
  {
    id: 'tri', n: 'Triathlon: Kraft für drei Sportarten', ico: '🏊', place: 'sport', lvl: 2, perWeek: 2,
    desc: 'Zieh-Kraft und gesunde Schultern fürs Schwimmen, Beinkraft fürs Rad und stabile Füße fürs Laufen – kompakt in zwei Einheiten.',
    tips: ['In der Wettkampfphase auf eine Einheit pro Woche reduzieren.'],
    blocks: [
      { weeks: 10, sessions: [
        { n: 'Triathlon A', items: [['latpull', '3×8–12'], ['straightarm', '3×12', 60], ['facepull', '3×15', 45], ['bulgarian', '3×8 pro Seite'], ['slcalf', '3×12 pro Seite'], ['plank', '3×45 s', 30]] },
        { n: 'Triathlon B', items: [['rdl', '3×8–10'], ['pullup', '3×5–8'], ['pullapart', '3×15', 30], ['stepup', '3×10 pro Seite'], ['pogo', '3×20', 60], ['birddog', '3×10', 30]] },
      ] },
    ],
  },
  {
    id: 'senior', n: '50+: Kraft und Gleichgewicht', ico: '🧓', place: 'sport', lvl: 1, perWeek: 3,
    desc: 'Sanft beginnen, dann stetig stärker werden: Beine, Rücken und Gleichgewicht für einen sicheren Alltag und aktive Jahre auf dem Rad.',
    tips: ['Krafttraining ist in jedem Alter wirksam – bei Vorerkrankungen vorher ärztlich abklären.'],
    blocks: [
      { weeks: 4, n: 'Woche 1–4 · Einstieg', sessions: [
        { n: 'Kraft und Balance A', items: [['sitstand', '3×10', 60], ['wallpush', '3×10–12', 45], ['bandrow', '3×12', 45], ['tandem', '3×30 s', 20], ['bridge', '3×12', 45]] },
        { n: 'Kraft und Balance B', items: [['stepup', '3×8 pro Seite'], ['inclinepush', '3×8–12', 60], ['pullapart', '3×12', 30], ['slbalance', '3×20 s pro Seite'], ['birddog', '3×8', 30]] },
      ] },
      { weeks: 8, n: 'Woche 5–12 · Aufbau', sessions: [
        { n: 'Kraft und Balance A', items: [['goblet', '3×8–12'], ['dbbench', '3×8–12'], ['dbrow', '3×10 pro Seite'], ['slbalance', '3×30 s pro Seite'], ['carry', '3×40 s', 60], ['plank', '3×30 s', 30]] },
        { n: 'Kraft und Balance B', items: [['dbrdl', '3×10'], ['lstepup', '3×10 pro Seite'], ['latpull', '3×10–12'], ['tandem', '3×30 s', 20], ['slcalf', '3×10 pro Seite'], ['deadbug', '3×8', 30]] },
      ] },
    ],
  },
  {
    id: 'office', n: 'Büro-Pause: 10 Minuten', ico: '🖥️', place: 'sport', lvl: 1, perWeek: 5,
    desc: 'Kurze Bewegungspausen gegen steifen Nacken, runden Rücken und müde Beine – ohne Umziehen, direkt am Schreibtisch.',
    tips: ['Am besten jeden Arbeitstag, gern auch zweimal.'],
    blocks: [
      { weeks: 8, sessions: [
        { n: 'Büro A', items: [['chintuck', '2×10', 15], ['wallslide', '2×10', 15], ['sitstand', '2×12', 30], ['couch', '2×30 s', 15], ['pullapart', '2×15', 15]] },
        { n: 'Büro B', items: [['neckiso', '2×10 s', 15], ['deepsq', '2×30 s', 15], ['wallpush', '2×12', 30], ['openbook', '2×6 pro Seite'], ['calf', '2×15', 15]] },
      ] },
    ],
  },
];
export const program = id => PROGRAMS.find(p => p.id === id);
// Einheit für Woche w (0-basiert) und laufende Nummer n im Block
export function sessionAt(p, idx) {
  let n = idx;
  for (const b of p.blocks) { const per = b.weeks * p.perWeek; if (n < per) return { block: b, s: b.sessions[n % b.sessions.length], week: Math.floor(idx / p.perWeek) + 1 }; n -= per; }
  return null; // Plan abgeschlossen
}
export const totalSessions = p => p.blocks.reduce((a, b) => a + b.weeks * p.perWeek, 0);
export const totalWeeks = p => p.blocks.reduce((a, b) => a + b.weeks, 0);
