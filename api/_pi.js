// Shared helpers for the Pi Platform API. PI_API_KEY lives only in the hosting settings, never in the repo.
const BASE = 'https://api.minepi.com/v2';
async function call(path, authorization) {
  const r = await fetch(BASE + path, { headers: { Authorization: authorization }, signal: AbortSignal.timeout(8000) });
  if (r.status === 401 || r.status === 403 || r.status === 404) return null;
  if (!r.ok) throw new Error('Pi API ' + r.status);
  return r.json();
}
const text = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;
exports.text = text;
exports.me = token => text(token, 4096) && !/[\r\n]/.test(token) ? call('/me', 'Bearer ' + token) : Promise.resolve(null);
exports.ad = id => call('/ads_network/status/' + encodeURIComponent(id), 'Key ' + process.env.PI_API_KEY);
exports.post = fn => async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  try { return await fn(req.body && typeof req.body === 'object' ? req.body : {}, res); }
  catch (e) { console.error(e.message); return res.status(502).json({ error: 'pi_unavailable' }); }
};
