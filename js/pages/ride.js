// Fahransicht: 3D-Welt, HUD, Steuerung des Trainers, Mitfahrer, Aufzeichnung, Screenshots
import { tr } from '../i18n.js';
import { $, esc, fmtT, fmtKm, clamp, bus, toast, dialog, fitCanvas, zoneColor, ZONES, HRZONES } from '../util.js';
import { profile, sel, live, progress, saveSel, levelOf } from '../state.js';
import { setPower, setGrade, control, trainer, status, demo, click, setDemo, trimK, resLimits, resGuess } from '../ble.js';
import { GEARS, gearPower, integrate, steadySpeed, setSurface, setGears, gearGrade, setUpgrades, env as physEnv, crrOf } from '../physics.js';
import { upgradeEffect as partsEffect } from '../season.js';
import { wearCrr } from '../care.js';
const upgradeEffect = () => { const e = partsEffect(); e.crr *= wearCrr(); return e; }; // Werkstatt-Teile und Verschleiß
import { xInit, xStep, xErg, xHud, xMsg, xFinish } from '../ridex.js';
import { advInit, advTick, advHud, advErg } from '../rideadv.js';
import { partyOn } from '../party.js';
import { Pace } from '../framepace.js';
import { makeReplay, recFrame, replayFrame, replayAfter, playReplay, replayOk } from '../replay.js';
import { getRoute, clearRouteCache } from '../routes.js';
import { getWorkout, at as woAt, drawWorkout, total as woTotal } from '../workouts.js';
import { getPlan } from '../plans.js';
import { profileChart } from '../charts.js';
import { ICON } from '../components.js';
import { saveRide } from '../ridesave.js';
import { db } from '../db.js';
import { putLive, getLive, syncReady, sync as syncState } from '../sync.js';
// Kennung dieses Tabs: pro Konto darf nur ein Tab bzw. Gerät gleichzeitig fahren (Neuladen behält die Kennung)
const TAB = (() => { try { let t = sessionStorage.getItem('vvTab'); if (!t) { t = Math.random().toString(36).slice(2, 10); sessionStorage.setItem('vvTab', t); } return t; } catch (e) { return 'x'; } })();
import { makeField, stepField, gapOf, rotateNames, makePaceGroup } from '../npc.js';
import { rideEggs } from '../eggs.js';
import { daily, dailyTick, bellsSetup, bellsTick, ttSetup, ttTick } from '../modes.js';
import { plusInit, plusStep, plusHud, mods, usePup, steerKey, raceSetup, raceTick, lapReset, trafficSetup, photoMode } from '../rideplus.js';
import { loggedIn, online } from '../online/client.js';
import { mpInit, mpTick, mpOnMsg, mpRideOn, mpHtml, mpEmote, EMOS } from '../multiplayer.js';
import { makeBuddy, buddyStep, buddyDraft } from '../buddy.js';
import { sound, music, animal } from '../sound.js';
import { say, hush } from '../voice.js';
import { ghostsFor, track } from '../ghosts.js';
import { tipFor, cadRange, cadNote } from '../coach.js';
import * as TERR from '../mapterrain.js';
import { saveProfile } from '../state.js';
import { rng, toggleFullscreen, smooth, appFullscreen } from '../util.js';
import { applySaved, arrange, editMode, updateExtras, autoLayout, isCustom } from '../hudlayout.js';
// Beim Start und bei jeder Fenstergröße: ohne eigene Anordnung automatisch optimal anordnen, sonst die gespeicherte
const layout = () => { const w = $('#rw', S?.el); if (!w) return; if (!autoLayout(w, arrange)) { applySaved(w); arrange(w); } };

// Tageszeit und Wetter: fest gewählt oder automatisch (Uhrzeit, Wetter des Tages)
export function resolveEnv() {
  const h = new Date().getHours() + new Date().getMinutes() / 60;
  // Auto beginnt immer hell (Tag, klar oder leicht bewölkt); danach wechselt es im Lauf der Fahrt
  const time = sel.time && sel.time !== 'auto' ? sel.time : 'day';
  const r = rng(Math.floor(Date.now() / 864e5) * 7919)(), weather = sel.weather && sel.weather !== 'auto' ? sel.weather : r < .7 ? 'clear' : 'cloudy';
  return { time, weather };
}
const ENV_L = { dawn: 'Morgendämmerung', morning: 'Morgen', day: 'Tag', afternoon: 'Nachmittag', evening: 'Abend', dusk: 'Abenddämmerung', night: 'Nacht', clear: 'klar', cloudy: 'bewölkt', rain: 'Regen', storm: 'Gewitter', snow: 'Schnee', fog: 'Nebel' };

const VIEWS = { 0: 'Verfolger', 1: 'Weit', 2: 'Seite', 3: 'Vogel', 4: 'Fahrer', 6: 'Rückblick' };
const SPEED = +new URLSearchParams(location.search).get('speed') || 1; // nur zum Testen
const NPC_COUNT = { ultra: 18, high: 14, medium: 10, low: 6 };
let S = null;

export async function render(el) {
  if (S?.parked) return unpark(el);
  el.innerHTML = `<div class="ridewrap" id="rw">
    <canvas id="gl"></canvas><video id="rideVid" class="ridevid" muted playsinline preload="auto" hidden></video>
    <div class="loading" id="load"><div class="spinner"></div><div id="loadTxt">Welt wird aufgebaut …</div></div>
    <div class="hud-top" data-drag="top">
      <div class="hud-row">
        <div class="hbox"><b id="hHr" class="num hr">--</b><span>Puls</span></div>
        <div class="hbox"><b id="hCad" class="num cad">--</b><span>U/min</span></div>
        <div class="hbox main"><small id="hTime" class="num htime" title="Fahrzeit">0:00</small><b id="hPw" class="num">0</b><span><i id="hWkg">0,0</i> W/kg</span><div class="zonebar"><i id="hZone"></i></div></div>
        <div class="hbox"><b id="hSpd" class="num">0,0</b><span>km/h</span></div>
        <div class="hbox"><b id="hDist" class="num">0,0</b><span>km</span></div>
      </div>
      <div class="hud-sub num small" id="hSub"></div>
    </div>
    <div class="hud-left">
      <div class="hud-wo" id="woBox" data-drag="wo" hidden>
        <div class="wo-head"><span class="wo-name" id="woName"></span><span class="wo-segn num" id="woSegN"></span></div>
        <div class="wo-main"><div class="wo-target"><span class="num" id="woTgt">–</span><span class="wo-u">W</span><span class="wo-cad" id="woCad"></span></div><div class="wo-left num" id="woLeft"></div></div>
        <div class="wo-step" id="woStep"></div>
        <div class="bar thin"><i id="woSegBar"></i></div>
        <div class="ontarget" id="onT"><i id="onTi"></i><span id="onTt"></span></div>
        <div class="cadtarget" id="cadT" hidden><span>rpm</span><div class="cadbar"><b id="cadZone"></b><i id="cadMark"></i></div><span class="num" id="cadTxt"></span></div>
        <span id="woNext" hidden></span><div class="tip small" id="woTip" hidden></div>
        <div class="wo-list num" id="woList" aria-label="Intervalle"></div>
        <canvas id="woChart" class="wo-chart"></canvas>
        <div class="wo-foot num"><span id="woTot"></span><span class="row" style="gap:4px;align-items:center"><span title="Intensität">Int. <b id="woOff">100</b>%</span><span class="adapt" id="adapt" title="Adaptive Steuerung"></span><button class="btn xs" id="woM" aria-label="Intensität −2 %">−</button><button class="btn xs" id="woP" aria-label="Intensität +2 %">+</button><button class="btn xs" id="woSkip" title="Nächstes Intervall" aria-label="Nächstes Intervall">⏭</button></span></div>
      </div>
      <div class="riders" id="riders" data-drag="riders"></div>
    </div>
    <div class="hud-right" data-drag="right">
      <div class="hbox clockbox" id="clockBox" hidden><b class="num" id="hClock">--:--</b><span>Uhrzeit</span></div>
      <div class="gradebox"><b class="num" id="hGrade">0,0</b><span>% Steigung</span><div class="gradeicon"><i id="gIcon"></i></div><div class="gradeasc"><b class="num" id="hAsc">0</b><span>Hm</span></div></div>
      <div class="gearbox"><button class="gbtn" id="gUp" aria-label="Hochschalten">+</button><div class="gearval"><b class="num" id="hGear">12</b><span id="hGearSub">Gang</span></div><button class="gbtn" id="gDn" aria-label="Runterschalten">−</button></div>
      <div class="hbox small draftbox" id="draftBox" hidden><b class="num" id="hDraft">0 %</b><span>Windschatten</span></div>
      <div class="hbox small" id="pacerBox" hidden><b class="num" id="hPacer">0 m</b><span id="pacerL">zum Schrittmacher</span></div>
    </div>
    <div class="msgstack" id="msgStack" data-drag="msg">
      <div class="mpch" id="mpCh" hidden></div>
      <div class="climb" id="climbBox" hidden><div class="climb-name" id="clName"></div><div class="climb-row num"><span id="clLeft"></span><span id="clGrade"></span><span id="clTime"></span></div><div class="bar"><i id="clBar"></i></div></div>
      <div class="banner" id="banner" role="status" aria-live="polite"></div>
      <div class="woprev" id="woPrev" hidden aria-live="polite"></div>
      <div class="xpfloat" id="xpFloat"></div>
      <div class="forkbar" id="forkBar" hidden><span class="fk-q">Abzweig in <b class="num"></b> m</span><button class="btn sm" data-fk="0">⬆ Hauptstraße</button><button class="btn sm" data-fk="1"><span class="fk-a">↗</span> Panoramaweg</button></div>
      <div class="chasebar" id="chaseBar" hidden aria-live="polite"><b class="cb-ic"></b><div class="cb-track"><i class="cb-fill"></i></div><span class="cb-m num"></span></div>
      <div class="forkbar portbar" id="portBar" hidden><span class="fk-q">Portal in <b class="num"></b> m</span><button class="btn sm" data-po="0"></button><button class="btn sm" data-po="1"></button></div>
      <button class="safbtn" id="safBtn" hidden aria-label="Tier fotografieren"><i></i><b></b><span></span></button>
      <div class="modebar" id="modeBar" hidden><b class="cb-ic"></b><div class="mb-b"><div class="cb-track"><i class="cb-fill"></i></div><small class="cb-s"></small></div><span class="cb-m num"></span></div>
    </div>
    <div class="wocd" id="woCd" hidden aria-hidden="true"></div>
    <div class="flowglow" id="flowGlow" hidden></div><div class="flowbar" id="flowBar" hidden title="Flow: gleichmäßig treten lädt die Leiste"><span>🌊</span><div><i></i></div></div>
    <div class="xlayer"></div>
    <div class="editbar" id="editBar" hidden></div>
    <div class="hud-bottom">
      <div class="miniwrap" data-drag="mini"><canvas id="mini" class="minimap" title="Karte öffnen (K)"></canvas></div>
      <div class="elevwrap" data-drag="elev"><canvas id="elev"></canvas><div class="elevtxt small" id="elevTxt"></div><div class="elevlap num" id="elevLap" hidden></div></div>
    </div>
    <div class="demopad" id="demoPad" data-drag="demopad" hidden aria-label="Demo-Steuerung">
      <div class="dphead">🧪 Demo</div>
      <div class="dpline"><span>Tritt</span><button class="dpb" data-dp="cad-" aria-label="langsamer treten">−</button><b class="num" id="dpCad">88</b><button class="dpb" data-dp="cad+" aria-label="schneller treten">+</button></div>
      <div class="dpline"><span>Watt</span><button class="dpb" data-dp="w-" aria-label="weniger Watt">−</button><b class="num" id="dpW">180</b><button class="dpb" data-dp="w+" aria-label="mehr Watt">+</button></div>
      <div class="dprow"><button class="dpb brake" data-dp="brake" title="Gedrückt halten: aufhören zu treten und bremsen">🛑</button><button class="dpb" data-dp="sprint" title="8 Sekunden Vollgas">🚀</button><button class="dpb" data-dp="left" aria-label="Spur links"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="dpb" data-dp="right" aria-label="Spur rechts"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
    </div>
    <div class="toolbar">
      <button class="tbtn" id="tPause" title="Pause (Leertaste)">${ICON.pause}<span>Pause</span></button>
      <button class="tbtn" id="tView" title="Kamera (C)">${ICON.view}<span>Kamera</span></button>
      <button class="tbtn" id="tRideOn" title="Ride On an den nächsten Fahrer (R)"><b class="ro">👍</b><span>Ride On</span></button>
      <button class="tbtn" id="tSet" title="Fahransicht und Ton einstellen, ohne die Fahrt zu verlassen"><b class="dots gear">⚙️</b><span>Optionen</span></button>
      <button class="tbtn" id="tMore" title="Weitere Funktionen" aria-expanded="false"><b class="dots">⋯</b><span>Mehr</span></button>
      <button class="tbtn stop" id="tEnd" title="Beenden">${ICON.stop}<span>Beenden</span></button>
    </div>
    <div class="tbpop" id="tbPop" hidden>
      <button class="tbtn" id="tMenu" title="Pausieren und ins Menü">${ICON.home}<span>Menü</span></button>
      <button class="tbtn" id="tShot" title="Foto (P)">${ICON.camera}<span>Foto</span></button>
      <button class="tbtn" id="tChat" title="Chat mit Freunden – auch während der Fahrt"><b class="dots">💬</b><span>Chat</span></button>
      <button class="tbtn" id="tPhoto" title="Fotomodus (O)"><b class="dots">🎞️</b><span>Fotomodus</span></button>
      <button class="tbtn" id="tMode" title="Widerstand">${ICON.workout}<span id="tModeL">Gänge</span></button>
      <button class="tbtn" id="tNpc" title="Mitfahrer (N)">${ICON.ride}<span id="tNpcL">Feld an</span></button>
      <button class="tbtn" id="tMap" title="Karte und Beamen (K)">${ICON.route}<span>Karte</span></button>
      <button class="tbtn" id="tEnv" title="Tageszeit und Wetter (W)">${ICON.sun}<span>Wetter</span></button>
      <button class="tbtn" id="tSnd" title="Ton (M)">${ICON.sound}<span id="tSndL">Ton</span></button>
      <button class="tbtn" id="tLayout" title="Anzeige anordnen">${ICON.layout}<span>Anordnen</span></button>
      <button class="tbtn" id="tFull" title="Vollbild">${ICON.full}<span>Vollbild</span></button>
      <button class="tbtn" id="tCast" title="Fahrt auf dem Fernseher anzeigen (Chromecast, Fernseher mit Browser, AirPlay)"><b class="dots">📡</b><span>Auf Fernseher</span></button>
      <button class="tbtn" id="tWatch" title="Zuschauer-Link: Freunde sehen live zu und feuern an"><b class="dots">📺</b><span id="tWatchL">Zuschauer</span></button>
      <button class="tbtn" id="tVoice" title="Sprachsteuerung: Pause, schwerer, leichter, nächstes Intervall …"><b class="dots">🎙️</b><span id="tVoiceL">Sprache</span></button>
      <button class="tbtn" id="tEmo" title="Geste an deine Mitfahrer (online)"><b class="dots">🙋</b><span>Geste</span></button>
      <button class="tbtn" id="tPace" title="Pace-Partner: Gruppe mit festem Tempo zum Mitfahren"><b class="dots">🐇</b><span id="tPaceL">Pace-Partner</span></button>
      <button class="tbtn" id="tBuddy" title="Trainingsbuddy, der dich pusht"><b class="dots">🤝</b><span id="tBuddyL">Buddy</span></button>
      <button class="tbtn" id="tTour" title="Kurze Einführung in die Anzeigen"><b class="dots">🎓</b><span>Einführung</span></button>
      <button class="tbtn" id="tKeys" title="Tastenkürzel (Taste ?)"><b class="dots">⌨️</b><span>Tastenkürzel</span></button>
      <button class="tbtn" id="tMusic" title="Nächstes Musikstück (Taste T)"><b class="dots">🎵</b><span>Nächstes Stück</span></button>
      <button class="tbtn" id="tDemo" title="Demo-Geräte (simulierte Rolle, Puls und Kadenz)"><b class="dots">🧪</b><span id="tDemoL">Demo an</span></button>
    </div>
    <div class="envpanel" id="envPanel" hidden>
      <div class="small muted">Tageszeit</div>
      <div class="seg sm" id="envTime">${[['auto', 'Auto'], ['dawn', 'Dämmerung früh'], ['morning', 'Morgen'], ['day', 'Tag'], ['afternoon', 'Nachmittag'], ['evening', 'Abend'], ['dusk', 'Dämmerung'], ['night', 'Nacht']].map(([k, l]) => `<button data-v="${k}">${l}</button>`).join('')}</div>
      <div class="small muted">Wetter</div>
      <div class="seg sm" id="envWeather">${[['auto', 'Auto'], ['clear', 'Klar'], ['cloudy', 'Wolken'], ['rain', 'Regen'], ['storm', 'Gewitter'], ['snow', 'Schnee'], ['fog', 'Nebel']].map(([k, l]) => `<button data-v="${k}">${l}</button>`).join('')}</div>
      <div class="small muted" id="envNow"></div>
      <div class="small muted">Grafikstil</div>
      <div class="seg sm" id="envStyle">${[['none', 'Normal'], ['comic', '💥 Comic'], ['pixel', '👾 Retro-Pixel'], ['neon', '🌃 Neon'], ['aqua', '🎨 Aquarell'], ['mini', '🔍 Miniatur'], ['film', '🎞️ Stummfilm']].map(([k, l]) => `<button data-v="${k}">${l}</button>`).join('')}</div>
    </div>
    <div class="bigmap" id="bigMap" hidden>
      <div class="bigmap-card">
        <div class="row between"><b id="bmTitle">Karte</b><button class="btn sm ghost" id="bmClose">Schließen</button></div>
        <div class="bmwrap"><canvas id="bmCanvas"></canvas><div class="bmzoom"><button class="btn sm" id="bmZin" title="Hineinzoomen">+</button><button class="btn sm" id="bmZout" title="Herauszoomen">−</button><button class="btn sm" id="bmMe" title="Auf mich zentrieren">◎</button><button class="btn sm" id="bmAll" title="Ganze Strecke">⤢</button></div></div>
        <canvas id="bmProf" class="bmprof"></canvas>
        <div class="row between"><span class="small muted" id="bmInfo">Tippe auf die Strecke oder ins Höhenprofil, um ein Ziel zu wählen.</span><button class="btn pri" id="bmGo" disabled>Hierhin beamen</button></div>
        <div class="row small" id="bmQuick"></div>
      </div>
    </div>
    <div class="toprt"><button class="castbtn" id="castBtn" title="Auf Fernseher oder anderem Bildschirm anzeigen" aria-label="Auf Fernseher streamen"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M1 18v3h3c0-1.66-1.34-3-3-3zm0-4v2c2.76 0 5 2.24 5 5h2c0-3.87-3.13-7-7-7zm0-4v2c4.97 0 9 4.03 9 9h2c0-6.08-4.93-11-11-11zm20-7H3c-1.1 0-2 .9-2 2v3h2V5h18v14h-7v2h7c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z"/></svg></button><button class="liveled" id="liveLed" hidden title="Live-Verbindung"><i></i><span id="liveLedN"></span></button></div>
    <div class="startcard" id="startCard"><b>Bereit</b><span>Tritt in die Pedale, die Fahrt startet automatisch.</span></div>
  </div>`;
  await start(el);
}

