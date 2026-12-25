// Pi build: copies web/ unchanged and adds the Pi SDK, sign-in and ads. Output: pi-dist/
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'pi-dist');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'web'), out, { recursive: true });
fs.rmSync(path.join(out, 'manifest.json'), { force: true });
fs.copyFileSync(path.join(__dirname, 'pi.js'), path.join(out, 'pi.js'));
fs.cpSync(path.join(__dirname, 'pages'), out, { recursive: true });
const cfg = { ads: process.env.PI_ADS === 'on', sandbox: process.env.PI_SANDBOX === 'on' };
const file = path.join(out, 'index.html');
let html = fs.readFileSync(file, 'utf8');
const swap = (a, b) => { if (html.split(a).length !== 2) throw new Error('expected exactly one ' + a); html = html.replace(a, () => b); };
swap('</head>', '<script src="https://sdk.minepi.com/pi-sdk.js"></script>\n<script>window.MOLT_PI=' + JSON.stringify(cfg) + '</script>\n</head>');
swap('</body>', '<script src="pi.js"></script>\n</body>');
fs.writeFileSync(file, html);
if (process.env.PI_VALIDATION_KEY) fs.writeFileSync(path.join(out, 'validation-key.txt'), process.env.PI_VALIDATION_KEY.trim());
console.log('pi-dist ready', cfg, process.env.PI_VALIDATION_KEY ? 'with validation key' : 'no validation key');
