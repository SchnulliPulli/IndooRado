import { GEAR_RANGES } from '../physics.js';
// Einstellungen der Fahransicht: Anzeige, Kamera, Mitfahrer, Workout und Spiel, Umgebung, Ton, Fahrgefühl
import { $, esc, toast, bus, isPWA, appFullscreen } from '../util.js';
import { profile, sel, saveProfile, saveSel } from '../state.js';
import { STYLES, ACCENTS, PRESET_NAMES } from '../hudlayout.js';
import { sound, music, SOUNDS, MUSIC } from '../sound.js';
import { say, voices, voiceId, voiceAvailable, VOICE_TOPICS } from '../voice.js';
import { kv } from '../db.js';
import { autoQuality } from '../world.js';
import { STYLE_N } from '../worldpost.js';

// Bausteine: Schalter, Auswahl, Schieberegler. o = 'p' (Profil) oder 's' (Fahrt-Auswahl)
// Wird nur beim Start einer Fahrt gelesen: im Fenster über der Fahrt ausgegraut
const NEXT_RIDE = ['mode', 'setPieces', 'funMode', 'forks', 'photoSpots', 'pacer', 'ghost', 'adaptive', 'time', 'weather', 'living', 'post', 'traffic', 'windPhys', 'gameInWorkouts', 'askForm', 'fsOnRide', 'streetImgs', 'seasonMode', 'effort', 'tracks', 'motionBlur', 'mirrors', 'fpsCap', 'nearStuff', 'village'];
const get = (o, k, d) => (o === 's' ? sel : profile)[k] ?? d;
const SW = (o, k, label, hint = '', d = true) => `<label class="switch"><input type="checkbox" data-o="${o}" data-k="${k}" ${get(o, k, d) !== false && get(o, k, d) ? 'checked' : ''}><span></span> <div class="swt">${label}${hint ? `<small class="muted">${hint}</small>` : ''}</div></label>`;
const SEL = (o, k, label, opts, d) => `<label class="f">${label}<select class="inp" data-o="${o}" data-k="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(get(o, k, d)) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
const RNG = (o, k, label, min, max, step, d, fmt) => `<label class="f">${label}: <b data-v="${k}">${fmt(get(o, k, d))}</b><input type="range" data-o="${o}" data-k="${k}" data-fmt="${k}" min="${min}" max="${max}" step="${step}" value="${get(o, k, d)}"></label>`;
const CLICK_ACTS = [['shift', 'Einfach so oft schalten'],['next', 'Nächstes Intervall'],['restart', 'Intervall neu starten'],['prev', 'Vorheriges Intervall'],['ergtoggle', 'ERG aus/an (im Workout) · Widerstand'],['harder', 'Intensität +2 %'],['easier', 'Intensität −2 %'],['pause', 'Pause/Weiter'],['pup', 'Power-up einsetzen'],['rideon', 'Ride On geben'],['cam', 'Kamera wechseln'],['photo', 'Foto'],['music', 'Nächster Musiktitel'],['map', 'Karte auf/zu']];
// Ein Regler für alle Spielelemente: setzt die einzelnen Schalter auf einmal, danach lässt sich jeder für sich ändern
const PLAY_KEYS = ['actionScenes', 'portals', 'events', 'funMode', 'forks', 'chase', 'powerups', 'xpPops', 'flow', 'safari', 'village', 'setPieces', 'photoSpots', 'nearStuff'];
const PLAY = { calm: ['🍃 Ruhig', ['village', 'setPieces', 'nearStuff'], 1], normal: ['🚴 Normal', PLAY_KEYS, 1], crazy: ['🤪 Verrückt', PLAY_KEYS, .5] };
const playNow = () => Object.keys(PLAY).find(m => PLAY_KEYS.every(k => (profile[k] !== false) === PLAY[m][1].includes(k)) && (profile.playRate || 1) === PLAY[m][2]);
const PLAY_TXT = { calm: 'Nur Landschaft und Training: keine Portale, Actionszenen, Ereignisse oder Power-ups', normal: 'Alles dabei, in ruhigem Abstand', crazy: 'Alles dabei und doppelt so oft: Portale, Actionszenen, Ereignisse und Tiere' };
const FMT = {
  voiceRate: v => `${Math.round(v * 100)} %`,
  musicBpm: v => `${v} BPM`,
  volMusic: v => Math.round(v * 100) + ' %',
  hudOpacity: v => Math.round(v * 100) + ' %', npcStrength: v => (v > 0 ? '+' : '') + (+v).toFixed(1).replace('.', ',') + ' W/kg', gearDiff: v => v + ' %', simDiff: v => v + ' %',
  volMaster: v => Math.round(v * 100) + ' %', volAmb: v => Math.round(v * 100) + ' %', volFx: v => Math.round(v * 100) + ' %', drinkEvery: v => v + ' min', shotEvery: v => v + ' min',
};

const sndRow = (k, l) => { const v = profile.snd?.[k] ?? 1; return `<div class="sndrow"><span>${l}</span><input type="range" min="0" max="1.5" step="0.05" value="${v}" data-snd="${k}" aria-label="${l}"><b class="num" data-sv="${k}">${Math.round(v * 100)} %</b><button class="btn xs ghost" data-pv="${k}" title="Probehören">▶</button></div>`; };

export async function render(el, params = []) {
  const sec = params[0] === 'sound' ? 'sound' : 'view';
  const hudOp = profile.hudOpacity ?? .72;
  const head = sec === 'sound'
    ? `<section class="pagehead"><h1>Ton</h1><span class="row"><a class="btn sm pri" href="#/ride">Fahrt starten</a></span></section>
  <p class="muted">Lautstärken, Musik und jedes einzelne Geräusch. In der Fahrt schaltet Taste M den Ton stumm.</p>`
    : `<section class="pagehead"><h1>Fahransicht</h1><span class="row"><a class="btn sm pri" href="#/ride">Fahrt starten</a></span></section>
  <p class="muted">Alles, was du während der Fahrt siehst und wie sie sich anfühlt. Änderungen gelten sofort und auch für die nächste Fahrt. Einzelne Anzeigen verschiebst und vergrößerst du in der Fahrt mit „Anordnen“.</p>`;
  el.innerHTML = head + (sec === 'sound' ? `
  <section class="grid2">
    <div class="card form"><h2>Ton</h2>
      ${SW('p', 'soundOn', 'Ton an', 'In der Fahrt auch mit Taste M')}
      ${SW('p', 'sound3d', 'Raumklang', 'Tiere, Zuschauer und Autos klingen aus ihrer Richtung, Tunnel hallen. Am besten mit Kopfhörern')}
      ${RNG('p', 'volMaster', 'Gesamtlautstärke', 0, 1, .05, profile.volMaster, FMT.volMaster)}
      ${RNG('p', 'volAmb', 'Umgebung gesamt', 0, 1, .05, profile.volAmb, FMT.volAmb)}
      ${RNG('p', 'volFx', 'Effekte gesamt', 0, 1, .05, profile.volFx, FMT.volFx)}
      <h2 style="margin-top:14px">Musik</h2>
      ${SEL('p', 'music', 'Musik während der Fahrt', Object.entries(MUSIC), 'off')}
      ${RNG('p', 'volMusic', 'Lautstärke Musik', 0, 1, .05, profile.volMusic ?? .35, FMT.volMusic)}
      <details class="subfold"><summary>Weitere Musik-Optionen</summary><div class="subbody">
      ${SEL('p', 'musicFollow', 'Musik wird intensiver mit …', [['power', 'der Leistung (Anteil an der FTP)'], ['hr', 'dem Puls (zwischen Ruhe- und Maximalpuls)']], 'power')}
      ${SEL('p', 'musicTrack', 'Stück', [['auto', 'Automatisch wechseln (alle 32 Takte)'], ['0', 'Stück 1'], ['1', 'Stück 2'], ['2', 'Stück 3 (falls vorhanden)']], 'auto')}
      ${SEL('p', 'musicTempo', 'Tempo', [['style', 'Wie der Stil vorgibt'], ['cadence', 'Im Takt meiner Trittfrequenz'], ['fixed', 'Festes Tempo (Regler unten)']], 'style')}
      ${RNG('p', 'musicBpm', 'Festes Tempo', 60, 180, 2, profile.musicBpm ?? 120, FMT.musicBpm)}
      ${SW('p', 'musicLayers', 'Musik wächst mit deiner Leistung', 'Locker gefahren hörst du nur Flächen und Bass, mit mehr Watt kommen Schlagzeug und Melodie dazu')}
      ${SW('p', 'musicDrums', 'Schlagzeug', 'Aus = nur Flächen und Bass')}
      ${SW('p', 'musicLead', 'Melodie und Arpeggios')}
      </div></details>
      <p class="small muted">Die erzeugte Musik passt sich deiner Intensität an: Bei harten Intervallen kommen Hi-Hats und Arpeggios dazu, in Pausen wird sie leiser. „Eigene Musikdateien“ spielt deine Dateien in zufälliger Reihenfolge, sie bleiben nur in diesem Browser.</p>
      <div class="row"><button class="btn sm" id="rsMusTest">Musik probehören</button><label class="btn sm">Eigene Musik hinzufügen<input type="file" id="rsMusFiles" accept="audio/*" multiple hidden></label></div>
      <div class="small" id="rsMusList"></div>
    </div>
  </section>
  <section class="card form"><h2>Sprachansagen</h2>
    ${voiceAvailable ? `
    ${SW('p', 'voiceOn', 'Sprachansagen an', 'Eine Stimme sagt Intervalle, Anstiege, Bestleistungen und Zwischenstände an – praktisch, wenn du nicht auf den Bildschirm schauen willst. Läuft über die Sprachausgabe deines Geräts.', false)}
    <div class="grid2">
      ${SEL('p', 'voiceKm', 'Zwischenstand ansagen', [['0', 'nie'], ['1', 'jeden Kilometer'], ['5', 'alle 5 km'], ['10', 'alle 10 km']], '5')}
      ${RNG('p', 'voiceRate', 'Sprechtempo', .7, 1.5, .05, profile.voiceRate ?? 1.05, FMT.voiceRate)}
      <label class="f">Stimme<select class="inp" id="rsVoice"><option value="">Standard</option></select></label>
    </div>
    <div class="vtopics">${Object.entries(VOICE_TOPICS).map(([k, l]) => `<label class="chk"><input type="checkbox" data-vt="${k}" ${(profile.voiceWhat?.[k] ?? true) ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <div class="row"><button class="btn sm" id="rsVoiceTest">Probe anhören</button></div>` : '<p class="muted">Dieser Browser hat keine Sprachausgabe.</p>'}
  </section>
  <section class="card form"><h2>Einzelne Geräusche</h2>
    <p class="small muted">Jeder Regler wirkt zusätzlich zur Gesamtlautstärke und zum Regler „Umgebung“ bzw. „Effekte“. 0 schaltet das Geräusch ganz ab. ▶ spielt es zur Probe.</p>
    <div class="sndgrid">
      <div><h3 class="sub">Umgebung und Fahrgeräusche</h3>${SOUNDS.amb.map(([k, l]) => sndRow(k, l)).join('')}</div>
      <div><h3 class="sub">Effekte</h3>${SOUNDS.fx.map(([k, l]) => sndRow(k, l)).join('')}</div>
    </div>
    <div class="row"><button class="btn sm ghost" id="rsSndReset">Alle Einzelregler auf 100 %</button><button class="btn sm" id="rsSnd">Probehören</button></div>
  </section>` : `
  <section class="grid2">
    <div class="card form"><h2>Anzeige</h2>
      ${SEL('p', 'hudStyle', 'Stil der Anzeige', Object.entries(STYLES), 'dark')}
      <div class="f">Akzentfarbe<div class="swatches" id="rsAcc">${ACCENTS.map(c => `<button style="background:${c}" data-c="${c}" aria-pressed="${(profile.hudAccent || '#ff6a3d') === c}" aria-label="Farbe ${c}"></button>`).join('')}<input type="color" id="rsAccC" value="${profile.hudAccent || '#ff6a3d'}" title="Eigene Farbe"></div></div>
      ${SEL('p', 'mapStyle', 'Karte (Minikarte und große Karte) bei echten Strecken', [['terrain', 'Gelände (gezeichnet, offline)'], ['osm', 'OpenStreetMap'], ['cyclosm', 'Radkarte (CyclOSM)'], ['topo', 'Topografisch (OpenTopoMap)']], 'terrain')}
      <p class="small muted">Echte Karten gibt es für importierte und geplante Strecken mit echtem Ort (GPX, Strava, Routenplaner). Strecken aus dem Routenplaner können eine eigene Einstellung haben (bei der Strecke änderbar). Nur mit Anmeldung und Einwilligung; die Kacheln kommen von OpenStreetMap-Servern.</p>
      ${SW('p', 'post', 'Kino-Look', 'Leuchtende Lichter (Bloom), weiche Schatten in Ecken und unter Bäumen, eigene Farbstimmung je Strecke, dunklere Bildränder und Tempolinien im Sprint. Nur auf Grafik „Hoch“ und „Ultra“; wirkt ab der nächsten Fahrt.')}
      ${SW('p', 'living', 'Lebendige Welt', 'Echte Grashalme am Wegrand (ab Grafik „Hoch“), Wolkenschatten, Wind in Bäumen und Gras, Gegenlicht, Laub, Pollen und Staub, jubelnde Zuschauer am Gipfel, glänzende nasse Straße. Auf Grafik „Niedrig“ immer aus.')}
      <details class="subfold"><summary>Weitere Anzeige-Optionen</summary><div class="subbody">
      ${RNG('p', 'hudOpacity', 'Deckkraft der Flächen', 0, 1, .05, hudOp, FMT.hudOpacity)}
      <div class="grid2 tight">
        <label class="f">Vorlage kleine Bildschirme<select class="inp" id="rsPreS"><option value="">– unverändert –</option>${Object.entries(PRESET_NAMES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        <label class="f">Vorlage große Bildschirme<select class="inp" id="rsPreL"><option value="">– unverändert –</option>${Object.entries(PRESET_NAMES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      </div>
      <label class="switch"><input type="checkbox" id="rsFit" ${profile.hudLayout?.large?.fit || profile.hudLayout?.small?.fit ? 'checked' : ''}><span></span> <div class="swt">Anzeigen an Fenstergröße anpassen<small class="muted">Werte, Workout und Fahrerliste wachsen und schrumpfen mit dem Fenster, z. B. am großen Fernseher</small></div></label>
      <div class="row"><button class="btn sm ghost danger" id="rsReset">Anordnung zurücksetzen</button></div>
      ${SW('p', 'hudSub', 'Zweite Datenzeile', 'Ø Leistung, NP, kJ, kcal und XP unter den Hauptwerten (sonst nur in der Auswertung)', false)}
      ${SW('p', 'hudClock', 'Uhrzeit anzeigen', 'Kleines Uhr-Widget über Steigung und Höhenmetern')}
      ${SW('p', 'xpPops', 'XP-Einblendungen', 'Kurze „+XP“-Hinweise, z. B. beim Überholen')}
      ${SW('p', 'zoneEdge', 'Leuchtrand in Zonenfarbe', 'Bildschirmrand leuchtet in der Farbe deiner Leistungszone')}
      <div class="grid2 tight">${SEL('p', 'zoneEdgeStr', 'Leuchtrand: Stärke', [['soft', 'Dezent'], ['normal', 'Normal'], ['strong', 'Kräftig']], 'normal')}
      ${SEL('p', 'zoneEdgeFrom', 'Leuchtrand: ab', [['0', 'immer'], ['0.9', 'Zone 4 (Schwelle)'], ['1.05', 'Zone 5 (VO2max)'], ['1.2', 'Zone 6 (anaerob)']], '0')}</div>
      ${SW('p', 'fx', 'Tempo-Effekte', 'Sichtfeld weitet sich bei hohem Tempo, Tempolinien bei schnellen Abfahrten')}
      ${SW('p', 'roughShake', 'Ruckeln auf Kopfsteinpflaster und Schotter', 'Die Kamera rüttelt auf rauem Belag mit, je schneller, desto mehr')}
      </div></details>
    </div>
    <div class="card form"><h2>Look und Effekte</h2>
      ${SEL('p', 'artStyle', 'Grafikstil', Object.entries(STYLE_N), 'none')}
      <p class="small muted" style="margin:-4px 0 10px">Umschalten geht auch mitten in der Fahrt über „Wetter“. Läuft ab Grafik „Niedrig“, kostet dort aber etwas Leistung.</p>
      ${SW('p', 'mirrors', 'Spiegelungen', 'Himmel, Häuser und Bäume spiegeln sich in Seen, Pfützen und nasser Straße. Nur Grafik „Hoch“ und „Ultra“ mit Kino-Look')}
      ${SW('p', 'motionBlur', 'Bewegungsunschärfe', 'Was nah vorbeirauscht, verwischt wie im Film, dein Fahrer bleibt scharf. Nur „Hoch“ und „Ultra“; schaltet sich bei zu wenig Leistung selbst ab')}
      ${SW('p', 'dof', 'Tiefenunschärfe', 'Weicher Hintergrund in Zeitlupe, Wiederholung und Fotomodus. Nur „Hoch“ und „Ultra“')}
      ${SW('p', 'nearStuff', 'Belebter Straßenrand', 'Gräser, Blumen, Steine, Zäune oder Schneestangen direkt neben dir machen Tempo sichtbar')}
    </div>
    <div class="card form"><h2>Abenteuer</h2>
      <div class="f"><span>Wie verspielt soll die Fahrt sein?</span><div class="seg playseg" id="rsPlay" role="group" aria-label="Wie verspielt soll die Fahrt sein?">${Object.entries(PLAY).map(([m, [l]]) => `<button data-play="${m}" aria-pressed="${playNow() === m}">${l}</button>`).join('')}</div>
      <small class="muted" id="rsPlayT">${PLAY_TXT[playNow()] || 'Eigene Mischung aus den Schaltern unten'}</small></div>
      ${SW('p', 'flow', 'Flow-Leiste', 'Gleichmäßiges Treten lädt sie in etwa anderthalb Minuten auf. Ist sie voll, leuchten Welt und Musik auf und es gibt Bonus-XP')}
      ${SW('p', 'actionScenes', 'Actionszenen', 'Lawine, Riesenkugel oder T-Rex verfolgen dich, und deine Watt entscheiden, ob du entkommst. Nur in freien Fahrten, nie im Workout. Mit Smart-Trainer steigt das Ziel dabei kurz um etwa 7 %')}
      ${SW('p', 'portals', 'Portale', 'In freien Fahrten öffnet sich ab und zu ein Tor in eine andere Welt, etwa von den Alpen ins Weltall. Strecke, Höhe und Wertung bleiben gleich')}
      ${SW('p', 'events', 'Zufallsereignisse', 'Jede Fahrt etwas anderes am Straßenrand, von der Hochzeit bis zur UFO-Landung')}
      ${SW('p', 'safari', 'Foto-Safari', 'Seltene Tiere tauchen neben der Straße auf. Tippe auf die Kamera (Taste F), je näher, desto mehr Sterne. Das Sammelalbum steht unter Fortschritt')}
      ${SW('p', 'village', 'Mein Dorf', 'Kurz nach dem Start steht dein eigenes Dorf an der Strecke und wächst mit deinen Kilometern vom Lagerfeuer bis zum Schloss')}
    </div>
    <div class="card form"><h2>Kamera</h2>
      ${SEL('p', 'camView', 'Standardansicht', [[0, 'Verfolger'], [1, 'Weit'], [2, 'Seite'], [3, 'Vogel'], [4, 'Fahrer (Ich-Perspektive)'], [6, 'Rückblick (nach hinten aufs Feld)']], 0)}
      ${SEL('p', 'seasonMode', 'Jahreszeit der Landschaft', [['auto', 'Automatisch nach dem Datum'], ['spring', 'Frühling mit Blüten'], ['summer', 'Sommer'], ['autumn', 'Herbst mit buntem Laub'], ['winter', 'Winter mit Schnee'], ['off', 'Aus (Strecke wie gebaut)']], 'auto')}
      ${SW('p', 'effort', 'Sichtbare Anstrengung', 'Dein Fahrer schwitzt und atmet schwerer, wird bei Regen und Schotter schmutzig, und bei Kälte siehst du den Atem')}
      ${SW('p', 'tracks', 'Reifenspuren', 'In Schnee, Sand und Matsch hinterlassen du und deine Mitfahrer Spuren')}
      ${SW('p', 'setPieces', 'Strecken-Höhepunkte', 'An festen Stellen jeder Strecke passiert etwas: Zug, Herde, Lawine, Vulkan, Schiff, Ballone, Rakete … und am Gipfel oder nach dem Tunnel schwenkt die Kamera kurz über die Aussicht')}
      ${SW('p', 'forks', 'Abzweige mit Wahl', 'Nur bei freien Fahrten: An Gabelungen wählst du zwischen Hauptstraße und kurvigem Panoramaweg mit Holzbrücke. Gleiches Höhenprofil, Wertung bleibt gleich')}
      ${SW('p', 'funMode', 'Fun-Modus', 'Nur bei freien Fahrten: Boost-Ringe, Sprungrampen mit Zeitlupen-Kamera, eine Gänse-Eskorte und Wortspiel-Schilder am Rand. Rein optisch, Tempo und Wertung bleiben gleich')}
      ${SW('p', 'photoSpots', 'Fotospots', 'Kamera-Symbole an schönen Stellen: beim Durchfahren entsteht automatisch ein Foto fürs Album (Fortschritt → Fotoalbum, nur auf diesem Gerät)')}
      ${SW('p', 'chase', 'Verfolgungsjagd in harten Intervallen', 'Ab Schwelle aufwärts jagt dich etwas Passendes zur Strecke (T-Rex, Lavawelle, Piratenschiff, Felsbrocken …). Hältst du dein Ziel, entkommst du (+15 XP), sonst holt es auf. Gilt auch, wenn Spiel-Extras im Workout aus sind')}
      ${SW('p', 'tvCam', 'TV-Regie-Kamera', 'Die Kamera wechselt ab und zu selbst die Einstellung wie bei einer Übertragung: Hubschrauber, Straßenrand, Kurve, tiefe Abfahrtskamera, Motorrad von vorn. In Workouts seltener und ruhiger')}
      ${SW('p', 'gateCam', 'Kameraschwenk am Zieltor', 'Kurz von vorn auf dich, wenn ein Intervall endet')}
      ${SW('p', 'sprintCam', 'Kameraschwenk beim Sprint', 'Zu Beginn einer Sprintwertung kurz von vorn')}
      ${SEL('p', 'replay', 'Zeitlupen-Wiederholung mit Zielfoto', [['all', 'Nach Sprint und Zieleinlauf'], ['finish', 'Nur im Ziel'], ['off', 'Aus']], 'all')}
      ${SW('p', 'droneCam', 'Drohnenflug im Stand und am Ziel', 'Stehst du länger als ein paar Sekunden, kreist die Kamera langsam um dich und zeigt die Landschaft; beim Losfahren gleitet sie zurück. Auf der 3D-Ansicht kannst du die Kamera außerdem jederzeit mit Finger oder Maus drehen und zoomen')}
      ${SW('p', 'steerTilt', 'Lenken durch Neigen (Tablet)', 'Gerät nach links oder rechts kippen wechselt die Spur, z. B. in den Windschatten. Am Computer: Pfeiltasten ← →', false)}
      ${SW('p', 'fsOnRide', 'Beim Fahrtstart ins Vollbild', 'Im Browser. Die installierte App bleibt mit der Einstellung darunter ohnehin im Vollbild', false)}
      ${SW('p', 'fsAlways', 'Installierte App immer im Vollbild', 'Handy und Tablet: Vollbild beim ersten Antippen nach dem Öffnen. Der Browser zeigt dabei jedes Mal seinen Hinweis zum Beenden', false)}
      ${isPWA() && !appFullscreen() && matchMedia('(pointer: coarse)').matches ? `<p class="small muted" style="margin:-4px 0 10px">Deine installierte App läuft im Fenstermodus. Für Vollbild ohne Browser-Hinweis: App vom Startbildschirm entfernen und über den Browser neu installieren – dann öffnet sie das System direkt im Vollbild.</p>` : ''}
      <h2 style="margin-top:14px">Umgebung</h2>
      ${SEL('s', 'time', 'Tageszeit', [['auto', 'Automatisch (beginnt hell, wechselt alle 4 bis 7 min mit weichem Übergang)'], ['dawn', 'Morgendämmerung'], ['morning', 'Morgen'], ['day', 'Tag'], ['afternoon', 'Nachmittag'], ['evening', 'Abend'], ['dusk', 'Abenddämmerung'], ['night', 'Nacht']], 'auto')}
      ${SEL('s', 'weather', 'Wetter', [['auto', 'Automatisch (wechselt alle 10 bis 15 min)'], ['clear', 'Klar'], ['cloudy', 'Wolken'], ['rain', 'Regen'], ['storm', 'Gewitter'], ['snow', 'Schnee'], ['fog', 'Nebel']], 'auto')}
    </div>
  </section>
  <section class="grid2">
    <div class="card form"><h2>Mitfahrer und Gegner</h2>
      ${SW('s', 'npcs', 'Mitfahrer auf der Strecke', 'Windschatten, Überholen, Ride On, Platz im Feld')}
      ${SEL('p', 'npcCount', 'Anzahl', [['auto', 'Automatisch (nach Grafikqualität)'], [4, '4'], [8, '8'], [12, '12'], [16, '16'], [20, '20 (braucht ein starkes Gerät)']], 'auto')}
      ${RNG('p', 'npcStrength', 'Stärke gegenüber deiner Ausdauerleistung', -1, 1, .1, profile.npcStrength ?? 0, FMT.npcStrength)}
      ${SW('p', 'npcNames', 'Namen über den Fahrern')}
      ${SW('p', 'traffic', 'Autos und Lkw auf Straßen', 'Überholen ab und zu, manchmal ziemlich knapp. Nur auf asphaltierten Strecken.', false)}
      ${SW('s', 'ghost', 'Geist meiner Bestfahrt')}
      ${SEL('s', 'pacer', 'Schrittmacher', [[0, 'Aus'], [2, '2,0 W/kg'], [2.5, '2,5 W/kg'], [3, '3,0 W/kg'], [3.5, '3,5 W/kg'], [4, '4,0 W/kg']], 0)}
    </div>
    <div class="card form"><h2>Workout und Spiel</h2>
      ${SW('p', 'gates', 'Zieltore am Intervallende')}
      ${SW('p', 'powerups', 'Power-ups auf der Strecke', 'Alle 2,5 km einsammeln, mit U oder Antippen einsetzen: Feder, Aero, Windschatten-Magnet')}
      ${SW('p', 'motiv', '🚀 Motivations-Rückenwind', 'Dein Avatar ist etwa 4 % schneller und kommt etwas weiter als in echt – fühlt sich einfach besser an. Nicht bei Gruppenfahrten und echten Mitspielern.')}
      ${SW('p', 'partyItems', '🎁 Party-Items gegen Mitspieler', 'Erweiterung für Spaß-Rennen: Geschenkboxen mit Bananenschale, Gewitterwolke, Zielreifen, Schutzschild und Rückenwind. Wirkt nur bei echten Mitspielern, die Party-Items auch eingeschaltet haben – nie bei Workouts.', false)}
      ${SW('p', 'countdown', 'Countdown 5-4-3-2-1 mit Piepen vor dem Intervallwechsel', 'Dazu rechtzeitig vorher: Watt, Trittfrequenz und Anweisung für das nächste Intervall')}
      ${SW('p', 'tips', 'Trainer-Tipps zu Kadenz und Fahrweise')}
      ${SW('p', 'zoneHints', 'Hinweise außerhalb der Zielzone', 'Nach etwa 12 s zu wenig/zu viel Watt oder zu langsam/zu schnell getreten: kurzer Hinweis mit Ton und Ansage')}
      ${SW('s', 'adaptive', 'Adaptive Workouts', 'Widerstand senken bei Kadenzeinbruch, Intensität senken bei Puls am Anschlag')}
      ${SW('p', 'ergSoft', 'Sanfter ERG-Einstieg', 'Große Wattsprünge über 5 Sekunden hochfahren')}
      ${SW('p', 'liveShare', 'Live-Fahrt an die Companion-Ansicht senden', 'Über den NAS-Ordner alle 5 Sekunden, so siehst du die Fahrt auf dem Handy')}
    </div>
  </section>
  <section class="grid2">
    <div class="card form"><h2>Lenkertasten und Fernbedienung</h2>
      ${SW('p', 'tripleSkip', 'Mehrfachklicks für Zusatzfunktionen', 'Zwei-, drei- oder viermal schnell Plus bzw. Minus löst die unten gewählte Aktion aus. Aus: jeder Klick schaltet sofort.')}
      <p class="small muted">Damit nicht erst geschaltet und dann zurückgeschaltet wird, setzt die App einen Klick erst kurz danach um (0,3 s), wenn für die Taste eine Mehrfach-Aktion belegt ist. Ohne Belegung schaltet jeder Klick sofort.</p>
      <div class="grid2 tight">
      ${[2, 3, 4].map(n => SEL('p', 'clickUp' + n, n + '× Plus', CLICK_ACTS, n === 3 ? 'next' : 'shift') + SEL('p', 'clickDn' + n, n + '× Minus', CLICK_ACTS, n === 3 ? 'restart' : 'shift')).join('')}
      </div>
    </div>
  </section>
  <section class="grid2">
    <div class="card form"><h2>Fahrgefühl</h2>
      ${SEL('s', 'mode', 'Widerstand bei freier Fahrt', [['gear', 'Virtuelle Gänge'], ['sim', 'Steigung an den Trainer'], ['erg', 'ERG, feste Wattzahl'], ['hr', 'Puls-Ziel']], 'gear')}
      ${SEL('p', 'gearRange', 'Schaltbereich der virtuellen Gänge', Object.entries(GEAR_RANGES).map(([k, r]) => [k, r.l]), 'strong')}
      ${SEL('p', 'gearDownhill', 'Treten bergab', [['real', 'Wie draußen (bergab kaum Widerstand)'], ['-2', 'Leichter Widerstand bergab'], ['-1', 'Spürbarer Widerstand bergab'], ['0', 'Bergab wie in der Ebene']], '-1')}
      ${RNG('p', 'gearDiff', 'Steigungsgefühl bei virtuellen Gängen', 25, 100, 5, profile.gearDiff, FMT.gearDiff)}
      ${RNG('p', 'simDiff', 'Steigungsgefühl im Steigungsmodus', 10, 100, 5, profile.simDiff, FMT.simDiff)}
      ${SW('p', 'autoPause', 'Automatische Pause, wenn du aufhörst zu treten')}
      ${SW('p', 'windPhys', 'Wind auf der Strecke', 'Gegen- und Rückenwind mit Böen, je Fahrt neu. Windschatten wird wichtiger. Nicht bei Workouts (außer Spiel-Extras an) und nicht in Gruppenfahrten.', false)}
      ${SW('p', 'gameInWorkouts', 'Spiel-Extras auch bei Workouts', 'Aus (Standard): Bei Workouts gibt es keine Power-ups und Werkstatt-Teile, damit Tempo, Strecke und Strava-Daten echt bleiben. An: alles wie bei freien Fahrten.', false)}
      ${SW('p', 'cheers', 'Motivierende Sprüche im Workout', 'Etwa alle 2–4 Minuten ein Spruch passend zum Intervall, angezeigt und gesprochen')}
      ${SW('p', 'askForm', 'Vor Workouts nach der Tagesform fragen', 'Müde, Beine schwer oder wenig Zeit: das Workout passt sich an')}
      ${SW('p', 'streetImgs', 'Echte Straßenbilder bei echten Strecken', 'Fotos der echten Straße (Mapillary) neben der Fahrt – nur bei hochgeladenen GPX-Strecken und Strecken aus dem Routenplaner. Nur mit Konto und Einwilligung; Schlüssel unter App &amp; Daten')}
      ${SW('p', 'drinkTips', 'Ans Trinken erinnern')}
      ${SW('p', 'fuelTips', 'Bei langen Fahrten an Kohlenhydrate erinnern', 'Ab 45 Minuten alle 25 Minuten, mit Mengen je nach Härte')}
      ${RNG('p', 'drinkEvery', 'Erinnerung alle', 5, 40, 5, profile.drinkEvery ?? 15, FMT.drinkEvery)}
      ${SW('p', 'autoShots', 'Automatische Fotos')}
      ${RNG('p', 'shotEvery', 'Foto alle', 3, 60, 1, profile.shotEvery, FMT.shotEvery)}
    </div>
    <div class="card form"><h2>Grafik</h2>
      <label class="f">Qualität der 3D-Welt<select class="inp" id="quality">${[['auto', 'Automatisch (' + ({ ultra: 'ultra', high: 'hoch', medium: 'mittel', low: 'niedrig' }[autoQuality()]) + ')'], ['ultra', 'Ultra: Städte mit Verkehr und Ampeln, Fußgänger, Tiere, Seen, detailreiche Fahrer (starke Geräte)'], ['high', 'Hoch: Schatten, weite Sicht (bisherige Grafik)'], ['medium', 'Mittel: für Tablets'], ['low', 'Niedrig: für ältere Geräte']].map(([v, l]) => `<option value="${v}" ${profile.quality === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${SEL('p', 'fpsCap', 'Bilder pro Sekunde', [['auto', 'Automatisch (etwa 60, im Stand weniger)'], ['30', '30: spart Strom, Gerät bleibt kühler'], ['max', 'So viele wie der Bildschirm zeigt (90/120 Hz)']], 'auto')}
      <p class="small muted">Ruckelt die Fahrt, senkt die App die Auflösung automatisch. Auf schwachen Geräten hilft zusätzlich „Mittel“ oder „Niedrig“.</p>
      <p class="small muted">App-Thema und Datensicherung findest du unter <a href="#/appsettings">App &amp; Daten</a>, Lautstärken und Musik unter <a href="#/sound">Ton</a>.</p>
    </div>
  </section>`);
  const Q = id => $(id, el) || {}; // Elemente gibt es nur im jeweiligen Abschnitt
  // Als Fenster über der laufenden Fahrt: was erst beim nächsten Start gilt, ausgrauen
  if (params[1] === 'live') {
    for (const k of NEXT_RIDE) for (const i of el.querySelectorAll(`[data-k="${k}"]`)) { i.disabled = true; const l = i.closest('label'); l?.classList.add('rsnext'); if (l) l.title = 'Gilt ab der nächsten Fahrt – während der Fahrt nicht änderbar'; }
    for (const q of ['#quality']) { const i = $(q, el); if (i) { i.disabled = true; i.closest('label')?.classList.add('rsnext'); } }
    if (el.querySelector('.rsnext')) el.insertAdjacentHTML('afterbegin', '<p class="small muted rsnexthint">Ausgegraut = gilt erst ab der nächsten Fahrt.</p>');
  }
  const on = (q, ev, fn) => { const x = $(q, el); if (x) x[ev] = fn; };
  on('#quality', 'onchange', e => { profile.quality = e.target.value; saveProfile(); toast('Gilt ab der nächsten Fahrt', 1500); });
  // Speichern bei jeder Änderung
  const store = (o, k, v) => {
    (o === 's' ? sel : profile)[k] = v;
    // Festes Tempo einstellen = Tempo-Modus „fest“ (sonst hätte der Regler keine Wirkung)
    if (k === 'musicBpm' && profile.musicTempo !== 'fixed') { profile.musicTempo = 'fixed'; const t = el.querySelector('[data-k="musicTempo"]'); if (t) t.value = 'fixed'; }
    o === 's' ? saveSel() : saveProfile(); sound.apply();
    bus.emit('rideset', { o, k, v }); // laufende Fahrt übernimmt, was sofort geht (Kamera, Mitfahrer, Effekte)
    // Laufende Musik sofort umstellen (Stil wechseln = neu starten, alles andere liest die Musik laufend)
    if (k === 'music' && music.playing) music.start();
  };
  // Während einer laufenden Fahrt: Einstellungen, die erst beim nächsten Start greifen, ausgrauen
  if (params[1] === 'live') {
    const NOLIVE = ['living', 'post', 'traffic', 'powerups', 'partyItems', 'steerTilt', 'streetImgs', 'gameInWorkouts', 'askForm', 'fsOnRide', 'ghost', 'pacer', 'mode', 'time', 'weather', 'gearRange'];
    let n = 0;
    for (const k of NOLIVE) for (const inp of el.querySelectorAll(`[data-k="${k}"]`)) { inp.disabled = true; const w = inp.closest('label,.f,.rng') || inp.parentElement; w.classList.add('nolive'); w.title = 'Gilt ab der nächsten Fahrt'; n++; }
    if (n) el.insertAdjacentHTML('afterbegin', '<p class="small muted nolivenote">⏸ Ausgegraute Einstellungen gelten erst ab der nächsten Fahrt. Wetter und Tageszeit änderst du während der Fahrt im Wetter-Menü (Taste W), den Widerstand über die Knopfleiste.</p>');
  }
  const playDraw = () => { const n = playNow(); for (const b of el.querySelectorAll('[data-play]')) b.setAttribute('aria-pressed', String(b.dataset.play === n)); const t = $('#rsPlayT', el); if (t) t.textContent = PLAY_TXT[n] || 'Eigene Mischung aus den Schaltern unten'; };
  Q('#rsPlay').onclick = e => { const b = e.target.closest('[data-play]'); if (!b) return; const [, onK, rate] = PLAY[b.dataset.play]; for (const k of PLAY_KEYS) { store('p', k, onK.includes(k)); const i = el.querySelector(`[data-o="p"][data-k="${k}"]`); if (i) i.checked = onK.includes(k); } store('p', 'playRate', rate); playDraw(); toast('Gespeichert', 900); };
  el.onchange = e => {
    const t = e.target, o = t.dataset.o, k = t.dataset.k; if (!o || !k) return;
    if (k === 'mapStyle' && t.value !== 'terrain') { const prev = profile.mapStyle || 'terrain'; import('../osmtiles.js').then(async T => { if (await T.allowTiles()) { store(o, k, t.value); toast('Gespeichert', 900); } else { t.value = prev; toast('Echte Karten nur mit Anmeldung und Einwilligung', 3000); } }); return; }
    if (t.type === 'checkbox') store(o, k, t.checked);
    else if (t.type === 'range') store(o, k, +t.value);
    else { const n = +t.value; store(o, k, t.value !== '' && !isNaN(n) && !['fpsCap', 'hudStyle', 'quality', 'time', 'weather', 'mode', 'npcCount', 'music', 'musicFollow', 'musicTrack', 'musicTempo', 'voiceName'].includes(k) ? n : (k === 'npcCount' && t.value !== 'auto' ? n : t.value)); }
    toast('Gespeichert', 900); playDraw();
  };
  el.oninput = e => { const t = e.target; if (t.type === 'range' && t.dataset.k) { const k = t.dataset.k, f = FMT[k] || (v => Math.round(v * 100) + ' %'); $(`[data-v="${k}"]`, el).textContent = f(+t.value); store(t.dataset.o, k, +t.value); } };
  const setAcc = c => { profile.hudAccent = c; saveProfile(); bus.emit('rideset', { o: 'p', k: 'hudAccent', v: c }); for (const b of el.querySelectorAll('#rsAcc [data-c]')) b.setAttribute('aria-pressed', String(b.dataset.c === c)); };
  Q('#rsAcc').onclick = e => { const b = e.target.closest('[data-c]'); if (b) setAcc(b.dataset.c); };
  Q('#rsAccC').oninput = e => { e.stopPropagation(); setAcc(e.target.value); };
  const preset = (key, size) => { if (!key) return; profile.hudLayout ||= {}; profile.hudLayout[size] = { preset: key, fit: profile.hudLayout[size]?.fit }; saveProfile(); toast('Vorlage gilt ab der nächsten Fahrt'); };
  Q('#rsPreS').onchange = e => { e.stopPropagation(); preset(e.target.value, 'small'); };
  Q('#rsPreL').onchange = e => { e.stopPropagation(); preset(e.target.value, 'large'); };
  Q('#rsFit').onchange = e => { e.stopPropagation(); profile.hudLayout ||= {}; for (const k of ['small', 'large']) { const L = profile.hudLayout[k] ||= { w: {}, extras: [] }; L.fit = e.target.checked; } saveProfile(); toast('Gespeichert', 900); };
  Q('#rsReset').onclick = () => { profile.hudLayout = {}; saveProfile(); toast('Anordnung zurückgesetzt'); };
  // Sprachansagen: Stimme wählen, Themen an/aus, Probe
  const vs = Q('#rsVoice'), fillV = () => { if (!vs.options) return; const cur = profile.voiceName || ''; vs.innerHTML = '<option value="">Standard</option>' + voices().map(v => `<option value="${esc(voiceId(v))}" ${voiceId(v) === cur || v.name === cur ? 'selected' : ''} data-noi18n>${esc(v.name)} (${esc(v.lang)})</option>`).join(''); };
  fillV(); if (voiceAvailable) speechSynthesis.addEventListener?.('voiceschanged', fillV);
  if (vs.options) vs.onchange = e => { e.stopPropagation(); profile.voiceName = vs.value; saveProfile(); toast('Gespeichert', 900); say('Nächstes Intervall: 250 W für 3:00', 'test', { force: true }); }; // gleich mit der neuen Stimme probehören
  for (const c of el.querySelectorAll('[data-vt]')) c.onchange = e => { e.stopPropagation(); profile.voiceWhat = { ...(profile.voiceWhat || {}), [c.dataset.vt]: c.checked }; saveProfile(); toast('Gespeichert', 900); };
  Q('#rsVoiceTest').onclick = () => { say('Nächstes Intervall: 250 W für 3:00. Kilometer 5, Schnitt 210 W und 31,5 km/h', 'test', { force: true }); };
  Q('#rsSnd').onclick = () => { sound.unlock(); sound.fanfare(); };
  // Einzelregler
  const prevInput = el.oninput; el.oninput = e => { prevInput?.(e); const k = e.target.dataset.snd; if (!k) return; (profile.snd ||= {})[k] = +e.target.value; $(`[data-sv="${k}"]`, el).textContent = Math.round(e.target.value * 100) + ' %'; saveProfile(); };
  el.onclick = e => { const b = e.target.closest('[data-pv]'); if (b) { sound.unlock(); sound.preview(b.dataset.pv); } };
  Q('#rsSndReset').onclick = () => { profile.snd = {}; saveProfile(); render(el); };
  // Musik
  let testing = false;
  Q('#rsMusTest').onclick = async () => { sound.unlock(); if (testing) { music.stop(); testing = false; Q('#rsMusTest').textContent = 'Musik probehören'; return; } testing = true; Q('#rsMusTest').textContent = 'Musik stoppen'; await music.start(); if (!music.playing) { toast('Musik ist aus oder es sind keine eigenen Dateien da'); testing = false; Q('#rsMusTest').textContent = 'Musik probehören'; } };
  const list = async () => { const f = await kv.get('musicFiles', []); Q('#rsMusList').innerHTML = f.length ? f.map((x, i) => `<div class="row between"><span>🎵 ${esc(x.name)} <span class="muted">${(x.blob.size / 1048576).toFixed(1).replace('.', ',')} MB</span></span><button class="btn xs ghost danger" data-mdel="${i}">✕</button></div>`).join('') : '<span class="muted">Keine eigenen Musikdateien</span>'; };
  list();
  Q('#rsMusFiles').onchange = async e => { const f = await kv.get('musicFiles', []); for (const x of e.target.files) f.push({ name: x.name, type: x.type, blob: x }); await kv.set('musicFiles', f); toast(e.target.files.length + ' Datei(en) hinzugefügt'); list(); };
  Q('#rsMusList').onclick = async e => { const b = e.target.closest('[data-mdel]'); if (!b) return; const f = await kv.get('musicFiles', []); f.splice(+b.dataset.mdel, 1); await kv.set('musicFiles', f); list(); };
  const off = () => { music.stop(); window.removeEventListener('hashchange', off); }; window.addEventListener('hashchange', off);
}
