// Start: Webserver im Repo-Ordner auf Port 8765, dann `node tests/deep.mjs` (dauert einige Minuten, nicht Teil der GitHub-Tests).
// Gründlicher Klick-Test: möglichst viele Funktionen wie ein Nutzer bedienen, Fehler und langsame Stellen sammeln.
import { createRequire } from 'module'; const { chromium, devices } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE || 'http://localhost:8765/';
const b = await chromium.launch();
const report = []; let step = 'start';
const ok = (m) => { report.push('✓ ' + m); }, bad = (m) => { report.push('✗ ' + m); };
async function run(name, ctxOpt, fn) {
  const ctx = await b.newContext({ ...ctxOpt, acceptDownloads: true }); const p = await ctx.newPage();
  const errs = [], longT = [];
  p.on('pageerror', e => errs.push(`[${step}] ${e.message.slice(0, 160)}`));
  p.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource|supabase|strava|ERR_|net::/i.test(m.text())) errs.push(`[${step}] console: ${m.text().slice(0, 160)}`); });
  p.on('dialog', d => d.accept().catch(() => { }));
  await p.addInitScript(() => { try { localStorage.setItem('vvLang', 'de'); } catch (e) { } window.__lt = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.duration > 300) window.__lt.push([location.hash, Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) { } });
  await p.route(/supabase\.co|strava\.com|mapillary|intervals\.icu/, r => r.abort());
  const S = async (label, f) => { step = name + ':' + label; try { await f(); ok(step); } catch (e) { bad(step + ' – ' + String(e.message || e).split('\n')[0].slice(0, 180) + ' ' + (String(e.message).split('\n').find(l => /intercepts|not visible|outside/.test(l)) || '').slice(0, 220)); } };
  // Dialoge wie ein Nutzer beantworten: „Los geht’s“/Hauptknopf; Tour überspringen; sonst schließen
  const clean = () => p.evaluate(() => { for (const m of document.querySelectorAll('.modal.on, .tour')) { const skip = m.classList.contains('tour') ? [...m.querySelectorAll('button')].find(x => /Überspringen|Skip/.test(x.textContent)) : null; const go = skip || m.querySelector('[data-go]') || m.querySelector('[data-x], [data-close]'); if (go) go.click(); else m.remove(); } }).catch(() => { });
  const go = async (h, wait = 1200) => { await p.goto(BASE + '#/' + h); await p.waitForTimeout(wait); await clean(); };
  await p.goto(BASE); await p.waitForTimeout(2000); await clean();
  await fn(p, S, go, clean);
  const lt = await p.evaluate(() => window.__lt || []).catch(() => []);
  report.push(`— ${name}: ${errs.length} Fehler` + (errs.length ? '\n   ' + [...new Set(errs)].slice(0, 25).join('\n   ') : ''));
  report.push(`— ${name}: lange Blockaden (>300 ms): ` + (lt.length ? lt.map(x => x.join(' ')).slice(0, 25).join(', ') : 'keine'));
  await ctx.close();
}

