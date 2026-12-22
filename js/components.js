// Wiederverwendbare Bausteine der Oberfläche
import { esc, bus, fmtKm, fmtDur, fmtDate, fmtT } from './util.js';
import { KINDS, status, devs, connect, disconnect, support, demo, setDemo, reconnectKnown, knownDevices, reconnectByName, click } from './ble.js';
import { live, levelOf, progress } from './state.js';
import { titleOf } from './game.js';

// Karte der Wochenmissionen
export function missionCard(ms) {
  return `<div class="missions">${ms.map(m => `<div class="mission ${m.done ? 'done' : ''}"><span class="mi">${m.done ? '✅' : m.icon}</span><div style="flex:1"><div class="row between small"><b>${esc(m.text)}</b><span class="muted num">+${m.xp} XP</span></div><div class="bar"><i style="width:${(m.frac * 100).toFixed(1)}%"></i></div><div class="small muted num">${Math.floor(Math.min(m.v, m.goal))} / ${m.goal}</div></div></div>`).join('')}</div>`;
}

export const ICON = {
  gym: '<svg viewBox="0 0 24 24"><path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/></svg>',
  game: '<svg viewBox="0 0 24 24"><path d="M7 8h10a4 4 0 0 1 4 4.5l-.6 3.4a2.4 2.4 0 0 1-4.1 1.2L14.5 15h-5l-1.8 2.1a2.4 2.4 0 0 1-4.1-1.2L3 12.5A4 4 0 0 1 7 8Z"/><path d="M7.5 10.5v3M6 12h3"/><circle cx="15.5" cy="11.3" r=".6"/><circle cx="17.3" cy="13" r=".6"/></svg>',
  online: '<svg viewBox="0 0 24 24"><path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.2 4.7 4.7 0 0 0 7 18.5Z"/></svg>',
  trainer: '<svg viewBox="0 0 24 24"><circle cx="7" cy="16" r="4"/><path d="M7 16 12 7h5M12 7l4 9M15 4h3"/><path d="M14 16h6l1 4H11z"/></svg>',
  hr: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.6-9 9-9 9Z"/><path d="M5 12h3l2-3 3 6 2-3h4"/></svg>',
  cad: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 12 17 7M12 12v-3"/><circle cx="12" cy="12" r="1.5"/></svg>',
  click: '<svg viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v4M10 9h4M10 16h4"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/></svg>',
  ride: '<svg viewBox="0 0 24 24"><circle cx="6" cy="17" r="3.5"/><circle cx="18" cy="17" r="3.5"/><path d="m6 17 4-8h5l3 8M10 9 9 6H7M15 9l-3 8"/></svg>',
  workout: '<svg viewBox="0 0 24 24"><path d="M3 20V14h3v6M8 20V9h3v11M13 20v-8h3v8M18 20V5h3v15"/></svg>',
  plan: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M8 14l2 2 4-4"/></svg>',
  route: '<svg viewBox="0 0 24 24"><path d="M3 19c4-1 3-6 7-6s3 5 7 4 3-8 4-10"/><circle cx="3" cy="19" r="1.5"/><circle cx="21" cy="7" r="1.5"/></svg>',
  history: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4h4M12 8v4l3 2"/></svg>',
  progress: '<svg viewBox="0 0 24 24"><path d="M4 19h16"/><path d="m5 15 4-4 3 3 7-7"/><path d="M15 7h4v4"/></svg>',
  profile: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  devices: '<svg viewBox="0 0 24 24"><path d="m7 7 10 10-5 4V3l5 4L7 17"/></svg>',
  camera: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  view: '<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="1"/></svg>',
  full: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></svg>',
  help: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7v.5M12 17.5v.01"/></svg>',
  layout: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  sound: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
  mute: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="m16 9 6 6M22 9l-6 6"/></svg>',
  trophy: '<svg viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 20h8"/></svg>',
};

