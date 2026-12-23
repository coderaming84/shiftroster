import fs from 'node:fs';
const urlList = [...fs.readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)/g)].map(m => m[1]), host = new URL(urlList[0]).host;
const key = fs.readdirSync('dist').find(f => /^[0-9a-f]{20}\.txt$/.test(f)).slice(0, -4), keyLocation = `https://${host}/${key}.txt`;
if (!(await fetch(keyLocation).catch(() => ({}))).ok) { console.log('The site is not live at its own address yet; nothing sent.'); process.exit(0); }
const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ host, key, keyLocation, urlList }) });
console.log('IndexNow answered', r.status);
