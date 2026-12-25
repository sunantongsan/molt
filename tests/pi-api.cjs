const assert = require('assert'); process.env.PI_API_KEY = 'k';
const res = () => ({ h: {}, setHeader() {}, status(c) { this.c = c; return this; }, json(j) { this.j = j; return this; } });
const go = async (f, body, method = 'POST') => { const r = res(); await require('../api/' + f)({ method, body }, r); return [r.c, r.j]; };
let ack = 'granted', me = 200, seen = [];
global.fetch = async (u, o) => { seen.push([u, o.headers.Authorization]); return u.endsWith('/me') ? { ok: me === 200, status: me, json: async () => ({ uid: 'u', username: 'duck' }) } : { ok: true, status: 200, json: async () => ({ mediator_ack_status: ack }) }; };
(async () => {
  assert.deepEqual(await go('login', { accessToken: 't' }), [200, { uid: 'u', username: 'duck' }]);
  assert.deepEqual(await go('ad-verify', { accessToken: 't', adId: 'a/1' }), [200, { granted: true }]);
  assert.deepEqual(seen.at(-1), ['https://api.minepi.com/v2/ads_network/status/a%2F1', 'Key k']);
  for (ack of ['revoked', 'failed', null]) assert.equal((await go('ad-verify', { accessToken: 't', adId: 'a' }))[1].granted, false);
  assert.equal((await go('ad-verify', { accessToken: 't' }))[0], 400);
  assert.equal((await go('login', {}, 'GET'))[0], 405); assert.equal((await go('login', {}))[0], 401);
  me = 401; assert.equal((await go('ad-verify', { accessToken: 'x', adId: 'a' }))[0], 401);
  me = 500; assert.equal((await go('login', { accessToken: 'x' }))[0], 502);
  delete process.env.PI_API_KEY; assert.equal((await go('ad-verify', { accessToken: 't', adId: 'a' }))[0], 503);
  for (const [host, c] of [['molt-duck-test.vercel.app', 200], ['molt-duck.vercel.app', 200], ['x.vercel.app', 404], ['constructor', 404]]) { const r = res(); r.send = () => r; require('../api/validation-key')({ headers: { host } }, r); assert.equal(r.c, c); }
  console.log('ok');
})();
