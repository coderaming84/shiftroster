/* Builds the website into dist/ (default) or the web part of the Android app into www/ (--app).
   Everything the owner can change lives in content/ and is edited from the admin page. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { marked } from 'marked';
import esbuild from 'esbuild';

const APP = process.argv.includes('--app'), OUT = APP ? 'www' : 'dist';
const read = f => fs.readFileSync(f, 'utf8');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = o => JSON.stringify(o).replace(/</g, '\\u003c');
const fail = m => { console.error('Build stopped: ' + m); process.exit(1); };

/* ---------- settings: refuse to publish anything broken ---------- */
let C; try { C = JSON.parse(read('content/site.json')); } catch (e) { fail('content/site.json is not valid JSON. ' + e.message); }
const need = (ok, m) => { if (!ok) fail(m); };
need(/^https:\/\/[a-z0-9.-]+$/.test(C.baseUrl), 'baseUrl must look like https://name.example.com');
need(C.title && C.description, 'title and description are required');
need(/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(C.contactEmail), 'contactEmail is not an email address');
for (const k of 'ABCG') need(C.shifts?.[k]?.name, `shift ${k} needs a name`);
const cid = C.ads.adsense.client;
need(!cid || /^ca-pub-\d{16}$/.test(cid), 'the AdSense publisher ID must look like ca-pub-1234567890123456');
need(!C.ads.adsense.on || cid, 'AdSense is on but has no publisher ID');
need(!C.app.ads.bannerId || /^ca-app-pub-\d{16}\/\d{8,12}$/.test(C.app.ads.bannerId), 'the AdMob banner ID must look like ca-app-pub-1234567890123456/1234567890');
const httpUrl = u => /^https?:\/\/[^\s"'<>]+$/.test(u);
for (const [n, s] of Object.entries(C.ads.slots)) {
  need(['off', 'adsense', 'banner'].includes(s.mode), `ad place ${n}: unknown type`);
  if (s.mode === 'banner') need((/^\/ads\/[\w.-]+$/.test(s.image) || httpUrl(s.image)) && httpUrl(s.link), `ad place ${n}: a banner needs a picture and a link`);
  if (s.mode === 'adsense') need(/^\d{6,14}$/.test(s.adsenseSlot), `ad place ${n}: the AdSense ad unit number is missing`);
}
const D = C.defaults, host = new URL(C.baseUrl).host;
const subline = C.subline.replace(/ : /g, '\u00a0:\u00a0'); // keeps "C : Night" on one line
const cfg = { shifts: C.shifts, subline, defaults: D, sampleSize: C.sampleSize, notice: C.notice, app: C.app };

/* ---------- output helpers ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
const write = (f, s) => { const p = path.join(OUT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const copyDir = (a, b) => fs.existsSync(a) && fs.cpSync(a, path.join(OUT, b), { recursive: true });
const hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);
const asset = (name, body) => { const [, b, e] = name.match(/^(.*)\.(\w+)$/), f = APP ? `assets/${name}` : `assets/${b}.${hash(body)}.${e}`; write(f, body); return (APP ? '' : '/') + f; };
const min = (code, loader) => esbuild.transformSync(code, { loader, minify: true, target: loader === 'js' ? 'es2020' : ['chrome111', 'safari16.4', 'firefox121'] }).code;

/* fonts, self-hosted: no request to Google Fonts */
const faces = [['inter', 'Inter', 400], ['inter', 'Inter', 600], ['outfit', 'Outfit', 600]].map(([p, n, w]) => {
  const f = `${p}-latin-${w}-normal.woff2`; fs.mkdirSync(`${OUT}/assets/fonts`, { recursive: true });
  fs.copyFileSync(`node_modules/@fontsource/${p}/files/${f}`, `${OUT}/assets/fonts/${f}`);
  return `@font-face{font-family:${n};font-weight:${w};font-display:swap;src:url(${APP ? 'fonts/' : '/assets/fonts/'}${f}) format("woff2")}`;
}).join('');
const shell = read('src/tool.html').replace('{{subline}}', esc(subline)).replace(/\{\{shift\.([ABCG])\}\}/g, (_, k) => esc(C.shifts[k].name));

/* ---------- pages ---------- */
const parse = f => {
  const m = read(f).match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/); need(m, `${f}: the header between --- lines is missing`);
  const h = {}; m[1].split(/\r?\n/).forEach(l => { const i = l.indexOf(':'); if (i > 0) h[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
  const slug = path.basename(f, '.md'); need(/^[a-z0-9-]+$/.test(slug), `${f}: use only small letters, numbers and - in the file name`);
  need(h.title && h.description, `${f}: title and description are required`);
  return { ...h, slug, ads: h.ads === 'true', order: +h.order || 99, body: m[2], url: `/${slug}/` };
};
const HOWTO = 'how-to-use-shift-roster';
const reserved = ['perunna', 'guides', 'assets', 'ads'];
const pages = fs.readdirSync('content/pages').filter(f => f.endsWith('.md')).map(f => parse('content/pages/' + f)).sort((a, b) => a.order - b.order);
pages.forEach(p => need(!reserved.includes(p.slug), `the page name "${p.slug}" is reserved`));
const guides = pages.filter(p => p.type === 'guide'), infoPages = pages.filter(p => p.type !== 'guide');

/* ---------- advert places ---------- */
const slot = n => {
  const s = C.ads.slots[n]; if (!s || s.mode === 'off') return '';
  let inner = '';
  if (s.mode === 'adsense') { if (!C.ads.adsense.on) return ''; inner = `<ins class="adsbygoogle" style="display:block" data-ad-client="${cid}" data-ad-slot="${s.adsenseSlot}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({})</script>`; }
  else inner = `<a href="${esc(s.link)}" rel="sponsored noopener" target="_blank"><img src="${esc(s.image)}" alt="${esc(s.alt || 'Advertisement')}"${s.w && s.h ? ` width="${+s.w}" height="${+s.h}"` : ''} loading="lazy"></a>`;
  return `<aside class="ad ad-${s.mode}" aria-label="Advertisement"><span>Advertisement</span>${inner}</aside>`;
};

const staffTable = Array.from({ length: 10 }, (_, i) => { const n = i + 1, w = n * 21, c = l => Math.ceil(+(w / 5 / (1 - l)).toFixed(6)); return `| ${n} | ${w} | ${c(0)} | ${c(.1)} | ${c(.15)} |`; }).join('\n');
const calcHtml = `<form class="calc" id="calc"><h2>Staffing calculator</h2><div class="cf"><label>People on A (morning)<input type="number" id="ca" min="0" max="999" value="3"></label><label>People on B (evening)<input type="number" id="cb" min="0" max="999" value="3"></label><label>People on C (night)<input type="number" id="cc" min="0" max="999" value="3"></label><label>Days worked a week<input type="number" id="cd" min="1" max="7" value="5"></label><label>Lost to leave and sickness, %<input type="number" id="cl" min="0" max="60" value="10"></label></div><p id="cr" role="status">You need <b>14 people</b>: 63 shifts a week, 5 days each, with 10% away.</p></form>`;
const slugger = () => { const u = {}; return t => { let s = t.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[^;]+;/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 's'; u[s] = (u[s] || 0) + 1; return u[s] > 1 ? s + '-' + u[s] : s; }; };
const md = src => {
  const vars = { contactEmail: C.contactEmail, siteHost: host, siteUrl: C.baseUrl, operator: C.operator, siteName: C.siteName };
  const id = slugger();
  return marked.parse(src.replace(/\{\{(\w+)\}\}/g, (m, k) => k === 'staffTable' ? staffTable : vars[k] ?? m))
    .replace(/<h([23])>(.*?)<\/h\1>/g, (_, l, t) => `<h${l} id="${id(t)}">${t}</h${l}>`)
    .replace(/<table>/g, '<div class="tw"><table>').replace(/<\/table>/g, '</table></div>')
    .replace(/<p>\{\{calculator\}\}<\/p>/, calcHtml)
    .replace(/<p>\{\{ad:(\w+)\}\}<\/p>/g, (_, n) => slot(n));
};

/* ---------- the Android app ---------- */
if (APP) {
  const css = asset('app.css', min(faces + read('src/app.css') + read('src/site.css') + read('src/native.css'), 'css'));
  esbuild.buildSync({ entryPoints: ['src/native.js'], bundle: true, format: 'iife', target: 'es2020', minify: true, outfile: `${OUT}/assets/native.js` });
  const js = asset('app.js', min(read('src/app.js'), 'js')), calc = asset('calc.js', min(read('src/calc.js'), 'js'));
  /* every page is built into the app, so its links never leave the app and also work without internet */
  need(pages.some(p => p.slug === HOWTO), `content/pages/${HOWTO}.md is missing: the app shows it as the How to Use tab`);
  const appMd = src => md(src.replace(/\{\{ad:\w+\}\}/g, '')).replace(/<h([23]) id="[^"]*">/g, '<h$1>').replace(/ src="\/help\//g, ' src="help/').replace(/<a href="https?:/g, m => m.replace('<a', '<a target="_blank"'));
  const help = appMd(pages.find(p => p.slug === HOWTO).body);
  const article = (slug, title, body) => `<article data-page="${slug}" hidden><h2>${esc(title)}</h2>${body}</article>`;
  const reader = pages.filter(p => p.slug !== HOWTO).map(p => article(p.slug, p.title, appMd(p.body))).join('\n')
    + article('guides', 'Guides to planning shift rosters', `<ul class="cards">${guides.map(g => `<li><a href="${g.url}"><b>${esc(g.title)}</b><span>${esc(g.description)}</span></a></li>`).join('')}</ul>`);
  copyDir('static/help', 'help');
  const tabEnd = 'data-t="data">My Data</button>'; need(shell.includes(tabEnd), 'src/tool.html: the My Data tab was not found');
  const appShell = shell.replace(tabEnd, tabEnd + '<button class="t" data-t="help">How to Use</button>') + `\n<section class="pane" id="p-help" hidden><div class="wrap prose"><h2>How to use Shift Roster</h2>${help}</div></section>\n<section class="pane" id="p-page" hidden><div class="wrap prose"><button id="pgback" type="button">‹ Back</button>\n${reader}</div></section>`;
  write('index.html', `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(C.siteName)}</title><link rel="stylesheet" href="${css}"></head><body class="native">
${appShell}
<script id="cfg" type="application/json">${json({ ...cfg, baseUrl: C.baseUrl, adsApp: !read('android/app/src/main/res/values/strings.xml').includes('ca-app-pub-3940256099942544') })}</script>
<script src="assets/native.js"></script><script src="${js}"></script><script src="${calc}"></script>
</body></html>`);
  console.log('App files written to www/');
  process.exit(0);
}

/* ---------- page frame ---------- */
const siteCss = asset('site.css', min(faces + read('src/app.css') + read('src/site.css'), 'css'));
const appJs = asset('app.js', min(read('src/app.js'), 'js')), calcJs = asset('calc.js', min(read('src/calc.js'), 'js'));
const logo = read('src/logo.svg').trim();
const org = { '@type': 'Organization', '@id': C.operatorUrl + '#org', name: C.operator, url: C.operatorUrl };
const adsHead = ads => cid ? `<meta name="google-adsense-account" content="${cid}">` + (ads && C.ads.adsense.on ? `\n<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${cid}" crossorigin="anonymous"></script>` : '') : '';
const frame = ({ url, title, desc, body, ld = [], ads = false, home = false, type = 'website', noindex = false, scripts = '' }) => {
  const full = C.baseUrl + url, links = [...(pages.some(p => p.slug === HOWTO) ? [[`/${HOWTO}/`, 'How to use']] : []), ['/guides/', 'Guides'], ['/about/', 'About'], ['/contact/', 'Contact']];
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${full}">\n<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">`}
<meta property="og:type" content="${type}"><meta property="og:site_name" content="${esc(C.siteName)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${full}"><meta property="og:image" content="${C.baseUrl}/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
${C.verification.google ? `<meta name="google-site-verification" content="${esc(C.verification.google)}">` : ''}${C.verification.bing ? `<meta name="msvalidate.01" content="${esc(C.verification.bing)}">` : ''}
<link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="icon" href="/icon-192.png" sizes="192x192"><link rel="apple-touch-icon" href="/icon-192.png">${home ? '<link rel="manifest" href="/manifest.webmanifest">' : ''}
<meta name="theme-color" content="#4fb3e8">
<link rel="preload" href="/assets/fonts/outfit-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${siteCss}">
${adsHead(ads)}
${ld.length ? `<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': [org, { '@type': 'WebSite', '@id': C.baseUrl + '/#site', name: C.siteName, url: C.baseUrl + '/', publisher: { '@id': org['@id'] }, inLanguage: 'en' }, ...ld] })}</script>` : ''}
</head><body>
<a class="skip" href="#main">Skip to content</a>
<nav class="nav" aria-label="Site"><div class="wrap">${home ? `<a class="by" href="${C.operatorUrl}">${esc(C.operator)}</a>` : `<a class="home" href="/">${logo}${esc(C.siteName)}</a>`}<span class="sp"></span>${links.map(([h, t]) => `<a href="${h}"${h === url ? ' aria-current="page"' : ''}>${t}</a>`).join('')}${C.app.playUrl ? `<a href="${esc(C.app.playUrl)}">Android app</a>` : ''}</div></nav>
${body}
<footer class="foot"><div class="wrap"><p><b>${esc(C.siteName)}</b> is a free tool from <a href="${C.operatorUrl}">${esc(C.operator)}</a>. Your team's data stays on your device.</p><p>${[['/', 'Roster generator'], ['/guides/', 'Guides'], ...infoPages.map(p => [p.url, p.navTitle || p.title])].map(([h, t]) => `<a href="${h}">${esc(t)}</a>`).join('')}${C.ads.adsense.on ? '<a href="#" id="adpc" hidden>Ad privacy choices</a>' : ''}</p></div></footer>
${C.ads.adsense.on ? `<script>(function(){var g=window.googlefc=window.googlefc||{};g.callbackQueue=g.callbackQueue||[];var a=document.getElementById('adpc');g.callbackQueue.push({CONSENT_DATA_READY:function(){a.hidden=false}});a.onclick=function(e){e.preventDefault();g.callbackQueue.push(g.showRevocationMessage)}})()</script>` : ''}${scripts}
</body></html>`;
};
const crumbs = (...xs) => ({ '@type': 'BreadcrumbList', itemListElement: xs.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: C.baseUrl + u })) });

/* home */
const faq = C.faq.filter(f => f.q && f.a);
const newest = pages.reduce((a, p) => p.updated > a ? p.updated : a, '2026-12-23');
write('index.html', frame({
  url: '/', title: C.title, desc: C.description, home: true, ads: true,
  ld: [
    { '@type': 'WebApplication', '@id': C.baseUrl + '/#app', name: C.siteName, url: C.baseUrl + '/', description: C.description, applicationCategory: 'BusinessApplication', operatingSystem: C.app.playUrl ? 'Web, Android' : 'Web', browserRequirements: 'Requires JavaScript', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@id': org['@id'] }, image: C.baseUrl + '/og.png', featureList: ['24/7 cover with A, B and C shifts', 'Fixed General shift Monday to Friday', 'Leave, holiday, birthday and weekend requests', 'Limit on days per week and days in a row', 'Carries on from the last 7 days of the previous month', 'Even share of shifts and weekends off', 'CSV download'] },
    ...(faq.length ? [{ '@type': 'FAQPage', '@id': C.baseUrl + '/#faq', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : [])
  ],
  body: `<div id="main">${shell}</div>
<main class="wrap prose">${slot('belowTool')}
${md(read('content/home.md'))}
<h2 id="guides">Guides</h2>
<ul class="cards">${guides.map(g => `<li><a href="${g.url}"><b>${esc(g.title)}</b><span>${esc(g.description)}</span></a></li>`).join('')}</ul>
${faq.length ? `<h2 id="faq">Questions and answers</h2><div class="faq">${faq.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div>` : ''}
</main>`,
  scripts: `<script id="cfg" type="application/json">${json(cfg)}</script><script src="${appJs}"></script>`
}));

/* guides and other pages */
for (const p of pages) {
  const g = p.type === 'guide'; let html = md(p.body);
  if (g && p.ads) { const at = html.indexOf('<h2', html.indexOf('</h2>') + 1); if (at > 0) html = html.slice(0, at) + slot('guideTop') + html.slice(at); html += slot('guideBottom'); }
  const nice = new Date(p.updated + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  write(`${p.slug}/index.html`, frame({
    url: p.url, title: p.seoTitle || `${p.title} | ${C.siteName}`, desc: p.description, ads: p.ads, type: g ? 'article' : 'website',
    ld: g ? [{ '@type': 'Article', headline: p.title, description: p.description, dateModified: p.updated, datePublished: p.published || p.updated, author: { '@id': org['@id'] }, publisher: { '@id': org['@id'] }, mainEntityOfPage: C.baseUrl + p.url, image: C.baseUrl + '/og.png' }, crumbs(['Shift Roster', '/'], ['Guides', '/guides/'], [p.title, p.url])] : [crumbs(['Shift Roster', '/'], [p.title, p.url])],
    body: `<main id="main" class="wrap prose page">${g ? `<p class="crumb"><a href="/">Shift Roster</a> › <a href="/guides/">Guides</a></p>` : ''}<h1>${esc(p.title)}</h1>${g ? `<p class="upd">Updated ${nice}</p>` : ''}${html}${g ? `<div class="cta"><p><b>Make your roster now.</b> Free, no sign-up, and your team's names stay on your device.</p><a class="btn" href="/">Open the roster generator</a></div><h2>More guides</h2><ul class="cards">${guides.filter(x => x !== p).map(x => `<li><a href="${x.url}"><b>${esc(x.title)}</b><span>${esc(x.description)}</span></a></li>`).join('')}</ul>` : ''}</main>`,
    scripts: html.includes('id="calc"') ? `<script src="${calcJs}"></script>` : ''
  }));
}
write('guides/index.html', frame({ url: '/guides/', title: `Shift Roster Guides: 24/7 Cover, Rotation and Weekends`, desc: 'Short, practical guides to planning 24/7 shift rosters: staff numbers, rotation patterns, fair shares, shift timings and weekends off.', ads: false, ld: [crumbs(['Shift Roster', '/'], ['Guides', '/guides/'])], body: `<main id="main" class="wrap prose page"><h1>Guides to planning shift rosters</h1><p>Short answers with worked numbers, for anyone who plans a team that never closes.</p><ul class="cards">${guides.map(g => `<li><a href="${g.url}"><b>${esc(g.title)}</b><span>${esc(g.description)}</span></a></li>`).join('')}</ul></main>` }));
write('404.html', frame({ url: '/404.html', title: `Page not found | ${C.siteName}`, desc: 'This page does not exist.', noindex: true, body: '<main id="main" class="wrap prose page"><h1>Page not found</h1><p>The address may be old or mistyped. Try the <a href="/">roster generator</a> or the <a href="/guides/">guides</a>.</p></main>' }));

/* ---------- admin page ---------- */
const admCss = asset('admin.css', min(faces + read('src/admin/admin.css'), 'css')), admJs = asset('admin.js', min(read('src/admin/desk.js') + read('src/admin/admin.js'), 'js'));
write('perunna/index.html', read('src/admin/index.html').replace('{{css}}', admCss).replace('{{js}}', admJs).replace('{{repo}}', esc(process.env.GITHUB_REPOSITORY || C.repo || '')).replace('{{desk}}', esc(C.desk || (process.env.GITHUB_REPOSITORY || C.repo) + '-admin')).replace('{{logo}}', logo));

/* ---------- files for search engines, AI assistants and ads ---------- */
const urls = [['/', newest], ['/guides/', newest], ...pages.map(p => [p.url, p.updated])];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `<url><loc>${C.baseUrl}${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`);
write('robots.txt', `# Everyone is welcome, including AI search assistants.\n${['OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'PerplexityBot', 'Perplexity-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot', '*'].map(b => 'User-agent: ' + b).join('\n')}\nAllow: /\n\nSitemap: ${C.baseUrl}/sitemap.xml\n`);
write('llms.txt', `# ${C.siteName}\n\n> ${C.description}\n\nShift Roster is a free web tool. It covers three rotating 8-hour shifts (${'ABC'.split('').map(k => `${k} ${C.shifts[k].name.toLowerCase()} ${C.shifts[k].time}`).join(', ')}) and a fixed ${C.shifts.G.name} shift (${C.shifts.G.time}, Monday to Friday). Default rules: at most ${D.max7} working days in a week, at most ${D.maxRun} in a row, ${D.wk} full weekends off a month as the target and ${D.wkMin} as the minimum. Data stays on the user's device. No account is needed.\n\n## Tool\n\n- [Shift roster generator](${C.baseUrl}/): make a monthly roster\n\n## Guides\n\n${guides.map(g => `- [${g.title}](${C.baseUrl}${g.url}): ${g.description}`).join('\n')}\n\n## About\n\n${infoPages.map(g => `- [${g.title}](${C.baseUrl}${g.url}): ${g.description}`).join('\n')}\n\n## Questions and answers\n\n${faq.map(f => `### ${f.q}\n\n${f.a}`).join('\n\n')}\n`);
if (cid) write('ads.txt', `google.com, ${cid.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
write('manifest.webmanifest', JSON.stringify({ name: C.siteName, short_name: C.siteName, description: C.description, start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#4fb3e8', icons: [192, 512].map(s => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any' })) }));
write('app-config.json', json(cfg));
write('version.json', json({ sha: process.env.GITHUB_SHA || 'local', built: new Date().toISOString() }));
const key = hash(C.baseUrl + 'indexnow') + hash('shift' + C.baseUrl); write(`${key}.txt`, key);
write('.nojekyll', '');
copyDir('static', '.'); copyDir('content/ads', 'ads');

/* every internal link must exist */
const bad = [];
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const f of walk(OUT).filter(f => f.endsWith('.html'))) for (const [, u] of read(f).matchAll(/(?:href|src)="(\/[^"#?]*)/g)) { const t = path.join(OUT, u.endsWith('/') ? u + 'index.html' : u); if (!fs.existsSync(t)) bad.push(`${f} → ${u}`); }
if (bad.length) fail('broken links:\n' + bad.join('\n'));
console.log(`Site written to dist/: ${urls.length} pages in the sitemap`);