// Läuft mit diesem Konto schon eine Fahrt auf einem anderen Gerät oder in einem anderen Tab?
async function otherRide() {
  if (!syncReady()) return null;
  try { const L = await Promise.race([getLive(), new Promise(r => setTimeout(() => r(null), 4000))]); return L && L.state !== 'ended' && L.tab && L.tab !== TAB && Date.now() - L.ts < 20000 ? L : null; } catch (e) { return null; }
}
async function blocked(el, L) {
  const tok = window.__routeTok;
  el.innerHTML = `<div class="blkwrap"><section class="card form blkcard">
      <div class="blkico">🚴</div><h2>Auf „${esc(L.devName || 'einem anderen Gerät')}“ läuft gerade eine Fahrt</h2>
      <p class="muted">${esc(L.route || '')}${L.route ? ' · ' : ''}${fmtT(L.t || 0)} gefahren. Online kann pro Konto nur eine Fahrt gleichzeitig laufen, damit sich Live-Anzeige, Lobby und Fortschritt nicht in die Quere kommen.</p>
      <div class="blkbtns"><a class="btn pri" href="#/live">📊 Live verfolgen</a><button class="btn" id="blkOff">📴 Hier offline fahren</button><a class="btn ghost" href="#/">Zur Startseite</a></div>
      <p class="small muted">Offline fahren: Die Fahrt läuft nur auf diesem Gerät – ohne Live-Anzeige, Lobby und Online-Status. Gespeichert wird sie wie gewohnt und danach abgeglichen.</p>
      <p class="small muted" id="blkInfo">Sobald die andere Fahrt beendet ist, kannst du hier normal starten.</p></section></div>`;
  el.querySelector('#blkOff').onclick = () => { sessionStorage.setItem('offlineRide', '1'); window.__route?.(); };
  // Nachsehen, ob die andere Fahrt inzwischen beendet ist
  const iv = setInterval(async () => {
    if (tok !== window.__routeTok) return clearInterval(iv);
    if (!(await otherRide())) { clearInterval(iv); const i = el.querySelector('#blkInfo'); if (i) i.innerHTML = '✅ Die andere Fahrt ist beendet. <a class="btn sm pri" href="#/ride" id="blkGo">Jetzt hier fahren</a>'; el.querySelector('#blkGo')?.addEventListener('click', e => { e.preventDefault(); render(el); }); }
  }, 5000);
}
async function start(el) {
  const offline = sessionStorage.getItem('offlineRide') === '1'; sessionStorage.removeItem('offlineRide');
  if (!offline) { const L = await otherRide(); if (L) return blocked(el, L); }
  const route = await getRoute(sel.routeId);
  if (!offline) announce(route); // andere eigene Geräte sofort benachrichtigen, nicht erst nach dem Laden und Losfahren
  const wo = await getWorkout(sel.workoutId);
  const { World } = await import('../world.js');
  const canvas = $('#gl', el);
  // Abzweige mit Wahl: nur freie Fahrten (kein Workout, keine Gruppe); müssen vor dem Bau der Welt feststehen
  const FK = !wo && profile.forks !== false && !sessionStorage.getItem('groupRide') ? await import('../worldfork.js').catch(() => null) : null;
  const forks = FK && route.id !== 'b-portal' ? FK.planForks(route) : []; route.setBranches?.(forks);
  const season = await import('../worldseason.js').then(M => { const s = M.applySeason(route, profile.seasonMode || 'auto'); return s; }).catch(e => (console.warn('Jahreszeit', e), null)); // Blüten, Laub oder Schnee je nach Datum
  let world;
  try { world = new World(canvas, route, profile); if (forks.length) world.forks = FK.buildForks(world, forks); if (location.hostname === 'localhost') { window.__world = world; window.__ride = () => S; } /* nur für lokale Messungen */ }
  catch (e) { console.error('WebGL', e); const lt = $('#loadTxt'); if (lt) lt.textContent = 'WebGL konnte nicht gestartet werden: ' + e.message; return; }
  const winterly = season === 'winter'; dressWorld(world, winterly);
  S = {
    el, route, wo, world, state: 'ready', t: 0, dist: 0, v: 0, crank: 0, gear: clamp(sel.gear ?? 13, 0, setGears().length - 1), mode: sel.mode, ergW: sel.ergW, wOff: 0, wT: 0,
    samples: [], shots: [], kj: 0, asc: 0, lastE: null, lap: 0, startWall: null, idle: 0, curP: 0, lastSend: 0, p3: [],
    climbs: route.climbs.map(c => ({ ...c, state: 'pending' })), climbLog: [], sprints: route.sprints.map(c => ({ ...c, state: 'pending' })), sprintLog: [],
    lastShotT: 0, lastSeg: -1, woDone: false, finished: false, overtakes: 0, gates: 0, draft: 0, wheel: null, rideOnsGot: 0, rideOnsGiven: 0, lapT0: 0, nextRideOn: 60 + Math.random() * 120,
    pacer: sel.pacer === 'buddy' ? makeBuddy(profile) : sel.pacer ? { d: 0, v: 0, crank: 0, w: sel.pacer * profile.kg } : null, lastHud: 0, alive: true, offs: [],
    adapt: { on: sel.adaptive !== false, lowCad: 0, okCad: 0, cap: false, hrHigh: 0, lastAdj: -999, note: '', noteT: 0, weak: 0 },
    np: { buf: [], bs: 0, s4: 0, n: 0 }, field: [], npcOn: sel.npcs !== false, odo: 0, beamed: false, lastBeep: -1, nextDrink: (profile.drinkEvery || 15) * 60,
  };
  setSurface(route); // Belag und Schwerkraft der Strecke
  // Wind (Einstellung, nicht bei Workouts ohne Spiel-Extras, nicht im Weltall): Richtung und Stärke je Fahrt, mit Böen
  S.windOn = profile.windPhys === true && !S.gameOff && !route.theme?.gravity && !S.group;
  if (S.windOn) { S.windDir = Math.random() * Math.PI * 2; S.windSpd = 2 + Math.random() * 4; }
  // Bei Workouts standardmäßig ohne Spiel-Extras, die Tempo und Strecke verfälschen (Power-ups, Werkstatt-Teile)
  S.gameOff = !!wo && !profile.gameInWorkouts;
  setUpgrades(profile.upgradesOn !== false && !S.gameOff ? upgradeEffect() : null); // Werkstatt-Teile (bei echten Mitfahrern wieder neutral, siehe unten)
  // Gruppenfahrt: alle übernehmen die Einstellungen des Gastgebers (nur für diese Fahrt, eigene Einstellungen bleiben)
  S.group = (() => { try { return JSON.parse(sessionStorage.getItem('groupRide') || 'null'); } catch (e) { return null; } })(); sessionStorage.removeItem('groupRide');
  if (S.group) { const G = S.group.settings || {}; S.npcOn = G.npcs !== false; }
  S.env = S.group ? groupEnv(S.group) : resolveEnv(); world.setEnv(S.env);
  dressFun(world);
  // Geist: beste bisherige Fahrt auf dieser Strecke (nicht gebeamt)
  if (sel.ghost !== false) {
    const cand = (await db.all('rides')).filter(r => r.routeId === route.id && !r.beamed && r.samples?.length > 120);
    const best = progress.routeBest[route.id] && cand.find(r => r.id === progress.routeBest[route.id].rideId) || cand.sort((a, b) => b.sum.avgV - a.sum.avgV)[0];
    if (best) { S.ghost = { d: Float32Array.from(best.samples, s => s.d), date: best.date }; world.setGhost(true); }
  }
  // Freunde-Geister dieser Strecke (bis zu 5)
  { const fg = (await ghostsFor(route.id)).slice(0, 5); if (fg.length) { S.fg = fg.map((g, i) => ({ g, tr: track(g), name: g.name, lat: [.9, 2.1, 3, 1.4, 2.6][i], d: 0, v: 0, crank: 0, gap: 0, lead: null })); world.setFriendGhosts(S.fg.map(f => ({ ...f.g.look, name: '👻 ' + f.name }))); } }
  world.setPacer(!!S.pacer, S.pacer?.buddy ? BUDDY_LOOK : null, S.pacer?.name);
  world.view = VIEWS[profile.camView] ? +profile.camView : 0; world.showNames = profile.npcNames !== false;
  if (profile.fsOnRide && !document.fullscreenElement && !appFullscreen() && !(await import('../mobilefix.js')).fsHandled()) toggleFullscreen(); // installierte App: Vollbild schon beim Start, kein zweiter Browser-Hinweis
  if (SPEED !== 1) { window.__tw = S; window.__twHud = () => hud(); window.__twMp = () => { mpInit(S); S.live.onMp = m => mpOnMsg(S, MPH, m); }; window.__twSync = () => syncRemote(); } // Testhilfe
  const plan = wo?.planId ? getPlan(wo.planId) : null;
  if (wo?.planId && progress.planAdapt) { S.wOff = progress.planAdapt; S.planAdaptMsg = true; }
  S.planLabel = plan ? `${plan.name} · Woche ${wo.week} · Einheit ${wo.n}` : null;
  if (S.wo && !S.group && !sessionStorage.getItem('quickStart') && profile.askForm !== false) await dayForm(S);
  if (route.video) videoSetup(S, el);
  { let st = null; try { st = JSON.parse(sessionStorage.getItem('tourStage') || 'null'); } catch (e) { } sessionStorage.removeItem('tourStage');
    if (st && st.id === route.id) { S.tour = st; $('#startCard', el).innerHTML = `<b>🏆 Tour de IndooRado · Etappe ${st.n}</b><span>${esc(st.name)}${st.loop ? ' – eine volle Runde' : ' bis ins Ziel'}. Die Zeit läuft ab dem ersten Tritt.</span>`; } }
  if (loggedIn() && route.builtin && route.climbs.length) import('../stagetour.js').then(async T => { S.kom = await T.komTop(route.id); });
  if (loggedIn()) import('../tv.js').then(m => m.listenRemote()); // Handy als Fernbedienung
  // Echte Straßenbilder (Mapillary) bei GPX-Strecken: nur mit Konto, Schlüssel und Einwilligung
  import('../streetimg.js').then(async M => {
    if (!(await M.possible(route)) || !(await M.askConsent()) || !S?.alive) return;
    const box = document.createElement('div'); box.className = 'streetimg'; box.hidden = true; box.innerHTML = M.boxHtml(); document.body.appendChild(box);
    S.si = new M.StreetImages(route, box); M.mount(box, S.si); const iv = setInterval(() => { if (!S?.alive || !S.si) return clearInterval(iv); S.si.update(S.dist); }, 1000);
  }).catch(() => { });
  // Kinderfahrt: Ziel 10 Minuten, dann Lob und Bonus (weiterfahren geht)
  { const km = +sessionStorage.getItem('kidRide') || 0; sessionStorage.removeItem('kidRide'); if (km) { S.kidMin = km; $('#startCard', el).innerHTML = `<b>🧒 ${km} Minuten Abenteuer</b><span>Tritt los! Sammle Glocken und überhol die anderen.</span>`; const iv = setInterval(() => { if (!S?.alive) return clearInterval(iv); if (S.t >= km * 60) { clearInterval(iv); S.bonusXp = (S.bonusXp || 0) + 50; flash(`🎉 Super, ${km} Minuten geschafft! +50 XP`, 4000); sound.fanfare?.(); } }, 1000); } }

  { const lt = $('#loadTxt'); if (!lt || !el.isConnected) return; lt.textContent = 'Gelände wird erzeugt …'; } // Seite inzwischen verlassen: Aufbau abbrechen
  await new Promise(r => setTimeout(r, 30));
  if (!el.isConnected || !$('.hbox.main', el) || S?.world !== world) return; // inzwischen woanders hin oder neue Fahrt gestartet: diesen Aufbau abbrechen
  world.resize(); world.preload(0);
  if (S.npcOn) spawnField();
  await plusInit(S); trafficSetup(S, flash); bellsSetup(S);
  if (!S.videoOn) { await world.warm(); if (!el.isConnected || S?.world !== world) return; }
  if (sessionStorage.getItem('dailyNext')) { sessionStorage.removeItem('dailyNext'); S.daily = daily(); $('#startCard', el).innerHTML = `<b>🗓️ Tagesherausforderung</b><span>${esc(S.daily.text)}. Tritt los, die Uhr startet mit dem ersten Tritt.</span>`; }
  { let ev = null; try { ev = JSON.parse(sessionStorage.getItem('eventRide') || 'null'); } catch (e) { } sessionStorage.removeItem('eventRide'); if (ev) $('#startCard', el).innerHTML = `<b>📅 Event: ${esc(ev.title)}</b><span>Alle Teilnehmer fahren auf dieser Strecke und sehen sich gegenseitig. Tritt los, wenn es losgeht!</span>`; }
  if (sessionStorage.getItem('quickStart')) { sessionStorage.removeItem('quickStart'); S.quick = true; const q0 = performance.now(), qi = setInterval(() => { if (!S?.alive || S.state !== 'ready') return clearInterval(qi); if (S.shown && performance.now() - q0 > 800) { clearInterval(qi); begin(); } }, 100); }
  if (sessionStorage.getItem('ttNext')) { sessionStorage.removeItem('ttNext'); ttSetup(S); $('#startCard', el).innerHTML = `<b>⏱️ Zeitfahren: ${fmtKm(S.tt.dist)} km</b><span>Allein gegen die Uhr, ohne Windschatten.${S.tt.best ? ' Bestzeit ' + fmtT(S.tt.best.time) + '.' : ''} Tritt los!</span>`; }
  // Rennen gegen Bots (von der Startseite oder Streckenseite gewählt)
  if (sessionStorage.getItem('raceNext')) {
    sessionStorage.removeItem('raceNext');
    if (!S.npcOn || !S.field.length) { S.npcOn = true; spawnField(); }
    raceSetup(S);
    $('#startCard', el).innerHTML = `<b>🏁 Rennen: ${fmtKm(S.race.dist)} km gegen ${S.field.length} Fahrer</b><span>Alle stehen an der Startlinie. Tritt in die Pedale, dann geht es los.</span>`;
  }
  // Online: echte Fahrer auf derselben Strecke
  const grp = S.group;
  try { S.joinRider = JSON.parse(sessionStorage.getItem('joinRider') || 'null'); } catch (e) { } sessionStorage.removeItem('joinRider');
  // Unterbrochene Fahrt fortsetzen (Absturz, Akku, Tab zu): Stand übernehmen, pausiert an der alten Stelle
  if (sessionStorage.getItem('resumeRide')) {
    sessionStorage.removeItem('resumeRide');
    const SN = await import('../ridesnap.js'), o = await SN.getSnap();
    if (o && o.routeId === route.id && !S.race && !S.group && !S.tt) {
      SN.applySnap(S, o); S.state = 'paused'; S.resumeOnPedal = true;
      $('#startCard', el).innerHTML = `<b>🔁 Fahrt wird fortgesetzt</b><span>${fmtKm(S.odo)} km · ${fmtT(S.t)} – tritt in die Pedale, dann geht es an derselben Stelle weiter.</span>`;
    }
  }
  if (S.joinRider) $('#startCard', el).innerHTML = `<b>🌐 Mitfahren bei ${esc(S.joinRider.name)}</b><span>Sobald die Verbindung steht, springst du direkt hinter ${esc(S.joinRider.name)}.</span><small class="livest" id="liveSt">Live: wird verbunden …</small>`;
  if (grp) { $('#startCard', el).innerHTML = `<b>👥 ${esc(grp.title)}</b><span>Gruppenfahrt: alle starten jetzt mit denselben Einstellungen${grp.isHost ? ' (du bist Gastgeber und bestimmst das Wetter)' : ''}.${S.wo ? ` Gemeinsames Training: <b>${esc(S.wo.name)}</b>, Ziele nach deiner FTP.` : ''} Tritt in die Pedale!</span>`; }
  await xInit(S, XH); placeVillage(world); advInit(S, { flash, xpPop, say, cine, swap: swapWorld }); // Boss-Kampf, Ausscheidungsrennen, Teamzeitfahren (ridex.js)
  // Nach einem Neuladen läuft die Anmeldung evtl. noch: kurz darauf warten, dann live beitreten
  const onlineReady = online.ready ? Promise.resolve() : new Promise(r => { const off = bus.on('online', () => { off(); r(); }); setTimeout(() => { off(); r(); }, 20000); });
  if (offline) { S.offline = true; setTimeout(() => S?.alive && flash('📴 Offline-Fahrt: ohne Live-Anzeige und Lobby', 3000), 1500); } // Offline-Fahrt: keine Lobby, kein Live-Kanal, keine Live-Anzeige
  onlineReady.then(() => S?.alive && !S.offline && loggedIn() ? import('../online/presence.js') : Promise.reject(0)).then(m => { window.__presence = m; }).then(() => import('../online/live.js')).then(({ joinRoute }) => {
    if (!S?.alive) return;
    const PRm = window.__presence; PRm?.setStatus({ where: 'ride', route: route.id, routeName: route.name });
    import('../online/sharedroute.js').then(m => m.kitOf(route.id)).then(kit => S?.alive && PRm?.setStatus({ kit })).catch(() => { }); // eigene Baukasten-Strecke zum Mitfahren teilen
    // Position immer senden (auch in Pause oder vor dem ersten Tritt), sonst verschwindet man für die anderen
    S.live = joinRoute(route.id, () => { const go = S.state === 'riding'; return { d: Math.round(S.dist * 10) / 10, v: S.state === 'paused' ? 0 : +S.v.toFixed(2), p: go ? Math.round(S.p3.at(-1) || 0) : 0, wkg: go ? +((S.p3.at(-1) || 0) / profile.kg).toFixed(1) : 0, cad: go && live.fresh && live.power >= 10 ? Math.round(live.cadence ?? 85) : 0, pause: S.state === 'paused' || (!go && S.v < .3), odo: Math.round(S.odo), lat: +(S.lat ?? 1.5).toFixed(2), gid: S.group?.id, env: { time: S.env.time, weather: S.env.weather }, look: PRm ? PRm.onlineLook() : { jersey: profile.jersey, bikeColor: profile.bikeColor, helmet: profile.helmet, skin: profile.skin, av: profile.av } }; });
    S.live.onChange = syncRemote; mpInit(S); S.emoFly = e => emoFly(e);
    S.live.onMp = m => m.t === 'elim' ? xMsg(S, m) : mpOnMsg(S, MPH, m);
    S.live.onStatus = st => { if (st === 'standby') { if (!S.liveSbShown) { S.liveSbShown = true; flash('🌐 Online pausiert (Standby) – Tippen auf den grauen Punkt oben rechts verbindet neu', 4500); } return; } if (st === 'on') { S.liveSbShown = false; flash('🌐 Live verbunden', 1500); } else if (st === 'error' && !S.liveErrShown) { S.liveErrShown = true; flash('🌐 Live-Verbindung unterbrochen, neuer Versuch …', 2500); } };
    if (S.live.status === 'private' && S.joinRider) flash('🌐 Du bist auf „unsichtbar“ gestellt (Konto › Für andere sichtbar). Mitfahren geht nur sichtbar.', 5000);
    // Mitfahren: Wetter und Tageszeit vom gewählten Fahrer, Gruppenfahrt: vom Gastgeber
    S.envLead = S.group && !S.group.isHost ? S.group.hostSid : S.joinRider?.sid || null; S.envLeadName = S.joinRider?.name || 'Gastgeber';
    if (S.joinRider) S.joinGiveUp = performance.now() + 25e3;
    // Gruppenfahrt: Wetter und Tageszeit kommen vom Gastgeber
    S.live.onEnv = (gid, env, from) => { if (!S?.group || S.group.isHost || gid !== S.group.id || from !== S.group.hostSid) return; if (env.time === S.env.time && env.weather === S.env.weather) return; S.env = env; S.world.setEnv(env, 35); updEnvPanel(); flash('👥 Gastgeber: ' + ENV_L[env.time] + ', ' + ENV_L[env.weather], 2500); };
    if (S.group?.isHost) setTimeout(() => S?.live?.sendEnv(S.group.id, S.env), 3000);
  }).catch(e => { if (e) console.warn('Live:', e); });
  reveal(true); // Ladeanzeige bleibt, bis die Strecke wirklich zu sehen ist
  if (wo) { $('#woBox').hidden = false; $('#woName').textContent = S.planLabel ? S.planLabel + ' · ' + wo.name : wo.name; }
  if (S.pacer) { $('#pacerBox').hidden = false; if (S.pacer.buddy) { $('#pacerL').textContent = 'zu ' + S.pacer.name; setTimeout(() => S?.alive && flash(`🤝 ${S.pacer?.name} fährt mit dir: immer ein bisschen stärker als du. Bleib dran oder hau ab!`, 4000), 1500); } }
  updMode(); updGear(); updNpcBtn(); updSnd(); updEnvPanel();
  bindUi();
  { let rt = 0, first = true; const rs = () => { S?.world?.resize(); requestAnimationFrame(layout); }; S.ro = new ResizeObserver(() => { if (first) { first = false; return rs(); } clearTimeout(rt); rt = setTimeout(rs, 120); }); S.ro.observe(canvas); } // Bildschirmtastatur (Chat) ändert die Größe in vielen Schritten: nur einmal neu anlegen
  S.loadT = setInterval(loadCheck, 700);
  requestAnimationFrame(layout);
  S.timer = setInterval(tick, 100); if (!S.videoOn) S.rep = makeReplay();
  sound.unlock(); music.start();
  S.lastFrame = performance.now();
  const frame = now => {
    if (!S?.alive || S.parked) return;
    if (!S.pace.skip(now, S.v > .3 || S.state === 'riding')) safeFrame(now);
    S.raf = requestAnimationFrame(frame);
  };
  S.pace = new Pace(profile.fpsCap || 'auto');
  S.frameFn = now => {
    if (S.world) S.world.targetMs = S.pace.target;
    const dt = Math.min(.1, (now - S.lastFrame) / 1000) * (S.world?.slowmo || 1); S.lastFrame = now;
    if (!S.world) return;
    // Die Physik rechnet mit 10 Hz. Für ruckelfreie Bilder pro Frame weiterrechnen und sanft nachführen.
    const R = S.route, moving = S.state === 'riding';
    const smoothD = (o, key, d, v, mv = moving) => {
      if (o[key] == null) { o[key] = d; return d; }
      let x = o[key] + (mv ? v * dt * SPEED : 0); const gap = gapOf(R, d, x);
      if (Math.abs(gap) > 40) x = d; else x += gap * Math.min(1, dt * 3);
      if (R.loop) x = ((x % R.total) + R.total) % R.total; else x = clamp(x, 0, R.total);
      return (o[key] = x);
    };
    const dist = smoothD(S, 'rdist', S.dist, S.v);
    S.rcrank = (S.rcrank || 0) + (S.v > .3 || moving ? (live.cadence || 0) * (profile.motiv !== false ? 1.06 : 1) / 60 * Math.PI * 2 * dt : 0); // Avatar tritt einen Hauch flotter
    let npcs = null;
    if (S.npcOn) npcs = S.field.map(n => { const d = smoothD(n, 'rd', n.d, n.v, npcRun()); n.rc = (n.rc || 0) + (npcRun() ? n.cadence / 60 * Math.PI * 2 * dt : 0); n.rl = n.rl == null ? n.lat : n.rl + (n.lat - n.rl) * Math.min(1, dt * 5); n.rv = n.rv == null ? n.v : n.rv + (n.v - n.rv) * Math.min(1, dt * 4); return { d, lat: n.rl, v: n.rv, crank: n.rc }; });
    const pd = S.pacer ? smoothD(S.pacer, 'rd', S.pacer.d, S.pacer.v) : null;
    const ghostDist = S.ghost && S.ghostPos != null ? smoothD(S, 'rghost', S.ghostPos, S.v) : null;
    const fghosts = S.fg?.map(f => ({ d: f.d, lat: f.lat, crank: f.crank, v: f.v, show: !S.world.photo })) || null;
    { const pw = S.p3.length ? S.p3.at(-1) : 0, k = moving && profile.ftp ? clamp((pw / profile.ftp - 1.35) / .55, 0, 1) * clamp((S.v - 6) / 4, 0, 1) : 0; S.sprintK = (S.sprintK || 0) + (k - (S.sprintK || 0)) * Math.min(1, dt * (k > S.sprintK ? 2 : 1.2)); }
    const rf = S.rep && replayFrame(S.rep, S.world, dt);
    if (S.videoOn) S.vsync.update(dist, S.v * SPEED, moving); // Videofahrt: 3D-Welt ruht, das Video folgt dem Tempo
    else if (rf) { S.world.update({ ftp: profile.ftp, bpm: 0, free: false, fghosts: null, ghostDist: null, replay: true, ...rf }, dt * S.rep.on.speed); replayAfter(S.rep); }
    else { const wst = { loading: !S.shown, sprint: S.sprintK, odo: S.odo, power: S.p3.length ? S.p3.at(-1) : 0, ftp: profile.ftp, bpm: music.playing ? music.bpm : 0, free: !S.wo && !S.group, fghosts, dist, lat: S.lat ?? 1.5, ghostDist, v: S.v, crank: S.rcrank, pacerDist: pd, pacerV: S.pacer?.v, pacerCrank: S.pacer?.crank, npcs }; if (S.rep && moving) recFrame(S.rep, wst, dt); S.world.update(wst, dt); }
    if (now - S.lastHud > 200) { S.lastHud = now; hud(); }
    S.drawn = (S.drawn || 0) + 1;
  };
  S.raf = requestAnimationFrame(frame);
  lockScreen();
}
// Alles, was außerhalb von world.js an die Welt gehängt wird (beim Start und nach jedem Portal)
function dressWorld(world, winterly) {
  // Begleittier, sichtbare Anstrengung und Reifenspuren (alles rein optisch, einzeln abschaltbar)
  if (profile.effort !== false && world.qKey !== 'low') import('../worldeffort.js').then(m => { if (world.scene.children.length) world.effort = m.makeEffort(world, winterly); }).catch(e => console.warn('Anstrengung', e));
  if (profile.tracks !== false) import('../worldtracks.js').then(m => { if (world.scene.children.length) { world.film = m.roadFilm(world, winterly); world.tracks = m.makeTracks(world, winterly); } }).catch(e => console.warn('Spuren', e));
  if (profile.pet?.kind && profile.pet.show !== false) import('../worldpet.js').then(m => { if (world.scene.children.length && m.PETS[profile.pet.kind]) world.pet = m.makePet(world, profile.pet.kind, progress.petKm?.[profile.pet.kind] || 0); }).catch(e => console.warn('Begleittier', e));
  world.onEgg = msg => { flash(msg, 5000); sound.fanfare?.(); };
  // Feste Höhepunkte und Aussichtsmomente je Strecke (worldsets.js)
  if (profile.setPieces !== false) import('../worldsets.js').then(m => { if (world.scene.children.length && !world.sets) world.sets = m.buildSets(world); }).catch(e => console.warn('Set-Pieces', e));
  // Fan-Kreide an den Anstiegen: dein Name und die deiner Freunde (aus den Freunde-Geistern)
  import('../ghosts.js').then(async G => { const names = [...new Set((await G.listGhosts()).map(g => g.name).filter(Boolean))]; if (S?.world === world) world.vibe?.addChalk(names); }).catch(() => world.vibe?.addChalk([]));
  world.onSet = (kind, txt) => {
    if (kind === 'horn') return sound.horn?.('truck'); if (kind === 'liftoff') return sound.thunder?.(.9);
    if (kind === 'spin') { flash(txt, 4200); return sound.whoosh?.(); }
    if (kind === 'cheer') return animal('crowd', .45 + txt * 1.1); if (kind === 'flock') return animal('flock', txt); if (kind === 'splash') return sound.splash?.(txt);
    if (kind === 'honk') return animal('goose', .8); if (kind === 'geese') { flash(txt, 2600); return animal('goose', 1); } if (kind === 'ring') { flash(txt, 1600); return sound.pass?.(); }
    if (txt) flash(txt, 2600); if (kind === 'summit') sound.gate?.(); else if (kind === 'avalanche' || kind === 'volcano') sound.thunder?.(); else sound.whoosh?.();
  }; // Easter Eggs am Himmel (Ultra)
}
function dressFun(world, foreign = false) {
  // Fun-Modus (nur freie Fahrten, nicht in Gruppen) und Fotospots fürs Album (worldfun.js)
  if (profile.funMode !== false && !S.wo && !S.group || profile.photoSpots !== false) import('../worldfun.js').then(m => {
    if (S?.world !== world) return;
    if (profile.funMode !== false && !S.wo && !S.group && !world.route.theme?.indoor) world.fun = m.buildFun(world);
    if (profile.photoSpots !== false && !foreign) world.photos = m.buildPhotos(world, (i, n) => setTimeout(() => photoShot(world, i, n), 350));
  }).catch(e => console.warn('Fun-Modus', e));
  world.onThunder = (near, delay) => setTimeout(() => { if (S?.alive) sound.thunder(near); }, delay * 1000); // Donner nach dem Blitz, je ferner desto später
}
// Freie Kamera: auf der 3D-Ansicht ziehen dreht um den Fahrer, Mausrad bzw. zwei Finger zoomen. Nach einigen Sekunden ohne
// Eingabe gleitet die Kamera zurück (siehe world.freeLook). Im Fotomodus übernimmt dessen eigene Steuerung.
function bindGl(gl) {
  const pts = new Map(); let pinch0 = 0, moved = 0;
    gl.addEventListener('pointerdown', e => { if (S.world?.photo || e.button > 0) return; pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    gl.addEventListener('pointermove', e => { if (S.world?.photo || !pts.has(e.pointerId)) return; const [px, py] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0 && d) { S.world.freeLook(0, 0, pinch0 / d); pinch0 = d; } return; }
      const dx = e.clientX - px, dy = e.clientY - py; moved += Math.abs(dx) + Math.abs(dy); if (moved < 6) return; // kurzes Antippen dreht nichts
      try { gl.setPointerCapture(e.pointerId); } catch (er) { } S.world.freeLook(-dx * .008, dy * .006, 1); });
    for (const ev of ['pointerup', 'pointercancel']) gl.addEventListener(ev, e => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; });
    gl.addEventListener('wheel', e => { if (S.world?.photo) return; e.preventDefault(); S.world.freeLook(0, 0, e.deltaY > 0 ? 1.1 : .9); }, { passive: false });
}
// Ein Fehler in einem einzelnen Bild (etwa ein Tier am Straßenrand) darf die Anzeige nicht einfrieren: melden und weiterzeichnen
let frameErr = ''; function safeFrame(now) { try { S.frameFn(now); } catch (e) { if (frameErr !== e.message) { frameErr = e.message; console.error('Bild', e); } } }
// Portal: dieselbe Strecke in einer anderen Landschaft weiterfahren (key) oder zurück in die eigene (null). Nur die 3D-Welt wird
// getauscht; Strecke, Höhenprofil, Physik, Aufzeichnung und Wertung laufen unverändert weiter.
async function swapWorld(key, pre) { // pre: schon vorbereitete Strecke (Promise) aus rideadv.js
  const Sx = S, el = S.el, old = S.world, rw = $('#rw', el); if (!old || S.swapping) return false; S.swapping = true;
  const w = document.createElement('div'); w.className = 'warp'; w.innerHTML = '<i></i><i></i><i></i><b></b>'; rw.appendChild(w); const wait = ms => new Promise(r => setTimeout(r, ms));
  try {
    const [{ World }, P, WS] = await Promise.all([import('../world.js'), import('../worldportal.js'), import('../worldseason.js')]); await wait(420);
    let R = S.route, season = null, forks = [], FK = null; if (S !== Sx) return false;
    if (key) R = (await pre) || await P.routeAs(S.route.id, key); else if (!S.wo && profile.forks !== false && !S.group) FK = await import('../worldfork.js').catch(() => null);
    if (S !== Sx || !R) return false; season = WS.applySeason(R, key === 'winter' ? 'off' : profile.seasonMode || 'auto');
    const view = old.view, pr = old.renderer.getPixelRatio();
    if (S.chase) { S.chase = null; $('#chaseBar', el).hidden = true; } if (S.rep?.on) S.rep.on.end(true);
    S.onFork = false; S.forkCur = null; $('#forkBar', el).hidden = true;
    if (FK && R.id !== 'b-portal') { forks = FK.planForks(R); R.setBranches?.(forks); }
    let world; old.hold = true; // Bild steht hinter dem Wirbel; die neue Welt nutzt denselben Grafikkontext
    try { world = new World(old.canvas, R, profile, { renderer: old.renderer }); if (forks.length) world.forks = FK.buildForks(world, forks); }
    catch (e) { old.hold = false; try { old.resize(); } catch (x) { } flash('Die neue Welt konnte nicht geladen werden. Du fährst hier weiter.', 4000); throw e; } // Grafikspeicher voll o. Ä.: alte Welt läuft weiter
    if (location.hostname === 'localhost') window.__world = world;
    world.hold = true; world.ar = old.ar; world.loadOn = old.loadOn; world.renderer.setPixelRatio(pr); if (world.post && old.post && !old.post.lite) { world.post.mb = old.post.mb; world.post.aoK = old.post.aoK; world.post.ssr = old.post.ssr; } old.canvas.style.filter = ''; S.world = world; S.foreign = key || null;
    dressWorld(world, season === 'winter' || key === 'winter'); dressFun(world, !!key); placeVillage(world);
    world.setEnv(R.theme.moon || R.theme.underwater ? { time: S.env.time, weather: 'clear' } : S.env);
    if (S.ghost) world.setGhost(true); if (S.fg?.length) world.setFriendGhosts(S.fg.map(f => ({ ...f.g.look, name: '👻 ' + f.name })));
    world.setPacer(!!S.pacer, S.pacer?.buddy ? BUDDY_LOOK : null, S.pacer?.name); world.view = view; world.showNames = profile.npcNames !== false; world.fx = profile.fx !== false;
    if (S.npcOn) world.setRiders(S.field.map(n => n.look)); if (S.bells) world.setBells?.(S.bells); if (S.pups) world.setPickups?.(S.pups.map(p => ({ d: p.d, icon: partyOn(S) ? '🎁' : '⚡' }))), S.pups.forEach((p, i) => { if (p.got && world.pickups?.[i]) world.pickups[i].visible = false; });
    trafficSetup(S, flash); if (key) S.trafficOn = false; S.gateFor = null;
    world.resize(); world.preload(S.dist); await world.warm(5000); try { old.dispose(true); } catch (e) { console.warn('Portal', e); } if (S !== Sx) return false; // Fahrt inzwischen beendet: leave() hat die neue Welt schon freigegeben
    S.lastFrame = performance.now(); await wait(120); return true;
  } catch (e) { console.warn('Portal', e); return false; }
  finally { if (S === Sx) S.swapping = false; w.classList.add('out'); setTimeout(() => w.remove(), 750); }
}
async function placeVillage(world) { try { if (profile.village === false || S.videoOn) return; const M = await import('../worldvillage.js'); if (S?.world === world) await M.addVillage(world, S); } catch (e) { console.warn('Dorf', e); } }
// Echte Mitfahrer in das Feld einsortieren (die Welt baut ihre Figuren dann neu)
function syncRemote() {
  if (!S?.alive || !S.live) return;
  const R = S.route, peers = S.live.peers, keep = S.field.filter(n => !n.remote || peers.has(n.id));
  let k = 0;
  for (const [id, p] of peers) if (!keep.some(n => n.id === id)) keep.push({ remote: true, id, i: 100 + k++, name: p.name, wkg: p.wkg || 0, d: p.d || 0, v: p.v || 0, lat: 2.3, latT: 2.3, crank: 0, cadence: p.cad ?? 0, gap: gapOf(R, p.d || 0, S.dist), look: { ...(p.look || {}), jersey: p.look?.jersey || '#ffffff', name: '🌐 ' + p.name, remote: true } });
  S.field = keep; if (peers.size && !S.npcOn) { S.npcOn = true; updNpcBtn(); }
  // "Mitfahren" aus "Wer ist online": einmalig direkt hinter den gewählten Fahrer beamen
  if (S.joinRider && peers.has(S.joinRider.sid)) { const p = peers.get(S.joinRider.sid), name = S.joinRider.name; S.joinRider = null; S.joinGiveUp = 0; const d = R.loop ? ((p.d - 10) % R.total + R.total) % R.total : clamp(p.d - 10, 0, R.total - 20); setTimeout(() => { beam(d).then(() => { flash('🌐 Du fährst jetzt direkt hinter ' + name + '. Tritt in die Pedale!', 3000); $('#startCard', S.el).hidden = true; }); }, 300); }
  S.world.setRiders(S.field.map(n => n.look));
  // Benachrichtigung: wer neu dazukommt oder die Strecke verlässt
  const was = S.peerNames || new Map(), now = new Map([...peers].map(([id, p]) => [id, p.name]));
  const pos = p => { const g = gapOf(R, p.d || 0, S.dist), a = Math.abs(g); return a < 30 ? 'direkt bei dir' : (a < 1000 ? Math.round(a) + ' m' : (a / 1000).toFixed(1).replace('.', ',') + ' km') + (g > 0 ? ' vor dir' : ' hinter dir'); };
  // Kurz weg und wieder da (Verbindung, gedrosselter Hintergrund-Tab): leise melden statt erneut „beigetreten“ mit Ton
  const gone = S.peerGone ||= new Map();
  setUpgrades(peers.size || profile.upgradesOn === false || S.gameOff ? null : upgradeEffect()); // mit echten Mitfahrern: gleiche Bedingungen für alle
  for (const [id, p] of peers) if (!was.has(id)) { if (performance.now() - (gone.get(id) || -1e9) < 120e3) flash(`🌐 ${p.name} ist wieder da`, 1500); else { flash(`🌐 ${p.name} ist deiner Fahrt beigetreten · ${pos(p)}`, 3500); sound.pass(); say(p.name + ' fährt jetzt mit', 'mp'); } }
  for (const [id, name] of was) if (!now.has(id)) { gone.set(id, performance.now()); flash(`👋 ${name} hat die Strecke verlassen`, 2500); }
  S.peerNames = now;
}
function spawnField() {
  const q = S.world.qKey;
  const cnt = profile.npcCount == null || profile.npcCount === 'auto' ? NPC_COUNT[q] || 10 : clamp(+profile.npcCount, 1, 24);
  S.field = makeField(S.route, profile, cnt);
  for (const n of S.field) n.gap = gapOf(S.route, n.d, S.dist);
  S.world.setRiders(S.field.map(n => n.look));
}