await run('Desktop', { viewport: { width: 1366, height: 860 } }, async (p, S, go, clean) => {
  await S('Startseite: Strecke wählen, Modi, Schrittmacher', async () => {
    await go('');
    await p.locator('.rcard').nth(2).click(); await p.waitForTimeout(300);
    for (const m of ['sim', 'erg', 'hr', 'gear']) { const bt = p.locator(`#modeSeg [data-m="${m}"]`); if (await bt.count()) await bt.click(); }
    const pc = p.locator('[data-pacer], #pacerSeg button'); if (await pc.count()) await pc.nth(1).click();
  });
  await S('Startseite anpassen öffnen/schließen', async () => { const bt = p.getByText('Startseite anpassen'); if (await bt.count()) { await bt.first().click(); await p.waitForTimeout(400); await p.keyboard.press('Escape'); await clean(); } });
  await S('Workouts: Filter und Zeit', async () => { await go('workouts'); for (const c of await p.locator('#cats [data-c]').all()) await c.click(); for (const t of (await p.locator('#wTime [data-t]').all()).slice(0, 3)) { await t.click(); await p.waitForTimeout(200); } });
  await S('Workout-Editor: neues Workout anlegen und speichern', async () => {
    await go('editor', 1500); const add = p.locator('[data-add], .edadd button, button:has-text("Intervall")'); const n = await add.count(); for (let i = 0; i < Math.min(n, 4); i++) await add.nth(i).click().catch(() => { });
    const nm = p.locator('input#edName, input[name="name"], .edhead input').first(); if (await nm.count()) await nm.fill('Testworkout Klicktest');
    const sv = p.locator('button:has-text("Speichern")').first(); if (await sv.count()) { await sv.click(); await p.waitForTimeout(600); }
  });
  await S('Pläne: Liste und Plan-Details', async () => { await go('plans'); const a = p.locator('a[href^="#/planner/"]').first(); if (await a.count()) { await a.click(); await p.waitForTimeout(1200); } });
  await S('Strecken: Suche, Auswahl, Doppeltipp', async () => { await go('routes', 1800); await p.fill('#rQ', 'alp'); await p.waitForTimeout(200); await p.fill('#rQ', ''); await p.locator('.ritem').nth(3).click(); await p.waitForTimeout(1200); const s = p.locator('#rSel'); if (await s.count()) await s.click(); });
  await S('Baukasten: Vorlage, Bausteine, Statistik', async () => { await go('builder', 1500); await p.click('[data-preset="Alpenpass"]', { force: true }); for (const k of ['wall', 'flat', 'down']) { const bt = p.locator(`[data-add="${k}"]`); if (await bt.count()) await bt.click({ force: true }); } const t = await p.textContent('#kitStats'); if (!/km/.test(t)) throw new Error('keine Statistik'); });
  await S('Geräte: Demo an', async () => { await go('devices'); await p.evaluate(async () => (await import('./js/ble.js')).setDemo(true)); });
  await S('Fahrt mit Workout starten und fahren', async () => {
    await p.evaluate(async () => { const st = await import('./js/state.js'); st.sel.routeId = 'b-hills'; st.sel.workoutId = (await (await import('./js/workouts.js')).listWorkouts?.())?.[0]?.id || null; st.saveSel(); });
    await go('ride', 3000);
    for (let i = 0; i < 40; i++) { await clean(); const w = await p.textContent('#hPw').catch(() => ''); if (+w > 0 && i > 8) break; await p.waitForTimeout(500); }
    if (!(+(await p.textContent('#hPw')) > 0)) throw new Error('keine Leistung');
  });
  await S('Fahrt: Tastenkürzel (Pause, Gang, Kamera, Karte, Ton)', async () => {
    for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'c', 'c', 'v', 'm', 'm', 'n', 'n', ' ']) { await p.keyboard.press(k); await p.waitForTimeout(250); }
    await p.waitForTimeout(800); await p.keyboard.press(' '); await p.waitForTimeout(500);
    await p.keyboard.press('k'); await p.waitForTimeout(1200); if (await p.locator('#bigMap').isHidden()) throw new Error('Karte öffnet nicht ' + JSON.stringify(await p.evaluate(() => [location.hash, document.activeElement?.tagName + '#' + document.activeElement?.id, [...document.querySelectorAll('.modal.on,.tour,.dlg,.formdlg')].map(x => x.className + ':' + (x.querySelector('h2')?.textContent || '')).join('|'), document.querySelector('#hPw')?.textContent, !!document.querySelector('#bigMap')])));
    const z = p.locator('#bigMap button:has-text("+")').first(); if (await z.count()) await z.click();
    await p.locator('#bmCanvas').click({ position: { x: 300, y: 200 } }).catch(() => { }); await p.waitForTimeout(300);
    await p.keyboard.press('k'); await p.waitForTimeout(300); if (!(await p.locator('#bigMap').isHidden())) throw new Error('Karte schließt nicht mit K');
  });
  await S('Fahrt: Menü, Foto, Ansicht, Anordnen', async () => {
    for (const id of ['#tView', '#tPhoto', '#tMore', '#tMore']) { const bt = p.locator(id); if (await bt.count() && await bt.isVisible()) { await bt.click(); await p.waitForTimeout(400); } }
    await clean();
  });
  await S('Fahrt beenden und speichern', async () => {
    await p.click('#tEnd'); await p.waitForTimeout(800);
    const sv = p.getByText('Speichern und Auswertung'); if (await sv.count()) { await sv.first().click(); await p.waitForTimeout(3500); }
    await clean();
  });
  await S('Verlauf, Fahrtauswertung, Export', async () => {
    await go('history', 1500); const a = p.locator('a[href^="#/summary/"]').first();
    if (await a.count()) { await a.click(); await p.waitForTimeout(2000); for (const t of ['FIT', 'GPX', 'TCX']) { const bt = p.locator(`button:has-text("${t}")`).first(); if (await bt.count()) { const dl = p.waitForEvent('download', { timeout: 4000 }).catch(() => null); await bt.click().catch(() => { }); await dl; } } }
  });
  await S('Fortschritt, Saison, Berichte', async () => { for (const h of ['progress', 'season', 'report/week/0', 'report/month/0']) await go(h, 1200); });
  await S('Einstellungen: alle Schalter zweimal umschalten', async () => {
    for (const h of ['ridesettings', 'profile', 'notify', 'appsettings']) { await go(h, 1200); const sw = await p.locator('.view label.switch input[type=checkbox]').all(); for (const s of sw.slice(0, 40)) { if (!(await s.isVisible().catch(() => false))) continue; await s.click({ force: true }).catch(() => { }); await s.click({ force: true }).catch(() => { }); } }
  });
  await S('Einstellungen: Suche', async () => { await go('ridesettings'); const q = p.locator('input[type=search]').first(); if (await q.count()) { await q.fill('Musik'); await p.waitForTimeout(400); await q.fill(''); } });
  await S('Design: hell/dunkel und Akzentfarbe', async () => { await go('appsettings', 1200); const acc = p.locator('#appAcc [data-c]'); if (await acc.count()) await acc.nth(2).click(); const th = p.locator('[data-theme], #appTheme button, #appTheme option'); if (await th.count()) await th.first().click().catch(() => { }); });
  await S('Sprache wechseln (EN) und zurück', async () => { await p.evaluate(() => { localStorage.setItem('vvLang', 'en'); }); await go('', 2000); const t = await p.textContent('#nav'); await p.evaluate(() => localStorage.setItem('vvLang', 'de')); await go('', 1500); if (!/Training|Rides|Start/i.test(t)) throw new Error('Navigation leer'); });
  await S('Avatar-Designer bedienen', async () => { await go('avatar', 2500); const bts = await p.locator('.view button').all(); for (const bt of bts.slice(0, 20)) { if (await bt.isVisible().catch(() => false)) await bt.click({ timeout: 1000 }).catch(() => { }); } await clean(); });
  await S('Hilfe und Rechtliches', async () => { for (const h of ['help', 'legal/impressum', 'legal/datenschutz']) await go(h, 800); });
  await S('Weltwunder-Strecke fahren', async () => { await p.evaluate(async () => { const st = await import('./js/state.js'); st.sel.routeId = 'b-wunder'; st.sel.workoutId = null; st.saveSel(); }); await go('ride', 6000); for (let i = 0; i < 10; i++) { await clean(); await p.waitForTimeout(500); } await p.keyboard.press('k'); await p.waitForTimeout(1500); await p.keyboard.press('k'); });
  await S('Gipfel-Strecke fahren', async () => { await p.evaluate(async () => { const st = await import('./js/state.js'); st.sel.routeId = 'b-gipfel'; st.saveSel(); }); await go('ride', 6000); for (let i = 0; i < 10; i++) { await clean(); await p.waitForTimeout(500); } });
  await S('Doppeltipp Strecke startet Fahrt', async () => { await go('routes', 2000); await p.locator('.ritem[data-id="b-lake"]').dblclick(); await p.waitForTimeout(1500); if (!/#\/ride/.test(await p.evaluate(() => location.hash))) throw new Error('keine Fahrt gestartet'); });
});

await run('Handy', devices['Pixel 7'], async (p, S, go, clean) => {
  await S('Begleit-Startseite', async () => { await go('', 2000); if ((await p.textContent('#view')).trim().length < 20) throw new Error('leer'); });
  await S('Mehr-Blatt öffnen und Seiten', async () => { const m = p.locator('#navMore'); if (await m.count()) { await m.click(); await p.waitForTimeout(400); const a = p.locator('.moresheet a[data-k="ridesettings"]'); if (await a.count()) await a.click(); await p.waitForTimeout(800); } });
  await S('Alle Hauptseiten', async () => { for (const h of ['plans', 'workouts', 'routes', 'history', 'progress', 'devices', 'profile', 'avatar', 'appsettings', 'help']) await go(h, 900); });
  await S('Fahrt am Handy', async () => { await p.evaluate(async () => (await import('./js/ble.js')).setDemo(true)); await go('ride', 3000); for (let i = 0; i < 30; i++) { await clean(); const w = await p.textContent('#hPw').catch(() => ''); if (+w > 0 && i > 8) break; await p.waitForTimeout(500); } if (!(+(await p.textContent('#hPw')) > 0)) throw new Error('keine Leistung'); });
  await S('Fahrt am Handy: Minikarte antippen', async () => { await p.locator('#mini').tap().catch(() => { }); await p.waitForTimeout(1200); await p.keyboard.press('k'); });
});
console.log(report.join('\n'));
await b.close();
