# Runs the Pi build in a browser with a stand-in Pi SDK. usage: python3 tests/pi.py
import functools, http.server, json, os, subprocess, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT + '/pi-dist'))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/'
SDK = '''window.Pi={init:async()=>{},authenticate:async()=>({accessToken:'t',user:{}}),nativeFeaturesList:async()=>['ad_network'],
Ads:{isAdReady:async()=>({ready:true}),requestAd:async()=>({result:'AD_LOADED'}),showAd:async()=>(window.__AD||{result:'AD_REWARDED',adId:'a1'})}}'''
def build(ads): subprocess.run(['node', 'pi/build.cjs'], cwd=ROOT, check=True, stdout=subprocess.DEVNULL, env={**os.environ, 'PI_ADS': ads})
with sync_playwright() as p:
    b = p.chromium.launch()
    def page(granted=True, ua='PiBrowser/1.0', login=200):
        c = b.new_context(viewport={'width': 390, 'height': 844}, user_agent='Mozilla/5.0 (Linux; Android 14) ' + ua, locale='th-TH')
        g = c.new_page(); g.errs = []; g.on('pageerror', lambda e: g.errs.append(str(e)))
        g.route('https://sdk.minepi.com/*', lambda r: r.fulfill(body=SDK, content_type='text/javascript'))
        g.route('**/api/login', lambda r: r.fulfill(status=login, json={'uid': 'u', 'username': 'duck'}))
        g.route('**/api/ad-verify', lambda r: r.fulfill(json={'granted': granted}))
        g.goto(URL); g.wait_for_timeout(2500); return g
    AD = '''()=>new Promise(r=>{const b=document.getElementById('adBtn');Ads.show(ok=>r(ok),b)})'''
    build('on')
    g = page(); assert g.inner_text('#piUser') == '@duck'; assert g.evaluate(AD) is True; assert not g.errs, g.errs
    g.screenshot(path='/tmp/pi1.png')
    assert g.evaluate('()=>{window.__AD={result:"AD_REWARDED"};}') is None; g.wait_for_timeout(200); assert g.evaluate(AD) is False
    g.evaluate('()=>{window.__AD={result:"AD_CLOSED"};}'); g.wait_for_timeout(200); assert g.evaluate(AD) is False
    g = page(granted=False); assert g.evaluate(AD) is False
    g = page(login=401); assert 'เข้าสู่ระบบด้วย Pi' in g.inner_text('#piUser'); assert not g.evaluate('MoltPi.ads')
    g = page(ua='Chrome/140'); assert 'Pi Browser' in g.inner_text('#piUser'); assert g.evaluate("getComputedStyle(adBtn).display") == 'none'
    build('off')
    g = page(); assert g.inner_text('#piUser') == '@duck'; assert g.evaluate("getComputedStyle(adBtn).display") == 'none'
    g.click('.wgo', force=True); g.wait_for_timeout(1500); assert not g.errs, g.errs; g.screenshot(path='/tmp/pi2.png')
    b.close()
print('ok')
