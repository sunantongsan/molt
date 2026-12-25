# MOLT for Pi Network
Separate from the Android app: nothing here changes `web/`, `app/` or the store release. Branch `pi-network` is what Vercel project `molt-duck` publishes.

`node pi/build.cjs` copies `web/` to `pi-dist/` and adds the Pi SDK and `pi/pi.js`.

Vercel environment variables:
- `PI_API_KEY`: server key from the Pi Developer Portal (never in the repo)
- `PI_VALIDATION_KEY`: domain key from the portal, published as `/validation-key.txt`
- `PI_ADS=on`: show ad buttons; only after Pi approves the app for the ad network
- `PI_SANDBOX=on`: only for testing in the portal's sandbox

Tests: `node tests/pi-api.cjs` and `python3 tests/pi.py`.
