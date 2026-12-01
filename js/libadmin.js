// Admin-Konsole: private Bibliothek verwalten – Dateien hochladen (in der App eingelesen, online als JSON gespeichert),
// Sammlungen ansehen/löschen und einzelne Nutzer freischalten. Nichts davon landet im lokalen Speicher.
import { $, esc, toast, dialog } from './util.js';
import { readFiles } from './fileio.js';
import { profile } from './state.js';
import { total as woTotal } from './workouts.js';

export function libAdmin(box, sb, getUsers) {
  let items = [], grants = new Set();
  const load = async () => {
    const [a, b] = await Promise.all([sb.from('lib_items').select('id,kind,collection,name,created_at').order('collection').order('name').limit(5000), sb.from('lib_grants').select('user_id')]);
    if (a.error) { box.innerHTML = `<h2>📚 Private Bibliothek</h2><p class="small warn">${/lib_items|schema cache|does not exist/i.test(a.error.message) ? 'Tabelle fehlt: supabase/schema.sql (Stand 20261224) im SQL-Editor ausführen.' : esc(a.error.message)}</p>`; return; }
    items = a.data || []; grants = new Set((b.data || []).map(x => x.user_id)); draw();
  };
  const draw = () => {
    const cols = {}; for (const it of items) (cols[it.collection] ||= []).push(it);
    const users = (getUsers() || []).filter(u => u.role !== 'banned');
    box.innerHTML = `<h2>📚 Private Bibliothek</h2>
      <p class="small muted">Workouts und Trainingspläne, die nur online liegen und nur freigeschaltete Nutzer unter Workouts bzw. Trainingspläne sehen (nicht herunterladbar, nicht lokal gespeichert). Nur Inhalte hochladen, die du verwenden und weitergeben darfst.</p>
      <div class="grid2 tight"><label class="f">Sammlung<input class="inp" id="lbColl" maxlength="60" value="${esc(localStorage.getItem('vvLibColl') || 'Bibliothek')}"></label>
      <label class="f">Dateien<label class="btn pri">📤 Dateien hochladen<input type="file" id="lbFiles" multiple hidden accept=".zwo,.erg,.mrc,.json,.zip,.xml,.txt,.md,.html,.htm"></label></label></div>
      <p class="small muted">Erkannt werden .zwo/.xml (Workout), .erg/.mrc, IndooRado-.json, .txt/.md/.html mit Wochenübersicht (wird zum Plan, bei nur einer Einheit zum Workout) und .zip mit solchen Dateien (mehrere Workouts in einer .zip werden zu einem Plan).</p>
      <div id="lbStat" class="small"></div>
      <h3 class="sub">Inhalt (${items.length})</h3>
      ${Object.keys(cols).length ? Object.entries(cols).map(([c, l]) => `<details class="lbcol"><summary><b>${esc(c)}</b> · ${l.filter(x => x.kind === 'workout').length} Workouts · ${l.filter(x => x.kind === 'plan').length} Pläne <button class="btn xs ghost danger" data-delcol="${esc(c)}">Sammlung löschen</button></summary>
        <div class="lblist">${l.map(x => `<div class="row between"><span>${x.kind === 'plan' ? '📅' : '🏋️'} ${esc(x.name)}</span><button class="btn xs ghost" data-del="${x.id}">✕</button></div>`).join('')}</div></details>`).join('') : '<p class="small muted">Noch leer.</p>'}
      <h3 class="sub">Freigegeben für (${grants.size})</h3>
      <input class="inp sm" id="lbQ" placeholder="Nutzer suchen …" style="max-width:260px">
      <div class="lbusers" id="lbUsers">${users.map(u => `<label class="check" data-n="${esc(u.display_name.toLowerCase())}"><input type="checkbox" data-grant="${u.id}" ${grants.has(u.id) ? 'checked' : ''}> ${esc(u.display_name)}${u.role === 'admin' ? ' <span class="muted small">(Admin, sieht alles)</span>' : ''}</label>`).join('') || '<p class="small muted">Nutzerliste wird geladen …</p>'}</div>`;
    $('#lbColl', box).onchange = e => { try { localStorage.setItem('vvLibColl', e.target.value.trim() || 'Bibliothek'); } catch (er) { } };
    $('#lbQ', box).oninput = e => { const q = e.target.value.trim().toLowerCase(); box.querySelectorAll('#lbUsers [data-n]').forEach(l => l.hidden = q && !l.dataset.n.includes(q)); };
    $('#lbFiles', box).onchange = e => upload([...e.target.files]);
  };
  const upload = async files => {
    if (!files.length) return; const coll = ($('#lbColl', box).value.trim() || 'Bibliothek').slice(0, 60), st = $('#lbStat', box);
    st.textContent = 'Lese Dateien …';
    const r = await readFiles(files, profile.ftp), rows = [];
    for (const w of r.workouts) rows.push({ kind: 'workout', collection: coll, name: (w.name || 'Workout').slice(0, 120), data: { segs: w.segs, desc: w.desc || '' } });
    for (const p of r.plans) rows.push({ kind: 'plan', collection: coll, name: (p.name || 'Plan').slice(0, 120), data: { perWeek: p.perWeek || 3, weeksLayout: p.weeksLayout, wos: p.wos.map(w => ({ name: w.name, desc: w.desc || '', segs: w.segs })) } });
    for (const z of r.zips) rows.push({ kind: 'plan', collection: coll, name: z.name.slice(0, 120), data: { perWeek: 3, wos: z.wos.map(w => ({ name: w.name, desc: w.desc || '', segs: w.segs })) } });
    const bad = rows.filter(x => x.kind === 'workout' ? !x.data.segs?.length || woTotal(x.data) <= 0 : !x.data.wos?.length);
    const good = rows.filter(x => !bad.includes(x));
    if (!good.length) { st.innerHTML = `<span class="warn">Nichts erkannt.</span> ${r.errors.map(esc).join('<br>')}`; return; }
    st.textContent = `Lade ${good.length} Einträge hoch …`;
    for (let i = 0; i < good.length; i += 50) { const { error } = await sb.from('lib_items').insert(good.slice(i, i + 50)); if (error) { st.innerHTML = `<span class="warn">${esc(error.message)}</span>`; return; } }
    toast(`📚 ${good.length} Einträge in „${coll}“ hochgeladen`);
    await load(); $('#lbStat', box).innerHTML = `✅ ${good.filter(x => x.kind === 'workout').length} Workouts, ${good.filter(x => x.kind === 'plan').length} Pläne hochgeladen${r.errors.length || bad.length ? ` · <span class="warn">${r.errors.length + bad.length} Dateien übersprungen</span><br>${r.errors.map(esc).join('<br>')}` : ''}`;
    import('./online/library.js').then(L => L.loadLibrary()).catch(() => { });
  };
  box.onclick = async e => {
    const d = e.target.closest('[data-del]'), dc = e.target.closest('[data-delcol]');
    if (d) { const { error } = await sb.from('lib_items').delete().eq('id', +d.dataset.del); if (error) return toast(error.message, 5000); items = items.filter(x => x.id !== +d.dataset.del); draw(); import('./online/library.js').then(L => L.loadLibrary()); return; }
    if (dc) { e.preventDefault(); const c = dc.dataset.delcol; if (!(await dialog({ title: `Sammlung „${c}“ löschen?`, html: '<p class="muted">Alle Workouts und Pläne dieser Sammlung werden online gelöscht.</p>', buttons: [{ label: 'Abbrechen', value: false }, { label: 'Löschen', value: true, cls: 'danger' }] }))) return;
      const { error } = await sb.from('lib_items').delete().eq('collection', c); if (error) return toast(error.message, 5000); toast('Sammlung gelöscht'); load(); import('./online/library.js').then(L => L.loadLibrary()); }
  };
  box.onchange = async e => {
    const g = e.target.closest('[data-grant]'); if (!g) return; const id = g.dataset.grant;
    const { error } = g.checked ? await sb.from('lib_grants').upsert({ user_id: id }) : await sb.from('lib_grants').delete().eq('user_id', id);
    if (error) { g.checked = !g.checked; return toast(error.message, 5000); }
    if (g.checked) grants.add(id); else grants.delete(id); toast(g.checked ? 'Bibliothek freigeschaltet' : 'Freigabe entzogen', 1500);
  };
  load();
  return { redraw: () => { if (items) draw(); } };
}