const unit = { trainer: 'W', hr: 'bpm', cad: 'rpm' };
function liveVal(kind) {
  if (kind === 'trainer') return live.fresh ? Math.round(live.power) : '–';
  if (kind === 'hr') return live.heart ?? '–';
  if (kind === 'cad') return live.cadence != null ? Math.round(live.cadence) : '–';
  return click.lastId ? 'Taste ' + click.lastId : 'bereit';
}
const stText = { off: 'Nicht verbunden', busy: 'Verbinde …', on: 'Verbunden', error: 'Verbindung verloren, versuche neu', demo: 'Demo' };

// Gerätekarten mit Live-Werten
export function deviceCards(el) {
  const sup = support();
  el.innerHTML = `
    ${sup.ok ? '' : `<div class="warn"><b>Bluetooth ist hier nicht verfügbar.</b> ${esc(sup.text)}<div class="small" style="margin-top:6px">Ohne Geräte kannst du alles im Demo-Modus ausprobieren.</div></div>`}
    <div class="devgrid">${Object.keys(KINDS).map(k => `
      <div class="devcard" data-kind="${k}">
        <div class="devicon">${ICON[k]}</div>
        <div class="devinfo"><div class="devname">${KINDS[k].label}</div><div class="devstate small"></div></div>
        <div class="devval num"></div>
        <div class="devbtns"><button class="btn sm pri" data-act="conn">Verbinden</button><button class="btn sm ghost" data-act="disc">Trennen</button></div>
      </div>`).join('')}</div>
    <div class="row" style="margin-top:10px">
      <button class="btn sm" data-act="known" title="Verbindet zuletzt genutzte Geräte ohne Auswahlfenster, wenn der Browser das erlaubt">Bekannte Geräte suchen</button>
      <label class="switch"><input type="checkbox" data-act="demo" ${demo.on ? 'checked' : ''}><span></span> Demo-Geräte</label>
    </div>
    <div class="row wrap devquick" hidden><span class="small muted">Zuletzt genutzt:</span></div>
    <div class="row">
      ${demo.on ? `<label class="small muted row" style="gap:6px">Demo-Kadenz <input type="range" min="0" max="120" value="${demo.cad}" data-act="dcad" style="width:110px"></label>` : ''}
    </div>`;
  const upd = () => {
    for (const card of el.querySelectorAll('.devcard')) {
      const k = card.dataset.kind, st = status[k], d = devs[k];
      card.dataset.st = st;
      card.querySelector('.devstate').textContent = (d?.device?.name ? d.device.name + ' · ' : (st === 'off' ? KINDS[k].hint + ' · ' : '')) + stText[st] + (d?.battery != null ? ` · Akku ${d.battery} %` : '');
      const v = liveVal(k);
      card.querySelector('.devval').innerHTML = (st === 'on' || st === 'demo') ? `${esc(v)}${unit[k] && v !== '–' ? `<small> ${unit[k]}</small>` : ''}` : '';
      card.querySelector('[data-act=conn]').hidden = st === 'on' || st === 'busy';
      card.querySelector('[data-act=disc]').hidden = !d;
    }
  };
  el.onclick = e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const k = b.closest('.devcard')?.dataset.kind;
    if (b.dataset.act === 'conn') connect(k);
    if (b.dataset.act === 'disc') disconnect(k);
    if (b.dataset.act === 'quick') reconnectByName(b.dataset.k, b.dataset.n);
    if (b.dataset.act === 'known') reconnectKnown().then(async r => {
      if (r.n) return;
      const K = await knownDevices(), have = Object.keys(K).filter(k => !devs[k]);
      const msg = { nobt: 'Bluetooth ist in diesem Browser nicht verfügbar.', connected: 'Alle bekannten Geräte sind schon verbunden.', none: 'Noch keine Geräte verbunden – einmal über „Verbinden“ auswählen, danach merkt sich die App sie.' }[r.why]
        || (have.length ? 'Dein Browser gibt gespeicherte Geräte nicht ohne Auswahlfenster frei. Tippe auf den Gerätenamen unter „Zuletzt genutzt“ – dann erscheint nur noch dieses Gerät zur Auswahl.' : 'Dein Browser gibt gespeicherte Geräte nicht ohne Auswahlfenster frei. Verbinde sie einmal über „Verbinden“, danach erscheinen sie hier zum Schnellverbinden.');
      bus.emit('toast', msg);
    });
  };
  el.onchange = e => { if (e.target.dataset.act === 'demo') { setDemo(e.target.checked); deviceCards(el); } };
  el.oninput = e => { if (e.target.dataset.act === 'dcad') demo.cad = +e.target.value; };
  // Zuletzt genutzte Geräte als Ein-Klick-Knöpfe (Auswahlfenster zeigt dann nur dieses Gerät)
  const quick = async () => { const q = el.querySelector('.devquick'); if (!q || !sup.ok) return; const K = await knownDevices(), ks = Object.keys(K).filter(k => KINDS[k] && status[k] !== 'on' && status[k] !== 'busy');
    q.hidden = !ks.length; q.innerHTML = '<span class="small muted">Zuletzt genutzt:</span>' + ks.map(k => `<button class="btn sm" data-act="quick" data-k="${k}" data-n="${esc(K[k].name)}">🔁 ${esc(K[k].name)} <small class="muted">${esc(KINDS[k].label)}</small></button>`).join(''); };
  quick();
  upd();
  const offs = [bus.on('dev', () => { upd(); quick(); })];
  let t = setInterval(upd, 500);
  return () => { offs.forEach(f => f()); clearInterval(t); };
}

