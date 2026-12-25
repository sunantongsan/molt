// Pi checks /validation-key.txt on each domain. These keys are public by design; one per Pi app.
const KEYS = {
  'molt-duck-test.vercel.app': 'a8a3ec6e074b02eea2d5c9097d56e4fc46cbd6d625a6d14c8600783e8f4818b152271814f83e2d9e1b79b832edd56b608c28915233e21daf0db69d373644aeaf', // Testnet
  'molt-duck.vercel.app': '754e72d9f136e432c115bca7477ed1bccc853f6804f0f7b216806a40675def66cf67be9afa0fd0fb8083bc3e11df7658d01b1a743b9b569993db0e4fdac6fb43', // Mainnet
};
module.exports = (req, res) => {
  const key = Object.hasOwn(KEYS, req.headers.host) ? KEYS[req.headers.host] : '';
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(key ? 200 : 404).send(key);
};
