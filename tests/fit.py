# The page must end above the phone's bottom buttons in Pi Browser. usage: python3 tests/fit.py
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT + '/pi-dist'))
threading.Thread(target=srv.serve_forever, daemon=True).start()
UA = 'Mozilla/5.0 (Linux; Android 15) PiBrowser/1.0'
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, h, ua, tz, gap in (('user', 692, UA, None, 48), ('big', 692, UA, '1.3', 48), ('above', 640, UA, None, 0), ('plain', 692, 'Mozilla/5.0 (Linux; Android 15) Chrome/140', None, 0)):
        c = b.new_context(viewport={'width': 360, 'height': h}, screen={'width': 360, 'height': 780}, device_scale_factor=2, user_agent=ua, locale='th-TH')
        g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
        g.route('https://sdk.minepi.com/*', lambda r: r.abort())
        g.add_init_script("if(!sessionStorage.s){sessionStorage.s=1;localStorage.setItem('molt_trace','{\"day\":5}')}")
        g.goto(f'http://127.0.0.1:{srv.server_port}/')
        if tz: g.evaluate(f"document.documentElement.style.setProperty('--tz','{tz}')")
        g.wait_for_timeout(1800)
        assert 'ครั้งก่อนเกมปิด' not in g.inner_text('body'); assert not g.evaluate('!!window.__safeDraw')
        g.screenshot(path=f'/tmp/f_{name}_0.png')
        g.evaluate('closeWelcome()'); g.wait_for_timeout(900)
        for _ in range(4):
            for q in ('#introSkip', '#tutSkip'):
                if g.is_visible(q): g.click(q, force=True); g.wait_for_timeout(500)
        g.evaluate('()=>{save.coins=200;T.wave=5;T.lastStars=3;renderTdHud()}'); g.wait_for_timeout(900)
        g.screenshot(path=f'/tmp/f_{name}_1.png')
        for q in ('#houseBtn', '#helpBtn', '#c'):
            r = g.evaluate("q=>{const r=document.querySelector(q).getBoundingClientRect();return r.bottom}", q)
            assert r <= h - gap + .5, (name, q, r)
        assert g.evaluate('H') == h - gap, g.evaluate('H')
        # tapping still lands where the button is drawn
        x, y = g.evaluate('()=>{const i=[...Array(SLOTS).keys()].find(i=>!platAt(i)),q=platPos(i),s=dproj(q.x,q.y);return [s.x,s.y-dk*.45]}')
        g.mouse.click(x, y); g.wait_for_timeout(300); assert g.is_visible('#baseMenu'), name
        assert not errs, errs; c.close()
    b.close()
print('ok')
