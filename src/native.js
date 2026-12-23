/* Bridge between the roster tool and Android: sharing files, back button, settings from the website, banner advert. */
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Share } from '@capacitor/share';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { SplashScreen } from '@capacitor/splash-screen';
import { AdMob, BannerAdPluginEvents, BannerAdPosition, BannerAdSize } from '@capacitor-community/admob';

const isNative = Capacitor.isNativePlatform(), CK = 'shiftRoster.cfg';
const bundled = JSON.parse(document.getElementById('cfg').textContent), base = bundled.baseUrl;
// Google's own test banner. Debug builds always use it, so nobody taps real adverts while testing.
const TEST_BANNER = 'ca-app-pub-3940256099942544/6300978111';
const testing = (window.Capacitor || {}).DEBUG !== false;
const setH = h => document.documentElement.style.setProperty('--ad-h', (h || 0) + 'px');

let adsOn = false, privacyBtn = null;
async function ads(cfg) {
  const a = (cfg.app && cfg.app.ads) || {}, id = testing ? TEST_BANNER : a.bannerId;
  // A Play version that still has Google's sample AdMob app ID never asks for adverts.
  if (!a.on || !id || !(testing || bundled.adsApp)) { if (adsOn) { adsOn = false; setH(0); AdMob.removeBanner().catch(() => {}); } return; }
  if (adsOn) return;
  adsOn = true;
  try {
    let info = await AdMob.requestConsentInfo();
    if (info.isConsentFormAvailable && info.status === 'REQUIRED') info = await AdMob.showConsentForm();
    if (privacyBtn) privacyBtn.hidden = info.privacyOptionsRequirementStatus !== 'REQUIRED';
    if (info.canRequestAds === false) { adsOn = false; return; }
    await AdMob.initialize({ initializeForTesting: testing });
    AdMob.addListener(BannerAdPluginEvents.SizeChanged, s => setH(s && s.height));
    AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => setH(0));
    await AdMob.showBanner({ adId: id, adSize: BannerAdSize.ADAPTIVE_BANNER, position: BannerAdPosition.BOTTOM_CENTER, margin: 0, isTesting: testing });
  } catch (e) { adsOn = false; setH(0); console.warn('ads', e); }
}

/* Pages open inside the app: /slug/ shows the copy built into it, / the roster. Only links to other sites open the browser. */
const HOWTO = 'how-to-use-shift-roster', trail = []; let ui = null, page = null, wanted = null;
function show(slug) {
  if (!slug || slug === HOWTO) { page = null; ui.showTab(slug ? 'help' : 'roster'); return; }
  document.querySelectorAll('[data-page]').forEach(x => { x.hidden = x.dataset.page !== slug; });
  page = slug; ui.showTab('page'); document.getElementById('p-page').scrollIntoView();
}
function open(slug) {
  if (ui.tab !== 'page' && ui.tab !== 'help') trail.length = 0;
  trail.push({ tab: ui.tab, page, y: scrollY }); show(slug);
}
function back() {
  const t = trail.pop(); if (!t) { ui.showTab('data'); return; }
  if (t.tab === 'page') show(t.page); else { page = null; ui.showTab(t.tab); }
  scrollTo(0, t.y);
}
document.addEventListener('click', e => {
  if (e.target.closest('.t')) { trail.length = 0; return; } // a tab starts afresh
  const a = e.target.closest('a[href^="/"]'); if (!a) return;
  e.preventDefault(); const slug = a.getAttribute('href').replace(/^\/|\/?(#.*)?$/g, '');
  if (slug && slug !== HOWTO && !document.querySelector(`[data-page="${CSS.escape(slug)}"]`)) return;
  if (ui) open(slug); else wanted = slug; // the first roster is still being made
});
document.getElementById('pgback').addEventListener('click', back);

function links(box) {
  const a = (t, u) => { const x = document.createElement('a'); x.textContent = t; x.href = u; box.append(x); };
  a('How to use Shift Roster', `/${HOWTO}/`); a('Privacy policy', '/privacy/'); a('Terms of use', '/terms/'); a('Guides to planning rosters', '/guides/'); a('Contact', '/contact/');
  privacyBtn = document.createElement('button'); privacyBtn.textContent = 'Ad privacy choices'; privacyBtn.hidden = true;
  privacyBtn.onclick = () => AdMob.showPrivacyOptionsForm().catch(() => {}); box.append(privacyBtn); box.hidden = false;
}

window.Native = {
  isNative,
  async shareFile(name, text) {
    const f = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try { await Share.share({ title: name, files: [f.uri], dialogTitle: 'Save or send ' + name }); } catch (e) { if (!/cancel/i.test(String(e && e.message))) throw e; }
  },
  /* Called once when the roster is on the screen. */
  async boot(app) {
    ui = app; links(app.links); if (wanted !== null) open(wanted);
    App.addListener('backButton', () => { if (app.tab === 'page' || (app.tab === 'help' && trail.length)) back(); else if (app.tab !== 'roster') app.showTab('roster'); else App.minimizeApp(); });
    SplashScreen.hide().catch(() => {});
    let cfg = bundled;
    try { const c = JSON.parse(localStorage.getItem(CK) || 'null'); if (c && c.shifts) { cfg = c; app.config(c); } } catch (e) {}
    /* newest settings from the admin page; without internet the last ones are used */
    try { const r = await fetch(base + '/app-config.json', { cache: 'no-store' }); if (r.ok) { const c = await r.json(); if (c && c.shifts) { const s = JSON.stringify(c); if (s !== localStorage.getItem(CK)) { localStorage.setItem(CK, s); app.config(c); } cfg = c; } } } catch (e) {}
    ads(cfg);
  }
};