export function levelBar() {
  const L = levelOf(progress.xp);
  return `<div class="level"><div class="lvbadge">${L.lv}</div><div style="flex:1"><div class="row between small"><span>Level ${L.lv} · <b>${titleOf(L.lv)}</b></span><span class="muted">${progress.xp - L.lo} / ${L.hi - L.lo} XP</span></div><div class="bar"><i style="width:${(L.frac * 100).toFixed(1)}%"></i></div></div></div>`;
}

// Eine Fahrt als Zeile: Symbol (Farbe nach Intensität), Titel mit Merkmalen, Kennzahlen in festen Spalten, Löschen
export function rideRow(r, o) {
  const s = r.sum || {}, ifv = s.IF || (s.np && r.ftpUsed ? s.np / r.ftpUsed : 0);
  const col = ifv >= 1.05 ? '#ef4458' : ifv >= .9 ? '#ff8a3d' : ifv >= .75 ? '#f5c542' : ifv >= .55 ? '#4fd18b' : '#3fa7f5';
  const ico = r.imported ? '⬇' : r.race ? '🏁' : r.workoutName ? '🏋️' : '🚴';
  const tags = [r.workoutDone ? '<i class="rtag ok">✓ Workout</i>' : '', r.race ? `<i class="rtag">Platz ${r.race.place}</i>` : '', r.stravaId ? '<i class="rtag st">Strava</i>' : '', r.demoDevices ? '<i class="rtag">🧪 Demo</i>' : '', r.imported ? '<i class="rtag">übernommen</i>' : '', r.mp?.riders?.length ? '<i class="rtag">🌐 zusammen</i>' : ''].join('');
  return `<a class="riderow" href="#/summary/${esc(r.id)}" data-rid="${esc(r.id)}">
    <span class="rsel" hidden role="checkbox" aria-checked="false" aria-label="Auswählen" data-sel="${esc(r.id)}"></span>
    <span class="ricon" style="--rc:${col}">${ico}</span>
    <div class="rmain"><div class="t">${esc(r.title)}</div><div class="small muted">${fmtDate(r.date)}${tags ? ' ' + tags : ''}</div></div>
    <div class="riderow-stats num"><span><b>${fmtKm(s.dist || 0)}</b> km</span><span>${fmtDur(s.dur || 0)}</span><span>${s.avgP ?? '–'} W</span><span>${s.tss ?? '–'} TSS</span></div>
    ${o?.del === false ? '' : `<button class="rdel" data-delride="${esc(r.id)}" title="Fahrt löschen" aria-label="Fahrt löschen">🗑</button>`}</a>`;
}
// Löschen aus jeder Fahrtenliste (Verlauf, Startseite, Übersicht): Papierkorb an der Zeile
document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-delride]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const id = b.dataset.delride, row = b.closest('[data-rid],.compride');
  const { dialog, toast } = await import('./util.js');
  if (!(await dialog({ title: 'Fahrt löschen?', html: '<p class="muted">Fahrt und Fotos werden entfernt, auch auf deinen anderen Geräten beim nächsten Abgleich. Erfahrungspunkte und Abzeichen bleiben erhalten.</p>', buttons: [{ label: 'Abbrechen', value: false }, { label: 'Löschen', value: true, cls: 'danger' }] }))) return;
  await (await import('./ridesave.js')).deleteRide(id);
  row?.remove(); toast('Fahrt gelöscht');
}, true);

