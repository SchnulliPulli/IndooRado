// Duo-Fahrt: eigene Bluetooth-Geräte je Fahrer (unabhängig von den Geräten der App).
// Trainer (FTMS) bzw. Wattmesser (Cycling Power), Pulsgurt, Trittfrequenzsensor. Werte landen im Objekt `m` des Fahrers.
const U = { ftms: 0x1826, ibd: 0x2ad2, cp: 0x2ad9, cps: 0x1818, cpm: 0x2a63, hr: 0x180d, hrm: 0x2a37, csc: 0x1816, cscm: 0x2a5b };

export function makeDevs() {
  const m = { power: 0, powerT: 0, cad: null, cadT: 0, hr: null, hrT: 0, names: {}, ftms: null, gradeSent: null, state: {} };
  const csc = { rev: null, time: null, last: 0 }, cpc = { rev: null, time: null, last: 0 };
  const now = () => performance.now();
  const parseIbd = v => {
    const f = v.getUint16(0, true); let o = 2;
    if (!(f & 1)) o += 2; if (f & 2) o += 2;
    if (f & 4) { m.cad = v.getUint16(o, true) / 2; m.cadT = now(); o += 2; }
    if (f & 8) o += 2; if (f & 16) o += 3; if (f & 32) o += 2;
    if (f & 64) { m.power = Math.max(0, v.getInt16(o, true)); m.powerT = now(); o += 2; }
    if (f & 128) o += 2; if (f & 256) o += 5;
    if (f & 512) { const h = v.getUint8(o); if (h && !m.names.hr) { m.hr = h; m.hrT = now(); } }
  };
  const parseCp = v => {
    const f = v.getUint16(0, true); m.power = Math.max(0, v.getInt16(2, true)); m.powerT = now(); let o = 4;
    if (f & 1) o += 1; if (f & 4) o += 2; if (f & 16) o += 6;
    if (f & 32) { // Kurbelumdrehungen → Trittfrequenz (falls kein eigener Sensor)
      const rev = v.getUint16(o, true), t = v.getUint16(o + 2, true);
      if (cpc.rev != null) { const dr = (rev - cpc.rev + 65536) % 65536, dt = ((t - cpc.time + 65536) % 65536) / 1024; if (dr > 0 && dt > 0) { const r = dr / dt * 60; if (r < 220 && !m.names.cad) { m.cad = r; m.cadT = now(); cpc.last = now(); } } else if (now() - cpc.last > 2500 && !m.names.cad) { m.cad = 0; m.cadT = now(); } }
      cpc.rev = rev; cpc.time = t;
    }
  };
  const parseCsc = v => {
    const f = v.getUint8(0); let o = 1; if (f & 1) o += 6; if (!(f & 2)) return;
    const rev = v.getUint16(o, true), t = v.getUint16(o + 2, true);
    if (csc.rev != null) { const dr = (rev - csc.rev + 65536) % 65536, dt = ((t - csc.time + 65536) % 65536) / 1024; if (dr > 0 && dt > 0) { const r = dr / dt * 60; if (r < 220) { m.cad = m.cad == null ? r : m.cad * .35 + r * .65; csc.last = now(); } } else if (now() - csc.last > 2500) m.cad = 0; }
    csc.rev = rev; csc.time = t; m.cadT = now();
  };
  const sub = async (srv, svc, ch, fn) => { const c = await (await srv.getPrimaryService(svc)).getCharacteristic(ch); c.addEventListener('characteristicvaluechanged', e => fn(e.target.value)); await c.startNotifications(); return c; };
  const devices = {};
  // kind: 'power' (Trainer oder Wattmesser), 'hr', 'cad'
  m.connect = async kind => {
    if (!navigator.bluetooth) throw new Error('Dieser Browser kann kein Bluetooth (Chrome oder Edge verwenden)');
    const filters = kind === 'power' ? [{ services: [U.ftms] }, { services: [U.cps] }] : kind === 'hr' ? [{ services: [U.hr] }] : [{ services: [U.csc] }];
    const d = await navigator.bluetooth.requestDevice({ filters, optionalServices: [U.ftms, U.cps, U.hr, U.csc] });
    m.state[kind] = 'connecting';
    const srv = await d.gatt.connect();
    if (kind === 'power') {
      let ok = false;
      try { await sub(srv, U.ftms, U.ibd, parseIbd); ok = true; try { const cp = await (await srv.getPrimaryService(U.ftms)).getCharacteristic(U.cp); await cp.writeValueWithResponse(new Uint8Array([0x00])); await cp.writeValueWithResponse(new Uint8Array([0x07])); m.ftms = cp; } catch (e) { m.ftms = null; } } catch (e) { }
      if (!ok) await sub(srv, U.cps, U.cpm, parseCp);
    } else if (kind === 'hr') await sub(srv, U.hr, U.hrm, v => { const f = v.getUint8(0), h = f & 1 ? v.getUint16(1, true) : v.getUint8(1); if (h > 0) { m.hr = h; m.hrT = now(); } });
    else await sub(srv, U.csc, U.cscm, parseCsc);
    devices[kind] = d; m.names[kind] = d.name || 'Gerät'; m.state[kind] = 'on';
    d.addEventListener('gattserverdisconnected', () => { m.state[kind] = 'off'; if (kind === 'power') m.ftms = null; m.onChange?.(); });
    m.onChange?.();
  };
  // Steigung an den Trainer (nur FTMS mit Steuerung); nur bei spürbarer Änderung senden
  let busy = false;
  m.setGrade = async g => {
    if (!m.ftms || busy || (m.gradeSent != null && Math.abs(g - m.gradeSent) < .3)) return;
    busy = true; try { const b = new Uint8Array(7), dv = new DataView(b.buffer); b[0] = 0x11; dv.setInt16(3, Math.round(Math.max(-15, Math.min(15, g)) * 100), true); b[5] = 40; b[6] = 51; await m.ftms.writeValueWithResponse(b); m.gradeSent = g; } catch (e) { } busy = false;
  };
  m.disconnectAll = () => { for (const d of Object.values(devices)) try { d.gatt.disconnect(); } catch (e) { } };
  m.fresh = (t, ms = 3000) => now() - t < ms;
  return m;
}
