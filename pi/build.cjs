// Pi build: copies web/ unchanged and adds the Pi SDK, sign-in and ads. Output: pi-dist/
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'pi-dist');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'web'), out, { recursive: true });
fs.rmSync(path.join(out, 'manifest.json'), { force: true });
for (const f of ['pi.js', 'early.js']) fs.copyFileSync(path.join(__dirname, f), path.join(out, f));
// Every text size follows --tz, which cancels the phone's large-text setting (see early.js).
const size = String.raw`(?:min|max|clamp)\([^()]*\)|[\d.]+px`;
for (const f of ['index.html', 'pi.js', ...fs.readdirSync(out).filter(n => n.endsWith('.js') && !/sounds|^early|^pi\.js/.test(n))]) {
  const file = path.join(out, f), src = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, src.replace(new RegExp(`(font-size:|[^\\w.-]font:(?:\\d+ )?)(${size})`, 'g'), '$1calc($2*var(--tz,1))'));
}
fs.cpSync(path.join(__dirname, 'pages'), out, { recursive: true });
const cfg = { ads: process.env.PI_ADS === 'on', sandbox: process.env.PI_SANDBOX === 'on' };
const file = path.join(out, 'index.html');
let html = fs.readFileSync(file, 'utf8');
const swap = (a, b) => { if (html.split(a).length !== 2) throw new Error('expected exactly one ' + a); html = html.replace(a, () => b); };
swap('</head>', '<script src="https://sdk.minepi.com/pi-sdk.js"></script>\n<script>window.MOLT_PI=' + JSON.stringify(cfg) + '</script>\n<script src="early.js"></script>\n</head>');
swap('</body>', '<script src="pi.js"></script>\n</body>');
fs.writeFileSync(file, html);
console.log('pi-dist ready', cfg);