export function statTiles(items) {
  return `<div class="tiles">${items.map(([v, l, cls]) => `<div class="tile ${cls || ''}"><b class="num">${v}</b><span>${l}</span></div>`).join('')}</div>`;
}

// Kleiner Avatar-Kopf (Helm, Gesicht, Trikot) in den Farben des eigenen Avatars, z. B. für die Kopfleiste
export function avatarSvg(p = {}, size = 30) {
  const animal = { cat: '🐱', fox: '🦊', panda: '🐼', bear: '🐻', penguin: '🐧', frog: '🐸' }[p.av?.head];
  if (animal) return `<svg class="avsvg" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="${/^#[0-9a-f]{6}$/i.test(p.jersey || '') ? p.jersey : '#2b343e'}"/><text x="20" y="27.5" font-size="22" text-anchor="middle">${animal}</text></svg>`;
  const c = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : null;
  const jersey = c(p.jersey) || '#ff6a3d', helmet = c(p.helmet) || '#f2f4f6', skin = c(p.skin) || '#e3b18c', av = p.av || {}, lens = c(av.lens) || '#20262c', hair = c(av.hair) || '#3a2a1e', j2 = c(av.jersey2) || '#ffffff';
  const band = av.pattern && av.pattern !== 'plain' ? `<rect x="6" y="29" width="28" height="3" fill="${j2}" opacity=".9"/>` : '';
  const glasses = av.glasses === 'sport' ? `<rect x="12" y="15.5" width="16" height="4" rx="2" fill="${lens}"/>` : av.glasses === 'round' ? `<circle cx="16.5" cy="17.5" r="2.4" fill="${lens}" stroke="#111" stroke-width=".8"/><circle cx="23.5" cy="17.5" r="2.4" fill="${lens}" stroke="#111" stroke-width=".8"/>` : '';
  const beard = av.beard ? `<path d="M13 21c1 5 13 5 14 0-2 3-12 3-14 0z" fill="${hair}"/>` : '';
  const hat = av.helmetStyle === 'cap' ? `<path d="M10 14c0-6 20-6 20 0z" fill="${helmet}"/><rect x="18" y="12.5" width="13" height="2.4" rx="1.2" fill="${helmet}"/>` : `<path d="M8.5 15c0-8.5 23-8.5 23 0z" fill="${helmet}"/><path d="M12 9.5l3 4M20 8v5M28 9.5l-3 4" stroke="#0003" stroke-width="1.2"/>`;
  const extra = av.extra === 'crown' ? '<path d="M13 7l2-4 2.5 3 2.5-4 2.5 4 2.5-3 2 4z" fill="#e8c04a"/>' : av.extra === 'horn' ? '<path d="M19 7l1-7 1 7z" fill="#e8c04a"/>' : '';
  return `<svg class="avsvg" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#2b343e"/><clipPath id="avc"><circle cx="20" cy="20" r="20"/></clipPath><g clip-path="url(#avc)"><path d="M4 42c0-11 7-15 16-15s16 4 16 15z" fill="${jersey}"/>${band}<circle cx="20" cy="17.5" r="7.5" fill="${skin}"/>${beard}${glasses}${hat}${extra}</g></svg>`;
}
