/* Browser test of the built site: roster tool, saving, backup, pages and adverts. The private admin page has its own test in shiftroster-admin.
   Run "npm run build" first. ONLY=tool,last npm test runs just those parts (tool, last, pages). Needs Playwright with Chromium. */
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const SHOTS = process.env.SHOTS; const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', json: 'application/json', woff2: 'font/woff2', txt: 'text/plain', xml: 'text/xml', webmanifest: 'application/json' };
const srv = http.createServer((q, r) => { let f = path.join('dist', path.normalize(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/') || (fs.existsSync(f) && fs.statSync(f).isDirectory())) f = path.join(f, 'index.html'); const ok = fs.existsSync(f); r.writeHead(ok ? 200 : 404, { 'content-type': T[path.extname(ok ? f : '.html').slice(1)] || 'text/plain' }); r.end(fs.readFileSync(ok ? f : 'dist/404.html')); }).listen(0);
const U = 'http://localhost:' + srv.address().port, b = await pw.chromium.launch(); let n = 0; const ok = (c, m) => { assert.ok(c, m); console.log('ok  ' + m); n++; };
const part = n => !process.env.ONLY || process.env.ONLY.split(',').some(x => n.startsWith(x));
const errs = []; const ctx = async o => { const c = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, ...o }); c.on('page', p => { p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() == 'error' && errs.push(m.text())); p.on('request', r => { if (!r.url().startsWith(U) && !/^(data|blob):/.test(r.url())) errs.push('outside request: ' + r.url()); }); }); return c; };
const ready = p => p.waitForFunction(() => document.documentElement.dataset.ready == '1', null, { timeout: 60000 });
const shot = (p, f, o) => SHOTS && p.screenshot({ path: `${SHOTS}/${f}.png`, ...o });
const fig = async (p, i) => (await p.locator('.fig b').nth(i).textContent());

if (part('tool')) { // tool
  const c = await ctx(), p = await c.newPage(); await p.goto(U + '/'); await ready(p);
  ok(await fig(p, 0) == '16' && await fig(p, 1) == '100%' && await fig(p, 2) == '0', 'sample roster: 16 people, full cover, no rule breaks');
  await shot(p, 'home', {}); await shot(p, 'home-full', { fullPage: true });
  await p.click('#own'); ok(await p.locator('.emp').count() == 0, 'start with my own team clears the sample');
  const names = Array.from({ length: 50 }, (_, i) => 'Person ' + (i + 1)); names[3] = '=cmd()'; names[4] = '<img src=x onerror=alert(1)>'; await p.fill('#bulk', names.join('\n')); await p.click('#addAll');
  await p.locator('.emp select[data-f=pref]').nth(0).selectOption('B'); await p.locator('.emp select[data-f=pref]').nth(1).selectOption('G');
  await p.click('#gen'); await p.waitForFunction(() => /Roster made/.test(document.getElementById('msg').textContent), null, { timeout: 90000 });
  ok(await fig(p, 0) == '50' && await fig(p, 1) == '100%' && await fig(p, 2) == '0', '50 people: full cover, no rule breaks');
  const S = await p.evaluate(() => JSON.parse(localStorage.getItem('shiftRoster.v1'))), m = Object.values(S.rosters)[0];
  ok(/^[B.]+$/.test(m[S.emps[0].id]) && /^[G.]+$/.test(m[S.emps[1].id]), 'preferences honoured: evening person only B, general person only G');
  await p.locator('#grid tbody button').nth(5).click(); const cell = await p.locator('#grid tbody button').nth(5).textContent();
  await p.reload(); await ready(p); ok(await fig(p, 0) == '50' && await p.locator('#grid tbody button').nth(5).textContent() == cell && await p.locator('#samplebar').isHidden(), 'team, roster and hand edit are still there after reload');
  let [d] = await Promise.all([p.waitForEvent('download'), p.click('#dl')]); const csv = fs.readFileSync(await d.path(), 'utf8'); ok(csv.split('\n').length == 51 && csv.includes("'=cmd()"), 'CSV download has 50 people and disarms spreadsheet formulas');
  await p.click('[data-t=data]'); await shot(p, 'mydata'); [d] = await Promise.all([p.waitForEvent('download'), p.click('#bk')]); const bk = fs.readFileSync(await d.path());
  p.once('dialog', x => x.accept()); await p.click('#wipe'); ok(await p.evaluate(() => localStorage.length) == 0, 'delete all my data empties the storage');
  await p.click('[data-t=data]'); await p.setInputFiles('#rsf', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await p.waitForTimeout(200); ok(/not a Shift Roster backup/.test(await p.textContent('#msg')), 'a wrong file is refused');
  const evil = JSON.parse(bk); evil.emps[0].id = '"><script>'; evil.emps.length = 49; await p.setInputFiles('#rsf', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(evil)) }); await p.waitForTimeout(300); ok(await fig(p, 0) == '48', 'restore works and drops a tampered entry');
  const q = await c.newPage(); await q.goto(U + '/'); await ready(q); await q.click('[data-t=team]'); await q.fill('#bulk', 'Late Joiner'); await q.click('#addAll'); await p.waitForTimeout(300); ok(await p.evaluate(() => JSON.parse(localStorage.getItem('shiftRoster.v1')).emps.length) == 49 && /another tab/.test(await p.textContent('#msg')), 'two open tabs stay in step');
  await c.close();
}
if (part('last')) { // last 7 days of last month
  const c = await ctx({ viewport: { width: 390, height: 844 } }), p = await c.newPage(); await p.clock.setFixedTime(new Date('2026-12-10T10:00:00')); await p.goto(U + '/'); await ready(p); await p.click('[data-t=last]');
  const up = t => p.setInputFiles('#lmf', { name: 'old.csv', mimeType: 'text/csv', buffer: Buffer.from(t) }).then(() => p.waitForTimeout(250)), hd = m => 'Name,' + Array.from({ length: 30 }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`).join(',');
  await up(hd('2026-10') + '\nOne,' + Array(30).fill('A').join(',')); ok(/has dates, but not 24 Nov to 30 Nov/.test(await p.textContent('#lmres')), 'last month: a file for the wrong month is refused');
  // 16 people who all worked the last 5 days, a third of them on nights; full-month file
  await up(hd('2026-11') + '\n' + Array.from({ length: 16 }, (_, i) => `Old ${i + 1},` + [...Array(23).fill('B'), 'Off', 'WO', ...Array(5).fill(['A', 'Evening', 'n'][i % 3])].join(',')).join('\n'));
  ok(/16 people added/.test(await p.textContent('#lmres')) && await p.locator('.lm tbody tr').count() == 16, 'last month: a full-month file fills the 7 days and adds the team');
  let fits = true; for (const w of [360, 390]) { await p.setViewportSize({ width: w, height: 800 }); fits &&= await p.evaluate(() => { const g = document.querySelector('#lmgrid .gw'); return g.scrollWidth <= g.clientWidth; }); } ok(fits, 'last month: all 7 days fit on narrow and usual phones');
  await p.locator('.lm tbody tr').nth(0).locator('button').nth(6).click(); for (let i = 0; i < 4; i++) await p.locator('.lm tbody tr').nth(0).locator('button').nth(6).click(); // A,B,C,G,Off -> day before is free
  await p.click('#gen'); await p.waitForFunction(() => /Roster made/.test(document.getElementById('msg').textContent), null, { timeout: 60000 });
  const S = await p.evaluate(() => JSON.parse(localStorage.getItem('shiftRoster.v1'))), R = S.rosters['2026-12'], long = S.emps.filter(e => { let run = 0, m = 0; for (const x of S.prev['2026-12'][e.id] + R[e.id]) { run = x == '.' || x == '?' ? 0 : run + 1; m = Math.max(m, run); } return m > 5; }), ca = S.emps.filter(e => /CA/.test(S.prev['2026-12'][e.id] + R[e.id]));
  ok(!long.length && !ca.length, 'last month: nobody over 5 days in a row or night to morning across the month end');
  await c.close();
}
if (part('pages')) { // pages, phone and desktop
  const urls = [...fs.readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>https:\/\/[^/]+(\/[^<]*)/g)].map(x => x[1]);
  for (const [w, k] of [[360, 'phone'], [1280, 'computer']]) { const c = await ctx({ viewport: { width: w, height: 800 } }), p = await c.newPage();
    for (const u of urls) { await p.goto(U + u); if (u == '/') await ready(p); const o = await p.evaluate(() => ({ o: document.documentElement.scrollWidth - innerWidth, h: document.querySelectorAll('h1').length, d: document.querySelector('meta[name=description]').content.length, t: document.title.length })); assert.ok(o.o <= 0, `${k} ${u} scrolls sideways by ${o.o}`); assert.equal(o.h, 1, u); assert.ok(o.d >= 50 && o.d <= 165, `${u} description ${o.d}`); assert.ok(o.t <= 65, `${u} title ${o.t}`); await shot(p, `${k}${u.replace(/\//g, '_')}`, { fullPage: u != '/' }); }
    { const has = await Promise.all(urls.map(async u => (await (await fetch(U + u)).text()).includes('rel="manifest"'))); assert.ok(urls.every((u, i) => has[i] == (u == '/')), 'only the roster page may offer an install'); }
    ok(true, `${urls.length} pages on ${k}: one heading, good title and description lengths, no sideways scroll`); await c.close(); }
  const c = await ctx(), p = await c.newPage(); await p.goto(U + '/how-many-staff-for-24-7-cover/'); await p.fill('#ca', '4'); ok(/need 16 people/.test(await p.textContent('#cr')), 'staffing calculator: 4+3+3 with 10% leave = 16'); await c.close();
}
errs.length ? (console.error('Browser errors:', errs), process.exitCode = 1) : console.log(`\nAll ${n} checks passed, no browser errors, no requests to other sites.`);
await b.close(); srv.close();
