/* Draws the icons, the sharing picture and the Google Play graphics from src/icon.svg. Run by hand when the logo changes. */
import { createRequire } from 'node:module'; import fs from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const b = await chromium.launch(), svg = fs.readFileSync('src/icon.svg', 'utf8'), mark = svg.replace(/<rect[^>]*rx="12"[^>]*>/, '');
const font = (f, n, w) => `@font-face{font-family:${n};font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/${f}/files/${f}-latin-${w}-normal.woff2`).toString('base64')})}`;
const fonts = font('outfit', 'Outfit', 600) + font('inter', 'Inter', 600) + font('inter', 'Inter', 400);
const shot = async (file, w, h, body, css = '', o = {}) => { const p = await b.newPage({ viewport: { width: w, height: h } }); await p.setContent(`<style>${fonts}*{box-sizing:border-box}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}svg{display:block}${css}</style>${body}`); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: file, ...o }); await p.close(); };
for (const s of [192, 512]) await shot(`static/icon-${s}.png`, s, s, svg.replace('<svg', `<svg width="${s}" height="${s}"`), '', { omitBackground: true });
await shot('docs/store/icon-512.png', 512, 512, `<div style="background:#fff;width:512px;height:512px">${mark.replace('<svg', '<svg width="512" height="512"')}</div>`);
await shot('assets/icon-only.png', 1024, 1024, `<div style="background:#fff">${mark.replace('<svg', '<svg width="1024" height="1024"')}</div>`);
await shot('assets/icon-background.png', 1024, 1024, '<div style="background:#fff;height:100%"></div>');
await shot('assets/icon-foreground.png', 1024, 1024, `<div style="padding:182px">${mark.replace('<svg', '<svg width="660" height="660"')}</div>`, '', { omitBackground: true });
for (const [n, bg] of [['splash', '#ffffff'], ['splash-dark', '#0b1726']]) await shot(`assets/${n}.png`, 2732, 2732, `<div style="background:${bg};height:100%;display:grid;place-items:center">${svg.replace('<svg', '<svg width="640" height="640"')}</div>`);
const rows = ['AAA..BBBBB..CC', 'BB..CCC.AAAA..', 'CC.AAAAA..BBB.', '..BBB.CCCC..AA', 'GG..GGGGG..GGG'], col = { A: '#d4eefc', B: '#4fb3e8', C: '#10223a', G: '#e4dcfa', '.': '#ffffff55' }, fg = { C: '#fff' };
const grid = z => `<div style="display:grid;gap:${z * .14}px">${rows.map(r => `<div style="display:flex;gap:${z * .14}px">${[...r].map(c => `<i style="width:${z}px;height:${z}px;border-radius:${z * .16}px;background:${col[c]};color:${fg[c] || '#10223a'};display:grid;place-items:center;font:600 ${z * .44}px Inter">${c == '.' ? '' : c}</i>`).join('')}</div>`).join('')}</div>`;
const card = (w, h, t, u, z) => `<div style="background:#4fb3e8;color:#10223a;width:${w}px;height:${h}px;padding:${h * .1}px ${w * .06}px;display:flex;flex-direction:column;justify-content:space-between"><div style="display:flex;gap:${h * .05}px;align-items:center">${svg.replace('<svg', `<svg width="${h * .2}" height="${h * .2}"`)}<div><div style="font:600 ${h * .135}px/1 Outfit">${t}</div><div style="font:400 ${h * .05}px/1.4 Inter;margin-top:${h * .022}px">${u}</div></div></div><div style="background:#fff3;padding:${z * .4}px;border-radius:${z * .3}px;align-self:flex-start">${grid(z)}</div></div>`;
await shot('static/og.png', 1200, 630, card(1200, 630, 'Shift Roster', 'Free 24/7 roster generator for A, B, C and General shifts', 56));
await shot('docs/store/feature-graphic.png', 1024, 500, card(1024, 500, 'Shift Roster', '24/7 rosters for A, B, C and General shifts', 42));
await b.close();
