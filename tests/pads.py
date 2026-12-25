# The + build buttons must be visible and tappable before AND during a fight. usage: python3 tests/pads.py
import functools, http.server, os, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT + '/pi-dist'))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in ((360, 600), (393, 780)):
        g = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2, locale='th-TH')
        errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
        g.route('https://sdk.minepi.com/*', lambda r: r.abort())
        g.goto(f'http://127.0.0.1:{srv.server_port}/'); g.wait_for_timeout(1500); g.evaluate('closeWelcome()'); g.wait_for_timeout(900)
        for _ in range(4):
            for q in ('#introSkip', '#tutSkip'):
                if g.is_visible(q): g.click(q, force=True); g.wait_for_timeout(500)
        g.evaluate('()=>{save.coins=200;T.wave=3;renderTdHud()}')
        g.click('#waveBtn', force=True)
        for _ in range(40):
            if g.evaluate('D.phase') == 'wave': break
            g.mouse.click(w / 2, h / 2); g.wait_for_timeout(500)
        assert g.evaluate('D.phase') == 'wave'
        g.wait_for_timeout(2500); g.screenshot(path=f'/tmp/wave{w}.png')
        n = g.evaluate('T.plats.length')
        x, y = g.evaluate('()=>{const i=[...Array(SLOTS).keys()].find(i=>!platAt(i)),q=platPos(i),s=dproj(q.x,q.y);return [s.x,s.y-dk*.45]}')
        g.mouse.click(x, y); g.wait_for_timeout(300); assert g.is_visible('#baseMenu')
        g.click('#baseMenu button', force=True); g.wait_for_timeout(300)
        assert g.evaluate('T.plats.length') == n + 1; assert not errs, errs
        g.close()
    b.close()
print('ok')
