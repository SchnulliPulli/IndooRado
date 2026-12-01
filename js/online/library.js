// Private Bibliothek: Workouts und Trainingspläne, die nur online liegen (Supabase, Tabelle lib_items) und nur
// freigeschaltete Konten lesen dürfen (lib_grants). In der App werden sie nur im Speicher gehalten, nie lokal gespeichert.
import { ONLINE_W } from '../workouts.js';
import { setOnlinePlans } from '../plans.js';
import { bus } from '../util.js';

export const lib = { loaded: false, count: 0, allowed: false };
// Für Nutzer: Inhalte laden (leer, wenn keine Freigabe – die Datenbank liefert dann einfach nichts)
export async function loadLibrary() {
  try {
    const O = await import('./client.js'); if (!O.loggedIn() || !O.access().ok) return clear();
    const sb = await O.client(); const { data, error } = await sb.from('lib_items').select('id,kind,collection,name,data').order('collection').order('name').limit(5000);
    if (error) return clear();
    ONLINE_W.length = 0; const plans = [];
    for (const r of data || []) {
      const d = r.data || {};
      if (r.kind === 'workout' && Array.isArray(d.segs)) ONLINE_W.push({ id: 'ol-w' + r.id, name: r.name, cat: '📚 ' + r.collection, desc: d.desc || '', segs: d.segs, builtin: true, online: true });
      else if (r.kind === 'plan' && Array.isArray(d.wos)) plans.push({ id: 'ol' + r.id, name: r.name, collection: r.collection, perWeek: d.perWeek || 3, weeksLayout: d.weeksLayout, wos: d.wos, desc: d.desc });
    }
    setOnlinePlans(plans);
    lib.loaded = true; lib.count = (data || []).length; lib.allowed = lib.count > 0; bus.emit('library');
  } catch (e) { clear(); }
}
function clear() { ONLINE_W.length = 0; setOnlinePlans([]); lib.loaded = true; lib.count = 0; lib.allowed = false; bus.emit('library'); }
// Nach Anmeldung bzw. Abmeldung automatisch neu laden
let lastT = 0; bus.on('online', () => { if (Date.now() - lastT < 4000) return; lastT = Date.now(); loadLibrary(); });
