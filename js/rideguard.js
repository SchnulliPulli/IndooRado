// Schutz während der Fahrt: kein versehentliches Neuladen (F5, Strg/Cmd+R, Ziehen nach unten, Schließen des Tabs).
// Ein ganz sicheres Sperren erlaubt kein Browser; beim Schließen oder Neuladen über die Adressleiste fragt er nach.
let on = null;
export function guardRide(active, flash) {
  if (on) return;
  const key = e => {
    if (!active()) return;
    const k = (e.key || '').toLowerCase();
    if (e.key === 'F5' || e.key === 'BrowserRefresh' || ((e.ctrlKey || e.metaKey) && k === 'r')) {
      e.preventDefault(); e.stopImmediatePropagation();
      flash?.('🔒 Neuladen ist während der Fahrt gesperrt');
    }
  };
  const unload = e => { if (!active()) return; e.preventDefault(); e.returnValue = ''; return ''; };
  addEventListener('keydown', key, true); addEventListener('beforeunload', unload);
  document.documentElement.classList.add('ridelock');
  on = () => { removeEventListener('keydown', key, true); removeEventListener('beforeunload', unload); document.documentElement.classList.remove('ridelock'); };
}
export function unguardRide() { on?.(); on = null; }
