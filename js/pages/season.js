// Saison: Belohnungspfad mit 25 Stufen und Werkstatt für Rad-Upgrades
import { $, esc, toast } from '../util.js';
import { profile, saveProfile, progress } from '../state.js';
import { WEAR, wearOf, service, REAL, realOn, realSet, realEvery, realKm, realDone } from '../care.js';
import { db } from '../db.js';
import { seasonOf, seasonState, rewardsOf, TIER_XP, TIERS, PARTS, partLv, tokensFree, buyPart, resetParts, upgradeEffect, trophies, seasonTitles } from '../season.js';

const pct = x => (x > 0 ? '−' : '+') + Math.abs(x * 100).toFixed(1).replace('.', ',') + ' %';
// Pflege: virtuelles Rad (Verschleiß) und echtes Rad (Erinnerungen)
let allRides = [];
function careHtml() {
  const km = v => Math.round(v).toLocaleString(document.documentElement.lang), rs = realOn();
  return `<section class="card" id="careCard"><div class="row between"><h2>🧰 Pflege</h2><label class="switch sm"><input type="checkbox" id="wearOn" ${profile.wearOn !== false ? 'checked' : ''}><span></span> Verschleiß an</label></div>
    <p class="small muted">Kette, Reifen und Bremsen am virtuellen Rad nutzen sich ab, bei Regen und auf Schotter schneller. Ab der Hälfte rollt es spürbar schwerer. Pflegen kostet nichts und bringt ab der Hälfte 15 XP.</p>
    <div class="parts">${Object.entries(WEAR).map(([k, W]) => { const f = profile.wearOn === false ? 0 : wearOf(k); return `<div class="part"><div class="pi">${W.i}</div><div class="pb"><b>${W.n}</b><div class="bar wear ${f > .8 ? 'bad' : f > .5 ? 'mid' : ''}"><i style="width:${Math.max(3, 100 - f * 100).toFixed(0)}%"></i></div><div class="small muted">Zustand ${Math.round(100 - f * 100)} %</div><button class="btn sm ${f >= .5 ? 'pri' : ''}" data-care="${k}" ${f < .02 ? 'disabled' : ''}>${W.act}</button></div></div>`; }).join('')}</div>
    <div class="row between" style="margin-top:14px"><h3 class="sub" style="margin:0">🚲 Mein echtes Rad</h3><label class="switch sm"><input type="checkbox" id="realOn" ${rs ? 'checked' : ''}><span></span> Erinnern</label></div>
    ${rs ? `<p class="small muted">Zählt alle Fahrten seit der letzten Pflege, auch importierte. Den Abstand kannst du anpassen. Es sind Richtwerte, im Zweifel gilt die Anleitung deines Rads.</p><div class="reall">${Object.entries(REAL).map(([k, W]) => { const v = realKm(k, allRides), e = realEvery(k); return `<div class="realr ${v >= e ? 'due' : ''}"><span>${W.i}</span><div class="trm"><b>${W.n}</b><div class="small muted num">${km(v)} von ${km(e)} km</div><div class="bar wear ${v >= e ? 'bad' : v > e * .8 ? 'mid' : ''}"><i style="width:${Math.min(100, v / e * 100).toFixed(0)}%"></i></div></div><label class="realk small">alle <input class="inp num" type="number" min="20" max="20000" step="10" value="${e}" data-realkm="${k}" aria-label="Abstand in Kilometern"> km</label><button class="btn sm ${v >= e ? 'pri' : ''}" data-real="${k}">Erledigt</button></div>`; }).join('')}</div>` : '<p class="small muted">Auf Wunsch erinnert dich die App nach Kilometern, wann Kette, Reifen, Bremsen und Schrauben am echten Rad dran sind.</p>'}</section>`;
}
export async function render(el) {
  allRides = realOn() ? await db.all('rides') : [];
  const s = seasonOf(), st = seasonState(s), rw = rewardsOf(s), days = Math.ceil((s.end - Date.now()) / 864e5);
  const inTier = st.xp - st.tier * TIER_XP, e = upgradeEffect(), free = tokensFree();
  const fx = x => [x.cda && x.cda !== 1 ? `Luftwiderstand ${pct(1 - x.cda)}` : '', x.crr && x.crr !== 1 ? `Rollwiderstand ${pct(1 - x.crr)}` : '', x.kg ? `Gewicht ${String(x.kg).replace('.', ',').replace('-', '−')} kg` : ''].filter(Boolean).join(' · ') || 'Serie';
  el.innerHTML = `
  <section class="pagehead"><h1>${s.emoji} ${esc(s.name)}</h1><span class="small muted">noch ${days} Tage · danach startet eine neue Saison mit neuen Farben</span></section>
  <section class="card seasonhead">
    <div class="row between"><div><div class="small muted">Saison-Stufe</div><div class="stier num">${st.tier}<small> / ${TIERS}</small></div></div>
      <div class="sxp"><div class="row between small"><span>${st.tier >= TIERS ? 'Saison geschafft! 🏆' : `Stufe ${st.tier + 1}: ${esc(rw[st.tier].label)}`}</span><span class="num">${st.tier >= TIERS ? st.xp + ' XP' : `${inTier} / ${TIER_XP} XP`}</span></div>
      <div class="bar"><i style="width:${st.tier >= TIERS ? 100 : inTier / TIER_XP * 100}%"></i></div></div></div>
    <p class="small muted">Jede Fahrt zählt: alle XP dieser Saison (Fahrt, Missionen, Gipfel, Sprints, Multiplayer) bringen dich Stufe um Stufe weiter. Belohnungen bleiben dir für immer.</p>
  </section>
  <section class="card"><h2>Belohnungspfad</h2>
    <div class="spath" id="spath">${rw.map(r => `<div class="stile ${r.t <= st.tier ? 'got' : r.t === st.tier + 1 ? 'next' : ''} k-${r.kind}"><span class="sn">${r.t}</span><span class="sr">${r.kind === 'color' ? `<i class="sw" style="background:${r.c}"></i>` : ''}${esc(r.label)}</span>${r.t <= st.tier ? '<span class="sok">✓</span>' : ''}</div>`).join('')}</div>
  </section>
  <section class="card"><div class="row between"><h2>🔧 Werkstatt</h2><span class="tok">${free} Gutschein${free === 1 ? '' : 'e'} frei</span></div>
    <p class="small muted">Jede dritte Saison-Stufe bringt einen Teile-Gutschein. Die nächste Ausbaustufe kostet so viele Gutscheine, wie ihre Nummer ist (1, 2, 3). Die Teile machen dich in der virtuellen Welt etwas schneller – wie ein echtes Upgrade.</p>
    <div class="parts">${Object.entries(PARTS).map(([k, P]) => { const l = partLv(k), nx = P.lv[l + 1]; return `<div class="part"><div class="pi">${P.i}</div><div class="pb"><b>${P.n}: ${esc(P.lv[l][0])}</b><div class="plv">${P.lv.map((_, i) => `<i class="${i <= l ? 'on' : ''}"></i>`).join('')}</div><div class="small muted">${fx(P.lv[l][1])}</div>
      ${nx ? `<button class="btn sm ${free >= l + 1 ? 'pri' : ''}" data-buy="${k}" ${free >= l + 1 ? '' : 'disabled'}>→ ${esc(nx[0])} (${l + 1} 🔧)</button><div class="small muted">${fx(nx[1])}</div>` : '<span class="prtag">Maximal ausgebaut</span>'}</div></div>`; }).join('')}</div>
    <div class="row between" style="margin-top:12px"><label class="switch"><input type="checkbox" id="upOn" ${profile.upgradesOn !== false ? 'checked' : ''}><span></span> <div class="swt">Upgrades in Fahrten nutzen<small class="muted">Gesamt: ${fx(e)}. Sobald echte Mitfahrer auf deiner Strecke sind, gelten für alle gleiche Bedingungen.</small></div></label>
      <button class="btn sm ghost" id="upReset">Teile zurückgeben</button></div>
  </section>
  ${careHtml()}
  <section class="grid2">
    <div class="card"><h2>🏆 Pokale</h2>${trophies().length ? `<div class="chips-row">${trophies().map(t => `<span class="prtag">🏆 ${esc(t.replace(/(\d+)-Q(\d)/, (m, y, q) => ['Winter', 'Frühling', 'Sommer', 'Herbst'][q - 1] + ' ' + y))}</span>`).join('')}</div>` : '<p class="muted small">Erreiche Stufe 25 für den Saison-Pokal und den Gold-Lack.</p>'}</div>
    <div class="card"><h2>🏷️ Titel</h2>${seasonTitles().length ? `<label class="f">Titel neben deinem Namen<select class="inp" id="titleSel"><option value="">Kein Titel</option>${seasonTitles().map(t => `<option ${profile.title === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>` : '<p class="muted small">Titel gibt es auf den Stufen 8, 14, 20 und 23.</p>'}</div>
  </section>`;
  // nur den Belohnungspfad waagerecht zur nächsten Stufe scrollen (scrollIntoView hätte auch die Seite nach unten gezogen)
  { const sp = $('#spath', el), nx = sp?.querySelector('.next'); if (sp && nx) sp.scrollLeft = nx.offsetLeft - sp.offsetLeft - sp.clientWidth / 2 + nx.offsetWidth / 2; }
  el.onclick = e => {
    const b = e.target.closest('[data-buy]'); if (b) { if (buyPart(b.dataset.buy)) { toast('🔧 Eingebaut!'); render(el); } return; }
    const c = e.target.closest('[data-care]'); if (c) { const xp = service(c.dataset.care); toast(`${WEAR[c.dataset.care].i} ${WEAR[c.dataset.care].done}`); if (xp) toast(`+${xp} XP`); render(el); return; }
    const rl = e.target.closest('[data-real]'); if (rl) { realDone(rl.dataset.real); toast('✅ Erledigt, ab jetzt wird neu gezählt'); render(el); return; }
    if (e.target.closest('#upReset')) { resetParts(); toast('Teile zurückgegeben – Gutscheine wieder frei'); render(el); }
  };
  $('#upOn', el).onchange = e => { profile.upgradesOn = e.target.checked; saveProfile(); };
  $('#wearOn', el).onchange = e => { profile.wearOn = e.target.checked; saveProfile(); render(el); };
  $('#realOn', el).onchange = e => { realSet(e.target.checked); render(el); };
  el.querySelectorAll('[data-realkm]').forEach(i => i.onchange = () => { (profile.realBike.km ||= {})[i.dataset.realkm] = Math.max(20, Math.min(20000, +i.value || 0)); saveProfile(); render(el); });
  const ts = $('#titleSel', el); if (ts) ts.onchange = () => { profile.title = ts.value; saveProfile(); toast('Gespeichert', 900); };
}