function bindUi() {
  // Grau (Standby nach mehreren Fehlversuchen) oder gestört: Tippen startet neue Verbindungsversuche, sonst Status anzeigen
  $('#liveLed', S.el).onclick = async e => { const st = S.live?.status; if (st === 'standby' || st === 'error') { flash('🌐 Verbinde neu …', 2000); (await import('../online/presence.js')).resume(); } else flash('🌐 ' + e.currentTarget.title, 3500); };
  const el = S.el;
  $('#gUp', el).onclick = () => shift(1); $('#gDn', el).onclick = () => shift(-1);
  $('#tPause', el).onclick = togglePause;
  $('#tView', el).onclick = () => flash('Kamera: ' + VIEWS[S.world.cycleView()]);
  $('#tShot', el).onclick = () => shot('Foto');
  $('#castBtn', el).onclick = () => $('#tCast', el).click();
  $('#tCast', el).onclick = async () => { const M = await import('../watch.js'); await M.castToTv(online?.profile?.display_name || profile.name); $('#tWatchL', el).textContent = M.W.token ? 'Zuschauer an' : 'Zuschauer'; };
  $('#tWatch', el).onclick = async () => { const M = await import('../watch.js'); await M.startWatch(online?.profile?.display_name || profile.name); $('#tWatchL', el).textContent = M.W.token ? 'Zuschauer an' : 'Zuschauer'; };
  $('#tMode', el).onclick = cycleMode;
  $('#tNpc', el).onclick = toggleNpcs;
  $('#tPace', el).onclick = choosePace;
  S.offs.push(bus.on('voiceState', on => { if (on) return; const b = $('#tVoice', el); if (!b) return; $('#tVoiceL', el).textContent = 'Sprache'; b.classList.remove('on'); })); // Mikrofon verweigert o. Ä.
  $('#tVoice', el).onclick = async () => { const C = await import('../comfort.js'); const on = await C.toggleVoice(c => bus.emit('remoteCmd', c), flash); $('#tVoiceL', el).textContent = on ? 'Sprache an' : 'Sprache'; $('#tVoice', el).classList.toggle('on', on); };
  $('#tEmo', el).onclick = () => {
    if (!S.mp || !S.field.some(n => n.remote)) { flash('Gesten gehen an echte Mitfahrer – gerade ist niemand online auf dieser Strecke', 2200); return; }
    let p = $('#emoPick', el); if (p) { p.remove(); return; }
    p = document.createElement('div'); p.id = 'emoPick'; p.className = 'emopick'; p.innerHTML = EMOS.map(e => `<button data-emo="${e}">${e}</button>`).join('');
    p.onclick = ev => { const b = ev.target.closest('[data-emo]'); if (!b) return; mpEmote(S, MPH, b.dataset.emo); p.remove(); };
    $('#rw', el).appendChild(p); setTimeout(() => p.isConnected && p.remove(), 6000);
  };
  $('#tFull', el).onclick = toggleFullscreen;
  $('#tEnd', el).onclick = endRide;
  $('#woM', el).onclick = () => { S.wOff = clamp(S.wOff - 2, -40, 40); };
  $('#woP', el).onclick = () => { S.wOff = clamp(S.wOff + 2, -40, 40); };
  $('#woSkip', el).onclick = () => { const w = woAt(S.wo, S.wT); if (w && !w.done) S.wT += w.left + .01; };
  // Intervalle gezielt überspringen: in der Liste ein Intervall antippen, dann noch einmal zur Bestätigung.
  // Das laufende wird übersprungen, kommende werden aus dieser Fahrt gestrichen (kommen also nicht mehr).
  $('#woList', el).onclick = e => {
    const r = e.target.closest('[data-wl]'); if (!r || !S.wo) return; e.stopPropagation();
    const i = +r.dataset.wl, w = woAt(S.wo, S.wT); if (!w || w.done || i < w.i) return;
    if (S.skipAsk !== i) { S.skipAsk = i; clearTimeout(S.skipT); S.skipT = setTimeout(() => { S.skipAsk = null; }, 3500); return; }
    S.skipAsk = null; clearTimeout(S.skipT);
    if (i === w.i) { S.wT += w.left + .01; flash('⏭️ Intervall übersprungen', 1400); return; }
    if (S.wo.segs.length <= 1) return;
    const g = S.wo.segs[i]; S.wo = { ...S.wo, segs: S.wo.segs.filter((_, j) => j !== i) }; S.wi = null; // Kopie: das gespeicherte Workout bleibt unverändert
    flash(`🗑️ Intervall gestrichen (${fmtT(g.dur)}${g.a == null ? '' : ' · ' + Math.round((g.a + g.b) / 2 * profile.ftp * (1 + S.wOff / 100)) + ' W'})`, 1800);
  };
  $('#tSnd', el).onclick = toggleSound;
  $('#tSet', el).onclick = () => rideSettings();
  $('#tRideOn', el).onclick = giveRideOn;
  const nextTrack = () => { if (!music.playing) { flash('🎵 Musik ist aus (Fahrt-Einstellungen › Ton)', 2200); return; } music.skip(); setTimeout(() => flash('🎵 ' + (music.trackName || 'Nächstes Stück'), 2000), 60); };
  $('#tMusic', el).onclick = nextTrack;
  $('#tTour', el).onclick = () => setTimeout(() => import('../tour.js').then(m => m.startTour(el)), 200);
  if (!profile.tourDone && !profile.tourAuto) { profile.tourAuto = 1; setTimeout(() => S?.alive && !S.quick && import('../tour.js').then(m => m.startTour(el)), 2500); }
  $('#tKeys', el).onclick = () => import('../shortcuts.js').then(m => m.showShortcuts());
  // Mehr-Menü: klappt über der Knopfleiste auf, schließt nach Auswahl oder Tippen daneben
  // „Mehr“-Menü in zwei Gruppen: oben das Häufige, darunter (aufklappbar) alles Weitere
  { const P = $('#tbPop', el), lbl = t => { const h = document.createElement('div'); h.className = 'tbhd'; h.textContent = t; return h; };
    const first = ['tMap', 'tEnv', 'tSnd', 'tChat', 'tShot', 'tPhoto', 'tLayout', 'tMode', 'tNpc'], rest = ['tMenu', 'tFull', 'tMusic', 'tPace', 'tBuddy', 'tCast', 'tWatch', 'tVoice', 'tEmo', 'tTour', 'tKeys', 'tDemo']; // Häufig: Karte, Wetter, Ton, Foto, Fotomodus, Anordnen, Widerstand, Mitfahrer
    const tg = document.createElement('button'); tg.className = 'tbexp'; tg.type = 'button'; tg.setAttribute('aria-expanded', 'false'); tg.innerHTML = '<span>Weitere</span> <b>▾</b>';
    P.prepend(lbl('Häufig')); for (const id of first) { const b = $('#' + id, el); if (b) P.append(b); }
    P.append(tg); for (const id of rest) { const b = $('#' + id, el); if (b) { b.classList.add('tbext'); P.append(b); } }
    for (const b of P.querySelectorAll('.tbtn:not(.tbext)')) if (!first.includes(b.id)) { b.classList.add('tbext'); P.append(b); } // neue Knöpfe landen sicher unter „Weitere“
    let open = false; try { open = localStorage.getItem('vvTbMore') === '1'; } catch (e) { }
    // über das Dokument verdrahtet: die Anzeige wird beim Anordnen umgebaut, direkte Klick-Handler gingen dabei verloren
    const setOpen = o => { open = o; for (const pp of document.querySelectorAll('.tbpop')) { pp.classList.toggle('xopen', o); const t = pp.querySelector('.tbexp'); if (t) { t.setAttribute('aria-expanded', String(o)); t.querySelector('b').textContent = o ? '▴' : '▾'; } } try { localStorage.setItem('vvTbMore', o ? '1' : '0'); } catch (e) { } };
    if (!window.__tbMoreWired) { window.__tbMoreWired = true; document.addEventListener('click', e => { if (e.target.closest('.tbexp')) { e.stopPropagation(); window.__tbMoreSet?.(); } }, true); }
    window.__tbMoreSet = () => setOpen(!document.querySelector('.tbpop')?.classList.contains('xopen')); setOpen(open); }
  const pop = $('#tbPop', el), more = $('#tMore', el), popSet = o => { pop.hidden = !o; more.setAttribute('aria-expanded', String(o)); more.classList.toggle('on', o); };
  more.onclick = e => { e.stopPropagation(); popSet(pop.hidden); };
  pop.addEventListener('click', e => { if (e.target.closest('.tbtn')) setTimeout(() => popSet(false), 120); });
  el.addEventListener('pointerdown', e => { if (!pop.hidden && !e.target.closest('#tbPop,#tMore')) popSet(false); const env = $('#envPanel', el); if (env && !env.hidden && !e.target.closest('#envPanel,#tEnv')) env.hidden = true; });
  el.addEventListener('click', e => { if (e.target.closest('#pupBox')) usePup(S, flash); if (e.target.closest('#tPhoto')) photoMode(S, true); });
  bindGl($('#gl', el));
  // Workout-Box einklappen (Kopfzeile antippen)
  $('#woBox', el).classList.toggle('collapsed', !!profile.woCollapsed);
  const woToggle = v => { profile.woCollapsed = v; saveProfile(); $('#woBox', el).classList.toggle('collapsed', v); requestAnimationFrame(layout); };
  $('.wo-head', el).onclick = e => { e.stopPropagation(); if (performance.now() - (S.woOpenAt || 0) < 600) return; woToggle(!profile.woCollapsed); }; // der Klick nach dem Antippen-Ausklappen klappt nicht gleich wieder ein
  S.woExpand = () => { S.woOpenAt = performance.now(); woToggle(false); }; // eingeklappt: Antippen der verbleibenden Leiste klappt wieder aus (siehe Lang-Drücken unten)
  // Trainingsbuddy während der Fahrt dazuschalten oder wegschicken (ersetzt einen festen Schrittmacher)
  const updBuddy = () => { $('#tBuddyL', el).textContent = S.pacer?.buddy ? 'Buddy weg' : 'Buddy'; $('#tBuddy', el).classList.toggle('on', !!S.pacer?.buddy); };
  updBuddy();
  $('#tBuddy', el).onclick = () => {
    if (S.pacer?.buddy) { flash(`🤝 ${S.pacer.name}: Bis zum nächsten Mal!`, 2000); S.pacer = null; S.world.setPacer(false); $('#pacerBox', el).hidden = true; }
    else { S.pacer = makeBuddy(profile); S.pacer.d = S.route.loop ? (S.dist + 4) % S.route.total : Math.min(S.dist + 4, S.route.total); S.pacer.v = S.v; S.world.setPacer(true, BUDDY_LOOK, S.pacer.name); $('#pacerBox', el).hidden = false; $('#pacerL', el).textContent = 'zu ' + S.pacer.name; flash(`🤝 ${S.pacer.name} fährt jetzt mit dir. Bleib an seinem Hinterrad!`, 3000); }
    updBuddy();
  };
  // Demo-Geräte direkt aus der Fahrt ein- und ausschalten
  const updDemo = () => { $('#tDemoL', el).textContent = demo.on ? 'Demo aus' : 'Demo an'; $('#tDemo', el).classList.toggle('on', demo.on); $('#demoPad', el).hidden = !demo.on; };
  // Demo-Steuerung: Trittfrequenz und Watt in Stufen, Bremse halten, Sprint, Spurwechsel (Minispiel ohne echte Geräte)
  { const pad = $('#demoPad', el); let set = { cad: demo.cad || 88, w: Math.round((demo.cad || 88) * 2.1 * (demo.effort || 1)) }, braking = false, sprintT = null;
    let wTouched = false; demo.wSet = null;
    const apply = () => { if (braking) return; demo.cad = set.cad; demo.effort = set.cad > 20 ? set.w / (set.cad * 2.1) : 1; demo.wSet = wTouched ? set.w : null; val(); };
    const val = () => { const c = $('#dpCad', el), w = $('#dpW', el); if (c) c.textContent = braking ? 0 : Math.round(sprintT ? demo.cad : set.cad); if (w) w.textContent = braking ? 0 : Math.round(sprintT ? demo.wSet : wTouched ? set.w : (live.power || set.w)); };
    const valT = setInterval(() => pad.isConnected ? (!wTouched && val()) : clearInterval(valT), 1000);
    const release = () => { if (!braking) return; braking = false; S && (S.brake = false); pad.querySelector('.dpb.brake')?.classList.remove('on'); apply(); };
    let rep = null; const stopRep = () => { clearInterval(rep); clearTimeout(rep); rep = null; };
    const step = k => { if (k === 'cad-') set.cad = Math.max(40, set.cad - 5); if (k === 'cad+') set.cad = Math.min(125, set.cad + 5); if (k === 'w-' || k === 'w+') { if (!wTouched) { wTouched = true; set.w = Math.round(live.power || set.w); } set.w = Math.max(50, Math.min(1200, set.w + (k === 'w+' ? 10 : -10))); } apply(); };
    pad.addEventListener('pointerdown', e => {
      if ($('#rw', el)?.classList.contains('hudedit')) return; const b = e.target.closest('[data-dp]'); if (!b) return; e.preventDefault(); e.stopPropagation();
      const k = b.dataset.dp;
      if (k === 'brake') { braking = true; demo.cad = 0; demo.wSet = 0; S.brake = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (er) { } val(); return; }
      if (/[+-]$/.test(k)) { step(k); stopRep(); rep = setTimeout(() => { rep = setInterval(() => step(k), 90); }, 380); try { b.setPointerCapture(e.pointerId); } catch (er) { } return; } // gedrückt halten = schnell weiterzählen
      if (k === 'left' || k === 'right') { S.latT = clamp((S.latT ?? 1.5) + (k === 'left' ? -.6 : .6), .3, 3.2); return; }
      if (k === 'sprint') { clearTimeout(sprintT); demo.cad = 112; demo.wSet = Math.max(600, set.w * 2); flash('🚀 Sprint!', 1000); sprintT = setTimeout(() => { sprintT = null; apply(); }, 8000); val(); }
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(ev, () => { stopRep(); release(); });
    // Tastatur im Demo-Modus: Bild auf/ab = Watt, Pos1/Ende = Trittfrequenz
    // Fernbedienung (Handy): Trittfrequenz/Watt in Doppelschritten, Bremse 2,5 s, Sprint
    S.demoRemote = k => {
      if (!demo.on) return;
      if (/[+-]$/.test(k)) { step(k); step(k); return; }
      // Bremse: hält, solange am Handy gedrückt wird (das Handy wiederholt den Befehl), sonst kurz; feste Watt ruhen dabei
      if (k === 'brake') { if (!braking) flash('🛑 Bremse', 900); braking = true; demo.cad = 0; demo.wSet = 0; S.brake = true; pad.querySelector('.dpb.brake')?.classList.add('on'); val(); clearTimeout(S.brkT); S.brkT = setTimeout(release, 1300); return; }
      if (k === 'sprint') { clearTimeout(sprintT); demo.cad = 112; demo.wSet = Math.max(600, set.w * 2); flash('🚀 Sprint!', 1000); sprintT = setTimeout(() => { sprintT = null; apply(); }, 8000); val(); }
    };
    S.demoKey = e => { if (!demo.on) return false; const m = { PageUp: 'w+', PageDown: 'w-', Home: 'cad+', End: 'cad-' }[e.key]; if (!m) return false; step(m); return true; };
    val();
  }
  updDemo();
  $('#tDemo', el).onclick = () => { setDemo(!demo.on); updDemo(); flash(demo.on ? '🧪 Demo-Geräte an: diese Fahrt wird nicht gespeichert' : '🧪 Demo-Geräte aus', 2500); };
  // Meldungen und Einblendungen mit einmaligem Antippen schließen (nicht im Anordnen-Modus)
  el.addEventListener('click', e => {
    if ($('#rw', el)?.classList.contains('hudedit')) return;
    const t = e.target;
    if (t.closest('#banner')) { $('#banner', el).classList.remove('show'); clearTimeout(bannerT); return; }
    if (t.closest('#climbBox')) { S.climbDismissed = S.climbs.find(c => c.state === 'active') || S.sprints.find(c => c.state === 'active'); $('#climbBox', el).hidden = true; return; }
    if (t.closest('#xpFloat span')) { t.closest('#xpFloat span').remove(); return; }
    if (t.closest('#mpCh')) { $('#mpCh', el).hidden = true; S.mpHideUntil = performance.now() + 60e3; return; }
    if (t.closest('#startCard')) { $('#startCard', el).hidden = true; return; }
  });
  $('#tChat', el).onclick = () => { popSet(false); import('../ridechat.js').then(m => m.openChatPicker()); };
  $('#tLayout', el).onclick = () => { closeMap(); $('#envPanel', el).hidden = true; editMode($('#rw', el), true, () => layout()); };
  // Lange drücken auf eine Anzeige: anheben und direkt verschieben (wie Apps auf dem Handy-Startbildschirm).
  // Loslassen legt sie ab und beendet das Anordnen wieder.
  { const rw = $('#rw', el); let lp = null;
    // Anzeigen lassen Klicks oft zur 3D-Welt durch (pointer-events: none) – darum über die Lage suchen; die kleinste Treffer-Anzeige gewinnt
    const widgetAt = (x, y) => { let best = null, ba = Infinity; for (const w of rw.querySelectorAll('[data-drag]')) { if (w.classList.contains('w-hidden') || w.hidden || !w.getClientRects().length) continue; const r = w.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && r.width * r.height < ba) { ba = r.width * r.height; best = w; } } return best; };
    const cancel = () => { if (lp) { clearTimeout(lp.t); lp.w?.classList.remove('pressing'); lp = null; } };
    el.addEventListener('pointerdown', e => {
      cancel(); if (rw.classList.contains('hudedit') || e.button > 0 || e.target.closest('button,a,input,select,.toolbar,.callwin,#bigMap:not([hidden])')) return;
      const w = widgetAt(e.clientX, e.clientY); if (!w) return;
      lp = { w, x: e.clientX, y: e.clientY, id: e.pointerId, type: e.pointerType };
      w.classList.add('pressing');
      lp.t = setTimeout(() => {
        const L = lp; if (!L) return; lp = null; L.w.classList.remove('pressing');
        try { navigator.vibrate?.(25); } catch (er) { }
        closeMap(); $('#envPanel', el).hidden = true;
        editMode(rw, true, () => layout()); rw.classList.add('lpdrag'); L.w.classList.add('lifted');
        // Den Griff an die Anordnen-Logik übergeben: gleicher Finger, gleiche Stelle
        L.w.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: L.id, pointerType: L.type, clientX: L.x, clientY: L.y, isPrimary: true, button: 0, buttons: 1 }));
        const done = () => { removeEventListener('pointerup', done, true); removeEventListener('pointercancel', done, true);
          setTimeout(() => { L.w.classList.remove('lifted'); rw.classList.remove('lpdrag'); if (rw.classList.contains('hudedit')) { editMode(rw, false); layout(); } }, 250); };
        addEventListener('pointerup', done, true); addEventListener('pointercancel', done, true); // Browser darf nicht mehr übernehmen (touch-action: none), daher kommt pointercancel nur bei echtem Abbruch
      }, e.pointerType === 'mouse' ? 600 : 800); // bewusst lang halten, damit normales Antippen nichts auslöst
    }, true);
    el.addEventListener('pointermove', e => { if (lp && e.pointerId === lp.id && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) cancel(); }, true);
    for (const ev of ['pointerup', 'pointercancel']) el.addEventListener(ev, e => {
      // Kurz angetippt (kein Verschieben): eingeklappte Workout-Box wieder ausklappen
      if (ev === 'pointerup' && lp && e.pointerId === lp.id && lp.w.id === 'woBox' && lp.w.classList.contains('collapsed')) S.woExpand?.();
      if (lp && e.pointerId === lp.id) cancel(); }, true);
    el.addEventListener('contextmenu', e => { if (widgetAt(e.clientX, e.clientY)) e.preventDefault(); }); // kein Kontextmenü beim langen Drücken
    el.addEventListener('touchmove', e => { if (lp || rw.classList.contains('lpdrag')) e.preventDefault(); }, { passive: false });
  }
  $('#rw', el).addEventListener('hudresize', () => { S.miniCache = null; hud(); });
  $('#tMenu', el).onclick = () => { if (!S.samples.length) { leave(); location.hash = '#/'; return; } location.hash = '#/'; };
  $('#tEnv', el).onclick = () => { $('#envPanel', el).hidden = !$('#envPanel', el).hidden; };
  $('#envTime', el).onclick = e => { const b = e.target.closest('[data-v]'); if (b && groupLocked()) return; if (b) { sel.time = b.dataset.v; saveSel(); applyEnv(); } };
  $('#envWeather', el).onclick = e => { const b = e.target.closest('[data-v]'); if (b && groupLocked()) return; if (b) { sel.weather = b.dataset.v; saveSel(); applyEnv(); } };
  $('#envStyle', el).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; profile.artStyle = b.dataset.v; saveProfile(); S.world.setStyle(profile.artStyle); updEnvPanel(); };
  $('#tMap', el).onclick = openMap; $('#mini', el).onclick = openMap; $('#mini', el).style.pointerEvents = 'auto';
  $('#bmClose', el).onclick = closeMap;
  $('#bigMap', el).onclick = e => { if (e.target.id === 'bigMap') closeMap(); };
  $('#bmGo', el).onclick = () => { if (S.mapPick != null) beam(S.mapPick); };
  bindMapZoom($('#bmCanvas', el));
  $('#bmZin', el).onclick = () => zoomMap(1.6); $('#bmZout', el).onclick = () => zoomMap(1 / 1.6);
  $('#bmMe', el).onclick = () => { S.mz = Math.max(S.mz || 1, 4); S.mc = [S.route.xAt(S.dist), S.route.zAt(S.dist)]; drawBigMap(); };
  $('#bmAll', el).onclick = () => { S.mz = 1; S.mc = null; drawBigMap(); };
  $('#bmCanvas', el).onclick = e => { if (S.mapDragged) { S.mapDragged = false; return; } mapClick(e, 'map'); }; $('#bmProf', el).onclick = e => mapClick(e, 'prof');
  $('#bmQuick', el).onclick = e => { const b = e.target.closest('[data-d]'); if (b) { S.mapPick = +b.dataset.d; drawBigMap(); } };
  $('#adapt', el).onclick =() => { S.adapt.on = !S.adapt.on; sel.adaptive = S.adapt.on; saveSel(); S.adapt.cap = false; flash('Adaptive Steuerung ' + (S.adapt.on ? 'an' : 'aus')); };
  S.key = e => {
    if (e.target.closest?.('input,textarea,select,[contenteditable]')) return; // Tippen im Chat o. Ä. löst keine Tastenkürzel aus
    if ((e.key === 'o' || e.key === 'O') && !e.target.closest?.('input,textarea')) { photoMode(S, !S.world.photo); return; }
    if ((e.key === 'v' || e.key === 'V') && S.videoToggle && !e.target.closest?.('input,textarea')) { S.videoToggle(); return; }
    const sk = steerKey(S, e); if (sk === 'pup') { usePup(S, flash); return; } if (sk) { e.preventDefault(); return; }
    if (e.target.matches?.('input,select,textarea')) return; // Fernbedienung: Ziel ist das Dokument
    if (S.demoKey?.(e)) { e.preventDefault(); return; }
    if (e.key === 'ArrowUp' || e.key === '+') { shift(1); e.preventDefault(); }
    else if (e.key === 'ArrowDown' || e.key === '-') { shift(-1); e.preventDefault(); }
    else if (e.key === ' ') { togglePause(); e.preventDefault(); if (e.target.closest?.('button')) e.target.blur(); }
    else if (e.key === 'Enter' && S.state === 'paused' && !e.target.closest?.('button,a')) { e.preventDefault(); endRide(); }
    else if (e.key === 'c' || e.key === 'C') $('#tView').click();
    else if (e.key === 'p' || e.key === 'P') shot('Foto');
    else if (e.key === 'n' || e.key === 'N') toggleNpcs();
    else if (e.key === 'r' || e.key === 'R') giveRideOn();
    else if (e.key === 'm' || e.key === 'M') toggleSound();
    else if (e.key === 't' || e.key === 'T') nextTrack();
    else if (e.key === 'k' || e.key === 'K') { if ($('#bigMap').hidden) openMap(); else closeMap(); }
    else if (e.key === 'w' || e.key === 'W') $('#tEnv').click();
    else if (e.key === 'Escape') { closeMap(); $('#envPanel').hidden = true; }
    else if (e.key >= '1' && e.key <= '6') { S.world.view = e.key === '6' ? 6 : +e.key - 1; S.world.camInit = false; flash('Kamera: ' + VIEWS[S.world.view]); }
  };
  document.addEventListener('keydown', S.key);
  S.offs.push(bus.on('shift', d => shift(d)));
  // Einstellungen aus dem Fenster über der Fahrt sofort übernehmen, soweit das ohne Neustart geht
  S.offs.push(bus.on('rideset', ({ k, v }) => {
    if (k === 'artStyle') { S.world.setStyle(v); updEnvPanel(); return; }
    if (k === 'hudStyle' || k === 'hudOpacity' || k === 'hudAccent') { import('../hudlayout.js').then(H => H.applyTheme($('#rw', el))).catch(() => { }); return; } // Stil sofort übernehmen
    if (k === 'mapStyle') { S.osmMap = undefined; S.miniCache = null; return; }
    if (k === 'camView') S.world.view = VIEWS[v] ? +v : 0;
    else if (k === 'npcNames') S.world.showNames = v !== false;
    else if (k === 'fx') { S.world.fx = v !== false; const sl = $('.speedlines', el); if (sl) sl.hidden = v === false; }
    else if (k === 'npcs' && !S.group && v !== S.npcOn) toggleNpcs();
    else if ((k === 'npcCount' || k === 'npcStrength') && S.npcOn && !S.group && !S.race) { clearTimeout(S.respawnT); S.respawnT = setTimeout(() => S?.alive && spawnField(), 600); }
  }));
  // Handy als Fernbedienung: Workout-Steuerung und Beenden
  S.offs.push(bus.on('remoteCmd', c => {
    if (!S?.alive) return;
    const wi = S.wo ? woAt(S.wo, S.wT) : null;
    if (c === 'next') { if (wi && !wi.done) { S.wT += wi.left + .01; flash('⏭ Nächstes Intervall', 1400); } else flash('Kein Workout aktiv', 1200); }
    else if (c === 'prev' || c === 'restart') { if (!wi || wi.done) { flash('Kein Workout aktiv', 1200); return; } if (c === 'prev' && S.wT - wi.start < 5 && wi.start > 0) { const p = woAt(S.wo, wi.start - .5); S.wT = p.start + .01; flash('⏮ Vorheriges Intervall', 1400); } else { S.wT = wi.start + .01; flash('↺ Intervall von vorn', 1400); } }
    else if (c === 'harder' || c === 'easier') { S.wOff = clamp(S.wOff + (c === 'harder' ? 2 : -2), -40, 40); flash(`Intensität ${100 + S.wOff} %`, 1200); }
    else if (c === 'weather') cycleWeather();
    else if (c === 'trim+' || c === 'trim-') trimNow(c === 'trim+' ? 1 : -1);
    else if (c.startsWith('demo:')) S.demoRemote?.(c.slice(5));
    else if (c === 'pause') togglePause();
    else if (c === 'up' || c === 'down') shift(c === 'up' ? 1 : -1);
    else if (c === 'left' || c === 'right') S.latT = clamp((S.latT ?? 1.5) + (c === 'right' ? .6 : -.6), .3, 3.2);
    else if (c === 'cam') $('#tView', S.el)?.click();
    else if (c === 'photo') shot('Foto');
    else if (c === 'rideon') giveRideOn();
    else if (c === 'music') nextTrack();
    else if (c === 'map') { if ($('#bigMap').hidden) openMap(); else closeMap(); }
    else if (c === 'pup') usePup(S, flash);
    else if (c === 'end') endRide();
    else if (c === 'endsave') { document.querySelector('.modal.on .enddlg')?.closest('.modal')?.remove(); endRide(false, 'save'); }
  }));
  // Lenkertasten/Fernbedienung: Mehrfachklick-Aktionen (Belegung unter Einstellungen › Fahrt › Lenkertasten)
  S.offs.push(bus.on('clickmulti', ({ act, n, dir }) => {
    if (!S?.alive) return;
    if (act === 'ergtoggle' || act === 'mode') { cycleMode(); return; }
    if ((act === 'next' || act === 'restart' || act === 'prev') && !(S.wo && woAt(S.wo, S.wT) && !woAt(S.wo, S.wT).done)) { flash(`${n}× ${dir > 0 ? '+' : '−'}: kein Workout aktiv`, 1200); return; }
    bus.emit('remoteCmd', act); if (act === 'next' || act === 'restart' || act === 'prev') sound.whoosh();
  }));
}

/* ---------- Steuerung ---------- */
function shift(dir) {
  const w = S.wo && S.state !== 'ready' ? woAt(S.wo, S.wT) : null, log = k => { (S.shiftLog = (S.shiftLog || []).slice(-5)).push({ t: performance.now(), dir, k }); };
  if (w && !w.done && w.target != null && !S.ergOff) { S.wOff = clamp(S.wOff + dir * 2, -40, 40); log('woff'); flash(`Intensität ${100 + S.wOff} %`, 700); return; }
  if (S.mode === 'erg' && !S.ergOff) { S.ergW = clamp(S.ergW + dir * 10, 30, profile.maxW); sel.ergW = S.ergW; saveSel(); log('erg'); flash(S.ergW + ' W', 700); return; }
  if (S.mode === 'hr' && !S.ergOff) { sel.hrTarget = clamp((sel.hrTarget || 140) + dir * 2, 80, profile.hrMax - 5); saveSel(); updGear(); flash('Zielpuls ' + sel.hrTarget, 700); return; }
  if (S.mode === 'sim' && !S.ergOff) { flash('Im Steigungsmodus gibt es keine virtuellen Gänge', 1200); return; }
  const g0 = S.gear; S.gear = clamp(S.gear + dir, 0, GEARS.length - 1); if (S.gear !== g0) log('gear'); sel.gear = S.gear; updGear(); sound.shift(dir > 0);
  flash((dir > 0 ? '▲ ' : '▼ ') + 'Gang ' + (S.gear + 1), 600);
}
function updGear() {
  const el = S.el;
  if (S.ergOff) { $('#hGear', el).textContent = S.gear + 1; $('#hGearSub', el).textContent = 'Gang · ERG aus'; }
  else if (S.mode === 'erg') { $('#hGear', el).textContent = S.ergW; $('#hGearSub', el).textContent = 'W fix'; }
  else if (S.mode === 'sim') { $('#hGear', el).textContent = '–'; $('#hGearSub', el).textContent = 'Steigung'; }
  else if (S.mode === 'hr') { $('#hGear', el).textContent = sel.hrTarget || 140; $('#hGearSub', el).textContent = 'Zielpuls · ' + Math.round(S.hrW || 0) + ' W'; }
  else { $('#hGear', el).textContent = S.gear + 1; $('#hGearSub', el).textContent = 'Gang · ' + GEARS[S.gear].toFixed(2).replace('.', ','); }
}
const MODES = { gear: 'Gänge', sim: 'Steigung', erg: 'ERG', hr: 'Puls' };
function cycleMode() {
  // Im Workout mit Zielwatt: „Widerstand“ schaltet ERG aus (virtuelle Gänge) und wieder ein
  const w = S.wo && S.state !== 'ready' ? woAt(S.wo, S.wT) : null;
  if (w && !w.done && w.target != null) { setErgOff(!S.ergOff, true); flash(S.ergOff ? '⚙️ ERG aus – virtuelle Gänge, schalten mit +/− oder Lenkertasten' : '✅ ERG wieder an – der Trainer regelt die Zielwatt', 2600); return; }
  const k = Object.keys(MODES); S.mode = k[(k.indexOf(S.mode) + 1) % k.length]; sel.mode = S.mode; saveSel(); updMode(); trainer.last = ''; flash('Widerstand: ' + { gear: 'virtuelle Gänge', sim: 'Steigung an Trainer', erg: 'feste Wattzahl', hr: 'Zielpuls, der Trainer regelt die Watt' }[S.mode]); }
