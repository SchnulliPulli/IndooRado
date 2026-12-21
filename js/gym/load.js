// Krafttraining in Fitness und Form der App einrechnen (leichtgewichtig: lädt nur die Gym-Daten, nicht die ganze Gym-Seite)
import { kv } from '../db.js';
import { bus } from '../util.js';
import { EXTRA_LOAD } from '../analysis.js';
import { G, load } from './core.js';
import { dailyLoads } from './coach.js';

export async function syncLoads() {
  const d = await kv.get('gym', null); if (!d?.logs?.length) { EXTRA_LOAD.clear(); return; }
  await load();
  EXTRA_LOAD.clear();
  if (G.settings.loadPmc !== false) for (const [k, v] of dailyLoads(G.logs)) EXTRA_LOAD.set(k, v);
  bus.emit('extraload');
}
