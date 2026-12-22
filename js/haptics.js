// Fühlbares Feedback: Handy vibriert (Android), Gamepad rüttelt. Passend zu Belag, Treffern und Ereignissen; abschaltbar.
import { profile } from './state.js';
const on = () => profile.haptics !== false;
function pads(strong, weak, ms) { try { for (const g of navigator.getGamepads?.() || []) g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => { }); } catch (e) { } }
// k: 0..1 Stärke
export function buzz(k = .5, ms = 40, pattern) { if (!on()) return; try { navigator.vibrate?.(pattern || Math.round(ms * (.4 + k * .8))); } catch (e) { } pads(k, Math.min(1, k * 1.2), Math.max(60, ms * 2)); }
const ROUGH = { cobble: [.5, [9, 55]], trail: [.4, [11, 95]], gravel: [.24, [6, 80]], dirt: [.14, [5, 150]], wood: [.2, [6, 120]] };
let next = 0;
// Belag spüren: alle 0,6 s ein kurzes Muster, Takt folgt dem Tempo. Ohne Berührungsbildschirm nur das Gamepad.
export function road(kind, v, now = performance.now()) {
  if (!on() || now < next) return; next = now + 600; const r = ROUGH[kind]; if (!r || v < 2.5 || document.hidden) return;
  const k = Math.min(1, v / 9), [a, [p, gap]] = r; pads(a * k * .5, a * k, 620);
  if (profile.hapticRoad !== false && matchMedia('(pointer:coarse)').matches) { const g = Math.round(gap / (.5 + k)), pt = []; for (let t = 0; t < 560; t += p + g) pt.push(p, g); try { navigator.vibrate?.(pt); } catch (e) { } }
}