function updMode() { $('#tModeL', S.el).textContent = S.ergOff ? 'Gänge (ERG aus)' : MODES[S.mode]; updGear(); }
function emoFly(e) { const f = document.createElement('div'); f.className = 'cheerfly'; f.textContent = e; f.style.left = (30 + Math.random() * 40) + '%'; S?.el.querySelector('.ridewrap')?.appendChild(f); setTimeout(() => f.remove(), 2600); }
/* ---------- Pace-Partner ---------- */
async function choosePace() {
  if (S.group) { flash('👥 In der Gruppenfahrt nicht verfügbar', 1800); return; }
  const base = profile.ftp / profile.kg, opts = [2, 2.5, 3, 3.5, 4].filter(x => x <= Math.max(2.5, base * 1.15));
  const v = await dialog({ title: '🐇 Pace-Partner', html: `<p class="small muted">Eine Gruppe, die gleichmäßig mit festen Watt pro Kilogramm fährt. Häng dich in den Windschatten und lass dich ziehen. Deine FTP: ${base.toFixed(1).replace('.', ',')} W/kg – Grundlage liegt bei etwa ${(base * .65).toFixed(1).replace('.', ',')} W/kg.</p>`,
    buttons: [{ label: S.pace ? 'Gruppe auflösen' : 'Abbrechen', value: S.pace ? 'off' : null }, ...opts.map(x => ({ label: String(x.toFixed(1)).replace('.', ',') + ' W/kg', value: String(x), cls: Math.abs(x - base * .65) < .3 ? 'pri' : '' }))] });
  if (!v) return;
  S.field = S.field.filter(n => !n.pace);
  if (v === 'off') { S.pace = null; $('#tPaceL', S.el).textContent = 'Pace-Partner'; }
  else { S.pace = +v; if (!S.npcOn) { S.npcOn = true; updNpcBtn(); } S.field.push(...makePaceGroup(S.route, profile, S.pace, S.dist)); $('#tPaceL', S.el).textContent = 'Pace ' + v.replace('.', ','); flash(`🐇 Pace-Gruppe ${v.replace('.', ',')} W/kg vor dir – häng dich ran!`, 2600); }
  for (const n of S.field) n.gap = gapOf(S.route, n.d, S.dist);
  S.world.setRiders(S.field.map(n => n.look));
}
// Hinweis, wenn man in der Gruppe ist oder sie verliert
function paceTick() {
  if (!S.pace) return; const L = S.field.find(n => n.leader); if (!L) return;
  const gap = gapOf(S.route, L.d, S.dist), inG = gap > -8 && gap < 18;
  if (inG !== S.paceIn) { S.paceIn = inG; flash(inG ? `🐇 In der Pace-Gruppe – Windschatten nutzen!` : `🐇 Pace-Gruppe ${gap > 0 ? Math.round(gap) + ' m vor dir' : 'hinter dir'}`, 1800); }
}
function toggleNpcs() {
  if (S.group) { flash('👥 In der Gruppenfahrt gilt die Einstellung der Lobby (Mitfahrer ' + (S.group.settings?.npcs !== false ? 'an' : 'aus') + ')', 2200); return; }
  S.npcOn = !S.npcOn; sel.npcs = S.npcOn; saveSel();
  if (S.npcOn && !S.field.length) spawnField();
  if (!S.npcOn) { S.world.npcs.forEach(n => n.rider.root.visible = false); S.draft = 0; }
  updNpcBtn(); flash(S.npcOn ? 'Mitfahrer an' : 'Mitfahrer aus');
}
// Einstellungen „Fahransicht“ und „Ton“ als Fenster über der Fahrt (die Fahrt läuft weiter, Änderungen gelten sofort)
async function rideSettings(sec = 'view') {
  document.querySelector('.rsdlgw')?.remove();
  const w = document.createElement('div'); w.className = 'modal on rsdlgw';
  w.innerHTML = `<div class="card dlg rsdlg" role="dialog" aria-modal="true" aria-label="Einstellungen"><div class="row between rshead"><div class="seg sm"><button data-sec="view">👁 Fahransicht</button><button data-sec="sound">🔊 Ton</button></div><button class="btn sm ghost" data-x aria-label="Schließen">✕</button></div><div class="rsbody"></div></div>`;
  document.body.appendChild(w);
  const mod = await import('./ridesettings.js'), body = w.querySelector('.rsbody');
  const show = async k => { w.querySelectorAll('[data-sec]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sec === k))); try { mod.leave?.(); } catch (e) { } await mod.render(body, [k, 'live']); body.scrollTop = 0; };
  const close = () => { try { mod.leave?.(); } catch (e) { } w.remove(); document.removeEventListener('keydown', escK, true); if (S?.el) updSnd(); };
  const escK = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', escK, true);
  w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) return close(); const b = e.target.closest('[data-sec]'); if (b) show(b.dataset.sec); if (e.target.closest('a[href="#/ride"]')) { e.preventDefault(); close(); } });
  show(sec);
}
// Ride On: Daumen hoch zwischen Fahrern (gibt etwas XP)
function gotRideOn(name) { S.rideOnsGot++; flash('👍 Ride On von ' + name, 1800); say('Ride On von ' + name, 'mp'); xpPop('+2 XP Ride On'); sound.pass(); }
function giveRideOn() {
  if (!S.npcOn || !S.field.length) { flash('Kein Fahrer in der Nähe', 1000); return; }
  // Echte Mitspieler bis 300 m haben Vorrang: der Ride On kommt bei ihnen wirklich an
  const real = S.field.filter(x => x.remote && Math.abs(gapOf(S.route, x.d, S.dist)) < 300).sort((a, b) => Math.abs(gapOf(S.route, a.d, S.dist)) - Math.abs(gapOf(S.route, b.d, S.dist)))[0];
  if (real && S.mp) { if (S.t - (S.lastGive || -99) < 5) return; S.lastGive = S.t; S.rideOnsGiven++; mpRideOn(S, MPH, real); return; }
  const pool = S.field.filter(x => !x.remote); if (!pool.length) { flash('Kein Fahrer in der Nähe', 1000); return; }
  const n = pool.reduce((a, b) => Math.abs(gapOf(S.route, b.d, S.dist)) < Math.abs(gapOf(S.route, a.d, S.dist)) ? b : a);
  if (Math.abs(gapOf(S.route, n.d, S.dist)) > 150) { flash('Kein Fahrer in der Nähe', 1000); return; }
  if (S.t - (S.lastGive || -99) < 5) return;
  S.lastGive = S.t; S.rideOnsGiven++; flash('👍 Ride On an ' + n.name, 1400); xpPop('+1 XP');
  if (Math.random() < .6) setTimeout(() => S && gotRideOn(n.name), 1500 + Math.random() * 2500);
}
function toggleSound() { sound.unlock(); const on = sound.toggle(); saveProfile(); updSnd(); flash(on ? '🔊 Ton an' : '🔇 Ton aus', 900); }
function updSnd() { const on = profile.soundOn !== false; $('#tSnd', S.el).innerHTML = (on ? ICON.sound : ICON.mute) + `<span>${on ? 'Ton' : 'Stumm'}</span>`; if (!on) sound.silence(); }
function applyEnv() { S.env = resolveEnv(); S.world.setEnv(S.env, 4); S.envNextAt = performance.now() + envGap(); S.wxNextAt = performance.now() + wxGap(S.env.weather); updEnvPanel(); if (S.group?.isHost) S.live?.sendEnv(S.group.id, S.env); }
// Gruppenfahrt: Start-Wetter für alle gleich (Auto-Wetter aus der Lobby-ID abgeleitet)
function groupEnv(g) {
  const G = g.settings || {}, h = [...String(g.id)].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7) / 4294967296;
  return { time: G.time && G.time !== 'auto' ? G.time : resolveEnv().time, weather: G.weather && G.weather !== 'auto' ? G.weather : h < .55 ? 'clear' : h < .78 ? 'cloudy' : h < .88 ? 'rain' : h < .93 ? 'fog' : h < .97 ? 'storm' : 'snow' };
}
const groupLocked = () => { if (S.envLead && !S.group) { flash('🌦️ Eigenes Wetter: folgt ' + S.envLeadName + ' nicht mehr', 2200); S.envLead = null; return false; } if (S.group && !S.group.isHost) { flash('👥 In der Gruppenfahrt bestimmt der Gastgeber Tageszeit und Wetter', 2200); return true; } if (S.group?.isHost) setTimeout(() => S?.live?.sendEnv(S.group.id, S.env), 50); return false; };
// Auto: Tageszeit und Wetter wechseln während der Fahrt alle 10 bis 15 Minuten
const envGap = () => (4 + Math.random() * 3) * 60e3; // mehr Stufen, dafür kürzer
const BAD_WX = ['rain', 'fog', 'storm', 'snow'], wxGap = w => (BAD_WX.includes(w) ? 1.5 + Math.random() * 1.5 : 4 + Math.random() * 3) * 60e3;
const TIMES = ['dawn', 'morning', 'day', 'afternoon', 'evening', 'dusk', 'night'];
// Aussehen des Trainingsbuddys
const BUDDY_LOOK = { jersey: '#7b4fd6', bikeColor: '#f2f4f6', helmet: '#ffffff', skin: '#e3b18c', av: { pattern: 'stripes', jersey2: '#ffd23f', helmetStyle: 'aero', glasses: 'sport', bike: 'road' } };
// Hilfen für das Multiplayer-Modul
const MPH = { emoFly: e => emoFly(e), /* auch für Party-Items */ flash: (t, ms) => flash(t, ms), say: (t, k) => say(t, k), xpPop: t => xpPop(t), sound: { pass: () => sound.pass(), fanfare: () => sound.fanfare() } };
// Live-Status auf der Startkarte beim Mitfahren (zeigt, ob Verbindung steht und Daten fließen)
function liveStatus() {
  if (performance.now() - (S.lsT || 0) < 1000) return; S.lsT = performance.now();
  const e = S.el.querySelector('#liveSt'), L = S.live, st = !L ? 'wird vorbereitet …' : { off: 'wird vorbereitet …', connecting: 'wird verbunden …', on: 'verbunden', error: 'Verbindung gestört, neuer Versuch …', standby: 'pausiert (Standby) – tippen, um neu zu verbinden', nologin: 'nicht angemeldet oder kein Online-Zugang', private: 'du bist auf „unsichtbar“ gestellt (Konto › Für andere sichtbar)' }[L.status] || L.status;
  // LED oben rechts: grün verbunden, gelb verbindet, rot gestört, grau Standby (nur wenn online angemeldet)
  const led = S.el.querySelector('#liveLed');
  if (led) {
    const show = !!L && L.status !== 'nologin'; led.hidden = !show;
    if (show) { led.dataset.st = L.status === 'on' ? 'on' : L.status === 'standby' ? 'off' : L.status === 'error' || L.status === 'private' ? 'bad' : 'wait'; S.el.querySelector('#liveLedN').textContent = L.status === 'on' && L.peers.size ? L.peers.size : ''; led.title = 'Live: ' + st + (L.status === 'on' ? ` · ${L.peers.size} echte Fahrer auf der Strecke · gesendet ${L.sent} · empfangen ${L.recv}` : ''); }
  }
  if (!e) return;
  e.textContent = 'Live: ' + st + (L?.status === 'on' ? ` · gesendet ${L.sent} · empfangen ${L.recv} · ${L.peers.size} ${L.peers.size === 1 ? 'Fahrer' : 'Fahrer'} auf der Strecke` : '');
}
// Wetter folgt dem Gastgeber oder dem Fahrer, bei dem man mitfährt (steckt in jeder Positionsmeldung)
function followEnv() {
  const p = S.envLead && S.live?.peers.get(S.envLead); if (!p?.env) return;
  if (p.env.time === S.env.time && p.env.weather === S.env.weather) return;
  const first = !S.envSynced; S.envSynced = true;
  S.env = { ...p.env }; S.world.setEnv(S.env, first ? 0 : 30); updEnvPanel();
  flash((first ? '🌦️ Wetter wie bei ' : '🌦️ ') + S.envLeadName + ': ' + ENV_L[S.env.time] + ', ' + ENV_L[S.env.weather], 2500);
}
// Wetter per Knopf (Fernbedienung, Taste W): klar → bewölkt → Regen → Nebel → Schnee → Nacht → zurück zu Tag/klar
const WCYCLE = [['day', 'clear'], ['day', 'cloudy'], ['day', 'rain'], ['morning', 'fog'], ['day', 'snow'], ['evening', 'clear'], ['night', 'clear']];
function cycleWeather() {
  if (S.group && !S.group.isHost) { flash('In der Gruppenfahrt bestimmt der Gastgeber das Wetter', 2000); return; }
  // Reihenfolge: Auto → feste Einstellungen … → wieder Auto
  const isAuto = (sel.time || 'auto') === 'auto' && (sel.weather || 'auto') === 'auto', i = isAuto ? -1 : WCYCLE.findIndex(([t, w]) => t === S.env.time && w === S.env.weather);
  if (!isAuto && i === WCYCLE.length - 1) { sel.time = 'auto'; sel.weather = 'auto'; saveSel(); S.env = resolveEnv(); S.envNextAt = null; S.wxNextAt = null; S.world.setEnv(S.env); updEnvPanel(); if (S.group?.isHost) S.live?.sendEnv(S.group.id, S.env); flash('🌦️ Auto: Wetter und Tageszeit wechseln von selbst', 2000); return; }
  const [time, weather] = WCYCLE[i + 1];
  S.env = { time, weather }; sel.time = time; sel.weather = weather; saveSel(); S.world.setEnv(S.env, 4); updEnvPanel(); if (S.group?.isHost) S.live?.sendEnv(S.group.id, S.env);
  flash('🌦️ ' + ENV_L[time] + ', ' + ENV_L[weather], 1600);
}
// Rolle nachtrimmen während der Fahrt: Faktor der aktuellen Wattstufe um 1 % ändern und sofort senden (wird gespeichert)
function trimNow(dir) {
  const w = Math.round((S.target ?? control.target ?? profile.ftp) / 50) * 50;
  if (profile.ctrlMode === 'res') { const L = resLimits(), l = (profile.resMap || []).filter(x => x[0] !== w), cur = resGuess(w), nv = Math.max(L.min, Math.min(L.max, cur + dir * Math.max(L.inc || 1, (L.max - L.min) / 100))); l.push([w, +nv.toFixed(1)]); profile.resMap = l.sort((a, b) => a[0] - b[0]); saveProfile(); flash(`🎚️ Widerstand bei ${w} W: Stufe ${nv.toFixed(1)}`, 1600); }
  else { const l = (profile.ergTrim || []).filter(x => x[0] !== w), k = Math.max(.6, Math.min(2.2, trimK(w) + dir * .01)); l.push([w, +k.toFixed(3)]); profile.ergTrim = l.sort((a, b) => a[0] - b[0]); saveProfile(); flash(`🎚️ Rolle bei ${w} W: ${k >= 1 ? '+' : ''}${Math.round((k - 1) * 100)} %`, 1600); }
  if (S.target != null) { control.target = null; setPower(S.target); }
}
function envCycle() {
  if (S?.envLead) return; // folgt einem anderen Fahrer
  const G = S?.group?.settings, autoT = ((G ? G.time : sel.time) || 'auto') === 'auto', autoW = ((G ? G.weather : sel.weather) || 'auto') === 'auto';
  if (S?.group && !S.group.isHost) return; // Gruppenfahrt: nur der Gastgeber wechselt, die anderen folgen per Nachricht
  if (!S || (!autoT && !autoW) || S.route.theme.moon || S.route.theme.underwater || S.world?.route.theme.moon || S.world?.route.theme.underwater) return;
  // Tageszeit und Wetter wechseln getrennt: die Tageszeit alle 8–12 min, das Wetter öfter.
  // Schönes Wetter hält 4–7 min, schlechtes (Regen, Nebel, Gewitter, Schnee) nur 1,5–3 min, danach klart es meist auf.
  const now = performance.now(), env = { ...S.env }; let msg = '';
  S.envNextAt ??= now + envGap(); S.wxNextAt ??= now + wxGap(env.weather);
  if (autoT && now >= S.envNextAt) { S.envNextAt = now + envGap(); env.time = TIMES[(Math.max(0, TIMES.indexOf(env.time)) + 1) % TIMES.length]; msg = { dawn: '🌄 Die Morgendämmerung beginnt', morning: '🌅 Der Morgen bricht an', day: '☀️ Es wird Tag', afternoon: '🌤️ Nachmittagssonne', evening: '🌇 Abendstimmung', dusk: '🌆 Die Dämmerung setzt ein', night: '🌙 Die Nacht bricht herein' }[env.time]; }
  if (autoW && now >= S.wxNextAt) {
    const bad = BAD_WX.includes(env.weather);
    const opts = bad ? ['clear', 'clear', 'clear', 'cloudy', 'cloudy'] : ['clear', 'clear', 'cloudy', 'cloudy', 'cloudy', 'rain', 'rain', 'fog', 'storm', 'snow'].filter(w => w !== env.weather);
    env.weather = opts[Math.floor(Math.random() * opts.length)]; S.wxNextAt = now + wxGap(env.weather);
    msg += (msg ? ' · ' : '🌦️ ') + { clear: 'klarer Himmel', cloudy: 'Wolken ziehen auf', rain: 'es fängt an zu regnen', fog: 'Nebel zieht auf', storm: 'ein Gewitter zieht auf', snow: 'es beginnt zu schneien' }[env.weather];
  }
  if (!msg) return;
  S.env = env; S.world.setEnv(env, env.weather !== S.world.env?.weather ? 25 : 45); updEnvPanel(); if (S.group?.isHost) S.live?.sendEnv(S.group.id, env); // weich überblenden
  flash(msg, 3000);
}
function updEnvPanel() {
  const el = S.el;
  for (const b of $('#envTime', el).children) b.setAttribute('aria-pressed', String(b.dataset.v === (sel.time || 'auto')));
  for (const b of $('#envWeather', el).children) b.setAttribute('aria-pressed', String(b.dataset.v === (sel.weather || 'auto')));
  for (const b of $('#envStyle', el).children) b.setAttribute('aria-pressed', String(b.dataset.v === (profile.artStyle || 'none')));
  $('#envNow', el).textContent = `Jetzt: ${ENV_L[S.env.time]}, ${ENV_L[S.env.weather]}${(sel.time || 'auto') === 'auto' || (sel.weather || 'auto') === 'auto' ? ' · Auto wechselt: Wetter alle paar Minuten, Tageszeit alle 4 bis 7 Minuten mit weichem Übergang' : ''}`;
}

/* ---------- Große Karte und Beamen ---------- */
function openMap() { const m = $('#bigMap', S.el); m.hidden = false; S.mapPick = null; $('#bmGo', S.el).disabled = true; $('#bmTitle', S.el).textContent = S.route.name + (S.route.loop ? ' · Rundkurs' : '');
  const R = S.route, q = [['Startpunkt', 0], ...R.climbs.map(c => ['⛰ ' + c.name, c.from - 50]), ...R.sprints.map(c => ['🏁 ' + c.name, c.from - 50]), ...R.towns.map(t => ['🏘 ' + t.name, t.from]), ...R.tunnels.map((t, i) => ['Tunnel ' + (i + 1), t.from - 80])].filter(x => x[1] >= 0 && x[1] < R.total - 20);
  // Echte Mitspieler zuerst: zu ihnen beamen (8 m dahinter, direkt im Windschatten)
  const mp = S.field.filter(n => n.remote).map(n => [n.name.replace(/^🌐 /, ''), R.loop ? ((n.d - 8) % R.total + R.total) % R.total : clamp(n.d - 8, 0, R.total - 20)]);
  $('#bmQuick', S.el).innerHTML = mp.map(([l, d]) => `<button class="chipb mp" data-d="${Math.round(d)}">🌐 zu ${esc(l)}</button>`).join('') + q.map(([l, d]) => `<button class="chipb" data-d="${Math.round(d)}">${esc(l)}</button>`).join('');
  requestAnimationFrame(drawBigMap); }
