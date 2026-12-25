// Runs before the game. Makes MOLT fit Pi Browser: bottom system buttons, large phone text, and web page closes.
"use strict";
(() => {
  const root = document.documentElement, inPi = /PiBrowser/i.test(navigator.userAgent), android = /Android/i.test(navigator.userAgent);
  // Closing a web page mid-battle is not a crash: no crash report on the next visit and no slow "safe drawing" mode because of it.
  try {
    localStorage.removeItem('molt_trace'); localStorage.removeItem('molt_err');
    if (!localStorage.getItem('molt_pi_v1')) { localStorage.setItem('molt_sw', '0'); localStorage.setItem('molt_pi_v1', '1'); }
  } catch (_) {}
  // On Android, Pi Browser draws the page underneath the phone's bottom buttons. When the page reaches the screen's
  // bottom edge, end the game above them. A page that already stops above the buttons is left alone.
  const own = Object.getOwnPropertyDescriptor(window, 'innerHeight'), real = () => own.get.call(window);
  const inset = () => inPi && android && screen.height > screen.width && screen.height - real() < 115 ? 48 : 0;
  Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => real() - inset() });
  const fit = () => root.style.setProperty('--pi-bottom', inset() + 'px');
  fit(); window.addEventListener('resize', fit);
  // A phone set to large text enlarges every label and breaks the layout: measure it and cancel it out.
  const measure = () => {
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;visibility:hidden;font:100px/1 sans-serif;padding:0;border:0'; d.textContent = 'X';
    document.body.append(d); const z = d.offsetHeight / 100; d.remove();
    if (z > 1.02 && z < 4) root.style.setProperty('--tz', (1 / z).toFixed(4));
  };
  document.addEventListener('DOMContentLoaded', measure);
  new MutationObserver((_, o) => { if (document.body) { o.disconnect(); measure(); } }).observe(root, { childList: true });
  const css = document.createElement('style');
  css.textContent = 'html{background:#2a1c10!important}body{position:relative;height:calc(100% - var(--pi-bottom,0px))!important;transform:translateZ(0);font-size:calc(16px*var(--tz,1))}' +
    'body>canvas#c{height:100%!important}';
  document.head.appendChild(css);
})();
