const { me, ad, post, text } = require('./_pi');
module.exports = post(async (b, res) => {
  if (!process.env.PI_API_KEY) return res.status(503).json({ error: 'not_configured' });
  if (!text(b.adId, 200)) return res.status(400).json({ error: 'adId' });
  const u = await me(b.accessToken);
  if (!u || !u.uid) return res.status(401).json({ error: 'unauthorized' });
  const a = await ad(b.adId);
  res.status(200).json({ granted: !!a && a.mediator_ack_status === 'granted' });
});
