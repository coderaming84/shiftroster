/* Browser test of the built site: roster tool, saving, backup, pages, adverts and the admin page (with a pretend GitHub).
   Run "npm run build" first. Needs Playwright with Chromium. */
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import assert from 'node:assert/strict';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const SHOTS = process.env.SHOTS; const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', json: 'application/json', woff2: 'font/woff2', txt: 'text/plain', xml: 'text/xml', webmanifest: 'application/json' };
const srv = http.createServer((q, r) => { let f = path.join('dist', path.normalize(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/') || (fs.existsSync(f) && fs.statSync(f).isDirectory())) f = path.join(f, 'index.html'); const ok = fs.existsSync(f); r.writeHead(ok ? 200 : 404, { 'content-type': T[path.extname(ok ? f : '.html').slice(1)] || 'text/plain' }); r.end(fs.readFileSync(ok ? f : 'dist/404.html')); }).listen(0);
const U = 'http://localhost:' + srv.address().port, b = await pw.chromium.launch(); let n = 0; const ok = (c, m) => { assert.ok(c, m); console.log('ok  ' + m); n++; };
const errs = []; const ctx = async o => { const c = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, ...o }); c.on('page', p => { p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() == 'error' && !m.location().url.includes('admin-login.json') && errs.push(m.text())); p.on('request', r => { if (!r.url().startsWith(U) && !/^(data|blob):/.test(r.url()) && !r.url().startsWith('https://api.github.com')) errs.push('outside request: ' + r.url()); }); }); return c; };
const ready = p => p.waitForFunction(() => document.documentElement.dataset.ready == '1', null, { timeout: 60000 });
const shot = (p, f, o) => SHOTS && p.screenshot({ path: `${SHOTS}/${f}.png`, ...o });
const fig = async (p, i) => (await p.locator('.fig b').nth(i).textContent());

{ // tool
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
{ // last 7 days of last month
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
{ // pages, phone and desktop
  const urls = [...fs.readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>https:\/\/[^/]+(\/[^<]*)/g)].map(x => x[1]);
  for (const [w, k] of [[360, 'phone'], [1280, 'computer']]) { const c = await ctx({ viewport: { width: w, height: 800 } }), p = await c.newPage();
    for (const u of urls) { await p.goto(U + u); if (u == '/') await ready(p); const o = await p.evaluate(() => ({ o: document.documentElement.scrollWidth - innerWidth, h: document.querySelectorAll('h1').length, d: document.querySelector('meta[name=description]').content.length, t: document.title.length })); assert.ok(o.o <= 0, `${k} ${u} scrolls sideways by ${o.o}`); assert.equal(o.h, 1, u); assert.ok(o.d >= 50 && o.d <= 165, `${u} description ${o.d}`); assert.ok(o.t <= 65, `${u} title ${o.t}`); await shot(p, `${k}${u.replace(/\//g, '_')}`, { fullPage: u != '/' }); }
    { const has = await Promise.all(urls.map(async u => (await (await fetch(U + u)).text()).includes('rel="manifest"'))); assert.ok(urls.every((u, i) => has[i] == (u == '/')), 'only the roster page may offer an install'); }
    ok(true, `${urls.length} pages on ${k}: one heading, good title and description lengths, no sideways scroll`); await c.close(); }
  const c = await ctx(), p = await c.newPage(); await p.goto(U + '/how-many-staff-for-24-7-cover/'); await p.fill('#ca', '4'); ok(/need 16 people/.test(await p.textContent('#cr')), 'staffing calculator: 4+3+3 with 10% leave = 16'); await c.close();
}
{ // admin with a pretend GitHub
  const sha = s => crypto.createHash('sha1').update(s).digest('hex'), store = {}, posted = []; let ref = 'a'.repeat(40), tree = 't0', key = 'github_pat_test', login = null;
  const all = ['content/site.json', 'content/home.md', ...fs.readdirSync('content/pages').map(f => 'content/pages/' + f)]; const cur = Object.fromEntries(all.map(f => [f, fs.readFileSync(f)]));
  const c = await ctx(), p = await c.newPage();
  const github = async r => { const q = r.request(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }; if (q.method() == 'OPTIONS') return r.fulfill({ status: 204, headers: h }); const J = (o, s = 200) => r.fulfill({ status: s, headers: h, json: o }), u = new URL(q.url()).pathname.replace(/^\/repos\/[^/]+\/[^/]+/, '');
    if (u == '/contents/content/admin-login.json') return login ? J(JSON.parse(login)) : J({}, 404);
    if (q.headers().authorization != 'Bearer ' + key) return J({ message: 'Bad credentials' }, 401); const B = q.postDataJSON?.() ?? null;
    if (u == '') return J({ permissions: { push: true } }); if (u.startsWith('/git/ref/')) return J({ object: { sha: ref } }); if (u.startsWith('/git/trees/')) return J({ tree: Object.keys(cur).map(f => (store[sha(cur[f])] = cur[f], { path: f, sha: sha(cur[f]) })) }); if (u.startsWith('/git/blobs/')) return J({ content: store[u.split('/').pop()].toString('base64') }); if (u == '/git/blobs') { const s = sha(B.content); store[s] = Buffer.from(B.content, 'base64'); return J({ sha: s }, 201); }
    if (u.startsWith('/git/commits/')) return J({ tree: { sha: tree } }); if (u == '/git/trees') { posted.push(B); const l = B.tree.find(x => x.path == 'content/admin-login.json'); if (l) login = l.content ?? null; return J({ sha: 'newtree' }, 201); } if (u == '/git/commits') { posted.push(B); return J({ sha: 'b'.repeat(40) }, 201); } if (u.startsWith('/git/refs/')) { assert.equal(B.force, false); ref = B.sha; return J({}); } J({}, 404); }; await c.route('https://api.github.com/**', github);
  await p.goto(U + '/perunna'); await shot(p, 'admin-setup'); const wrong = async t => { await p.fill('#tok', t); await p.fill('#np', 'a long password 1'); await p.click('#mk button'); await p.waitForTimeout(400); };
  await wrong('nope'); ok(await p.locator('#ed').isHidden() && /does not accept this key/.test(await p.textContent('#msg')) && await p.evaluate(() => localStorage.length) == 0, 'admin: a wrong key does not open the page and is not stored'); errs.length = 0;
  await p.fill('#tok', key); await p.fill('#np', 'a long password 1'); await p.click('#mk button'); await p.waitForSelector('#ed:not([hidden])'); await p.waitForFunction(() => localStorage.length == 1);
  ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes('github_pat'), 'admin: the key is stored encrypted, never in plain text'); await shot(p, 'admin-text', { fullPage: true });
  await p.reload(); await p.fill('#pw', 'wrong'); await p.click('#unlock button'); await p.waitForFunction(() => /Wrong password/.test(document.getElementById('msg').textContent)); ok(await p.locator('#ed').isHidden(), 'admin: a wrong password does not open it');
  await p.fill('#pw', 'a long password 1'); await p.click('#unlock button'); await p.waitForSelector('#ed:not([hidden])'); ok(await p.locator('#pub').isDisabled(), 'admin: nothing to publish at the start');
  await p.getByRole('tab', { name: 'Adverts' }).click(); await shot(p, 'admin-ads', { fullPage: true }); await p.getByLabel('Show Google adverts on the website').check(); await p.click('#pub'); ok(/publisher ID/.test(await p.textContent('#msg')) && !posted.length, 'admin: AdSense cannot be switched on without a publisher ID');
  await p.getByLabel('Show Google adverts on the website').uncheck(); await p.locator('select').first().selectOption('banner'); await p.setInputFiles('input[type=file]', 'static/og.png'); await p.waitForSelector('img.prev'); await p.getByLabel('Link', { exact: false }).first().fill('https://example.com/offer');
  for (const t of ['Shifts and rules', 'Questions', 'Guides and pages', 'Android app']) { await p.getByRole('tab', { name: t }).click(); await shot(p, 'admin-' + t.split(' ')[0].toLowerCase(), { fullPage: true }); }
  await p.getByRole('tab', { name: 'Guides and pages' }).click(); await p.locator('.pl button').nth(1).click(); await p.locator('textarea.big').fill('Short new text – with “quotes”.'); await shot(p, 'admin-edit');
  await p.route('**/version.json*', r => r.fulfill({ json: { sha: 'b'.repeat(40) } })); await p.click('#pub'); await p.waitForFunction(() => /Live now/.test(document.getElementById('msg').textContent), null, { timeout: 20000 });
  const t = posted[0].tree.map(x => x.path).sort(); ok(t.length == 3 && t[0].startsWith('content/ads/') && t.includes('content/site.json') && posted[1].parents[0] == 'a'.repeat(40), 'admin: one change publishes the settings, the guide and the picture together');
  globalThis.admin = posted[0].tree; const s = JSON.parse(posted[0].tree.find(x => x.path.endsWith('site.json')).content); ok(s.ads.slots.belowTool.mode == 'banner' && s.ads.slots.belowTool.w == 1200, 'admin: banner saved with its size');
  ref = 'c'.repeat(40); await p.locator('#pane button', { hasText: 'Back' }).click(); await p.getByRole('tab', { name: 'Text and SEO' }).click(); await p.getByLabel('Page title').fill('Another title'); await p.click('#pub'); await p.waitForFunction(() => /changed somewhere else/.test(document.getElementById('msg').textContent)); ok(true, 'admin: refuses to overwrite a change made elsewhere');
  // password login on every device
  p.on('dialog', d => d.accept()); await p.reload(); await p.fill('#pw', 'a long password 1'); await p.click('#unlock button'); await p.waitForSelector('#ed:not([hidden])'); posted.length = 0;
  await p.getByRole('tab', { name: 'Login' }).click(); await shot(p, 'admin-login-off'); await p.getByRole('button', { name: 'Turn on password login' }).click(); const pass = await p.locator('.code').inputValue(), use = p.getByRole('button', { name: 'Use this password' });
  ok(/^([a-hjkmnp-z2-9]{5}-){3}[a-hjkmnp-z2-9]{5}$/.test(pass) && await use.isDisabled(), 'login: the page makes a 20-character password and waits until it is saved'); await shot(p, 'admin-login-new');
  await p.getByLabel('I have saved this password').check(); await use.click(); await p.waitForFunction(() => /every device/.test(document.getElementById('msg').textContent)); await shot(p, 'admin-login-on');
  const plain = pass.replaceAll('-', ''), sent = JSON.stringify(posted); ok(posted[0].tree.length == 1 && login && !sent.includes(key) && !sent.includes(plain) && !sent.includes(pass) && !sent.includes(Buffer.from(key).toString('base64')) && await p.evaluate(() => localStorage.length) == 0, 'login: only the encrypted key is published, never the key or the password');
  const c2 = await ctx({ viewport: { width: 390, height: 800 } }), p2 = await c2.newPage(); await c2.route('https://api.github.com/**', github); await p2.goto(U + '/perunna'); await p2.waitForSelector('#login:not([hidden])'); await shot(p2, 'admin-phone-login');
  await p2.fill('#pw', 'a long password 1'); await p2.click('#unlock button'); await p2.waitForFunction(() => /Wrong password/.test(document.getElementById('msg').textContent)); ok(await p2.locator('#ed').isHidden(), 'login: the old device password does not open another device');
  await p2.fill('#pw', plain.toUpperCase()); await p2.click('#unlock button'); await p2.waitForSelector('#ed:not([hidden])'); ok(await p2.locator('#tok').isHidden(), 'login: a new phone opens with the password alone');
  key = 'github_pat_new'; await p2.reload(); await p2.waitForSelector('#login:not([hidden])'); await p2.fill('#pw', pass); await p2.click('#unlock button'); await p2.waitForFunction(() => /expired/.test(document.getElementById('msg').textContent)); await p2.click('#forget'); await p2.fill('#tok', key); await p2.fill('#np', 'another long one 2'); await p2.click('#mk button'); await p2.waitForSelector('#ed:not([hidden])'); ok(true, 'login: an ended GitHub key can be replaced'); errs.splice(0, errs.length, ...errs.filter(e => !/401/.test(e)));
  p2.on('dialog', d => d.accept()); await p2.getByRole('tab', { name: 'Login' }).click(); await p2.getByRole('button', { name: 'Turn off' }).click(); await p2.waitForFunction(() => /login is off/.test(document.getElementById('msg').textContent)); ok(login === null, 'login: it can be turned off again'); await c2.close(); await c.close();
}
errs.length ? (console.error('Browser errors:', errs), process.exitCode = 1) : console.log(`\nAll ${n} checks passed, no browser errors, no requests to other sites.`);
await b.close(); srv.close();
