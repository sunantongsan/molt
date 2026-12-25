const { me, post } = require('./_pi');
module.exports = post(async (b, res) => {
  const u = await me(b.accessToken);
  if (!u || !u.uid) return res.status(401).json({ error: 'unauthorized' });
  res.status(200).json({ uid: u.uid, username: u.username || '' });
});
