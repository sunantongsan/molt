// MOLT on Pi Network: Pi sign-in and Pi ads. Loaded only in the Pi build (see pi/build.cjs), never in the Android app.
// The game talks to ads through window.AndroidAds + window.__adDone; this file supplies the same two hooks using Pi.Ads.
"use strict";
(() => {
  const CFG = window.MOLT_PI || {};
  const S = { user: null, token: '', ads: false, ready: false, loading: false, login: 'idle' };
  window.MoltPi = S;
  const post = async (url, body) => {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
      return r.ok ? await r.json() : null;
    } catch (_) { return null; } finally { clearTimeout(t); }
  };
  const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

  // Ad buttons stay hidden until ads can really pay out a reward: nobody watches an ad for nothing.
  const style = document.createElement('style');
  style.textContent = 'html:not(.pi-ads) #adBtn,html:not(.pi-ads) #xAd{display:none!important}' +
    '#piUser{position:absolute;left:10px;bottom:8px;z-index:3;border:0;border-radius:10px;padding:6px 10px;background:rgba(0,0,0,.45);color:#fff;font:700 13px Mitr,system-ui,sans-serif}' +
    '#piTeam{position:absolute;left:0;right:0;bottom:40px;z-index:3;text-align:center;pointer-events:none;color:#fff;font:700 14px Mitr,system-ui,sans-serif;text-shadow:0 1px 3px #000}' +
    '#piLinks{position:absolute;right:10px;bottom:10px;z-index:3;font:600 12px Mitr,system-ui,sans-serif}#piLinks a{color:#fff;text-shadow:0 1px 2px #000;margin-left:10px}';
  document.head.appendChild(style);

  const welcome = document.getElementById('welcome');
  const badge = document.createElement('button'); badge.id = 'piUser'; badge.type = 'button';
  const links = document.createElement('div'); links.id = 'piLinks';
  const th = () => typeof gameLanguage === 'undefined' || gameLanguage === 'th';
  links.innerHTML = th() ? '<a href="privacy.html">ความเป็นส่วนตัว</a><a href="terms.html">ข้อตกลง</a>' : '<a href="privacy.html">Privacy</a><a href="terms.html">Terms</a>';
  const team = document.createElement('div'); team.id = 'piTeam'; team.textContent = 'by Duck Clans Team';
  if (welcome) welcome.append(badge, links, team);
  function paint() {
    badge.disabled = S.login !== 'failed';
    badge.textContent = S.login === 'ok' ? '@' + S.user.username
      : S.login === 'busy' ? (th() ? 'กำลังเข้าสู่ระบบ Pi…' : 'Signing in with Pi…')
      : S.login === 'failed' ? (th() ? 'เข้าสู่ระบบด้วย Pi' : 'Sign in with Pi')
      : (th() ? 'เปิดใน Pi Browser เพื่อเข้าสู่ระบบ' : 'Open in Pi Browser to sign in');
  }

  async function preload() {
    if (!S.ads || S.loading || S.ready) return;
    S.loading = true;
    try {
      let r = await Pi.Ads.isAdReady('rewarded');
      if (!r.ready && (await Pi.Ads.requestAd('rewarded')).result === 'AD_LOADED') r = await Pi.Ads.isAdReady('rewarded');
      S.ready = r.ready === true;
    } catch (_) { S.ready = false; }
    S.loading = false;
  }
  async function run() {
    let ok = false;
    try {
      const r = await Pi.Ads.showAd('rewarded');
      // Reward only when Pi's server confirms this ad was granted.
      if (r.result === 'AD_REWARDED' && r.adId) {
        const v = await post('api/ad-verify', { adId: r.adId, accessToken: S.token });
        ok = !!v && v.granted === true;
      }
    } catch (_) {}
    window.__adDone(ok);
    preload();
  }
  window.AndroidAds = {
    isReady() { if (!S.ready) preload(); return S.ready; },
    showRewarded() {
      if (!S.ads) return false;
      if (!S.ready) { preload(); return false; }
      S.ready = false; run(); return true;
    },
  };

  async function login() {
    S.login = 'busy'; paint();
    try {
      const a = await within(Pi.authenticate(['username'], () => {}), 60000);
      const v = await post('api/login', { accessToken: a.accessToken });   // the server asks Pi who this is
      if (!v || !v.uid) throw new Error('login');
      S.token = a.accessToken; S.user = { uid: v.uid, username: v.username }; S.login = 'ok';
      if (CFG.ads) {
        const f = await Pi.nativeFeaturesList();
        S.ads = f.includes('ad_network');
        document.documentElement.classList.toggle('pi-ads', S.ads);
        preload();
      }
    } catch (_) { S.login = 'failed'; }
    paint();
  }
  badge.onclick = e => { e.stopPropagation(); login(); };
  paint();
  // Pi.authenticate never answers outside Pi Browser, so guests on other browsers just play.
  if (window.Pi && (/PiBrowser/i.test(navigator.userAgent) || CFG.sandbox)) {
    Promise.resolve().then(() => Pi.init({ version: '2.0', sandbox: !!CFG.sandbox })).then(login, () => { S.login = 'failed'; paint(); });
  }
})();
