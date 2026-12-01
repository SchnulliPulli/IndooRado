// Gemeinsamer Zugang zur Overpass-API (OpenStreetMap-Daten). Der Hauptserver ist oft ausgelastet: dann geht dieselbe
// Anfrage an öffentliche Spiegelserver. Der zuletzt erfolgreiche Server wird zuerst gefragt.
export const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const BUSY = [429, 500, 502, 503, 504];
// zuletzt erfolgreicher Server (bleibt über Sitzungen erhalten)
let good = (() => { try { return +localStorage.getItem('vvOverpass') || 0; } catch (e) { return 0; } })() % MIRRORS.length;
const host = u => new URL(u).host;
const sleep = ms => new Promise(f => setTimeout(f, ms));
export async function overpass(q, { onProgress = () => { }, signal } = {}) {
  let last = null;
  for (let round = 0; round < 2; round++) {
    for (let k = 0; k < MIRRORS.length; k++) {
      const i = (good + k) % MIRRORS.length, url = MIRRORS[i];
      const tm = AbortSignal.timeout ? AbortSignal.timeout(round ? 90000 : 40000) : null, sig = signal && tm && AbortSignal.any ? AbortSignal.any([signal, tm]) : signal || tm || undefined;
      try {
        const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: sig, credentials: 'omit' });
        if (r.ok) { const j = await r.json(); good = i; try { localStorage.setItem('vvOverpass', String(i)); } catch (e) { } return j; }
        last = new Error(`Overpass (${host(url)}) antwortet mit ${r.status}`);
        if (!BUSY.includes(r.status)) { last.fatal = true; throw last; } // Fehler in der Anfrage: andere Server helfen nicht
      } catch (e) {
        if (signal?.aborted || e.fatal) throw e;
        last = e.name === 'TimeoutError' || e.name === 'AbortError' ? new Error(`Overpass (${host(url)}) antwortet nicht`) : e;
      }
      onProgress(`Server ${k + 1} ausgelastet, versuche Server ${(k + 1) % MIRRORS.length + 1} …`);
    }
    if (round === 0) { onProgress('Alle Server ausgelastet, neuer Versuch …'); await sleep(5000); }
  }
  throw new Error('OpenStreetMap-Server (Overpass) sind gerade ausgelastet. Bitte später erneut versuchen. ' + (last?.message || ''));
}
