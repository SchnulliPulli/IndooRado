// Krafttraining in Fitness und Form der App einrechnen (leichtgewichtig: lädt nur die Gym-Daten, nicht die ganze Gym-Seite)
import { kv } from '../db.js';
import { bus } from '../util.js';
import { EXTRA_LOAD } from '../analysis.js';

export async function syncLoads() {
  const d = await kv.get('gym', null); if (!d?.logs?.length) { EXTRA_LOAD.clear(); return; }
  const [C, { dailyLoads }] = await Promise.all([import('./core.js'), import('./coach.js')]); await C.load(); const G = C.G; // Übungsdatenbank (140 KB) nur, wenn es Trainings gibt
  EXTRA_LOAD.clear();
  if (G.settings.loadPmc !== false) for (const [k, v] of dailyLoads(G.logs)) EXTRA_LOAD.set(k, v);
  bus.emit('extraload');
}