function closeMap() { const m = $('#bigMap', S?.el); if (m) m.hidden = true; }
function mapGeo(cv) {
  const R = S.route, { w, h, d } = fitCanvas(cv);
  if (!S.bounds) { let a = Infinity, b = -Infinity, c = Infinity, e = -Infinity; for (let i = 0; i <= R.N; i += 4) { a = Math.min(a, R.x[i]); b = Math.max(b, R.x[i]); c = Math.min(c, R.z[i]); e = Math.max(e, R.z[i]); } S.bounds = [a, b, c, e]; }
  const [a, b, c, e] = S.bounds;
  // Große Karte: zoombar (S.mz) und verschiebbar (S.mc = Mittelpunkt in Weltkoordinaten)
  const big = cv.id === 'bmCanvas', z = big ? S.mz || 1 : 1;
  const pad = 18 * d, s = Math.min((w - 2 * pad) / (b - a || 1), (h - 2 * pad) / (e - c || 1)) * z;
  const cx = big && S.mc ? S.mc[0] : (a + b) / 2, cz = big && S.mc ? S.mc[1] : (c + e) / 2;
  return { w, h, d, s, cx, cz, X: x => w / 2 + (x - cx) * s, Y: q => h / 2 + (q - cz) * s, inv: (px, py) => [cx + (px - w / 2) / s, cz + (py - h / 2) / s] };
}
function drawRouteMap(cv, big, layer = 'all') {
  const R = S.route, G = mapGeo(cv), c = cv.getContext('2d'), d = G.d;
  if (layer !== 'dynamic') c.clearRect(0, 0, G.w, G.h);
  c.lineJoin = c.lineCap = 'round';
  if (layer !== 'dynamic') drawStatic(R, G, c, d, big);
  if (layer === 'static') return G;
  dynamicLayer(R, G, c, d, big);
  return G;
}
function drawStatic(R, G, c, d, big) {
  // Beschriftungen wachsen mit dem Zoom mit (feste Größe im Verhältnis zur Karte)
  const td = d * (big ? Math.min(3.5, Math.pow(S.mz || 1, .85)) : 1);
  // Gelände als Draufsicht (einmal je Strecke gerechnet), darüber Wahrzeichen
  // im Leerlauf rechnen (ca. 0,2 s), damit der Fahrtstart nicht ruckelt; danach Minikarte neu zeichnen
  if (S.terrain === undefined && S.bounds) { S.terrain = null; const me = S, idle = window.requestIdleCallback || (f => setTimeout(f, 400));
    idle(() => { if (S !== me) return; try { S.terrain = TERR.terrainImage(R, S.bounds, 420); } catch (e) { console.warn('Karte', e); } S.miniCache = null; if (!$('#bigMap', S.el)?.hidden) drawBigMap(); }, { timeout: 2500 }); }
  // Echte Karte (OpenStreetMap-Kacheln) bei Strecken mit echtem Ort, wenn gewählt und erlaubt; sonst gezeichnetes Gelände
  const ms = R.mapStyle || profile.mapStyle || 'terrain'; // Einstellung der Strecke (Routenplaner) vor der allgemeinen
  if (ms !== 'terrain' && S.osmMap === undefined && S.bounds && R.geo && R.realPlace) { S.osmMap = null; const me = S;
    import('../osmtiles.js').then(T => T.tilesAllowed() ? T.routeMapImage(R.geo, S.bounds, ms, 2048) : null).then(m => { if (S !== me) return; S.osmMap = m || false; S.miniCache = null; if (!$('#bigMap', S.el)?.hidden) drawBigMap(); }).catch(e => { console.warn('OSM-Karte', e); if (S === me) S.osmMap = false; }); }
  const OM = S.osmMap && S.osmMap.style === ms ? S.osmMap : null;
  if (OM) { c.save(); if (!big) { c.beginPath(); c.roundRect ? c.roundRect(0, 0, G.w, G.h, 14) : c.rect(0, 0, G.w, G.h); c.clip(); } c.imageSmoothingQuality = 'high'; c.drawImage(OM.cv, G.X(OM.x0), G.Y(OM.z0), G.X(OM.x1) - G.X(OM.x0), G.Y(OM.z1) - G.Y(OM.z0)); c.restore();
    if (big && (S.mz || 1) > 1.5) liveTiles(R, G, c, ms);
    if (big) { c.font = `${10 * d}px Barlow, sans-serif`; const t = OM.attr, tw = c.measureText(t).width; c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(G.w - tw - 10 * d, G.h - 16 * d, tw + 10 * d, 16 * d); c.fillStyle = '#333'; c.fillText(t, G.w - tw - 5 * d, G.h - 4 * d); } }
  else   if (S.terrain) { c.save(); if (!big) { c.beginPath(); c.roundRect ? c.roundRect(0, 0, G.w, G.h, 14) : c.rect(0, 0, G.w, G.h); c.clip(); } TERR.drawTerrain(S.terrain, G, c); c.restore(); }
  if (big && (S.terrain || OM)) TERR.drawScale(G, c, d);
  if (S.terrain && !OM) TERR.drawMarks(R, S.terrain, G, c, td, big); // unter der Strecke, damit sie gut lesbar bleibt
  const path = (from, to, color, wd) => { c.strokeStyle = color; c.lineWidth = wd * d; c.beginPath(); for (let i = Math.max(0, Math.floor(from / R.step)); i <= Math.min(R.N, to / R.step); i += 2) { const x = G.X(R.x[i]), y = G.Y(R.z[i]); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); };
  // Strecke wie eine Hauptstraße auf der Karte: gelb mit dunklem Rand; Anstiege rot, Sprints grün als schmale Mittellinie
  path(0, R.total, '#6b5414', big ? 7.5 : 5.2); path(0, R.total, '#f4d03f', big ? 5 : 3.2);
  for (const t of R.tunnels) { c.setLineDash([4 * d, 3 * d]); path(t.from, t.to, '#8a8478', big ? 5 : 3.2); c.setLineDash([]); }
  for (const cl of R.climbs) path(cl.from, cl.to, '#d93a3a', big ? 2.4 : 1.6);
  for (const s of R.sprints) path(s.from, s.to, '#2fa866', big ? 2.4 : 1.6);
  for (const t of R.towns) { const m = (t.from + t.to) / 2, x = G.X(R.xAt(m)), y = G.Y(R.zAt(m)); c.fillStyle = '#fff'; c.strokeStyle = '#333'; c.lineWidth = 1.4 * d; c.beginPath(); c.arc(x, y, 3.2 * td, 0, 7); c.fill(); c.stroke(); if (big) { c.font = `700 ${11 * td}px Barlow, sans-serif`; c.lineWidth = 3 * td; c.strokeStyle = 'rgba(255,255,255,.92)'; c.strokeText(t.name, x + 7 * td, y + 4 * td); c.fillStyle = '#1e1b17'; c.fillText(t.name, x + 7 * td, y + 4 * td); } }
  if (big) for (const cl of R.climbs) { const x = G.X(R.xAt(cl.to)), y = G.Y(R.zAt(cl.to)); c.font = `600 ${10 * td}px Barlow, sans-serif`; c.lineWidth = 3 * td; c.strokeStyle = 'rgba(255,255,255,.9)'; c.strokeText('▲ ' + cl.name, x + 6 * td, y - 4 * td); c.fillStyle = '#9b1f1f'; c.fillText('▲ ' + cl.name, x + 6 * td, y - 4 * td); }
  if (!R.loop) { c.fillStyle = '#fff'; const sx = G.X(R.x[0]), sy = G.Y(R.z[0]); c.beginPath(); c.arc(sx, sy, 4 * d, 0, 7); c.fill(); const ex = G.X(R.x[R.N]), ey = G.Y(R.z[R.N]); c.fillStyle = '#111'; c.fillRect(ex - 4 * d, ey - 4 * d, 8 * d, 8 * d); }
}
function dynamicLayer(R, G, c, d, big) {
  if (S.npcOn) for (const n of S.field) { if (n.remote) continue; c.fillStyle = n.look.jersey; c.beginPath(); c.arc(G.X(R.xAt(n.d)), G.Y(R.zAt(n.d)), (big ? 3.5 : 2.2) * d, 0, 7); c.fill(); }
  // Echte Mitspieler hervorgehoben: großer Punkt mit weißem Ring und Name
  for (const n of S.field) if (n.remote) { const x = G.X(R.xAt(n.d)), y = G.Y(R.zAt(n.d)); c.fillStyle = n.look.jersey; c.strokeStyle = '#fff'; c.lineWidth = 2.5 * d; c.beginPath(); c.arc(x, y, (big ? 7 : 4.5) * d, 0, 7); c.fill(); c.stroke(); if (big) { c.font = `700 ${12 * d}px Barlow, sans-serif`; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 3 * d; const t = n.name.replace(/^🌐 /, ''); c.strokeText(t, x + 9 * d, y - 8 * d); c.fillText(t, x + 9 * d, y - 8 * d); } }
  if (S.pacer) { c.fillStyle = '#b06cf0'; c.beginPath(); c.arc(G.X(R.xAt(S.pacer.d)), G.Y(R.zAt(S.pacer.d)), 3.5 * d, 0, 7); c.fill(); }
  // Bereits gefahrener Teil: kräftig orange über der gelben Strecke (Rundkurs ab der 2. Runde ganz, darüber die aktuelle Runde)
  if (profile.miniDriven !== false && (S.odo > 5 || S.dist > 5)) { const st = big ? 2 : 3, drv = to => { c.beginPath(); for (let i = 0, n = Math.min(R.N, Math.floor(to / R.step)); i <= n; i += st) { const x = G.X(R.x[i]), y = G.Y(R.z[i]); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.lineTo(G.X(R.xAt(to)), G.Y(R.zAt(to))); c.stroke(); };
    c.save(); c.lineJoin = c.lineCap = 'round'; c.lineWidth = (big ? 4.5 : 3.4) * d;
    if (R.loop && S.lap > 0) { c.strokeStyle = 'rgba(255,106,61,.45)'; drv(R.total); }
    c.strokeStyle = '#ff6a3d'; drv(S.dist); c.restore(); }
  // eigene Position mit Blickrichtung
  const px = G.X(R.xAt(S.dist)), py = G.Y(R.zAt(S.dist)), hd = R.headAt(S.dist);
  // eigene Position: pulsierender Lichthof (auf der kleinen Karte besonders groß)
  { const pr = (big ? 16 : 13) * d * (1 + .18 * Math.sin(performance.now() / 260)), gl = c.createRadialGradient(px, py, 0, px, py, pr); gl.addColorStop(0, 'rgba(255,140,80,.95)'); gl.addColorStop(.45, 'rgba(255,106,61,.45)'); gl.addColorStop(1, 'rgba(255,106,61,0)'); c.fillStyle = gl; c.beginPath(); c.arc(px, py, pr, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2 * d; c.beginPath(); c.arc(px, py, (big ? 8 : 6.5) * d, 0, 7); c.stroke(); }
  c.save(); c.translate(px, py); c.rotate(hd); c.fillStyle = '#ff6a3d'; c.strokeStyle = '#fff'; c.lineWidth = 1.5 * d; const k = big ? 1.4 : 1;
  c.beginPath(); c.moveTo(0, -9 * d * k); c.lineTo(6 * d * k, 6 * d * k); c.lineTo(-6 * d * k, 6 * d * k); c.closePath(); c.fill(); c.stroke(); c.restore();
  if (big && S.mapPick != null) { const x = G.X(R.xAt(S.mapPick)), y = G.Y(R.zAt(S.mapPick)); c.strokeStyle = '#3fa7f5'; c.lineWidth = 3 * d; c.beginPath(); c.arc(x, y, 9 * d, 0, 7); c.stroke(); c.fillStyle = '#3fa7f5'; c.beginPath(); c.arc(x, y, 3 * d, 0, 7); c.fill(); }
}
// Große Karte, hineingezoomt: passende Kacheln in voller Schärfe darüberlegen (aus dem Speicher, fehlende nachladen)
let tileT = 0;
function liveTiles(R, G, c, style) {
  const T = S.osmT; if (!T) { import('../osmtiles.js').then(m => { S.osmT = m; drawBigMap(); }); return; }
  const M = 111320, geo = R.geo, ll = (x, z) => [geo.lat0 - z / M, geo.lon0 + x / geo.kx], loc = (lat, lon) => [(lon - geo.lon0) * geo.kx, -(lat - geo.lat0) * M];
  const [aLat, aLon] = ll(...G.inv(0, 0)), [bLat, bLon] = ll(...G.inv(G.w, G.h));
  const mpp = 1 / G.s * G.d, z = Math.max(3, Math.min(T.STYLES[style]?.max || 17, Math.round(Math.log2(156543 * Math.cos(geo.lat0 * Math.PI / 180) / Math.max(.1, mpp)))));
  const tx0 = Math.floor(T.lon2x(aLon, z)), tx1 = Math.floor(T.lon2x(bLon, z)), ty0 = Math.floor(T.lat2y(aLat, z)), ty1 = Math.floor(T.lat2y(bLat, z));
  if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) > 60) return;
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const bm = T.ready(style, z, tx, ty);
    if (!bm) { T.tile(style, z, tx, ty).then(b => { if (b) { clearTimeout(tileT); tileT = setTimeout(() => S && drawBigMap(), 120); } }); continue; }
    const [x0, z0] = loc(T.y2lat(ty, z), T.x2lon(tx, z)), [x1, z1] = loc(T.y2lat(ty + 1, z), T.x2lon(tx + 1, z));
    c.drawImage(bm, G.X(x0), G.Y(z0), G.X(x1) - G.X(x0) + .5, G.Y(z1) - G.Y(z0) + .5);
  }
}
function drawBigMap() {
  if (!S || $('#bigMap', S.el).hidden) return;
  drawRouteMap($('#bmCanvas', S.el), true);
  const R = S.route, n = 300, dist = [], ele = []; for (let i = 0; i <= n; i++) { const d = R.total * i / n; dist.push(d); ele.push(R.eleAt(d)); }
  profileChart($('#bmProf', S.el), dist, ele, { pos: S.dist, ghost: S.mapPick, climbs: R.climbs });
  if (S.mapPick != null) { const d = S.mapPick; $('#bmInfo', S.el).textContent = `Ziel: km ${fmtKm(d)} · ${Math.round(R.eleAt(d))} m ü. NN · ${R.gradeAt(d).toFixed(1).replace('.', ',')} %${R.townAt(d) ? ' · ' + R.townAt(d).name : ''}`; $('#bmGo', S.el).disabled = false; }
}
// Zoomen um einen Punkt (Pixel in Canvas-Koordinaten), Standard: Mitte
function zoomMap(f, px, py) {
  const cv = $('#bmCanvas', S.el), G = mapGeo(cv); px ??= G.w / 2; py ??= G.h / 2;
  const [wx, wz] = G.inv(px, py), nz = clamp((S.mz || 1) * f, 1, 40);
  if (nz === 1) { S.mz = 1; S.mc = null; drawBigMap(); return; }
  const k = (S.mz || 1) / nz; // Punkt unter dem Finger bleibt stehen
  S.mc = [wx + (G.cx - wx) * k, wz + (G.cz - wz) * k]; S.mz = nz; drawBigMap();
}
function bindMapZoom(cv) {
  const pts = new Map(); let last = null, pinch = 0, moved = 0;
  const pos = e => { const r = cv.getBoundingClientRect(), k = cv.width / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
  cv.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = pos(e); zoomMap(Math.exp(-e.deltaY * .0015), x, y); }, { passive: false });
  cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, pos(e)); last = pos(e); moved = 0; S.mapDragged = false; if (pts.size === 2) { const [p, q] = [...pts.values()]; pinch = Math.hypot(p[0] - q[0], p[1] - q[1]); } });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; const p = pos(e); pts.set(e.pointerId, p);
    if (pts.size === 2) { const [a, b] = [...pts.values()], dd = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomMap(dd / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = dd; S.mapDragged = true; return; }
    if ((S.mz || 1) <= 1) return;
    const G = mapGeo(cv), dx = p[0] - last[0], dy = p[1] - last[1]; moved += Math.abs(dx) + Math.abs(dy); last = p;
    if (moved > 8 * G.d) { cv.setPointerCapture?.(e.pointerId); S.mapDragged = true; S.mc = [G.cx - dx / G.s, G.cz - dy / G.s]; drawBigMap(); }
  });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.style.touchAction = 'none';
}
function mapClick(e, kind) {
  const R = S.route, cv = e.currentTarget, rect = cv.getBoundingClientRect(), dpr = cv.width / rect.width, mx = (e.clientX - rect.left) * dpr, my = (e.clientY - rect.top) * dpr;
  if (kind === 'prof') S.mapPick = clamp(mx / cv.width, 0, 1) * R.total;
  else { const G = mapGeo(cv); let best = -1, bd = Infinity; for (let i = 0; i <= R.N; i++) { const dd = (G.X(R.x[i]) - mx) ** 2 + (G.Y(R.z[i]) - my) ** 2; if (dd < bd) { bd = dd; best = i; } } if (Math.sqrt(bd) > 40 * G.d) return; S.mapPick = best * R.step; }
  S.mapPick = clamp(S.mapPick, 0, R.total - 30); drawBigMap();
}
// Beamen: an eine andere Stelle springen. Gefahrene Distanz zählt weiter, Bestzeiten dieser Fahrt werden nicht gewertet.
async function beam(d) {
  const R = S.route; closeMap(); sound.whoosh();
  $('#load', S.el).hidden = false; $('#loadTxt', S.el).textContent = 'Beamen …';
  await new Promise(r => setTimeout(r, 30));
  S.dist = d; S.lastE = null; S.beamed = true; S.gateFor = null; S.world.setGate(null);
  for (const c of [...S.climbs, ...S.sprints]) c.state = d > c.from ? 'done' : 'pending';
  if (S.pacer) S.pacer.d = d;
  if (S.npcOn) { for (const n of S.field) { if (n.remote) continue; const off = (n.i % 2 ? 1 : -1) * (20 + (n.i * 37) % 300); n.d = R.loop ? ((d + off) % R.total + R.total) % R.total : clamp(d + off, 0, R.total - 10); n.v = S.v; n.gap = gapOf(R, n.d, d); } }
  S.world.clearTraffic?.(); S.world.camInit = false; S.world.preload(d); setTimeout(() => S?.live?.sendNow(), 50);
  reveal(); flash('Gebeamt nach km ' + fmtKm(d), 1800);
}
function updNpcBtn() { const l = S?.el && $('#tNpcL', S.el), r = S?.el && $('#riders', S.el); if (l) l.textContent = S.npcOn ? 'Feld an' : 'Feld aus'; if (r) r.hidden = !S.npcOn && !S.fg?.length; }
function togglePause() {
  if (S.state === 'riding' || S.state === 'auto') { S.state = 'paused'; flash('Pause'); }
  else if (S.state === 'paused') { S.state = 'riding'; flash('Weiter'); }
  else if (S.state === 'ready') { begin(); }
  $('#tPause', S.el).innerHTML = (S.state === 'paused' ? ICON.play + '<span>Weiter</span>' : ICON.pause + '<span>Pause</span>');
  endHint(S.state === 'paused');
}
// Beim Stehenbleiben den Beenden-Knopf hervorheben; Enter beendet dann. Nicht fokussieren: sonst würde die Leertaste
// (Pause/Weiter) den fokussierten Knopf auslösen und statt weiterzufahren den Beenden-Dialog öffnen.
function endHint(on) {
  const b = S && $('#tEnd', S.el); if (!b) return;
  b.classList.toggle('pulse', on);
  if (document.activeElement === b) b.blur();
}
/* ---------- Zuschauer-Link: Stand senden, Anfeuerungen zeigen ---------- */
async function watchPush(p3) {
  const M = window.__watchMod ||= await import('../watch.js');
  // Fernseher-Bild: solange der Link aktiv ist, auf Fernseher warten und ihnen das Bild der Fahrt senden
  if (M.W.token !== S.tvTok) { S.tvTok = M.W.token; const T = await import('../tvstream.js'); if (M.W.token) T.startSender(M.W.token, () => { const v = $('#rideVid', S.el); if (S.videoOn && v?.captureStream) return v.captureStream(); return $('#gl', S.el)?.captureStream?.(24); }); else T.stopSender(); }
  if (!M.W.token) return;
  const R = S.route; if (!R.prof) { R.prof = []; for (let i = 0; i <= 80; i++) R.prof.push(Math.round(R.eleAt(R.total * i / 80))); }
  const cheers = await M.pushWatch({ state: S.finished ? 'ended' : S.state, route: R.name, total: Math.round(R.total), loop: !!R.loop, d: Math.round(S.dist), odo: Math.round(S.odo), t: Math.round(S.t), p: Math.round(p3), v: +(S.v * 3.6).toFixed(1), asc: Math.round(S.asc), grade: +R.gradeAt(S.dist).toFixed(1), hr: live.heart ?? null, cad: live.cadence != null ? Math.round(live.cadence) : null, prof: R.prof, wo: S.wo ? S.wo.name : null,
    iv: S.wo && S.wi && !S.wi.done ? { i: S.wi.i + 1, n: S.wo.segs.length, left: Math.round(S.wi.left), tg: S.target ? Math.round(S.target) : null, txt: S.wo.segs[S.wi.i]?.text || '' } : null, ftp: profile.ftp });
  for (const [i, c] of cheers.entries()) setTimeout(() => { if (!S?.alive) return; flash(`${c.e} ${c.n ? c.n + ' feuert dich an!' : 'Anfeuerung!'}`, 2200); const f = document.createElement('div'); f.className = 'cheerfly'; f.textContent = c.e; f.style.left = (20 + Math.random() * 60) + '%'; S.el.querySelector('.ridewrap')?.appendChild(f); setTimeout(() => f.remove(), 2600); }, i * 900);
}
/* ---------- Videofahrt: eigenes Video statt 3D-Welt ---------- */
async function videoSetup(S, el) {
  const V = await import('../video.js'), R = S.route, vid = $('#rideVid', el), box = document.createElement('div');
  box.className = 'vidload card'; document.body.appendChild(box); S.vbox = box; // außerhalb der HUD-Anordnung
  const show = async file => {
    if (!file) return;
    if (R.video.size && file.size !== R.video.size && !(await dialog({ title: 'Anderes Video?', html: `<p class="muted">Die gewählte Datei (${esc(file.name)}) ist nicht die gespeicherte (${esc(R.video.name)}). Trotzdem verwenden?</p>`, buttons: [{ label: 'Nein', value: false }, { label: 'Verwenden', value: true, cls: 'pri' }] }))) return;
    if (S.vurl) URL.revokeObjectURL(S.vurl);
    S.vurl = URL.createObjectURL(file); vid.src = S.vurl;
    vid.onloadedmetadata = () => {
      S.vsync = new V.VideoSync(vid, R.vraw, R.total, R.video); vid.hidden = false; S.videoOn = true; S.el.querySelector('.ridewrap')?.classList.add('vmode'); box.remove();
      vid.currentTime = Math.max(0, R.video.offset || 0); flash('🎬 Video bereit · Taste V: Video/3D', 2200);
    };
    vid.onerror = () => toast('Video lässt sich nicht abspielen', 5000);
  };
  const remembered = await V.hasRemembered(R.id);
  box.innerHTML = `<b>🎬 Videofahrt</b><span class="small muted">${esc(R.video.name)} · ${Math.round(R.video.dur / 60)} min</span><div class="row"><button class="btn sm pri" id="vLoad">${remembered ? 'Video laden' : 'Video auswählen'}</button><button class="btn sm ghost" id="v3d">Ohne Video (3D)</button></div>`;
  box.querySelector('#vLoad').onclick = async () => { const f = (remembered && await V.openRemembered(R.id)) || (await V.pickVideo())?.file; await show(f); };
  box.querySelector('#v3d').onclick = () => box.remove();
  S.videoToggle = () => { if (!S.vsync) return; S.videoOn = !S.videoOn; vid.hidden = !S.videoOn; if (!S.videoOn) vid.pause(); S.el.querySelector('.ridewrap')?.classList.toggle('vmode', S.videoOn); flash(S.videoOn ? '🎬 Video' : '🌍 3D-Welt', 1000); };
}
/* ---------- Tagesform vor dem Workout: passt Intensität und Dauer an ---------- */
const FORMS = [['top', '💪', 'Top fit', 3], ['ok', '🙂', 'Normal', 0], ['tired', '😴', 'Müde', -7], ['legs', '🦵', 'Beine schwer', -10], ['short', '⏱️', 'Wenig Zeit', 0]];
const FORM_TXT = { top: 'Ausgeruht und motiviert', ok: 'Ganz normal', tired: 'Wenig Schlaf, etwas schlapp', legs: 'Muskelkater oder schwere Beine', short: 'Heute nur kurz Zeit' };
// Kleines Profil des Workouts (Balken je Abschnitt, Farbe nach Zone)
function woProfile(wo, off = 0) {
  const segs = wo.segs || [], tot = segs.reduce((a, g) => a + g.dur, 0) || 1, W = 300, H = 46; let x = 0;
  return `<svg class="fdprof" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${segs.map(g => {
    const w = g.dur / tot * W, a = g.a == null ? .55 : g.a * (1 + off / 100), b = g.b == null ? a : g.b * (1 + off / 100), y1 = H - Math.min(1.6, a) / 1.6 * H, y2 = H - Math.min(1.6, b) / 1.6 * H;
    const out = `<polygon points="${x},${H} ${x},${y1} ${x + w},${y2} ${x + w},${H}" fill="${g.a == null ? '#56606a' : zoneColor((a + b) / 2)}"/>`; x += w; return out; }).join('')}</svg>`;
}
async function dayForm(S) {
  const tot = woTotal(S.wo), mins = [20, 30, 45, 60].filter(m => m * 60 < tot - 120);
  const wrap = document.createElement('div'); wrap.className = 'modal on';
  wrap.innerHTML = `<div class="card dlg formdlg" role="dialog" aria-modal="true" aria-labelledby="formT">
    <div class="fdhead"><h2 id="formT">Wie fühlst du dich heute?</h2><p class="small muted">Das Workout passt sich deiner Tagesform an.</p></div>
    <div id="fdGarmin" hidden></div>
    <div class="fdwo"><div class="row between"><b>${esc(S.wo.name)}</b><span class="small muted num">${Math.round(tot / 60)} min</span></div><div id="fdProf">${woProfile(S.wo)}</div><div class="small fdeff" id="fdEff">wie geplant</div></div>
    <div class="formgrid" role="radiogroup">${FORMS.filter(f => f[0] !== 'short' || mins.length).map(([k, i, l, d]) => `<button class="formbtn ${k === 'ok' ? 'on' : ''}" role="radio" aria-checked="${k === 'ok'}" data-form="${k}"><span class="fdi" aria-hidden="true">${i}</span><span class="fdl"><b>${l}</b><small>${FORM_TXT[k]}</small></span><em class="fdchip ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${k === 'short' ? 'kürzer' : k === 'legs' ? d + ' %, ohne Spitzen' : d ? (d > 0 ? '+' : '') + d + ' %' : 'wie geplant'}</em></button>`).join('')}</div>
    <div class="formmins" id="formMins" hidden><span class="small muted">Wie viel Zeit hast du?</span><div class="row">${mins.map(m => `<button class="btn sm" data-min="${m}">${m} min</button>`).join('')}</div></div>
    <div class="fdfoot"><label class="chk small"><input type="checkbox" id="fdNever"> Nicht mehr fragen <span class="muted">(Einstellungen › Fahrt &amp; Ton)</span></label>
      <div class="row end"><button class="btn ghost" data-form="skip">Überspringen</button><button class="btn pri" data-go>Los geht’s</button></div></div></div>`;
  document.body.appendChild(wrap);
  let cur = 'ok', curMin = null;
  const sel_ = k => {
    cur = k; wrap.querySelectorAll('.formbtn').forEach(x => { const on = x.dataset.form === k; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
    wrap.querySelector('#formMins').hidden = k !== 'short';
    const f = FORMS.find(x => x[0] === k), eff = wrap.querySelector('#fdEff');
    let wo = S.wo; if (k === 'legs') wo = { ...wo, segs: wo.segs.map(g => g.a == null ? g : { ...g, a: Math.min(g.a, 1.05), b: Math.min(g.b, 1.05) }) };
    if (k === 'short' && curMin) wo = shortenWorkout(S.wo, curMin * 60);
    wrap.querySelector('#fdProf').innerHTML = woProfile(wo, f[3]);
    eff.textContent = k === 'short' ? (curMin ? `auf ${curMin} min gekürzt` : 'Zeit wählen') : f[3] ? `Intensität ${f[3] > 0 ? '+' : ''}${f[3]} %${k === 'legs' ? ', keine Spitzen über 105 % FTP' : ''}` : 'wie geplant';
    wrap.querySelector('[data-go]').disabled = k === 'short' && !curMin;
  };
  wrap.querySelector('[data-go]').focus();
  // Garmin (falls verbunden): Werte der letzten Nacht zeigen und eine Tagesform vorschlagen, solange noch nichts gewählt ist
  let touched = false;
  import('../garmin.js').then(async G => { const c = await G.cfg(); if (!c?.key || c.form === false) return;
    const w = await G.wellness(), h = G.wellnessHtml(w), box = wrap.querySelector('#fdGarmin'); if (!h || !wrap.isConnected) return;
    const sg = G.suggest(w), lbl = FORMS.find(f => f[0] === sg?.form)?.[2];
    box.innerHTML = `<div class="small muted">⌚ Garmin, letzte Nacht</div>${h}${sg && sg.form !== 'ok' ? `<div class="small fdsug">Vorschlag: <b>${lbl}</b>${sg.why.length ? ' – ' + sg.why.join(', ') : ''}</div>` : ''}`; box.hidden = false;
    if (sg && !touched && sg.form !== 'ok') sel_(sg.form); }).catch(() => { });
  return new Promise(res => {
    const done = k => { if (wrap.querySelector('#fdNever').checked) { profile.askForm = false; saveProfile(); toast('Tagesform-Abfrage aus – wieder einschalten unter Einstellungen › Fahrt & Ton', 4000); } wrap.remove(); removeEventListener('keydown', key); if (k && k !== 'skip' && k !== 'ok') applyForm(S, k, curMin); res(); };
    const key = e => { if (e.key === 'Escape') done(null); else if (e.key === 'Enter' && !e.target.closest('button,input')) { e.preventDefault(); done(cur); } }; addEventListener('keydown', key);
    wrap.onclick = e => {
      const m = e.target.closest('[data-min]'); if (m) { curMin = +m.dataset.min; wrap.querySelectorAll('[data-min]').forEach(x => x.classList.toggle('pri', x === m)); sel_('short'); return; }
      if (e.target.closest('[data-go]')) return done(cur);
      const b = e.target.closest('[data-form]'); if (!b) return; touched = true;
      if (b.dataset.form === 'skip') return done('skip');
      sel_(b.dataset.form); if (e.detail === 2 && b.dataset.form !== 'short') done(cur);
    };
  });
}
function applyForm(S, k, min) {
  const f = FORMS.find(x => x[0] === k); if (!f) return;
  S.wOff = clamp(S.wOff + f[3], -40, 40);
  if (k === 'legs') S.wo = { ...S.wo, segs: S.wo.segs.map(g => g.a == null ? g : { ...g, a: Math.min(g.a, 1.05), b: Math.min(g.b, 1.05) }) }; // keine Spitzen über 105 % FTP
  if (k === 'short' && min) S.wo = shortenWorkout(S.wo, min * 60);
  S.formMsg = `${f[1]} ${f[2]}${f[3] ? ': Intensität ' + (f[3] > 0 ? '+' : '') + f[3] + ' %' : ''}${k === 'short' && min ? ': auf ' + min + ' min gekürzt' : ''}${k === 'legs' ? ', keine Spitzen über 105 %' : ''}`;
}
// Ein-/Ausfahren bleiben, der Hauptteil wird gleichmäßig gestaucht (Intervalle bleiben erkennbar, mind. 15 s)
export function shortenWorkout(w, target) {
  const segs = w.segs.map(g => ({ ...g })), tot = segs.reduce((a, g) => a + g.dur, 0); if (tot <= target) return w;
  const edge = segs.length > 2 ? [0, segs.length - 1] : [], keep = edge.reduce((a, i) => a + Math.min(segs[i].dur, 600), 0);
  edge.forEach(i => segs[i].dur = Math.min(segs[i].dur, 600));
  const mid = segs.filter((_, i) => !edge.includes(i)), midTot = mid.reduce((a, g) => a + g.dur, 0), k = Math.max(.1, (target - keep) / midTot);
  for (const g of mid) g.dur = Math.max(15, Math.round(g.dur * k));
  return { ...w, segs, name: w.name + ' (kurz)' };
}
// Mitfahrer (Bots) fahren auch weiter, wenn du pausierst oder stehst – nur beim Rennen warten sie auf den Start
const npcRun = () => S.state === 'riding' || (!S.race && !S.finished && !S.parked);
// Fahrt geöffnet: offene Apps über den Echtzeitkanal (sofort), geschlossene per Push. Der Weg über den Push-Dienst dauert ein paar
// Sekunden, deshalb schon beim Öffnen; beim Losfahren noch einmal, falls es vorher nicht ging (Bremse in pushLive).
function announce(route) {
  const go = () => {
    if (!online?.user || (S?.alive && S.offline)) return; import('../push.js').then(P => P.pushLive(route.name)).catch(() => { });
    if (!S?.alive || S.state === 'ready') putLive({ state: 'ready', since: Date.now(), route: route.name, routeId: route.id, total: route.total, loop: route.loop, pos: 0, odo: 0, t: 0, p: 0, hr: null, cad: null, v: 0, asc: 0, kj: 0, np: 0, grade: 0, rc: { gear: false, wo: false, trim: false }, dev: syncState.device?.id, devName: syncState.device?.name, tab: TAB }, { store: false });
  };
  if (online.ready) go(); else { const off = bus.on('online', () => { off(); go(); }); setTimeout(() => off(), 30000); }
}
// Videoanruf oder Chat über der Fahrt: Grafikkarte und Prozessor teilen sich die Arbeit. Dann ohne Unschärfe hinter den Anzeigen,
// beim Anruf zusätzlich die Welt schonen (world.setLoad) und, wenn es trotzdem nicht reicht, ruhige 30 statt schwankender Bilder.
function loadCheck() {
  if (!S?.alive) return; const on = !S.parked, call = on && !!document.querySelector('.callwin'), chat = on && !!document.querySelector('.modal.ridechat'), w = S.world;
  if (w && !!w.loadOn !== call) w.setLoad(call);
  if (call !== !!S.callOn) { S.callOn = call; S.callT = performance.now(); import('../call.js').then(C => C.setEco(call)).catch(() => { }); if (!call) S.pace.calm = false; }
  if (call && !S.pace.calm && performance.now() - S.callT > 4000 && w?.frameAvg > S.pace.target * 1.35) { S.pace.calm = true; w.frameAvg = null; }
  if (w?.lagging?.()) S.plainHud = true; // Gerät am Limit: Unschärfe bleibt für diese Fahrt aus
  document.body.classList.toggle('rideload', call || chat || (on && !!S.plainHud));
}
// Ladeanzeige erst wegnehmen, wenn die Welt gezeichnet, die Umgebung geladen und die Anzeigen gefüllt sind (sonst sieht man kurz
// nur Himmel und leere Kästen). Spätestens nach 8 s, damit nie jemand hängen bleibt.
function reveal(first) {
  const Sx = S, t0 = performance.now(), n0 = S.drawn || 0, l = $('#load', S.el); S.shown = false;
  const iv = setInterval(() => {
    if (S !== Sx || !S?.alive) return clearInterval(iv);
    const n = (S.drawn || 0) - n0, late = performance.now() - t0 > 8000; if (!late && !(S.videoOn ? n >= 1 : n >= 3 && !S.world?.chunkLeft)) return;
    clearInterval(iv); S.shown = true; if (!l) return; if (first) { l.classList.add('out'); setTimeout(() => { l.hidden = true; l.classList.remove('out'); }, 300); } else l.hidden = true;
  }, 50);
}
function begin() { import('../ridedone.js').catch(() => { }); announce(S.route); import('../rideguard.js').then(G => G.guardRide(() => !!S && (S.parked || S.state === 'riding' || S.state === 'paused' || S.samples.length > 0), t => flash(t, 1800))).catch(() => { }); S.state = 'riding'; S.startWall = Date.now(); $('#startCard', S.el).hidden = true; flash(S.race ? '🏁 Rennen läuft!' : S.formMsg ? S.formMsg : S.planAdaptMsg ? `Plan angepasst: Intensität ${100 + S.wOff} %` : 'Los geht’s!', 1800); }

let bannerT = 0;
function flash(txt, ms = 1600) { const b = $('#banner', S?.el); if (!b) return; b.textContent = txt; b.classList.add('show'); requestAnimationFrame(layout); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('show'), ms); }
function xpPop(txt) { if (profile.xpPops === false) return; const f = $('#xpFloat', S.el); if (!f) return; const s = document.createElement('span'); s.textContent = txt; f.appendChild(s); setTimeout(() => s.remove(), 1600); }
// Länger außerhalb der Zielzone (Watt oder Trittfrequenz): klarer Hinweis, was zu tun ist. Einmal pro Sekunde.
// Nach 12 s außerhalb (Ruhezeit danach 25 s), nicht in den ersten 8 s eines Intervalls und nicht im Countdown.
function zoneCoach() {
  const Z = S.zc ??= { w: 0, c: 0, wd: 0, cd: 0, at: -99 }, wi = S.wi;
  if (profile.zoneHints === false || !wi || wi.done || S.state !== 'riding' || !live.fresh) { Z.w = Z.c = 0; return; }
  const into = wi.g.dur - wi.left; if (into < 8 || wi.left < 6) { Z.w = Z.c = 0; return; }
  const cad = live.cadence, cr = cadRange(wi.g), pw = S.p3.length ? S.p3.slice(-5).reduce((a, b) => a + b, 0) / Math.min(5, S.p3.length) : 0;
  const tgt = wi.target != null ? wi.target * profile.ftp * (1 + S.wOff / 100) : null;
  // Trittfrequenz
  const cd = cad == null || !cr ? 0 : cad < cr[0] - 3 ? -1 : cad > cr[1] + 5 ? 1 : 0;
  Z.c = cd && cd === Z.cd ? Z.c + 1 : cd ? 1 : 0; Z.cd = cd;
  // Watt: nur wenn man sie selbst bestimmt (ERG aus/virtuelle Gänge); im ERG regelt der Trainer, dort hilft die Kadenz
  const free = !!S.ergOff;
  const wd = !free || !tgt ? 0 : pw < tgt * .9 ? -1 : pw > tgt * 1.1 ? 1 : 0;
  Z.w = wd && wd === Z.wd ? Z.w + 1 : wd ? 1 : 0; Z.wd = wd;
  // ERG: Leistung bricht ein, weil zu langsam getreten wird
  const ergLow = !free && tgt && pw < tgt * .85 && cad != null && cad < (cr ? cr[0] : 80);
  if (S.t - Z.at < 25) return;
  let m = null;
  if (Z.w >= 12) m = wd < 0 ? [`⬆️ Mehr Watt: ${Math.round(tgt)} W Ziel, gerade ${Math.round(pw)} W – hochschalten oder fester treten`, `Mehr Watt, Ziel ${Math.round(tgt)}`] : [`⬇️ Weniger Watt: ${Math.round(tgt)} W Ziel, gerade ${Math.round(pw)} W – runterschalten`, `Etwas weniger Watt, Ziel ${Math.round(tgt)}`];
  else if (Z.c >= 12) m = cd < 0 ? [`🔄 Schneller treten: ${cr[0]}–${cr[1]} U/min, gerade ${Math.round(cad)}${free ? ' – leichter schalten' : ''}`, `Schneller treten, ${cr[0]} bis ${cr[1]}`] : [`🔄 Langsamer treten: ${cr[0]}–${cr[1]} U/min, gerade ${Math.round(cad)}${free ? ' – schwerer schalten' : ''}`, `Etwas ruhiger treten, ${cr[0]} bis ${cr[1]}`];
  else if (ergLow && Z.c >= 6) m = [`🔄 Trittfrequenz hoch, dann kommt die Leistung: Ziel ${cr ? cr[0] + '–' + cr[1] : '85–95'} U/min`, 'Trittfrequenz erhöhen'];
  if (!m) return;
  Z.at = S.t; Z.w = Z.c = 0; flash(m[0], 3800); say(m[1], 'coach'); sound.warn?.();
}

// Pfeil „von … bis“ gezeichnet statt als Schriftzeichen (fehlt in der App-Schrift, Ersatzschriften stellen ihn verschieden dar)
const arrowHtml = t => esc(t).replace(' → ', '<span class="warr" aria-label="bis"></span>');
// Nächstes Intervall ankündigen: Watt, Trittfrequenz, Dauer und Anweisung
function segInfo(g) {
  const k = 1 + S.wOff / 100, ftp = profile.ftp, cr = cadRange(g);
  const w = g.a == null ? 'frei fahren' : Math.abs(g.b - g.a) > .03 ? `${Math.round(g.a * ftp * k)} → ${Math.round(g.b * ftp * k)} W` : `${Math.round((g.a + g.b) / 2 * ftp * k)} W`;
  const pct = g.a == null ? '' : ` · ${Math.round((g.a + g.b) / 2 * 100 * k)} %`;
  return { w, pct, cad: cr ? `${cr[0]}–${cr[1]} rpm` : '', dur: fmtT(g.dur), text: g.text || '' };
}
// Kurzer Ansporn passend zum nächsten Intervall
const MOT = {
  last: ['Letztes Intervall – alles rein!', 'Endspurt! Gleich hast du es geschafft.', 'Ein letztes Mal – zeig, was du kannst!'],
  hard: ['Jetzt wird es hart – du schaffst das!', 'Kurz und stark – volle Konzentration!', 'Beißen! Genau das macht dich schneller.', 'Kopf runter, Druck aufs Pedal!'],
  thr: ['Schwelle: gleichmäßig und stark.', 'Rhythmus finden und Druck halten!', 'Ruhig atmen, stark treten.'],
  tempo: ['Tempo halten, Schultern locker.', 'Schön gleichmäßig – du machst das gut.', 'Rund treten, Kraft sparen.'],
  easy: ['Durchatmen – das hast du dir verdient!', 'Locker treten, trinken, erholen.', 'Lass die Beine kurz ausruhen.'],
  free: ['Frei fahren – dein Tempo!', 'Jetzt bestimmst du das Tempo.'],
};
// Zwischendurch anfeuern: etwa alle 2–4 Minuten ein Spruch passend zum Intervall und zur Leistung (nicht kurz nach
// einem Wechsel, nicht kurz vor dem nächsten, nicht während Vorschau oder Countdown). Abschaltbar mit den Workout-Ansagen.
// Technik-Tipps (auch für Klickpedale), ab und zu in ruhigeren Abschnitten
const TIPS = ['🦶 Klickpedale: Ferse leicht nach unten, als würdest du Dreck vom Schuh streifen – so ziehst du unten rund durch.',
  '🦶 Klickpedale: oben über den Totpunkt die Knie nach vorne schieben, nicht nur nach unten drücken.',
  '🦶 Klickpedale: Zehen in den Schuhen locker lassen – verkrampfte Füße kosten Kraft und machen taub.',
  '🦶 Klickpedale: im Stehen das Gewicht über die Pedale, Hüfte leicht nach vorn – nicht an den Lenker hängen.',
  '🦵 Knie über dem Pedal führen, nicht nach außen kippen lassen – schont die Gelenke.',
  '🧘 Schultern runter, Ellenbogen leicht gebeugt, Griff locker – Kraft kommt aus Beinen und Rumpf.',
  '🫁 Tief in den Bauch atmen, nicht flach in die Brust – mehr Sauerstoff bei gleicher Anstrengung.',
  '🔄 Runder Tritt: drücken, nach hinten ziehen, anheben, nach vorne schieben – wie ein Ziffernblatt.',
  '💧 Alle 15–20 Minuten ein paar Schlucke trinken, auch wenn du noch keinen Durst hast.',
  '🍌 Bei Einheiten über 75 Minuten: etwas Kohlenhydrate einplanen (Banane, Riegel, Gel).',
  '🌬️ Ventilator aufs Gesicht und den Oberkörper – kühler heißt mehr Leistung.',
  '🪑 Sattelhöhe: Bein unten fast gestreckt, Knie leicht gebeugt. Wippt die Hüfte, ist der Sattel zu hoch.',
  '👀 Blick nach vorn, Nacken locker – nicht ständig nach unten auf die Zahlen schauen.',
  '⚙️ Lieber leichter treten und schneller kurbeln als schwer drücken – schont die Muskeln für später.'];
// Endspurt-Rufe in den letzten Sekunden harter Stufen
const FINAL = ['Letzte Sekunden – alles raus! 🔥', 'Gleich geschafft, nicht nachlassen!', 'Nur noch ein paar Umdrehungen!', 'Zieh durch – du hast es fast!', 'Finale! Jetzt zählt es!'];
const CHEER = {
  hard: ['Beißen! Jede Sekunde zählt.', 'Stark – genau dafür trainierst du!', 'Atmen, Druck aufs Pedal, du schaffst das!', 'Hart, aber du bist härter.', 'Kopf runter, Beine machen den Rest!', 'Das ist der Moment, in dem du besser wirst!', 'Schmerz ist nur Schwäche, die den Körper verlässt.', 'Nicht nachdenken – treten!', 'Du hast schon Härteres geschafft.', 'Ruhig atmen, Oberkörper still, alles in die Pedale!', 'Jede Umdrehung bringt dich näher ans Ziel!', 'Genau hier wächst deine Form.'],
  thr: ['Schön an der Schwelle bleiben – das macht dich schneller.', 'Gleichmäßig, du hast das im Griff.', 'Konzentriert bleiben, sauberer Tritt.', 'Das ist dein Tempo – halten!', 'Rhythmus finden und einfach drin bleiben.', 'Das brennt ein bisschen – genau richtig.', 'Stark! So baust du deine FTP auf.', 'Gleichmäßig atmen: zwei Tritte ein, zwei Tritte aus.'],
  tempo: ['Läuft richtig gut!', 'Locker im Oberkörper, kräftig in den Beinen.', 'Schön rund treten – weiter so.', 'Du sammelst gerade wertvolle Kilometer.'],
  easy: ['Gut erholen, gleich geht es weiter.', 'Trinken nicht vergessen!', 'Schultern locker lassen, ruhig atmen.', 'Erholung gehört zum Training – genieß sie.'],
  half: ['Halbzeit in diesem Intervall!', 'Die Hälfte ist geschafft – dranbleiben!'],
  ontarget: ['Perfekt im Ziel – genau so!', 'Punktlandung bei der Leistung, top!'],
  low: ['Ein bisschen mehr Druck – du kannst das!', 'Komm, noch ein paar Watt drauf!'],
  late: ['Mehr als die Hälfte des Workouts ist geschafft!', 'Du bist schon weit gekommen – zieh es durch!'],
};
// Noch mehr (und verrücktere) Sprüche – werden an die Listen oben angehängt
CHEER.hard.push('Deine Oberschenkel schreiben gerade Geschichte!', 'Jetzt kocht das Laktat – und du bist der Koch! 👨‍🍳', 'Die Kurbel hat Angst vor dir.', 'Schmerz ist nur Schwäche, die den Körper verlässt – lass sie raus!', 'Irgendwo zittert gerade ein Profi, weil du so trittst.', 'Wattmonster aktiviert! 🦖', 'Deine Beine: Raketentriebwerk. Dein Kopf: Startknopf. GO!', 'Das Sofa ruft – ignorier es!', 'Du bist eine Watt-Kanone – feuer!', 'Heute ist kein Ruhetag – heute ist Heldentag!', 'Stell dir vor, hinter dir fährt ein Bär. Ein schneller Bär. 🐻', 'Die Schwerkraft hat heute frei – zieh!', 'Jeder Tritt ein Stück Legende.', 'Mehr Druck! Die Pedale können das ab.', 'Wenn es brennt, wächst du gerade.');
CHEER.thr.push('Wie ein Uhrwerk – tick, tack, Watt!', 'Du schwebst an der Schwelle wie ein Profi.', 'Gleichmäßig wie ein Metronom auf Koffein.', 'Hier wird Ausdauer geschmiedet – hammern!', 'Schwelle heißt: Du bestimmst, wo die Grenze ist.', 'Cool bleiben – du bist der Chef im Sattel.');
CHEER.tempo.push('Fühlt sich an wie Rückenwind, oder? 🌬️', 'Kilometerfresser-Modus: aktiv.', 'Du rollst wie geschmiert!', 'Das ist dein Flow – genieß ihn.', 'Lässig und schnell – die perfekte Mischung.', 'Deine Kette singt gerade vor Freude.');
CHEER.easy.push('Kurz ausrollen wie ein Tourprofi nach der Etappe.', 'Erholen ist Training mit Sofa-Gefühl.', 'Beine schütteln, Kopf frei – gleich geht es wieder ab!', 'Durchschnaufen – die nächste Attacke wird legendär.', 'Lächeln nicht vergessen – du bist auf dem Rad! 😄');
CHEER.low.push('Hallo Beine, hier spricht der Kopf: MEHR! 📣', 'Ein paar Watt fehlen noch – hol sie dir!', 'Komm, gib der Kurbel einen Grund zum Schwitzen!', 'Noch ein Gang Mut drauf!');
CHEER.ontarget.push('Präzisionsarbeit – Watt auf den Punkt! 🎯', 'Wie mit dem Lineal gezogen!', 'Treffer! Du fährst wie ein Rechenmeister.');
CHEER.late.push('Der Rest ist nur noch Formsache!', 'Mehr als die Hälfte – ab jetzt geht es bergab (gefühlt)!');
FINAL.push('Alles was du hast – JETZT! 🚀', 'Finale furioso! 🎻', 'Countdown läuft – zünde den Turbo!', 'Die letzten Sekunden gehören dir!', 'Zieh, als gäbe es Kuchen im Ziel! 🍰', 'Vollgas bis zum Schluss – keine Gefangenen!', 'Jetzt oder nie – Attacke!');
MOT.hard.push('Anschnallen – jetzt wird es wild! 🎢', 'Zeit für die Watt-Party!', 'Monster-Intervall voraus – du bist das größere Monster!', 'Jetzt zeigt sich, wer die Kurbel beherrscht!');
MOT.last.push('Großes Finale – lass es krachen! 🎆', 'Das Letzte – und das Beste. Hol es dir!');
MOT.easy.push('Pause verdient – du Maschine!', 'Ausrollen, Krone richten, weiter geht es. 👑');
MOT.thr.push('Schwellen-Zauber: ruhig, stark, unaufhaltsam.');
// Verfolgungsjagd: in harten Intervallen (≥ 102 % FTP, ≥ 20 s) jagt dich etwas Streckentypisches. Trittst du unter dem Ziel,
// holt es auf; hältst du das Ziel, bleibt es zurück. Am Intervallende entkommen = +15 XP. Abschaltbar, unabhängig von Spiel-Extras.
// Fotospot durchfahren: Bild ins Album (nur auf diesem Gerät, je Strecke und Spot das neueste)
async function photoShot(world, i, n) {
  if (S?.world !== world || !S.alive) return;
  try { const c = world.capture(640), img = c.toDataURL('image/jpeg', .72), { kv } = await import('../db.js');
    const A = await kv.get('photoAlbum', {}), id = S.route.id + ':' + i, isNew = !A[id];
    A[id] = { route: S.route.id, name: S.route.name, spot: i, n, date: new Date().toISOString(), img }; await kv.set('photoAlbum', A);
    const got = Object.values(A).filter(p => p.route === S.route.id).length;
    flash(`📸 ${isNew ? 'Neuer Fotospot' : 'Fotospot'} ${got}/${n}`, 2400); sound.gate?.();
  } catch (e) { console.warn('Fotospot', e); }
}
function chaseSeg(wi) {
  if (S.chase) chaseEnd(!S.chase.caught);
  const g = wi?.g; if (!g || profile.chase === false || g.a == null || (g.a + g.b) / 2 < 1.02 || g.dur < 20 || S.videoOn || S.race || !S.wo) return;
  const W = S.world, go = M => { if (S?.world !== W || S.lastSeg !== wi.i || S.chase) return; const [kind, ic, name] = M.chaserFor(S.route.themeKey);
    W.chase ||= M.makeChaser(W, kind); if (W.chase.kind !== kind) return; W.chase.gap = 38; W.chase.show(true);
    S.chase = { seg: wi.i, gap: 38, t: 0, ic, name, caught: false, warnT: 0 };
    flash(`${ic} ${name}: hinter dir – halte dein Ziel!`, 2600); cine(2.6, 6); sound.warn?.();
    const b = $('#chaseBar', S.el); if (b) { b.hidden = false; $('.cb-ic', b).textContent = ic; } };
  import('../worldchase.js').then(go).catch(e => console.warn('Verfolgung', e));
}
function chaseTick(dt, wi, running) {
  const C = S.chase, W = S.world; if (!C || !W.chase) return;
  if (!wi || wi.done || wi.i !== C.seg) { chaseEnd(!C.caught); return; }
  C.t += dt; const b = $('#chaseBar', S.el);
  if (!C.caught && running && C.t > 4 && S.target) { // erst nach 4 s Anlauf zählt die Leistung
    const n = Math.min(10, S.p3.length), p = n ? S.p3.slice(-n).reduce((a, x) => a + x, 0) / n : 0, rel = p / S.target;
    C.gap = clamp(C.gap + clamp((rel - .95) * 25, -5, 3) * dt, 0, 70);
    if (C.gap <= 0) { C.caught = true; C.t = 0; flash(`😱 Erwischt: ${C.ic} ${C.name} – nächstes Mal klappt's!`, 2800); W.shake = Math.max(W.shake || 0, 1.2); sound.warn?.(); }
  }
  // Schulterblick: kommt es näher (25/15/8 m), schwenkt die Kamera kurz nach hinten
  if (!C.caught) { const th = [25, 15, 8].find(x => C.gap < x && !(C.looked ||= {})[x]); if (th) { C.looked[th] = true; cine(1.8, 6); } }
  if (C.caught) C.gap = Math.max(-40, C.gap - 14 * dt); // überholt dich und verschwindet nach vorn
  W.chase.gap = C.gap;
  if (!C.caught && C.gap < 12) { W.shake = Math.max(W.shake || 0, .25 * (1 - C.gap / 12)); if (S.t - C.warnT > 4) { C.warnT = S.t; sound.warn?.(); } }
  if (b) { const k = clamp(C.gap / 60, 0, 1); $('.cb-fill', b).style.width = (k * 100).toFixed(1) + '%'; $('.cb-m', b).textContent = C.caught ? 'erwischt' : Math.round(C.gap) + ' m'; b.classList.toggle('close', !C.caught && C.gap < 12); }
  if (C.caught && C.gap <= -39) { W.chase.show(false); if (b) b.hidden = true; }
}
function chaseEnd(escaped) {
  const C = S.chase; if (!C) return; S.chase = null; const W = S.world, b = $('#chaseBar', S.el); if (b) b.hidden = true;
  if (escaped) { S.escapes = (S.escapes || 0) + 1; xpPop('+15 XP Entkommen'); flash(`🏃 Entkommen · ${C.ic} ${C.name} · +15 XP`, 2600); sound.fanfare?.(); cine(2.2, 6);
    const ch = W?.chase; if (ch) { let g = C.gap; const iv = setInterval(() => { g += 3; ch.gap = g; if (g > 90 || S?.world !== W) { clearInterval(iv); ch.show(false); } }, 50); } }
  else W?.chase?.show(false);
}
function cheerTick(wi) {
  if (profile.cheers === false) return;
  S.nextCheer ??= S.t + 50 + Math.random() * 40;
  const g = wi.g, el = g.dur - wi.left, fh = g.a == null ? null : (g.a + g.b) / 2;
  // Harte Stufe: Endspurt-Ruf bei 15 s (und zur Hälfte, wenn sie lang ist)
  if (fh != null && fh >= 1 && g.dur >= 30 && wi.left <= 15 && wi.left > 12 && S.finalFor !== wi.i) { S.finalFor = wi.i; const t = FINAL[(S.t | 0) % FINAL.length]; flash('🔥 ' + t, 2600); say(t, 'workout'); return; }
  if (fh != null && fh >= 1.05 && g.dur >= 90 && Math.abs(el - g.dur / 2) < 1.5 && S.halfFor !== wi.i) { S.halfFor = wi.i; const t = CHEER.half[(S.t | 0) % CHEER.half.length] + ' ' + CHEER.hard[(S.t | 0) % CHEER.hard.length]; flash('💪 ' + t, 3000); say(t, 'workout'); return; }
  if (S.t < S.nextCheer || el < 15 || wi.left < 20 || !$('#woPrev', S.el)?.hidden) return;
  S.nextCheer = S.t + 70 + Math.random() * 70;
  // ruhige Abschnitte: jeder dritte Spruch ist ein Technik-Tipp
  if ((fh == null || fh < .88) && profile.rideTips !== false && (S.tipN = (S.tipN || 0) + 1) % 3 === 0) { const t = TIPS[(S.tipI = ((S.tipI ?? Math.floor(Math.random() * TIPS.length)) + 1) % TIPS.length)]; flash(t, 6000); say(t.replace(/^\S+\s/, ''), 'workout'); return; }
  const f = g.a == null ? null : (g.a + g.b) / 2, tgt = S.target, p3 = S.p3.length ? S.p3.slice(-5).reduce((a, b) => a + b, 0) / Math.min(5, S.p3.length) : 0;
  const pick = a => a[Math.floor(Math.random() * a.length)], tot = woTotal(S.wo);
  let txt;
  if (tgt && p3 < tgt * .9) txt = pick(CHEER.low);
  else if (tgt && Math.abs(p3 - tgt) / tgt < .03 && Math.random() < .4) txt = pick(CHEER.ontarget);
  else if (g.dur >= 120 && Math.abs(el - g.dur / 2) < 25 && Math.random() < .5) txt = pick(CHEER.half);
  else if (S.wT > tot * .5 && !S.saidLate) { S.saidLate = true; txt = pick(CHEER.late); }
  else txt = pick(f == null ? CHEER.tempo : f >= 1.05 ? CHEER.hard : f >= .88 ? CHEER.thr : f >= .65 ? CHEER.tempo : CHEER.easy);
  flash('💪 ' + txt, 3200); say(txt, 'workout');
}
function motivate(nx, wi) {
  const f = nx.a == null ? null : (nx.a + nx.b) / 2, i = (wi.i + (S.t | 0)) % 7, pick = a => a[i % a.length];
  if (!S.wo.segs[wi.i + 2]) return pick(MOT.last);
  return pick(f == null ? MOT.free : f >= 1.05 ? MOT.hard : f >= .88 ? MOT.thr : f >= .65 ? MOT.tempo : MOT.easy);
}
function showPreview(wi) {
  const b = $('#woPrev', S.el); if (!b) return; const nx = wi.next, f = segInfo(nx), cur = wi.g.a == null ? null : (wi.g.a + wi.g.b) / 2, nf = nx.a == null ? null : (nx.a + nx.b) / 2;
  const dir = cur == null || nf == null ? 'Gleich' : nf > cur + .03 ? 'Gleich ⬆️ härter' : nf < cur - .03 ? 'Gleich ⬇️ leichter' : 'Gleich ↔️ weiter so';
  const mot = motivate(nx, wi);
  b.innerHTML = `<small>${esc(dir)}</small><b>${arrowHtml(f.w)}</b><span>⏱ ${esc(f.dur)}${f.cad ? ' · ' + esc(f.cad) : ''}</span><em>${esc(mot)}</em>`;
  b.hidden = false; requestAnimationFrame(() => b.classList.add('show'));
  say(`${mot} ${f.w.replace(' → ', ' bis ')} für ${f.dur}`, 'workout');
}
function hidePreview() { const b = $('#woPrev', S?.el); if (!b) return; b.classList.remove('show'); setTimeout(() => { if (!b.classList.contains('show')) b.hidden = true; }, 400); }
function cdShow(n) {
  if (n && n <= 5 && S?.el.clientWidth < 700) hidePreview(); // Handy: Platz für Restzeit und Countdown
  const c = $('#woCd', S?.el); if (!c || profile.countdown === false) return;
  c.textContent = n || 'Los!'; c.hidden = false; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
  clearTimeout(S.cdT); S.cdT = setTimeout(() => { c.hidden = true; }, n ? 1100 : 900);
}
function note(txt) { S.adapt.note = txt; S.adapt.noteT = performance.now(); if (/gesenkt|hoch|nicht/.test(txt)) sound.warn(); }

