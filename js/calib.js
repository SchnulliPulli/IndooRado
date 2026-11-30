// Rolle trimmen (Geräte-Menü): Wattstufen, bei denen der Trainer die Ziel-Watt nicht ganz schafft, werden mit einem
// Faktor nachgeschärft (ERG) bzw. es wird gelernt, welche Widerstandsstufe zu welchen Watt passt (Widerstandsmodus).
// Automatisch: bei typischer Trittfrequenz so lange nachstellen, bis die Ist-Watt bei den Soll-Watt liegen. Oder von Hand.
import { $, esc, toast, download } from './util.js';
import { profile, saveProfile, live } from './state.js';
import { setPower, setResistance, trimK, resLimits, resGuess, trainer, status, demo } from './ble.js';

const avg = a => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
export function calibCard(box) {
  let C = null, timer = null; // laufende Kalibrierung
  const steps = () => { const top = Math.min(profile.maxW, Math.max(400, Math.round(profile.ftp * 1.6 / 50) * 50)); const out = []; for (let w = Math.max(100, Math.round(profile.ftp * .5 / 50) * 50); w <= top; w += 50) out.push(w); return out; };
  const res = () => profile.ctrlMode === 'res';
  const val = w => res() ? (profile.resMap?.find(x => x[0] === w)?.[1] ?? resGuess(w)) : (profile.ergTrim?.find(x => x[0] === w)?.[1] ?? trimK(w));
  const store = (w, v) => { const key = res() ? 'resMap' : 'ergTrim'; const l = (profile[key] || []).filter(x => x[0] !== w); l.push([w, +v.toFixed(res() ? 1 : 3)]); l.sort((a, b) => a[0] - b[0]); profile[key] = l; saveProfile(); };
  const fmtV = v => res() ? `Stufe ${v.toFixed(1)}` : `${v >= 1 ? '+' : ''}${Math.round((v - 1) * 100)} %`;
  const cadFor = w => w < profile.ftp * .8 ? 85 : w < profile.ftp * 1.1 ? 90 : 95; // typische Trittfrequenz je Stufe
  const L = () => resLimits();
  const draw = () => {
    const R = trainer.resRange, P = trainer.powRange, on = status.trainer === 'on' || demo.on;
    box.innerHTML = `<h2>🎚️ Rolle trimmen</h2>
      <p class="small muted">Wenn der Trainer die Ziel-Watt nicht ganz erreicht (z. B. über 350–400 W bei normaler Trittfrequenz), hier nachschärfen. Der Trimm gilt danach für Workouts, ERG und virtuelle Gänge.</p>
      <p class="small">${R ? `Der Trainer meldet einstellbaren Widerstand <b>${R.min} … ${R.max}</b> (Schritt ${R.inc})` : 'Der Trainer meldet keinen Widerstandsbereich (die App nimmt 0 … 100 an)'}${P ? ` und regelbare Leistung <b>${P.min} … ${P.max} W</b>.` : '.'} Max. Trainerleistung im Profil: <b>${profile.maxW} W</b>.</p>
      <div class="seg sm" id="cMode"><button aria-pressed="${!res()}" data-m="erg">ERG + Trimm (Trainer regelt)</button><button aria-pressed="${res()}" data-m="res">Widerstand (App regelt nach)</button></div>
      <p class="small muted">${res() ? 'Die App stellt die Bremse selbst ein und regelt jede Sekunde nach, bis die Watt passen. Hilft, wenn der ERG-Modus des Trainers oben herum schwächelt.' : 'Die App schickt dem Trainer etwas mehr (oder weniger) als die Ziel-Watt, damit am Ende die Ziel-Watt ankommen.'}</p>
      <div class="ctable">${steps().map(w => `<div class="crow ${C?.w === w ? 'on' : ''}" data-w="${w}"><b class="num">${w} W</b><span class="num">${fmtV(val(w))}</span><small class="muted">${cadFor(w)} U/min</small><button class="btn xs ghost" data-man="${w}">Von Hand</button></div>`).join('')}</div>
      <div class="cpanel" id="cPanel" ${C ? '' : 'hidden'}></div>
      <div class="row"><button class="btn pri" id="cAuto" ${on ? '' : 'disabled'}>⚙️ Automatisch kalibrieren</button><button class="btn ghost" id="cReset">Zurücksetzen</button></div>
      <div class="row"><button class="btn sm" id="cCloud">☁️ Online sichern</button><button class="btn sm" id="cDl">💾 Als Datei</button><button class="btn sm ghost" id="cUl">📂 Datei laden</button></div>
      <p class="small muted">Die Trimmwerte gehören zu deinem Profil: Sie werden lokal gespeichert, mit Konto bzw. Cloud-Speicher abgeglichen und gelten automatisch bei allen Workouts, im ERG-Modus und bei virtuellen Gängen. Während der Fahrt lässt sich mit der Fernbedienung (🎚️ ±1 %) nachtrimmen.</p>
      ${on ? '' : '<p class="small muted">Erst den Trainer verbinden (oder Demo-Geräte).</p>'}`;
    $('#cMode', box).onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; stop(); profile.ctrlMode = b.dataset.m; saveProfile(); draw(); toast(res() ? 'Widerstandsmodus: die App regelt die Bremse' : 'ERG-Modus mit Trimm'); };
    $('#cReset', box).onclick = () => { stop(); if (res()) profile.resMap = []; else profile.ergTrim = []; saveProfile(); draw(); toast('Trimm zurückgesetzt'); };
    $('#cAuto', box).onclick = () => auto();
    $('#cDl', box).onclick = () => download('indoorado-rollentrimm.json', JSON.stringify({ format: 'indoorado-trim', version: 1, date: new Date().toISOString(), ctrlMode: profile.ctrlMode || 'erg', ergTrim: profile.ergTrim || [], resMap: profile.resMap || [], maxW: profile.maxW }, null, 2), 'application/json');
    $('#cUl', box).onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const d = JSON.parse(await i.files[0].text()); if (d.format !== 'indoorado-trim') throw new Error('keine Trimm-Datei'); const ok = l => Array.isArray(l) && l.every(x => Array.isArray(x) && x.length === 2 && isFinite(x[0]) && isFinite(x[1])); if (!ok(d.ergTrim) || !ok(d.resMap)) throw new Error('Datei beschädigt'); profile.ergTrim = d.ergTrim.map(([w, k]) => [Math.round(w), Math.max(.6, Math.min(2.2, +k))]); profile.resMap = d.resMap.map(([w, l]) => [Math.round(w), +l]); if (['erg', 'res'].includes(d.ctrlMode)) profile.ctrlMode = d.ctrlMode; saveProfile(); stop(); draw(); toast('Trimmwerte geladen'); } catch (e) { toast('Laden fehlgeschlagen: ' + e.message, 5000); } }; i.click(); };
    $('#cCloud', box).onclick = async () => { saveProfile(); try { const SY = await import('./sync.js'); if (!SY.isConfigured()) { toast('Lokal gespeichert. Für den Online-Abgleich unter Konto anmelden oder einen Cloud-Speicher verbinden.', 5000); return; } toast('Wird abgeglichen …', 1500); await SY.pushNow(); toast('☁️ Trimmwerte online gesichert'); } catch (e) { toast('Online sichern fehlgeschlagen: ' + e.message, 5000); } };
    box.querySelectorAll('[data-man]').forEach(b => b.onclick = () => manual(+b.dataset.man));
    if (C) panel();
  };
  const apply = () => { if (!C) return; if (res()) setResistance(C.v); else setPower(C.w * C.v, true); };
  const panel = () => {
    const p = $('#cPanel', box); if (!p || !C) return; p.hidden = false;
    const pw = Math.round(C.pAvg ?? live.power ?? 0), cad = Math.round(live.cadence || 0), dev = pw ? Math.round((pw - C.w) / C.w * 100) : 0;
    p.innerHTML = `<div class="cgauge"><div><small>Soll</small><b class="num">${C.w} W</b></div><div><small>Ist</small><b class="num ${Math.abs(dev) <= 3 ? 'ok' : 'off'}">${pw} W</b><small class="num">${dev > 0 ? '+' : ''}${dev} %</small></div><div><small>Kadenz</small><b class="num ${Math.abs(cad - C.cad) <= 8 ? 'ok' : 'off'}">${cad}</b><small>Ziel ${C.cad}</small></div><div><small>${res() ? 'Widerstand' : 'Trimm'}</small><b class="num">${fmtV(C.v)}</b></div></div>
      <p class="small">${esc(C.msg || '')}</p>
      ${C.auto ? `<div class="cprog"><i style="width:${(C.si / C.list.length * 100).toFixed(0)}%"></i></div><div class="row"><button class="btn sm danger" id="cStop">Abbrechen</button></div>`
        : `<div class="row"><button class="btn sm" data-d="-5">−5</button><button class="btn sm" data-d="-1">−1</button><button class="btn sm" data-d="1">+1</button><button class="btn sm" data-d="5">+5</button><button class="btn sm pri" id="cSave">Übernehmen</button><button class="btn sm ghost" id="cStop">Schließen</button></div><p class="small muted">${res() ? '±1 = eine Widerstandsstufe (bzw. 1 % des Bereichs)' : '±1 = 1 % mehr oder weniger an den Trainer'}</p>`}`;
    $('#cStop', p).onclick = () => { stop(); draw(); };
    p.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const d = +b.dataset.d, l = L(); C.v = res() ? Math.max(l.min, Math.min(l.max, C.v + d * Math.max(l.inc || 1, (l.max - l.min) / 100))) : Math.max(.6, Math.min(2.2, C.v + d / 100)); apply(); panel(); });
    $('#cSave', p)?.addEventListener('click', () => { store(C.w, C.v); toast(`${C.w} W: ${fmtV(C.v)} gespeichert`); stop(); draw(); });
  };
  const tickLive = () => { const buf = C.buf; buf.push(live.power || 0); if (buf.length > 6) buf.shift(); C.pAvg = avg(buf); panel(); };
  function manual(w) { stop(); C = { w, v: val(w), cad: cadFor(w), buf: [], msg: `Tritt gleichmäßig mit etwa ${cadFor(w)} U/min und stelle nach, bis die Ist-Watt bei ${w} W liegen.` }; apply(); draw(); timer = setInterval(() => { apply(); tickLive(); }, 1000); }
  // Automatik: Stufe für Stufe, Kadenz abwarten, 6 s messen, nachstellen, bis ±3 % zweimal hintereinander
  function auto() {
    stop(); const list = steps();
    C = { auto: true, list, si: 0, w: list[0], v: val(list[0]), cad: cadFor(list[0]), buf: [], hold: 0, ok: 0, it: 0, results: [] };
    C.msg = `Stufe ${C.w} W: tritt mit etwa ${C.cad} U/min …`; apply(); draw();
    timer = setInterval(() => {
      const cad = live.cadence || 0;
      if (Math.abs(cad - C.cad) > 10 || !live.fresh) { C.hold = 0; C.buf = []; C.msg = `Stufe ${C.w} W: bitte ${C.cad} U/min treten (gerade ${Math.round(cad)})`; panel(); apply(); return; }
      C.hold++; C.buf.push(live.power || 0); if (C.buf.length > 6) C.buf.shift(); C.pAvg = avg(C.buf);
      C.msg = `Stufe ${C.w} W: messe … (${Math.min(C.hold, 8)}/8 s)`; panel(); apply();
      if (C.hold < 8) return; // 2 s einschwingen + 6 s messen
      const p = C.pAvg, e = (p - C.w) / C.w; C.it++;
      if (Math.abs(e) <= .03) C.ok++; else C.ok = 0;
      const limit = res() ? C.v >= L().max - 1e-6 : C.v >= 2.2;
      if (C.ok >= 2 || C.it >= 8 || (limit && e < -.03)) {
        store(C.w, C.v); C.results.push([C.w, Math.round(p), limit && e < -.03]);
        if (limit && e < -.03) C.msg = `Grenze: Bei ${C.cad} U/min schafft der Trainer höchstens etwa ${Math.round(p)} W.`;
        C.si++; if (C.si >= C.list.length) return done();
        C.w = C.list[C.si]; C.v = val(C.w); C.cad = cadFor(C.w); C.hold = 0; C.ok = 0; C.it = 0; C.buf = []; apply(); return;
      }
      // nachstellen (gedämpft) und neu messen
      if (res()) { const l = L(); C.v = Math.max(l.min, Math.min(l.max, C.v - e * (l.max - l.min) * .35)); }
      else C.v = Math.max(.6, Math.min(2.2, C.v * Math.pow(C.w / Math.max(20, p), .85)));
      C.hold = 2; C.buf = []; apply();
    }, 1000);
  }
  function done() {
    const r = C.results; stop(); draw();
    const lim = r.find(x => x[2]);
    toast(lim ? `Kalibrierung fertig – ab ${lim[0]} W stößt der Trainer bei dieser Kadenz an seine Grenze (~${lim[1]} W). Höhere Trittfrequenz oder Widerstandsmodus probieren.` : `Kalibrierung fertig: ${r.length} Stufen gespeichert.`, 7000);
  }
  function stop() { clearInterval(timer); timer = null; if (C) { setPower(Math.round(profile.ftp * .5)); } C = null; }
  draw();
  return () => { clearInterval(timer); timer = null; C = null; };
}