/* ---------- Simulation (10 Hz, auch im Hintergrund) ---------- */
// Live-Fahrt für die Companion-Ansicht (läuft im Simulationstakt, also auch bei verdecktem Fenster)
function liveShare() {
  if (S?.offline) return;
  // jede Sekunde an die eigenen anderen Geräte (Echtzeitkanal), alle 5 s auch in den Speicher (Rückfall)
  const nowP = performance.now(); if (nowP - (S.liveT || 0) < 1000) return;
  S.liveT = nowP; const store = nowP - (S.liveStoreT || 0) >= 5000; if (store) S.liveStoreT = nowP;
  const me = { dev: syncState.device?.id, devName: syncState.device?.name, tab: TAB };
  // Verlauf für die Live-Ansicht: alle 15 s ein Punkt, höchstens eine Stunde
  const H = S.liveHist ||= []; if (S.state === 'riding' && (!H.length || S.t - H.at(-1)[0] >= 15)) { const p3n = S.p3.length ? S.p3.reduce((a, b) => a + b, 0) / S.p3.length : 0; H.push([Math.round(S.t), Math.round(p3n), live.heart ?? null, live.cadence != null ? Math.round(live.cadence) : null, +(S.v * 3.6).toFixed(1)]); if (H.length > 240) H.shift(); }
  // Ohne Teilen nur die Belegung melden (Sperre für andere Geräte), keine Werte
  if (profile.liveShare === false) { if (store) putLive({ state: S.state, route: S.route.name, t: Math.round(S.t), ...me }); return; }
  const R = S.route, wi = S.wi, p3 = S.p3.length ? S.p3.reduce((a, b) => a + b, 0) / S.p3.length : 0, np = S.np.n ? Math.pow(S.np.s4 / S.np.n, .25) : p3;
  putLive({ state: S.state, since: S.since ||= Date.now(), route: R.name, routeId: R.id, total: R.total, loop: R.loop, pos: S.dist, odo: Math.round(S.odo), t: Math.round(S.t), p: Math.round(p3), hr: live.heart, cad: live.cadence != null ? Math.round(live.cadence) : null, v: +(S.v * 3.6).toFixed(1), asc: Math.round(S.asc), kj: Math.round(S.kj), np: Math.round(np), grade: +R.gradeAt(S.dist).toFixed(1),
    wo: S.wo ? { name: S.wo.name, i: wi && !wi.done ? wi.i + 1 : null, n: S.wo.segs.length, left: wi && !wi.done ? Math.round(wi.left) : 0, target: S.target ? Math.round(S.target) : null, done: Math.round(S.wT), total: woTotal(S.wo) } : null,
    ghost: S.ghost ? Math.round(S.ghostGap) : null, place: S.npcOn ? S.field.filter(n => gapOf(R, n.d, S.dist) > 0).length + 1 : null, hist: S.liveHist, rc: { gear: !!S.gearActive, wo: !!(wi && !wi.done && wi.target != null), trim: S.target != null }, demo: demo.on ? { cad: Math.round(live.cadence ?? demo.cad ?? 0), w: Math.round(live.power ?? 0) } : null, ...me }, { store });
  watchPush(p3);
  // Alle 20 s prüfen, ob trotzdem woanders eine Fahrt läuft (beide fast gleichzeitig gestartet)
  if (!S.dupCheckAt || performance.now() > S.dupCheckAt) { S.dupCheckAt = performance.now() + 20000; setTimeout(async () => { const L = await getLive().catch(() => null); if (S?.alive && L && L.tab && L.tab !== TAB && L.state !== 'ended' && Date.now() - L.ts < 4000 && !S.dupWarned) { S.dupWarned = true; flash(`⚠️ Auf „${L.devName || 'einem anderen Gerät'}“ läuft ebenfalls eine Fahrt mit deinem Konto. Bitte eine davon beenden.`, 6000); } }, 2500); }
}
// Abzweig: Wahl anzeigen, Panoramaweg betreten und verlassen
function forkTick() {
  const F = S.world?.forks, bar = $('#forkBar', S.el); if (!F || !bar) return;
  const f = F.upcoming(S.dist), R = S.route;
  if (f) { const dm = R.loop ? ((S.dist % R.total) + R.total) % R.total : S.dist;
    if (S.forkCur !== f) { S.forkCur = f; bar.querySelector('.fk-a').textContent = f.side > 0 ? '↗' : '↖'; bar.onclick = e => { const b = e.target.closest('[data-fk]'); if (!b || !S.forkCur) return; F.choose(S.forkCur, b.dataset.fk === '1'); sound.shift?.(true); forkTick(); }; }
    bar.querySelector('.num').textContent = Math.max(0, Math.round(f.d0 - dm)); bar.querySelectorAll('[data-fk]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.fk === '1') === F.chosen(f)))); bar.hidden = false;
  } else if (!bar.hidden) { bar.hidden = true; S.forkCur = null; }
  if (!S.onFork && F.active(S.dist)) { S.onFork = true; flash('🌄 Panoramaweg: Kurven, Holzbrücke und Aussicht', 3200); sound.gate?.(); }
  if (F.done(S.dist)) { S.onFork = false; S.bonusXp = (S.bonusXp || 0) + 10; flash('↩️ Zurück auf der Hauptstraße · +10 XP Entdecker', 2600); }
}
function tick() {
  if (!S?.alive) return;
  if (S.state === 'riding') envCycle();
  followEnv();
  liveStatus();
  if (S.mp) { mpTick(S, MPH, .1); if ((S.mpN = (S.mpN || 0) + 1) % 5 === 0) { const b = $('#mpCh', S.el), h = performance.now() < (S.mpHideUntil || 0) ? '' : mpHtml(S); b.hidden = !h; if (h && b.innerHTML !== h) b.innerHTML = h; } }
  if (S.joinRider && S.joinGiveUp && performance.now() > S.joinGiveUp) { S.joinGiveUp = 0; flash(S.live?.status === 'on' ? '🌐 ' + S.joinRider.name + ' ist gerade nicht live auf der Strecke (Fahrt beendet?). Sobald die Fahrt weitergeht, springst du hinterher.' : '🌐 Noch keine Live-Verbindung, es wird weiter versucht …', 4000); }
  if (S.group?.isHost && performance.now() > (S.envBeat ??= performance.now() + 30e3)) { S.envBeat = performance.now() + 30e3; S.live?.sendEnv(S.group.id, S.env); }
  // Alle ~45 s: Mitfahrer außer Sicht (und neu eingesetzte) bekommen neue Namen
  if (S.npcOn && S.field.length && performance.now() > (S.nameAt ??= performance.now() + 45e3)) { S.nameAt = performance.now() + 45e3; for (const i of rotateNames(S.route, S.field, S.dist)) S.world.relabel(i, S.field[i].name, S.field[i].look.jersey); }
  liveShare();
  // Im Hintergrund drosselt der Browser Timer stark, deshalb die verstrichene Zeit in kleinen Schritten nachrechnen
  forkTick();
  const now = performance.now(); let rest = Math.min(300, (now - (S.lastTick || now)) / 1000) * SPEED * (S.world?.slowmo || 1); S.lastTick = now; // Zeitlupe (Fun-Modus, nur freie Fahrt)
  let first = true;
  while (rest > 1e-6) { const h = Math.min(.2, rest); rest -= h; step(h, first); first = false; }
}

// ERG im Workout ausgesetzt (Kadenz-Abriss oder von Hand über „Widerstand“): virtuelle Gänge statt Zielwatt.
// Nach einem Abriss kommt ERG automatisch zurück, sobald 5 s lang rund (≥ 70/min) und nah am Ziel (≥ 85 %) getreten wird.
function ergFree(target, dt, cad) {
  const A = S.adapt;
  if (!S.ergMan) {
    if ((cad || 0) >= 70 && live.fresh && live.power >= target * .85) A.okSince = (A.okSince || 0) + dt; else A.okSince = 0;
    if (A.okSince >= 5) { S.ergOff = false; A.cap = false; A.lowCad = 0; A.okSince = 0; note('ERG wieder an'); flash('✅ ERG wieder an', 2000); updGear(); updMode(); return target; }
  }
  return null;
}
function setErgOff(on, man) {
  S.ergOff = on; S.ergMan = on && man; S.adapt.okSince = 0; if (!on) { S.adapt.cap = false; S.adapt.lowCad = 0; }
  if (on) { // passenden leichten Gang wählen: etwa die Hälfte des Ziels bei 85/min
    const t = S.lastTarget || profile.ftp * .6; let best = 0, bd = 1e9;
    for (let g = 0; g < GEARS.length; g++) { const d = Math.abs(gearPower(85, g, 0) - t * (man ? .9 : .5)); if (d < bd) { bd = d; best = g; } }
    S.gear = best; sel.gear = S.gear; S.curP = gearPower(85, best, 0);
  }
  trainer.last = ''; updMode();
}

// Adaptive Steuerung: Ziel an Kadenz, Puls und Trainer anpassen
function adaptTarget(target, wi, dt, cad, running) {
  const A = S.adapt, ftp = profile.ftp;
  if (!A.on || target == null || !running) return target;
  // Kadenz bricht ein (Todesspirale im ERG): Widerstand senken, bis wieder rund getreten wird
  if (target > ftp * .7 && cad != null) {
    if (cad < 50) { A.lowCad += dt; A.okCad = 0; } else { A.lowCad = Math.max(0, A.lowCad - dt); if (cad > 70) A.okCad += dt; }
    // Kadenz-Abriss: ERG aus, virtuelle Gänge an (schalten mit +/−, Lenkertasten, Fernbedienung), damit man sich wieder hochtreten kann
    if (!S.ergOff && A.lowCad > 3) {
      S.lastTarget = target; setErgOff(true, false); A.cap = true; note('Kadenz-Abriss: ERG aus, virtuelle Gänge');
      flash('Kadenz-Abriss: ERG aus – schalte mit +/− hoch. ERG kommt zurück, sobald du wieder im Zielbereich trittst.', 4500); say('ERG aus, schalte hoch', 'wo');
    }
  } else if (!S.ergOff) { A.cap = false; A.lowCad = 0; }
  // Puls dauerhaft am Anschlag: Intensität in kleinen Schritten senken
  const hr = live.heart;
  if (hr && wi.g.dur > 120 && hr > profile.hrMax * .95) A.hrHigh += dt; else A.hrHigh = Math.max(0, A.hrHigh - dt * 2);
  if (A.hrHigh > 25 && S.t - A.lastAdj > 60 && S.wOff > -15) { S.wOff -= 3; A.lastAdj = S.t; A.hrHigh = 0; note('Puls sehr hoch, Intensität −3 %'); flash('Puls sehr hoch: Intensität −3 %', 2200); }
  // Trainer schafft das Ziel nicht (z. B. Maximalleistung erreicht)
  if (live.fresh && cad > 60 && live.power < target * .8 && !A.cap) A.weak += dt; else A.weak = Math.max(0, A.weak - dt);
  if (A.weak > 20) { A.weak = 0; note('Trainer erreicht das Ziel nicht, Max-Leistung im Profil prüfen'); if (!S.trimHint) { S.trimHint = true; flash('Der Trainer schafft die Ziel-Watt nicht ganz – unter Geräte › „Rolle trimmen“ lässt sich das kalibrieren', 6000); } }
  return Math.min(target, profile.maxW);
}

function step(dt, first) {
  const now = performance.now();
  if (S.startWall) S.wall = (S.wall || 0) + dt;
  const R = S.route, grade = R.gradeAt(S.dist), cad = live.cadence;
  const pw = live.fresh ? live.power : 0;
  if (S.parked) return; // im Menü: Fahrt steht
  // Nach der Rückkehr aus dem Menü: Treten setzt die Fahrt fort
  if (S.resumeOnPedal && S.state === 'paused' && !(S.hiddenPause && document.hidden) && (pw > 10 || (cad || 0) > 20)) { S.resumeOnPedal = false; S.state = 'riding'; flash('Weiter'); $('#tPause', S.el).innerHTML = ICON.pause + '<span>Pause</span>'; }
  // Start und automatische Pause
  if (S.state === 'ready' && (pw > 10 || (cad || 0) > 20)) begin();
  if (S.state === 'riding' && profile.autoPause && pw < 5 && (cad || 0) < 5 && S.v < .3) { S.idle += dt; if (S.idle > 3) { S.state = 'auto'; flash('Automatische Pause'); endHint(true); } } else S.idle = 0;
  if (S.state === 'auto' && (pw > 10 || (cad || 0) > 20)) { S.state = 'riding'; flash('Weiter'); endHint(false); }
  const running = S.state === 'riding';
  if (running && demo.on && !S.demoUsed) { S.demoUsed = true; flash(profile.saveDemo ? 'Demo-Geräte: die Fahrt wird trotzdem gespeichert (App-Einstellungen)' : 'Demo-Modus: diese Fahrt wird nicht gespeichert', 3500); }
  // Ziel bestimmen
  let target = null, wi = null;
  if (S.wo && S.state !== 'ready') {
    wi = woAt(S.wo, S.wT);
    if (wi && !wi.done && wi.target != null) {
      target = wi.target * profile.ftp * (1 + S.wOff / 100); target = adaptTarget(target, wi, dt, cad, running);
      if (S.ergOff) target = ergFree(target, dt, cad);
    } else if (S.ergOff) setErgOff(false); // Pause ohne Ziel oder Workout zu Ende: wieder normal
    if (target != null) {
      // Sanfter ERG-Einstieg: große Sprünge nach oben über 5 s hochfahren, damit die Beine nicht "stehen bleiben"
      if (S.softSeg !== wi.i) { S.softSeg = wi.i; S.softFrom = S.lastTarget ?? null; }
      const into = S.wT - wi.start;
      if (profile.ergSoft !== false && S.softFrom != null && target - S.softFrom > profile.ftp * .15 && into < 5) target = S.softFrom + (target - S.softFrom) * smooth(0, 5, into);
    }
  }
  let gearMode = false;
  if (target == null && S.mode === 'erg' && !S.ergOff) target = xErg(S) ?? advErg(S) ?? S.ergW;
  // Puls-Modus: Watt langsam so nachregeln, dass der Zielpuls gehalten wird
  if (target == null && S.mode === 'hr' && !S.ergOff) {
    S.hrW ??= profile.ftp * .6; S.hrAcc = (S.hrAcc || 0) + dt;
    const hr = live.heart;
    if (hr && S.hrAcc >= 5 && running) { S.hrAcc = 0; S.hrW = clamp(S.hrW + clamp(((sel.hrTarget || 140) - hr) * .7, -12, 12), 40, Math.min(profile.maxW, profile.ftp * 1.1)); }
    target = S.hrW;
  }
  if (target == null && (S.mode === 'gear' || S.ergOff)) { gearMode = true; const gp = gearPower(cad, S.gear, gearGrade(grade) * profile.gearDiff / 100) * (1 - S.draft * .8); S.curP += (gp - S.curP) * Math.min(1, dt * 2.5); target = S.curP; 
    // Hinweise, wenn der Widerstand nicht ankommt: Grenze aus dem Profil oder der Trainer schafft es nicht
    if (gp > profile.maxW && !S.maxWHint) { S.maxWHint = true; flash(`Virtuelle Gänge: begrenzt auf deine Max. Trainerleistung von ${profile.maxW} W (Profil › Gerät)`, 4500); }
    if (first && live.fresh && (cad || 0) > 60 && target > 150 && live.power < target * .8) S.gearWeak = (S.gearWeak || 0) + dt; else S.gearWeak = Math.max(0, (S.gearWeak || 0) - dt);
    if (S.gearWeak > 15 && !S.gearWeakHint) { S.gearWeakHint = true; flash(`Der Trainer erreicht ${Math.round(target)} W gerade nicht (nur ${Math.round(live.power)} W). Etwas höhere Trittfrequenz hilft – oder unter Geräte › „Rolle trimmen“ nachschärfen.`, 6000); }
  }
  S.target = target; S.wi = wi; S.gearActive = gearMode;
  // Workout mit Zielwatt: die Intensität stellt man im Workout-Widget ein → Gang-Teil im Steigungs-Widget ausblenden (sonst doppelt)
  { const hideG = !!(wi && !wi.done && wi.target != null && !S.ergOff); if (S.gearHidden !== hideG) { S.gearHidden = hideG; const gb = S.el.querySelector('.gearbox'); if (gb) gb.hidden = hideG; } } if (target != null) S.lastTarget = target;
  // an Trainer senden (oder Demo)
  if (first && now - S.lastSend > 500 && S.state !== 'paused') {
    S.lastSend = now;
    if (target != null) { if (!gearMode || Math.abs((control.target ?? -99) - target) >= 3) setPower(target); }
    else setGrade(grade * profile.simDiff / 100 * (1 - S.draft * .5));
  }
  S.crank += (cad || 0) / 60 * Math.PI * 2 * dt;
  S.p3.push(pw); if (S.p3.length > 30) S.p3.shift();
  if (S.pacer?.buddy && running) S.buddyGap = buddyStep(S, S.pacer, pw, profile.ftp, dt, t => flash(t, 2600));
  if (S.pacer && running) { const p = S.pacer, g = R.gradeAt(p.d); p.v += (steadySpeed(p.w, g) - p.v) * Math.min(1, dt * .8); p.d += p.v * dt; p.crank += 88 / 60 * Math.PI * 2 * dt; if (R.loop) p.d %= R.total; else p.d = Math.min(p.d, R.total); }
  // Mitfahrer
  if (S.live?.peers.size) for (const n of S.field) if (n.remote) { const p = S.live.peers.get(n.id); if (p && p.t !== n.pt) {
    // Großer Sprung = der andere hat sich gebeamt: Hinweis, wenn er jetzt in der Nähe ist
    if (n.pt && Math.abs(gapOf(S.route, p.d, n.d)) > 60) { const g = gapOf(S.route, p.d, S.dist); if (Math.abs(g) < 80) flash(`🌐 ${n.name} ist ${g < 0 ? 'direkt hinter dir' : 'direkt vor dir'} aufgetaucht`, 2500); }
    n.trend = (n.trend || 0) * .6 + (p.v - (n.vLast ?? p.v)) * .4; n.vLast = p.v; n.pause = p.pause;
    n.pt = p.t; n.d = p.d; n.v = p.v; n.wkg = p.wkg; n.cadence = p.cad ?? 0; if (p.lat != null) n.lat = p.lat; } }
  if (S.npcOn && S.field.length) {
    const r = stepField(R, S.field, { d: S.dist, lat: S.lat ?? 1.5, v: S.v, kg: profile.kg, race: S.race }, dt, npcRun());
    S.draft = r.draft; S.wheel = r.wheel;
    if (r.overtook) { S.overtakes += r.overtook; if (first) { xpPop('+' + r.overtook + ' XP Überholt'); sound.pass(); } }
    if (running && first && S.t > S.nextRideOn) { S.nextRideOn = S.t + 90 + Math.random() * 240; const near = S.field.filter(n => Math.abs(gapOf(R, n.d, S.dist)) < 80); if (near.length) gotRideOn(near[Math.floor(Math.random() * near.length)].name); }
  } else S.draft = 0;
  if (S.pacer?.buddy) S.draft = Math.max(S.draft, buddyDraft(S.buddyGap ?? 99)); // Windschatten hinter dem Buddy
  if (!running) { S.v *= Math.pow(.25, dt); return; }
  // Bewegung
  // Wechselnder Belag: Rollwiderstand anpassen und Bescheid geben
  if (S.route.mixed) { const k = S.route.surfaceAt(S.dist); if (k !== S.surfK) { const first = S.surfK == null; S.surfK = k; physEnv.crr = crrOf(k); if (!first) flash({ asphalt: '🛣️ Asphalt – rollt leicht', gravel: '🪨 Schotter – rollt schwerer', dirt: '🟤 Feldweg', trail: '🌲 Pfad – schmal und holprig', sand: '🏖️ Sand' }[k] || k, 2200); } }
  const md = mods(S, grade, S.draft);
  // Motivations-Rückenwind: etwa 4 % mehr Tempo und Strecke (nicht in Gruppenfahrten und Rennen gegen echte Mitspieler)
  const MOT = profile.motiv !== false && !S.group && !S.live?.peers?.size ? 1.12 : 1;
  S.v = integrate(S.v, pw * md.power * MOT, grade, dt, md.draft);
  if (!Number.isFinite(S.v)) S.v = 0; // nie mit ungültigen Werten weiterrechnen (sonst bleibt die 3D-Welt leer)
  if (S.brake) S.v = Math.max(0, S.v - 3.5 * dt); // Demo-Bremse
  // Unter 5 km/h ohne zu treten hält man an (auch bergab): sanft abbremsen und stehen bleiben, der Fahrer stellt den Fuß ab
  // Losfahren aus dem Stand: der Fahrer stößt sich ab, das Rad rollt gleich ein Stück an (statt im Stehen zu treten)
  if (S.v > 2 || (S.v < .05 && pw < 5 && (cad || 0) < 5)) S.kickT = null; else if (S.v < .3 && (pw > 15 || (cad || 0) > 15)) S.kickT ??= .6;
  if (S.kickT > 0) { S.kickT -= dt; S.v = Math.max(S.v, Math.min(1.6, S.v + 3 * dt)); }
  if (S.v < 1.4 && pw < 5 && (cad || 0) < 5 && S.state !== 'ready') { S.v = Math.max(0, S.v - 2.5 * dt); if (S.v < .25) S.v = 0; }
  const prev = S.dist;
  S.dist += S.v * dt; S.odo += S.v * dt; S.t += dt; S.kj += pw * dt / 1000;
  if (S.fg && running) for (const f of S.fg) {
    const T = f.tr, n = T.length; if (!n) continue;
    const i = Math.min(n - 1, Math.floor(S.t)), j = Math.min(n - 1, i + 1), gd = T[i] + (T[j] - T[i]) * (S.t - Math.floor(S.t));
    f.v = i < n - 1 ? T[j] - T[i] : 0; f.crank += f.v > .5 ? 88 / 60 * Math.PI * 2 * dt : 0;
    f.gap = gd - S.odo; f.d = R.loop ? gd % R.total : Math.min(gd, R.total);
    if (S.t > 20) { const ahead = f.gap < -3, behind = f.gap > 3;
      if (ahead && f.lead !== 'me') { if (f.lead) { flash(`👻 Du hast ${f.name} überholt!`, 1800); say(`Du hast ${f.name} überholt`, 'mp'); } f.lead = 'me'; }
      else if (behind && f.lead !== 'them') { if (f.lead) flash(`👻 ${f.name} zieht vorbei`, 1800); f.lead = 'them'; } }
    if (!f.fin && i >= n - 1 && S.t > 5) { f.fin = true; flash(`👻 ${f.name} ist fertig: ${fmtKm(f.g.dist)} km in ${fmtT(f.g.dur)}`, 2600); }
  }
  if (S.ghost) {
    const G = S.ghost.d, i = Math.min(G.length - 1, Math.floor(S.t)), j = Math.min(G.length - 1, i + 1), gd = G[i] + (G[j] - G[i]) * (S.t - Math.floor(S.t));
    S.ghostGap = gd - S.odo; S.ghostPos = R.loop ? gd % R.total : Math.min(gd, R.total);
    if (!S.ghostLead && S.ghostGap < -5 && S.t > 30) { S.ghostLead = true; flash('👻 Du liegst vor deiner Bestfahrt!', 2000); }
    else if (S.ghostLead && S.ghostGap > 5) S.ghostLead = false;
  }
  if (first && !S.demoUsed && (S.eggT = (S.eggT || 0) + 1) % 10 === 0) rideEggs(S, flash);
  if (S.pace && (S.paceT = (S.paceT || 0) + 1) % 20 === 0) paceTick();
  if (S.windOn) { const gust = 1 + .25 * Math.sin(S.t / 7) + .1 * Math.sin(S.t / 2.3), w = S.windSpd * gust * Math.cos(S.route.headAt(S.dist) - S.windDir); physEnv.wind = w; S.windHead = w; }
  if (S.tour && !S.tourSent && !S.beamed && (S.finished || S.lap >= 1) && (S.tourSent = true)) import('../stagetour.js').then(async T => { const t = S.t; if (await T.submitStage(S)) flash(`🏆 Etappe ${S.tour.n} geschafft: ${fmtT(t)} – Wertung unter Online › Events`, 4500); });
  if (profile.drinkTips !== false && S.t > S.nextDrink) { S.nextDrink += (profile.drinkEvery || 15) * 60; flash('💧 Kurz trinken', 2000); }
  // Ernährung: ab 45 min alle 25 min an Kohlenhydrate erinnern (bei harten Fahrten mehr)
  if (profile.fuelTips !== false && S.t > (S.nextFuel ??= 45 * 60)) { S.nextFuel += 25 * 60; const IF = S.np.n ? Math.pow(S.np.s4 / S.np.n, .25) / profile.ftp : .6; flash(`🍌 Zeit für Kohlenhydrate: ${IF > .75 ? '20–30 g (Gel, Riegel)' : '15–20 g (Banane, Riegel, Saftschorle)'}`, 3000); }
  if (S.wo) S.wT += dt;
  if (S.dist >= R.total) {
    if (R.loop) { S.dist -= R.total; S.lap++; flash('Runde ' + (S.lap + 1) + ' · letzte Runde ' + fmtT(S.t - S.lapT0), 2500); say(`Runde ${S.lap + 1}. Letzte Runde in ${fmtT(S.t - S.lapT0)}`, 'lap'); S.lapT0 = S.t; lapReset(S); S.climbs.forEach(c => c.state = 'pending'); S.sprints.forEach(c => c.state = 'pending'); }
    else if (S.wo && !S.woDone && !S.race && !S.tt) { // Workout läuft noch: Strecke von vorn, Zielzeit zählt trotzdem
      if (S.routeDoneT == null) { S.routeDoneT = S.t; sound.fanfare(); }
      S.dist -= R.total; S.lap++; S.lastE = null; S.lapT0 = S.t; lapReset(S); S.climbs.forEach(c => c.state = 'pending'); S.sprints.forEach(c => c.state = 'pending'); flash(`🏁 Ziel in ${fmtT(S.routeDoneT)} – dein Workout läuft weiter, Strecke von vorn`, 3500);
    }
    else { S.dist = R.total; if (!S.finished) { S.finished = true; S.finV = S.v; S.state = 'paused'; S.world.finale?.(45); flash('Ziel erreicht!', 3000); say(`Ziel erreicht! ${fmtKm(S.odo)} km in ${fmtT(S.t)}`, 'lap', { urgent: true }); sound.fanfare(); shot('Ziel'); const Sx = S; xFinish(S, finishReplay).then(() => { if (S === Sx) setTimeout(() => S === Sx && endRide(true), Sx.repDone ? 400 : 2500); }); } }
  }
  const e = R.eleAt(S.dist); if (S.lastE != null && e > S.lastE) S.asc += e - S.lastE; S.lastE = e;
  segTick(S.climbs, S.climbLog, prev, 'climb');
  segTick(S.sprints, S.sprintLog, prev, 'sprint');
  plusStep(S, dt, prev, first, flash); raceTick(S, dt, flash); bellsTick(S, prev, flash); dailyTick(S, flash); ttTick(S, flash); xStep(S, pw, dt, running); advTick(S, pw, cad, dt, first);
  // Workout-Ereignisse und Zieltor
  if (wi && !wi.done && wi.i !== S.lastSeg) {
    if (S.lastSeg >= 0 && S.gateFor === S.lastSeg) { S.gates++; cine(2.6, 5); xpPop('+5 XP Intervall'); S.gateHide = S.t + 3; sound.gate(); }
    else if (S.lastSeg >= 0 && profile.countdown !== false) sound.beep(true);
    if (S.lastSeg >= 0) cdShow(0); hidePreview();
    // Dschungel: hartes Intervall geschafft → eine Horde Affen rennt kurz neben dir her
    if (S.lastSeg >= 0 && S.world.monkeyParade) { const pg = S.wo.segs[S.lastSeg], f = pg.a == null ? 0 : (pg.a + pg.b) / 2; let st0 = 0; for (let k = 0; k < S.lastSeg; k++) st0 += S.wo.segs[k].dur;
      if (f >= 1 && pg.dur >= 20 && segCheck(pg, S.lastSeg, st0)) { S.world.monkeyParade(14); flash('🐒 Geschafft! Die Affen feiern mit dir', 2600); import('../sound.js').then(M => { for (let i = 0; i < 3; i++) setTimeout(() => M.animal('monkey', 1, Math.random() * 1.4 - .7), i * 500); }).catch(() => { }); } }
    // Sanft anpassen: liegen mehrere harte Stufen in Folge etwas unter dem Ziel, die nächsten Stufen ein wenig leichter (höchstens −6 %)
    if (S.lastSeg >= 0) { const pg = S.wo.segs[S.lastSeg], f = pg.a == null ? 0 : (pg.a + pg.b) / 2; let st0 = 0; for (let k = 0; k < S.lastSeg; k++) st0 += S.wo.segs[k].dur;
      if (f >= .8 && pg.dur >= 30) { const r = segRatio(pg, st0); if (r != null) { S.under = r < .95 && r > .6 ? (S.under || 0) + 1 : 0; S.softAdj ??= 0;
        if (S.under >= 2 && S.softAdj > -6) { S.wOff -= 2; S.softAdj -= 2; S.under = 0; note('Mehrere Stufen knapp unter Ziel: −2 %'); flash('Wir nehmen ein kleines bisschen raus: nächste Stufen −2 %. Weiter so! 💪', 3200); } } } }
    chaseSeg(wi);
    S.lastSeg = wi.i; S.lastBeep = -1; const g = wi.g;
    const wmsg = g.text ? g.text : g.a == null ? 'Frei fahren' : `${Math.round((g.a + g.b) / 2 * profile.ftp * (1 + S.wOff / 100))} W für ${fmtT(g.dur)}`;
    flash(wmsg, 2200); say((wi.next ? '' : 'Letztes Intervall: ') + wmsg + (wi.next && S.wT > 5 && !g.text ? `. Danach ${wi.next.a == null ? 'frei fahren' : Math.round((wi.next.a + wi.next.b) / 2 * profile.ftp * (1 + S.wOff / 100)) + ' W'}` : ''), 'workout', { urgent: true });
  }
  // Vorschau auf das nächste Intervall (rechtzeitig vorher) und Countdown 5-4-3-2-1 mit Piepen, beim Wechsel ein langer Ton
  if (wi && !wi.done && wi.next && wi.g.dur >= 8) {
    const s = Math.ceil(wi.left), lead = Math.min(10, Math.max(6, wi.g.dur * .3));
    if (wi.left <= lead && S.prevFor !== wi.i) { S.prevFor = wi.i; showPreview(wi); }
    if (s <= 5 && s >= 1 && s !== S.lastBeep) { S.lastBeep = s; if (profile.countdown !== false && s <= 4) sound.beep(false); cdShow(s); }
  }
  if (wi && !wi.done && running) cheerTick(wi);
  if (S.chase) chaseTick(dt, wi, running);
  if (wi?.done && !S.woDone) { S.woDone = true; if (S.gateFor != null) { S.gates++; cine(3.5, 5); S.gateHide = S.t + 4; } sound.fanfare(); flash('Workout geschafft! 🎉', 3000); shot('Workout geschafft'); }
  if (first) gateTick(wi, dt);
  // Sekundenwerte
  S.acc = (S.acc || 0) + dt;
  while (S.acc >= 1) {
    S.acc -= 1;
    zoneCoach();
    const totD = S.odo;
    const vk = +profile.voiceKm || 0;
    if (vk && profile.voiceOn && Math.floor(totD / (vk * 1000)) > (S.vkLast ?? 0)) {
      S.vkLast = Math.floor(totD / (vk * 1000)); const ps = S.samples.filter(x => x.p != null), ap = ps.length ? ps.reduce((a, x) => a + x.p, 0) / ps.length : 0;
      say(`Kilometer ${S.vkLast * vk}. Zeit ${fmtT(S.t)}, Schnitt ${Math.round(ap)} W und ${(totD / Math.max(1, S.t) * 3.6).toFixed(1).replace('.', ',')} km/h${live.heart ? ', Puls ' + live.heart : ''}`, 'km');
    }
    S.samples.push({ ts: Math.round(S.wall), p: Math.round(pw), hr: live.heart, cad: cad != null ? Math.round(cad) : null, v: +S.v.toFixed(2), d: +totD.toFixed(1), e: +e.toFixed(1), la: +R.latAt(S.dist).toFixed(6), lo: +R.lonAt(S.dist).toFixed(6), g: S.mode === 'gear' ? S.gear : null, tg: target != null ? Math.round(target) : null, wt: S.wo ? Math.round(S.wT) : null, gr: +grade.toFixed(1), rd: Math.round(S.dist) }); snapTick(); window.__rideSpeed = S.state === 'riding' ? S.v : 0;
    const N = S.np; N.buf.push(pw); N.bs += pw; if (N.buf.length > 30) N.bs -= N.buf.shift(); if (N.buf.length === 30) { N.s4 += (N.bs / 30) ** 4; N.n++; }
    if (profile.autoShots) {
      const n = S.samples.length;
      if (n === 90 || (n > 90 && n - S.lastShotT >= profile.shotEvery * 60)) shot('Unterwegs');
    }
  }
}
// Zieltor: erscheint, wenn ein Intervall (ab 30 s) in weniger als 30 s endet, an der vorausberechneten Stelle
// Kameraschwenk am Zieltor (abschaltbar)
function cine(sec, view) { if (profile.gateCam !== false) S.world.cinematic(sec, view); }
function gateTick(wi, dt) {
  if (profile.gates === false) { if (S.gateFor != null || S.world.gate?.visible) { S.world.setGate(null); S.gateFor = null; } return; }
  const R = S.route;
  if (S.gateHide && S.t > S.gateHide) { S.gateHide = 0; S.world.setGate(null); S.gateFor = null; }
  if (!wi || wi.done || wi.g.dur < 30 || wi.left > 30 || S.v < 1 || S.state !== 'riding') return;
  let pred = S.dist + S.v * wi.left;
  if (S.gateFor !== wi.i) { S.gateFor = wi.i; S.gateD = pred; S.gateHide = 0; }
  else S.gateD += (pred - S.gateD) * Math.min(1, dt * 2 * .25);
  let d = S.gateD; if (R.loop) d = ((d % R.total) + R.total) % R.total; else d = Math.min(d, R.total - 2);
  const last = !wi.next, g = wi.g, z = g.a == null ? '#94a1ad' : zoneColor((g.a + g.b) / 2);
  S.world.setGate(d, last ? 'WORKOUT ZIEL' : `INTERVALL ${wi.i + 1} ENDE`, last ? '#ffffff' : z);
}
function segTick(list, log, prev, kind) {
  for (const c of list) {
    if (c.state === 'pending' && prev < c.from + 1 && S.dist >= c.from) { c.state = 'active'; c.t0 = S.t; if (S.wo) continue; /* im Workout: Zeit still mitnehmen, keine Einblendung */ const K = kind === 'climb' && S.kom?.[c.id]; flash((kind === 'climb' ? 'Anstieg: ' : '') + c.name + (K ? ` · 👑 ${K.me ? 'Du bist Bergkönig' : K.name} ${fmtT(K.time)}` : ''), 2600); say(kind === 'climb' ? `Anstieg ${c.name}: ${(c.len / 1000).toFixed(1).replace('.', ',')} km mit ${Math.round(c.avg * 10) / 10} %` : c.name.replace(/^Sprint/, 'Sprint') + ', los!', 'climb'); if (kind === 'sprint' && profile.sprintCam !== false) S.world.cinematic(3, 5); }
    if (c.state === 'active' && S.dist >= c.to) {
      c.state = 'done'; const time = S.t - c.t0, key = S.route.id + ':' + c.id, bestMap = kind === 'climb' ? progress.climbBest : (progress.sprintBest || {}), best = bestMap[key];
      const pr = !best || time < best.time;
      log.push({ name: c.name, id: c.id, len: c.len, gain: c.gain, avg: c.avg, time, best: best?.time ?? null, pr });
      // Platzierung im Feld: wer war schon durch?
      const ahead = S.npcOn ? S.field.filter(n => gapOf(S.route, n.d, S.dist) > 0 && gapOf(S.route, n.d, S.dist) < c.len + 200).length : 0;
      const place = S.npcOn ? ` · Platz ${ahead + 1}` : '';
      if (!S.wo) flash(`${kind === 'climb' ? 'Gipfel' : 'Sprint'} ${c.name.replace(/^Sprint /, '')}: ${fmtT(time)}${place}${pr ? ' · Bestzeit!' : best ? ' · Bestzeit ' + fmtT(best.time) : ''}`, 3500);
      if (!S.wo) { xpPop(kind === 'climb' ? '+25 XP Gipfel' : '+20 XP Sprint'); sound.fanfare(); }
      if (kind === 'sprint' && !S.wo && !S.finished) setTimeout(() => S?.alive && sprintReplay(c, time, pr), 1300);
      if (kind === 'climb' && S.world.monkeyParade) S.world.monkeyParade(12); // Dschungel: Affen begleiten dich nach dem Gipfel
      if (!S.wo) say(`${kind === 'climb' ? 'Gipfel erreicht' : 'Sprint geschafft'} in ${fmtT(time)}${place ? ', Platz ' + (ahead + 1) : ''}${pr ? '. Neue Bestzeit!' : ''}`, 'climb');
      if (!S.wo) setTimeout(() => shot((kind === 'climb' ? 'Gipfel ' : '') + c.name), 400);
      if (kind === 'climb' && S.route.builtin && !S.beamed && !S.pupUsed && !S.demoUsed && loggedIn()) import('../stagetour.js').then(async T => { const won = await T.submitKom(S.route.id, [{ id: c.id, time }]); if (won.includes(String(c.id)) && S?.alive) { flash(`👑 Neuer Bergkönig am ${c.name}!`, 4000); S.kom = { ...S.kom, [c.id]: { name: 'Du', time, me: true } }; } });
    }
  }
}

/* ---------- Anzeige ---------- */
function hud() {
  const el = S.el, R = S.route, f = (v, d = 1) => v.toFixed(d).replace('.', ',');
  const p3 = S.p3.length ? S.p3.slice(-30).reduce((a, b) => a + b, 0) / S.p3.slice(-30).length : 0;
  $('#hPw', el).textContent = Math.round(p3); $('#hWkg', el).textContent = f(p3 / profile.kg);
  const zc = zoneColor(p3 / profile.ftp); $('#hPw', el).style.color = zc; { const es = live.est === 'hr' || live.est === 'cad'; $('#hPw', el).classList.toggle('est', es); if (es && !S.estUsed) { S.estUsed = live.est; flash(live.est === 'hr' ? '≈ Watt werden aus dem Puls geschätzt' : '≈ Watt werden aus der Trittfrequenz geschätzt', 2600); } }
  const zi = $('#hZone', el); zi.style.width = clamp(p3 / profile.ftp / 1.5 * 100, 0, 100) + '%'; zi.style.background = zc;
  $('#hHr', el).textContent = live.heart ?? '--'; $('#hCad', el).textContent = live.cadence != null ? Math.round(live.cadence) : '--';
  $('#hSpd', el).textContent = f(S.v * 3.6); $('#hDist', el).textContent = f(S.odo / 1000, 1);
  sound.update({ v: S.v, cad: live.cadence, hr: live.heart, power: p3, ftp: profile.ftp, theme: R.themeKey, tunnel: !!R.tunnelAt(S.dist, 15), surface: R.mixed ? R.surfaceAt(S.dist) : R.surface, fauna: S.world.faunaNear?.(S.dist), riding: S.state === 'riding', weather: S.env.weather, night: S.env.time === 'night' });
  { const ht = $('#hTime', el), ps = S.state === 'paused' || S.state === 'auto'; ht.textContent = (ps ? '⏸ ' : '') + fmtT(S.t); ht.classList.toggle('paused', ps);
    // Workout-Fortschritt als dezente Leiste in der oberen Kante des Watt-Rings
    const rg = ht.parentElement, tt = S.wo ? woTotal(S.wo) : 0; rg.classList.toggle('wop', !!tt); if (tt) rg.style.setProperty('--wop', Math.min(1, Math.max(0, S.wT / tt)).toFixed(4)); }
  $('#hAsc', el).textContent = Math.round(S.asc);
  // Zweite Zeile: Schnitt, NP, Arbeit, Kalorien, XP
  const n = S.samples.length, avg = n ? S.samples.reduce((a, s) => a + s.p, 0) / n : 0, np = S.np.n ? Math.pow(S.np.s4 / S.np.n, .25) : avg;
  const xp = Math.round(S.odo / 1000 * 20 + S.t / 60 * 2 + S.asc * .5 + S.overtakes + S.climbLog.length * 25 + S.sprintLog.length * 20 + S.gates * 5);
  const L = levelOf(progress.xp + xp);
  $('#hSub', el).hidden = profile.hudSub !== true; // kleine Zusatzwerte (Ø, NP, kJ, kcal) nur auf Wunsch, sonst in der Auswertung
  { const cb = $('#clockBox', el); cb.hidden = profile.hudClock === false || (profile.hudClock !== true && (innerWidth <= 600 || innerHeight <= 500)); /* Handy: Uhr nur, wenn ausdrücklich eingeschaltet */ if (!cb.hidden) $('#hClock', el).textContent = new Date().toLocaleTimeString(document.documentElement.lang, { hour: '2-digit', minute: '2-digit' }); }
  $('#hSub', el).innerHTML = `${S.windOn ? `<span>${S.windHead > .8 ? '💨 Gegenwind' : S.windHead < -.8 ? '🍃 Rückenwind' : '〰️ Seitenwind'} ${Math.round(Math.abs(S.windHead) * 3.6)} km/h</span>` : ''}<span>Ø ${Math.round(avg)} W</span><span>NP ${Math.round(np)} W</span><span>${Math.round(S.kj)} kJ</span><span>${Math.round(S.kj / .24 / 4.184)} kcal</span>${S.overtakes ? `<span>${S.overtakes} überholt</span>` : ''}<span class="xp">+${xp} XP · Lv ${L.lv}<i style="width:${(L.frac * 100).toFixed(0)}%"></i></span>`;
  const g = R.gradeAt(S.dist); $('#hGrade', el).textContent = f(g); $('.gradebox', el).dataset.g = g > 8 ? 4 : g > 5 ? 3 : g > 2.5 ? 2 : g < -2 ? 0 : 1;
  $('#gIcon', el).style.transform = `rotate(${-clamp(g * 1.6, -24, 24)}deg)`;
  if (S.mode !== 'gear') updGear();


  $('#draftBox', el).hidden = !(S.draft > .03);
  if (S.draft > .03) $('#hDraft', el).textContent = '−' + Math.round(S.draft * 100) + ' % Luft';
  // Workout
  if (S.wo) woHud(el, f);
  // Anstieg oder Sprint
  const c = S.climbs.find(c => c.state === 'active') || S.sprints.find(c => c.state === 'active');
  $('#climbBox', el).hidden = !c || S.climbDismissed === c || !!S.wo || !!(S.boss && !S.boss.done); // im Workout nicht (genug Infos im Workout-Widget) // per Antippen ausgeblendet: bis zum nächsten Anstieg
  if (c) {
    const isSprint = !c.gain, left = c.to - S.dist, frac = clamp((S.dist - c.from) / c.len, 0, 1), best = (isSprint ? progress.sprintBest || {} : progress.climbBest)[R.id + ':' + c.id];
    $('#climbBox', el).classList.toggle('sprint', isSprint);
    $('#clName', el).textContent = c.name; $('#clLeft', el).textContent = (left >= 1000 ? f(left / 1000) + ' km' : Math.round(left) + ' m') + (isSprint ? ' bis zur Wertung' : ' bis zum Gipfel');
    $('#clGrade', el).textContent = isSprint ? f(S.v * 3.6) + ' km/h' : 'Ø ' + f(c.avg) + ' %'; $('#clTime', el).textContent = fmtT(S.t - c.t0) + (best ? ' · Bestzeit ' + fmtT(best.time) : '');
    $('#clBar', el).style.width = (frac * 100).toFixed(1) + '%';
  }
  plusHud(S, p3, c); xHud(S); advHud(S);
  if (S.pacer) { const gap = S.pacer.buddy ? gapOf(S.route, S.pacer.d, S.dist) : (S.pacer.d - S.dist); $('#hPacer', el).textContent = (gap >= 0 ? '+' : '−') + Math.abs(Math.round(gap)) + ' m' + (S.pacer.buddy ? ' · ' + Math.round(S.pacer.w) + ' W' : ''); }
  if ((S.npcOn || S.fg) && (S.rlN = (S.rlN || 0) + 1) % 3 === 0) riderList(el);
  if ((S.lyN = (S.lyN || 0) + 1) % 5 === 0) { if (isCustom()) arrange($('#rw', el)); else layout(); } // ohne eigene Anordnung: automatisch nachführen, wenn Widgets wachsen
  // Zusatz-Widgets
  if ($('.xlayer', el).childElementCount) {
    const wi = S.wi, tgt = S.target, ftp = profile.ftp, hrv = live.heart;
    const pz = Math.max(0, ZONES.findIndex(z => p3 / ftp < z.max)), hz = hrv ? HRZONES.findIndex(z => hrv / (profile.hrMax * .93) < z.max) : -1;
    const tss = S.np.n ? Math.round(S.t * (np / ftp) ** 2 / 36) : 0, tot = S.wo ? woTotal(S.wo) : 0;
    const gg = S.ghost ? S.ghostGap : null;
    const vals = {
      p3: [Math.round(p3) + ' W', zoneColor(p3 / ftp)], wkg: [f(p3 / profile.kg)], hr: [hrv ?? '–'], cad: [live.cadence != null ? Math.round(live.cadence) : '–'],
      spd: [f(S.v * 3.6) + ' km/h'], dist: [f(S.odo / 1000, 2) + ' km'], time: [fmtT(S.t)], asc: [Math.round(S.asc) + ' m'], avg: [Math.round(avg) + ' W'], np: [Math.round(np) + ' W'],
      kj: [Math.round(S.kj)], kcal: [Math.round(S.kj / .24 / 4.184)], grade: [f(g) + ' %'], target: [tgt != null && S.wo ? Math.round(tgt) + ' W' : '–', tgt ? zoneColor(tgt / ftp) : ''],
      left: [wi && !wi.done ? fmtT(wi.left) : '–'], woLeft: [S.wo ? fmtT(Math.max(0, tot - S.wT)) : '–'], xp: ['+' + xp], clock: [new Date().toLocaleTimeString(document.documentElement.lang, { hour: '2-digit', minute: '2-digit' })],
      ...(() => { const X = live.extra || {}, fresh = o => o && performance.now() - o.t < 5000, cu = Object.values(X).find(o => o.label && Object.keys(X).find(k => k.startsWith('x:') && X[k] === o));
        return { xspeed: [fresh(X.speed) ? f(X.speed.v) + ' km/h' : '–'], xtemp: [fresh(X.temp) ? f(X.temp.v) + ' °C' : '–'], xhrv: [X.hrv && performance.now() - X.hrv.t < 15000 ? Math.round(X.hrv.v) + ' ms' : '–'], xbal: [fresh(X.bal) ? Math.round(X.bal.v) + ' / ' + Math.round(100 - X.bal.v) : '–'], xcore: [X.core && performance.now() - X.core.t < 60000 ? f(X.core.v) + ' °C' : '–', X.core?.v >= 39 ? '#ff8b97' : ''], xroom: [X.room && performance.now() - X.room.t < 120000 ? f(X.room.v) + ' °C' + (X.hum && performance.now() - X.hum.t < 120000 ? ' · ' + Math.round(X.hum.v) + ' %' : '') : '–'], xcustom: [fresh(cu) ? (Math.abs(cu.v) < 100 ? f(cu.v) : Math.round(cu.v)) + ' ' + cu.label : '–'] }; })(),
      lap: [fmtT(S.t - S.lapT0)], place: [S.npcOn ? (S.field.filter(n => gapOf(R, n.d, S.dist) > 0).length + 1) + ' / ' + (S.field.length + 1) : '–'],
      tss: [tss], ghost: [gg == null ? 'kein Geist' : (gg >= 0 ? '−' : '+') + Math.abs(Math.round(gg)) + ' m', gg == null ? '' : gg > 0 ? '#ff8b97' : '#4fd18b'],
      hrz: [hz >= 0 ? HRZONES[hz].n : '–', hz >= 0 ? HRZONES[hz].c : ''], pz: [ZONES[pz].n.split(' ')[0], ZONES[pz].c],
    };
    const tail = (k, n) => S.samples.slice(-n).map(s => s[k]);
    updateExtras($('#rw', el), vals, { gp: tail('p', 120), gh: tail('hr', 300), gc: tail('cad', 120) });
  }
  drawElevStrip($('#elev', el));
  drawMini($('#mini', el));
}
function woHud(el, f) {
  const wo = S.wo, wi = S.wi || woAt(wo, S.wT), tot = woTotal(wo), ftp = profile.ftp, k = 1 + S.wOff / 100;
  $('#woOff', el).textContent = 100 + S.wOff;
  const A = S.adapt, ad = $('#adapt', el);
  ad.textContent = A.on ? (A.cap || S.ergOff ? '⚠ ERG' : 'auto') : 'fix'; ad.dataset.on = A.on; ad.title = A.note && performance.now() - A.noteT < 15000 ? A.note : 'Ziele passen sich an Kadenz, Puls und Trainer an. Klicken zum Umschalten.';
  $('#woTot', el).textContent = `${fmtT(Math.min(S.wT, tot))} / ${fmtT(tot)}`;
  woList(el, wo, wi, ftp, k);
  const hard = !!(wi && !wi.done && wi.target != null && wi.target >= 1.05) || (live.heart && live.heart >= profile.hrMax * .9);
  if (S.el.dataset.hard !== String(hard)) S.el.querySelector('.ridewrap')?.toggleAttribute('data-hard', hard), S.el.dataset.hard = String(hard);
  if (wi && !wi.done) {
    const g = wi.g, tgt = wi.target == null ? null : Math.round(Math.min(wi.target * ftp * k, A.cap ? ftp * .55 : 1e9));
    { const cn = cadNote(g), st = $('#woStep', el); st.textContent = g.text || (wi.target == null ? 'Frei fahren' : ZONES[Math.max(0, ZONES.findIndex(z => wi.target < z.max))].n);
      if (cn) { const s = document.createElement('span'); s.className = 'wo-stcad'; s.textContent = cn; st.append(' ', s); } }
    $('#woSegN', el).textContent = `${wi.i + 1}/${wo.segs.length}`;
    $('#woLeft', el).textContent = fmtT(wi.left);
    $('#woSegBar', el).style.width = ((1 - wi.left / g.dur) * 100).toFixed(1) + '%';
    const tg = $('#woTgt', el); tg.textContent = tgt == null ? 'frei' : tgt; tg.style.color = tgt == null ? '#c3ccd5' : zoneColor(wi.target);
    $('#woCad', el).textContent = g.cad ? `${g.cad} rpm` : '';
    // Kadenz-Ziel und Tipp
    const cr = cadRange(g), cadNow = live.cadence, ct = $('#cadT', el);
    ct.hidden = !cr || S.state !== 'riding';
    if (cr) {
      const lo = 50, hi = 130, P = v => clamp((v - lo) / (hi - lo) * 100, 0, 100);
      $('#cadZone', el).style.left = P(cr[0]) + '%'; $('#cadZone', el).style.width = (P(cr[1]) - P(cr[0])) + '%';
      $('#cadMark', el).style.left = P(cadNow ?? lo) + '%';
      const inR = cadNow != null && cadNow >= cr[0] && cadNow <= cr[1];
      ct.dataset.s = cadNow == null ? '' : inR ? 'ok' : 'off';
      $('#cadTxt', el).textContent = `${cr[0]}–${cr[1]}`;
    }
    const tip = $('#woTip', el);
    tip.hidden = true; // Tipp steht jetzt in der Vorschau vor dem Intervall
    if (false) { S.tipSeg = wi.i; tip.textContent = '💡 ' + tipFor(g, wi.i, wo.segs[wi.i - 1]); }
    const nx = wi.next; $('#woNext', el).textContent = nx ? 'danach ' + (nx.a == null ? 'frei' : Math.round((nx.a + nx.b) / 2 * ftp * k) + ' W') + ' · ' + fmtT(nx.dur) : 'letztes Intervall';
    // Liegt die Leistung im Ziel?
    const p3 = S.p3.length ? S.p3.slice(-5).reduce((a, b) => a + b, 0) / Math.min(5, S.p3.length) : 0;
    const box = $('#onT', el);
    if (tgt && S.state === 'riding') {
      const dev = (p3 - tgt) / tgt; box.hidden = false;
      const st = Math.abs(dev) < .05 ? 'ok' : dev < 0 ? 'low' : 'high';
      box.dataset.s = st; $('#onTi', el).style.left = clamp(50 + dev * 250, 2, 98) + '%';
      $('#onTt', el).textContent = st === 'ok' ? '✓' : (dev < 0 ? '−' : '+') + Math.abs(Math.round(p3 - tgt)) + ' W';
    } else box.hidden = true;
  } else {
    $('#cadT', el).hidden = true; $('#woTip', el).hidden = true;
    $('#woStep', el).textContent = 'Workout beendet'; $('#woLeft', el).textContent = ''; $('#woTgt', el).textContent = '–'; $('#woNext', el).textContent = 'Frei weiterfahren'; $('#woSegN', el).textContent = ''; $('#woCad', el).textContent = ''; $('#onT', el).hidden = true; $('#woSegBar', el).style.width = '100%';
  }
  const act = []; for (const s of S.samples) if (s.wt != null) act.push([s.wt, s.p]);
  drawWorkout($('#woChart', el), wo, { pos: S.wT, actual: act.length > 600 ? act.filter((_, i) => i % 3 === 0) : act, ftp });
}
// Intervall-Liste im Workout-Widget: zwei gefahrene (Ø-Watt und ✓/✗), das aktuelle mit Fortschrittsbalken und die nächsten
// (Dauer, Watt, bei vorgegebener Trittfrequenz „@ 85–95 rpm“)
function segCheck(g, i, st) {
  // Geschafft = zum Großteil gefahren (mind. 75 % der Zeit) und erkennbar angestrengt. Großzügig: Wer im Schnitt
  // mindestens 85 % der Ziel-Watt getreten hat, hat die Stufe geschafft – auch wenn es zwischendurch mal daneben lag.
  // Sonst: nicht zu lange außerhalb des Ziels (Watt ±15 %, Trittfrequenz ±10): höchstens 30 s am Stück, höchstens 40 % der Zeit.
  const secs = new Set(S.samples.filter(x => x.wt != null && x.wt >= st && x.wt < st + g.dur && (x.p > 0 || x.cad > 0)).map(x => x.wt));
  if (secs.size < g.dur * .75) return false;
  if (g.a == null) return true;
  const ps = S.samples.filter(x => x.wt != null && x.wt >= st + 8 && x.wt < st + g.dur && x.tg);
  if (ps.length < 5) return true;
  const ratio = ps.reduce((a, x) => a + x.p, 0) / ps.reduce((a, x) => a + x.tg, 0);
  if (ratio >= .85) return true;
  const cr = g.cad ? [g.cad - 5, g.cad + 5] : null; let off = 0, run = 0, worst = 0, last = null;
  for (const x of ps) { const bad = Math.abs(x.p - x.tg) / x.tg > .15 || (cr && x.cad != null && (x.cad < cr[0] - 10 || x.cad > cr[1] + 10));
    if (bad) { off++; run = last != null && x.wt - last <= 2 ? run + 1 : 1; worst = Math.max(worst, run); } else run = 0; last = x.wt; }
  return worst <= 30 && off <= ps.length * .4;
}
// Wie viel der Ziel-Watt in einer Stufe ankam (für die sanfte Anpassung)
function segRatio(g, st) { const ps = S.samples.filter(x => x.wt != null && x.wt >= st + 8 && x.wt < st + g.dur && x.tg); return ps.length < 5 ? null : ps.reduce((a, x) => a + x.p, 0) / ps.reduce((a, x) => a + x.tg, 0); }
function woList(el, wo, wi, ftp, k) {
  const box = $('#woList', el); if (!box) return;
  const cur = wi && !wi.done ? wi.i : wo.segs.length, small = S.el.clientWidth < 700;
  const key = cur + '|' + S.wOff + '|' + small + '|' + wo.segs.length + '|' + (S.skipAsk ?? '');
  if (box.dataset.k !== key) {
    box.dataset.k = key;
    // Ø-Leistung und Bewertung abgeschlossener Intervalle (einmal je Intervall; zurückgesprungen = neu bewerten)
    const avg = S.segAvg ??= {}, ok = S.segOk ??= {}; let st = 0;
    for (const k of Object.keys(avg)) if (+k >= cur) { delete avg[k]; delete ok[k]; }
    wo.segs.forEach((g, i) => { if (i < cur && avg[i] == null) { const ps = S.samples.filter(x => x.wt != null && x.wt >= st && x.wt < st + g.dur && x.p != null); avg[i] = ps.length ? Math.round(ps.reduce((a, x) => a + x.p, 0) / ps.length) : null; ok[i] = segCheck(g, i, st); } st += g.dur; });
    // immer 7 Einträge: die zwei zuletzt abgeschlossenen, das aktuelle, danach die folgenden (am Anfang/Ende entsprechend verschoben)
    const N = Math.min(innerHeight < 500 ? 2 : innerWidth <= 600 && innerHeight > innerWidth ? 3 : innerHeight < 900 ? 5 : 7, wo.segs.length), /* kleine Bildschirme: weniger Zeilen */ from = Math.max(0, Math.min(cur - 2, wo.segs.length - N)), to = Math.min(wo.segs.length, from + N);
    const W = g => g.a == null ? 'frei' : Math.abs(g.b - g.a) > .03 ? Math.round(g.a * ftp * k) + '<span class="warr" aria-label="bis"></span>' + Math.round(g.b * ftp * k) : String(Math.round((g.a + g.b) / 2 * ftp * k));
    const zn = f => f == null ? '–' : 'Z' + (Math.max(0, ZONES.findIndex(z => f < z.max)) + 1);
    let h = '';
    for (let i = from; i < to; i++) {
      const g = wo.segs[i], f = g.a == null ? null : (g.a + g.b) / 2, cls = i < cur ? 'done' : i === cur ? 'now' : '';
      const cad = g.cad ? `<em>@ ${g.cad - 5}–${g.cad + 5} rpm</em>` : '';
      const res = S.skipAsk === i && i >= cur ? `<b class="wlskip">${i === cur ? 'Überspringen?' : 'Streichen?'}</b>` : i < cur ? `${avg[i] != null ? 'Ø ' + avg[i] : ''}${ok[i] === true ? ' <b class="wlok" title="geschafft">✓</b>' : ok[i] === false ? ' <b class="wlno" title="zu lange außerhalb des Ziels">✗</b>' : ''}` : '';
      const ask = S.skipAsk === i && i >= cur;
      h += `<div class="wl ${cls}${i >= cur ? ' skippable' : ''}${ask ? ' skipask' : ''}" data-wl="${i}"${i >= cur ? ` title="${i === cur ? 'Tippen: dieses Intervall überspringen' : 'Tippen: dieses Intervall streichen'}"` : ''}><i style="background:${f == null ? '#8a96a3' : zoneColor(f)}">${zn(f)}</i><span>${fmtT(g.dur)}</span><b>${W(g)}${g.a == null ? '' : '<small>W</small>'}${cad}</b><span class="wlc">${res}</span>${i === cur ? '<u class="wlp"></u>' : ''}</div>`;
    }
    if (to < wo.segs.length) h += `<div class="wl more">+${wo.segs.length - to} weitere</div>`;
    box.innerHTML = h;
  }
  // Fortschritt im aktuellen Eintrag
  const pb = box.querySelector('.wl.now .wlp'); if (pb && wi && !wi.done) pb.style.width = ((1 - wi.left / wi.g.dur) * 100).toFixed(1) + '%';
}
function riderList(el) {
  const R = S.route;
  const rows = (S.npcOn ? S.field : []).map(n => ({ n, name: n.name, remote: !!n.remote, gap: gapOf(R, n.d, S.dist), wkg: n.remote ? n.wkg : n.wkg * clamp(1 + R.gradeAt(n.d) * .025, .55, 1.25), c: n.look.jersey, v: n.v }));
  const p3 = S.p3.length ? S.p3.reduce((a, b) => a + b, 0) / S.p3.length : 0;
  rows.push({ me: true, name: profile.name, gap: 0, wkg: p3 / profile.kg, c: profile.jersey });
  for (const f of S.fg || []) rows.push({ fg: true, name: '👻 ' + f.name, gap: f.gap, v: f.v, c: '#8b6cf0' });
  if (S.pacer?.buddy) rows.push({ name: '🤝 ' + S.pacer.name, gap: gapOf(R, S.pacer.d, S.dist), wkg: S.pacer.w / profile.kg, c: '#7b4fd6' });
  rows.sort((a, b) => b.gap - a.gap);
  const mi = rows.findIndex(r => r.me), from = clamp(mi - 3, 0, Math.max(0, rows.length - 7));
  // Echte Mitspieler immer anzeigen, auch wenn sie weit weg sind (unten angehängt)
  const shown = rows.slice(from, from + 7), extra = rows.filter(r => r.remote && !shown.includes(r));
  const gapTxt = r => r.me ? '' : Math.abs(r.gap) < 1 ? '0 m' : Math.abs(r.gap) < 1000 ? (r.gap > 0 ? '+' : '−') + Math.abs(Math.round(r.gap)) + ' m' : (r.gap > 0 ? '+' : '−') + (Math.abs(r.gap) / 1000).toFixed(1).replace('.', ',') + ' km';
  // Status echter Fahrer: steht, rollt (tritt nicht), tritt; dazu schneller/langsamer
  const st = n => n.pause || n.v < .3 ? ['⏸', 'steht'] : (n.cadence || 0) < 5 ? ['🛞', 'rollt ohne zu treten'] : ['🚴', 'tritt'];
  const tr = n => (n.trend || 0) > .25 ? '<b class="up" title="wird schneller">▲</b>' : (n.trend || 0) < -.25 ? '<b class="dn" title="wird langsamer">▼</b>' : '';
  const row = r => {
    if (r.remote) { const [ic, t] = st(r.n); return `<div class="rrow remote" title="Echter Fahrer · ${t} · ${Math.round(r.v * 3.6)} km/h"><i style="background:${r.c}"></i><span class="nm">🌐 ${esc(r.name)} <span class="rst">${ic}${tr(r.n)}</span></span><span class="num">${Math.round(r.v * 3.6)}<small> km/h</small></span><span class="num gap">${gapTxt(r)}</span></div>`; }
    if (r.fg) return `<div class="rrow fg" title="Geist von ${esc(r.name)}"><i style="background:${r.c}"></i><span class="nm">${esc(r.name)}</span><span class="num">${Math.round(r.v * 3.6)}<small> km/h</small></span><span class="num gap">${gapTxt(r)}</span></div>`;
    return `<div class="rrow ${r.me ? 'me' : ''} ${S.wheel && r.name === S.wheel.name ? 'wheel' : ''}"><i style="background:${r.c}"></i><span class="nm">${esc(r.name)}</span><span class="num">${r.wkg.toFixed(1).replace('.', ',')}</span><span class="num gap">${gapTxt(r)}</span></div>`;
  };
  $('#riders', el).innerHTML = shown.map(row).join('') + (extra.length ? '<div class="rsep"></div>' + extra.map(row).join('') : '');
}
function drawElevStrip(cv) {
  // Positionsmarke weiter rechts (ca. 35 %), damit sie nicht unter der Höhenangabe oben links steht – auch am Start
  const R = S.route, span = Math.min(R.total, 6000), back = Math.min(2100, span * .35);
  let from = S.dist - back, to = from + span;
  if (!R.loop) { from = clamp(from, -back, Math.max(0, R.total - span)); to = from + span; }
  const n = 200, dist = [], ele = [];
  for (let i = 0; i <= n; i++) { const d = from + (to - from) * i / n; dist.push(d - from); ele.push(R.eleAt(d)); }
  const res = profileChart(cv, dist, ele, { pos: S.dist - from, ghost: S.pacer ? clamp(S.pacer.d - from, 0, span) : null, top: clamp(cv.clientHeight * .24, 14, 40) }); // Platz für die mitwachsende Beschriftung
  // Tunnel, Orte und Mitfahrer im Profil markieren
  if (res) {
    const { w, h, d: dpr } = fitCanvas(cv), c = cv.getContext('2d'), X = v => v / span * w;
    const mark = (a, b, color) => { const x0 = X(a - from), x1 = X(b - from); if (x1 < 0 || x0 > w) return; c.fillStyle = color; c.fillRect(x0, h - 4 * dpr, x1 - x0, 4 * dpr); };
    for (const t of R.tunnels) mark(t.from, t.to, '#1b1e22');
    for (const t of R.towns) mark(t.from, t.to, '#ffd23f');
    if (S.npcOn) for (const nn of S.field) { let dd = nn.d; if (R.loop && dd < from) dd += R.total; if (dd < from || dd > to) continue; const i = Math.round((dd - from) / span * n), y = h - 4 * dpr - (ele[i] - res.mn) / (res.mx - res.mn) * (h - 22 * dpr); c.fillStyle = nn.look.jersey; c.beginPath(); c.arc(X(dd - from), y, 3 * dpr, 0, 7); c.fill(); }
  }
  const left = R.loop ? null : R.total - S.dist, tw = R.townAt(S.dist), tn = R.tunnelAt(S.dist);
  { const lb = $('#elevLap', S.el); if (lb) { const t = R.loop ? `Runde ${S.lap + 1}` : ''; /* nur die Runden dieser Fahrt */ lb.hidden = !t; if (t && lb.textContent !== t) lb.textContent = t; } }
  $('#elevTxt', S.el).textContent = `${Math.round(R.eleAt(S.dist))} m ü. NN${left != null ? ' · noch ' + fmtKm(left) + ' km' : ''}${tw ? ' · ' + tw.name : ''}${tn ? ' · Tunnel' : ''}`;
}
// Minikarte: ganze Strecke mit aktueller Position, Antippen öffnet die große Karte
function drawMini(cv) {
  const { w, h } = fitCanvas(cv), c = cv.getContext('2d');
  // Statische Strecke einmal vorzeichnen, danach nur Punkte darüber
  let M = S.miniCache;
  const nm = S.route.mapMarks?.length || 0;
  if (!M || M.w !== w || M.h !== h || M.nm !== nm) {
    const off = document.createElement('canvas'); off.width = w; off.height = h;
    const oc = off.getContext('2d'); oc.fillStyle = 'rgba(16,20,24,.62)'; oc.beginPath(); oc.roundRect ? oc.roundRect(0, 0, w, h, 14) : oc.rect(0, 0, w, h); oc.fill();
    const G0 = mapGeo(cv), dd = w / (cv.getBoundingClientRect().width || w);
    drawStatic(S.route, G0, oc, dd, false);
    // Kleine Karte: Umgebung abdunkeln, Strecke hell nachziehen – die eigene Position springt so auch aus der Ferne ins Auge
    if (profile.miniDim !== false) { const R0 = S.route; oc.fillStyle = 'rgba(4,7,10,.5)'; oc.fillRect(0, 0, w, h); oc.strokeStyle = 'rgba(255,255,255,.85)'; oc.lineWidth = 2.2 * dd; oc.lineJoin = oc.lineCap = 'round'; oc.beginPath(); const n = 400; for (let i = 0; i <= n; i++) { const dd2 = R0.total * i / n, x = G0.X(R0.xAt(dd2)), y = G0.Y(R0.zAt(dd2)); i ? oc.lineTo(x, y) : oc.moveTo(x, y); } oc.stroke(); }
    M = S.miniCache = { w, h, off, nm };
  }
  c.clearRect(0, 0, w, h); c.drawImage(M.off, 0, 0);
  dynamicLayer(S.route, mapGeo(cv), c, w / (cv.getBoundingClientRect().width || w), false);
  if (!$('#bigMap', S.el).hidden) drawBigMap();
}
function drawMiniOld(cv) {
  const R = S.route, { w, h, d } = fitCanvas(cv), c = cv.getContext('2d'); c.clearRect(0, 0, w, h);
  // Ausschnitt um den Fahrer, nach Fahrtrichtung gedreht
  const sc = Math.min(w, h) / 1600, cx = w / 2, cy = h * .62, px = R.xAt(S.dist), pz = R.zAt(S.dist), hd = R.headAt(S.dist);
  c.save(); c.beginPath(); c.arc(cx, h / 2, Math.min(w, h) / 2 - 2 * d, 0, 7); c.fillStyle = 'rgba(16,20,24,.6)'; c.fill(); c.clip();
  c.translate(cx, cy); c.rotate(-hd);
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 4 * d; c.beginPath();
  const step = 4; for (let i = 0; i <= R.N; i += step) { const x = (R.x[i] - px) * sc, y = (R.z[i] - pz) * sc; i ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.stroke();
  const seg = (a, b, color) => { c.strokeStyle = color; c.beginPath(); for (let i = Math.floor(a / R.step); i <= b / R.step; i += step) { const x = (R.x[i] - px) * sc, y = (R.z[i] - pz) * sc; c.lineTo(x, y); } c.stroke(); };
  for (const cl of R.climbs) seg(cl.from, cl.to, '#ef4458');
  for (const s of R.sprints) seg(s.from, s.to, '#4fd18b');
  for (const t of R.towns) { const x = (R.xAt((t.from + t.to) / 2) - px) * sc, y = (R.zAt((t.from + t.to) / 2) - pz) * sc; c.fillStyle = '#ffd23f'; c.fillRect(x - 3 * d, y - 3 * d, 6 * d, 6 * d); }
  if (S.npcOn) for (const n of S.field) { if (n.remote) continue; const qx = (R.xAt(n.d) - px) * sc, qy = (R.zAt(n.d) - pz) * sc; c.fillStyle = n.look.jersey; c.beginPath(); c.arc(qx, qy, 2.6 * d, 0, 7); c.fill(); }
  for (const n of S.field) if (n.remote) { const qx = (R.xAt(n.d) - px) * sc, qy = (R.zAt(n.d) - pz) * sc; c.fillStyle = n.look.jersey; c.strokeStyle = '#fff'; c.lineWidth = 2 * d; c.beginPath(); c.arc(qx, qy, 5 * d, 0, 7); c.fill(); c.stroke(); }
  if (S.pacer) { const qx = (R.xAt(S.pacer.d) - px) * sc, qy = (R.zAt(S.pacer.d) - pz) * sc; c.fillStyle = '#b06cf0'; c.beginPath(); c.arc(qx, qy, 4 * d, 0, 7); c.fill(); }
  c.restore();
  c.fillStyle = '#ff6a3d'; c.beginPath(); c.moveTo(cx, cy - 8 * d); c.lineTo(cx + 6 * d, cy + 6 * d); c.lineTo(cx - 6 * d, cy + 6 * d); c.fill();
}

// Helfer für ridex.js und das Sieger-Replay (replay.js)
const XH = { flash: (t, ms) => flash(t, ms), xpPop: t => xpPop(t), cine: (s, v) => cine(s, v), shot: c => shot(c), say: (t, k) => say(t, k) };
async function finishReplay() {
  if (!S?.rep || S.videoOn || !replayOk('finish')) return false; const Sx = S; await new Promise(r => setTimeout(r, 1300)); if (S !== Sx || !S.alive) return false;
  Sx.world.finaleUntil = 0; const ok = await playReplay(Sx.rep, { el: $('#rw', Sx.el), lineD: Sx.route.total - 3, title: `${Sx.route.name} · ${fmtT(Sx.t)}`, onPhoto: () => S === Sx && shot('Zielfoto') }); if (ok && S === Sx) { Sx.repDone = true; Sx.world.cine = null; Sx.world.camInit = false; Sx.world.finale?.(45); } return ok;
}
function sprintReplay(c, time, pr) {
  if (!S?.rep || S.videoOn || S.rep.on || S.parked || S.boss || S.elim || S.ttt || !replayOk('sprint')) return; const Sx = S;
  playReplay(S.rep, { el: $('#rw', S.el), lineD: c.to, before: 2.2, after: .9, title: `${c.name} · ${fmtT(time)}${pr ? ' · Bestzeit!' : ''}`, onPhoto: () => S === Sx && shot('Zielfoto') }).then(ok => { if (ok && S === Sx) { S.world.cine = null; S.world.camInit = false; } });
}

/* ---------- Screenshots ---------- */
function shot(caption) {
  if (!S?.world || S.shots.length >= 40) return;
  S.lastShotT = S.samples.length;
  const c = S.world.capture(1280), x = c.getContext('2d'), w = c.width, h = c.height;
  // Datenleiste wie ein Foto-Overlay
  const g = x.createLinearGradient(0, h - 150, 0, h); g.addColorStop(0, 'rgba(10,12,16,0)'); g.addColorStop(1, 'rgba(10,12,16,.85)'); x.fillStyle = g; x.fillRect(0, h - 150, w, 150);
  x.fillStyle = '#fff'; x.font = '700 30px Barlow, Arial'; x.fillText(tr(S.route.name), 28, h - 74);
  x.font = '500 18px Barlow, Arial'; x.fillStyle = '#c9d2da'; x.fillText(tr(caption) + ' · ' + new Date().toLocaleString(document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' }), 28, h - 46);
  const p3 = S.p3.length ? Math.round(S.p3.reduce((a, b) => a + b, 0) / S.p3.length) : 0;
  const items = [[p3 + ' W', 'Leistung'], [(live.heart ?? '–') + '', 'Puls'], [((caption === 'Zielfoto' && S.v < 1 && S.finV || S.v) * 3.6).toFixed(1).replace('.', ',') + ' km/h', 'Tempo'], [fmtKm(S.odo) + ' km', 'Distanz'], [Math.round(S.asc) + ' m', 'Höhe'], [fmtT(S.t), 'Zeit']];
  let xx = w - 28; x.textAlign = 'right';
  for (let i = items.length - 1; i >= 0; i--) { x.fillStyle = '#fff'; x.font = '700 30px Barlow, Arial'; const mw = x.measureText(items[i][0]).width; x.fillText(items[i][0], xx, h - 52); x.fillStyle = '#9aa7b3'; x.font = '500 15px Barlow, Arial'; x.fillText(tr(items[i][1]), xx, h - 30); xx -= Math.max(mw, 90) + 34; }
  x.textAlign = 'left'; x.fillStyle = '#ff6a3d'; x.font = '700 20px Barlow, Arial'; x.fillText('INDOORADO', 28, 40);
  c.toBlob(b => { if (b && S) { S.shots.push({ blob: b, caption, t: Math.round(S.t), d: Math.round(S.odo) }); if (caption === 'Foto') flash('📷 Foto gespeichert', 900); } }, 'image/jpeg', .86);
  const fl = document.createElement('div'); fl.className = 'shotflash'; S.el.querySelector('.ridewrap').appendChild(fl); setTimeout(() => fl.remove(), 500);
}

/* ---------- Ende ---------- */
async function endRide(auto = false, forced = null) {
  if (!S) return;
  auto = auto === true; // als Klick-Handler kommt hier ein Event an
  const prevState = S.state; if (S.state === 'riding') S.state = 'paused';
  const resume = () => { if (S && !S.finished) S.state = prevState === 'auto' ? 'riding' : prevState; };
  // Kennzahlen als Kacheln
  const ps = S.samples.filter(x => x.p != null), avg = ps.length ? ps.reduce((a, x) => a + x.p, 0) / ps.length : 0;
  const tiles = S.samples.length ? `<div class="endtiles">${[['🛣️', fmtKm(S.odo) + ' km', 'Strecke'], ['⏱️', fmtT(S.t), 'Zeit'], ['⚡', Math.round(avg) + ' W', 'Ø Leistung'], ['⛰️', Math.round(S.asc) + ' m', 'Höhenmeter']].map(([i, v, l]) => `<div class="endtile"><span>${i}</span><b class="num">${v}</b><small>${l}</small></div>`).join('')}</div>` : '';
  // Nichts Sinnvolles gefahren (0 km und nie nennenswert Watt oder Trittfrequenz): nicht speicherbar
  const maxP = S.samples.reduce((m, x) => Math.max(m, x.p || 0), 0), maxC = S.samples.reduce((m, x) => Math.max(m, x.cad || 0), 0);
  const demo = S.demoUsed && !profile.saveDemo, empty = !S.samples.length || (S.odo < 50 && maxP < 30 && maxC < 20);
  const note = demo ? '🧪 Diese Fahrt lief mit Demo-Geräten und wird nicht gespeichert – sie zählt nicht für Level, Missionen, Rekorde oder Strava.'
    : empty ? (S.samples.length ? 'Kaum etwas gefahren (0 km, keine nennenswerte Leistung oder Trittfrequenz) – diese Fahrt kann nicht gespeichert werden.' : 'Es wurde noch nichts aufgezeichnet.') : 'Gespeicherte Fahrten zählen für Level, Saison, Missionen, Trainingsplan und Rekorde.';
  const buttons = demo || empty
    ? [{ label: '⏹ Beenden', value: 'quit', cls: 'pri big' }, { label: '▶ Weiterfahren', value: 'back' }, { label: '🏠 Zum Menü – Fahrt bleibt pausiert', value: 'menu', cls: 'ghost' }]
    : [{ label: '💾 Speichern und Auswertung', value: 'save', cls: 'pri big' }, { label: '▶ Weiterfahren', value: 'back' }, { label: '🏠 Zum Menü – Fahrt bleibt pausiert', value: 'menu' }, { label: '🗑 Verwerfen', value: 'drop', cls: 'ghost danger' }];
  if (forced && (demo || empty) && forced === 'save') forced = 'quit';
  const v = forced || await dialog({ title: auto ? '🏁 Ziel erreicht!' : 'Fahrt beenden?', html: `${tiles}<p class="small muted endnote">${note}</p>`, buttons, cls: 'enddlg' });
  // Ins Menü, ohne zu beenden: Fahrt wird pausiert geparkt und lässt sich über „Zurück zur Fahrt“ fortsetzen
  if (v === 'menu') { if (S) S.state = 'paused'; location.hash = '#/'; return; }
  if (v === 'quit') { leave(); location.hash = '#/'; return; }
  if (v === 'drop') {
    const ok = await dialog({ title: 'Wirklich verwerfen?', html: '<p class="muted">Die Fahrt und ihre Fotos gehen verloren.</p>', buttons: [{ label: 'Abbrechen', value: false }, { label: 'Verwerfen', value: true, cls: 'danger' }] });
    if (ok) { leave(); location.hash = '#/'; } else resume(); return;
  }
  if (v !== 'save') { resume(); return; }
  // Großes Fazit sofort zeigen (vorläufige Zahlen aus der Fahrt), Erfolge und XP kommen nach dem Speichern dazu
  const { rideDoneHtml, drawRideDone } = await import('../ridedone.js');
  const ap = Math.round(avg), pre = { pending: true, routeName: S.route.name, workoutName: S.wo?.name, sum: { dist: S.odo, dur: S.t, avgP: ap, asc: Math.round(S.asc), np: '–', wkg: (ap / profile.kg).toFixed(1), maxP: S.samples.reduce((m, x) => Math.max(m, x.p || 0), 0), tss: '–', kcal: Math.round(S.kj / .24 / 4.184) } };
  pre.samples = S.samples; pre.ftpUsed = profile.ftp; const perf = pre.perf = S.videoOn ? null : S.pace?.result(S.world?.qKey, S.world?.resShare?.() ?? 1);
  sound.fanfare();
  const dp = dialog({ title: '🏁 Fahrt gespeichert', html: rideDoneHtml(pre), buttons: [{ label: 'Weiter zur Auswertung ›', value: true, cls: 'pri big' }], cls: 'rddlg' });
  const dl = [...document.querySelectorAll('.dlg.rddlg')].at(-1), btn = dl?.querySelector('[data-i="0"]'); if (btn) { btn.disabled = true; btn.textContent = 'Wird gespeichert …'; }
  requestAnimationFrame(() => drawRideDone(dl, pre));
  dl?.addEventListener('click', e => { const b = e.target.closest('[data-setq]'); if (!b) return; profile.quality = b.dataset.setq; saveProfile(); b.disabled = true; b.textContent = '✓ ' + tr('Gilt ab der nächsten Fahrt'); });
  let id = null;
  try { id = await saveRide(S); const r = await db.get('rides', id); if (r && dl?.isConnected) { r.perf = perf; dl.querySelector('.dlg-body').innerHTML = rideDoneHtml(r); requestAnimationFrame(() => drawRideDone(dl, r)); } }
  catch (e) { console.warn('Speichern/Fazit', e); toast('Speichern fehlgeschlagen: ' + e.message, 6000); }
  if (btn) { btn.disabled = false; btn.textContent = 'Weiter zur Auswertung ›'; }
  await dp;
  leave();
  location.hash = id ? '#/summary/' + id + '?neu' : '#/history';
}

let wake = null;
async function lockScreen() { try { if ('wakeLock' in navigator) wake = await navigator.wakeLock.request('screen'); } catch (e) { } }
// Handy/Tablet gesperrt, Bildschirm aus oder App verlassen: Fahrt pausieren und alles verstummen lassen
// (am Computer läuft die Fahrt im Hintergrund weiter, nur ein minimiertes Fenster schaltet den Ton nicht ab)
const isMobile = () => matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod|Mobile/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// Laufende Fahrt regelmäßig lokal sichern, damit sie einen Absturz oder leeren Akku übersteht (ridesnap.js)
let snapAt = 0;
function snapTick(force = false) {
  if (!S?.alive || !S.startWall || (S.demoUsed && !profile.saveDemo)) return;
  if (!force && Date.now() - snapAt < 15000) return; snapAt = Date.now();
  import('../ridesnap.js').then(m => m.saveSnap(S)).catch(() => { });
}
addEventListener('pagehide', () => snapTick(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) snapTick(true); });
function goneAway() {
  if (!S?.alive || !isMobile()) return;
  if (S.state === 'riding' || S.state === 'auto' || S.state === 'ready') {
    if (S.state !== 'ready') { S.state = 'paused'; S.v = 0; S.resumeOnPedal = true; const b = $('#tPause', S.el); if (b) b.innerHTML = ICON.play + '<span>Weiter</span>'; }
    S.hiddenPause = true;
  }
  $('#rideVid', S.el)?.pause();
  import('../sound.js').then(m => m.pauseAll());
}
function cameBack() {
  if (!S?.alive) return;
  lockScreen();
  import('../sound.js').then(m => m.resumeAll());
  if (S.hiddenPause) { S.hiddenPause = false; if (S.state === 'paused') { flash('⏸ Pausiert, weil die App im Hintergrund war · treten oder „Weiter“', 3500); endHint(true); } }
}
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' ? goneAway() : cameBack());
addEventListener('pagehide', goneAway);
addEventListener('pageshow', () => { if (document.visibilityState === 'visible') cameBack(); });

export function leave() {
  if (!S) return;
  import('../rideguard.js').then(G => G.unguardRide()).catch(() => { });
  import('../ridesnap.js').then(m => m.clearSnap()).catch(() => { }); // Fahrt ist beendet, gespeichert oder verworfen
  if (window.__watchMod?.W.token) { const M = window.__watchMod; M.W.lastPush = 0; M.pushWatch({ state: 'ended', route: S.route.name, total: Math.round(S.route.total), d: Math.round(S.dist), odo: Math.round(S.odo), t: Math.round(S.t), asc: Math.round(S.asc), p: 0, v: 0, prof: S.route.prof }); }
  if (S.tvTok) import('../tvstream.js').then(T => T.stopSender());
  physEnv.wind = 0; import('../comfort.js').then(C => C.stopVoice()); S.alive = false; S.vbox?.remove(); S.si?.destroy(); S.si = null; if (S.vurl) { const v = $('#rideVid', S.el); v?.pause(); URL.revokeObjectURL(S.vurl); } setTimeout(() => bus.emit('rideEnded'), 1500); S.live?.leave(); window.__presence?.setStatus({ where: 'menu', route: null, routeName: null, kit: null }); sound.silence(); music.stop(); hush(); putLive({ state: 'ended', t: Math.round(S.t), odo: Math.round(S.odo), route: S.route.name }); clearInterval(S.timer); clearInterval(S.loadT); document.body.classList.remove('rideload'); if (S.callOn) import('../call.js').then(C => C.setEco(false)).catch(() => { }); cancelAnimationFrame(S.raf); S.ro?.disconnect();
  document.removeEventListener('keydown', S.key); S.offs.forEach(f => f());
  try { S.world.dispose(); } catch (e) { }
  // Speicher freigeben: Streckendaten, Caches der Karte, Testverweis
  S.miniCache = null; S.field = []; S.samples = []; S.shots = []; delete window.__tw;
  clearRouteCache();
  if (status.trainer === 'on' || demo.on) setPower(Math.min(100, profile.ftp * .4));
  control.target = null;
  if (wake) { wake.release().catch(() => { }); wake = null; }
  
  S = null;
}
export const isRiding = () => !!S && !S.parked && S.state !== 'ready' && S.samples.length > 0;

/* ---------- Pausieren und ins Menü (Fahrt bleibt im Speicher) ---------- */
export function park() {
  if (!S || S.parked) return;
  S.parked = true; S.state = 'paused'; S.v = 0;
  cancelAnimationFrame(S.raf); sound.silence(); music.stop(); hush(); closeMap();
  S.wrap = $('#rw', S.el); document.getElementById('parkHold')?.remove();
  const hold = document.createElement('div'); hold.id = 'parkHold'; hold.hidden = true; hold.appendChild(S.wrap); document.body.appendChild(hold);
  if (status.trainer === 'on' || demo.on) setPower(Math.min(100, profile.ftp * .4));
  document.removeEventListener('keydown', S.key);
}
export const parkedInfo = () => S?.parked ? `${S.route.name} · ${fmtKm(S.odo)} km · ${fmtT(S.t)}` : null;
function unpark(el) {
  S.parked = false; S.el = el; el.innerHTML = ''; el.appendChild(S.wrap); document.getElementById('parkHold')?.remove();
  document.addEventListener('keydown', S.key);
  $('#tPause', el).innerHTML = ICON.play + '<span>Weiter</span>';
  S.world.resize(); S.world.camInit = false; S.lastFrame = performance.now(); S.lastTick = performance.now();
  const frame = now => {
    if (!S?.alive || S.parked) return;
    if (!S.pace.skip(now, S.v > .3 || S.state === 'riding')) safeFrame(now); S.raf = requestAnimationFrame(frame);
  };
  S.raf = requestAnimationFrame(frame); music.start();
  flash('Pausiert · Tritt los oder „Weiter“ drücken', 2500); S.state = 'paused'; S.resumeOnPedal = true;
  if (sessionStorage.getItem('endAfterResume')) { sessionStorage.removeItem('endAfterResume'); setTimeout(() => endRide(), 200); }
}
