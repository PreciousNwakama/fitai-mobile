# Peefit profile links

Publish these files with `Content-Type: application/json` and without redirects:

- `https://peefit.com/.well-known/apple-app-site-association`
- `https://peefit.com/.well-known/assetlinks.json`
- Repeat on `www.peefit.com` when that host serves profile links.

Replace `APPLE_TEAM_ID` with the Apple Developer Team ID and replace the Android fingerprint placeholder with the SHA-256 certificate fingerprint used to sign the Peefit production application. The app package and bundle identifier are both `com.peefit.mobile`.

Every canonical URL uses `https://peefit.com/profile/{userId}`. The website route must display a privacy-safe Peefit profile/download fallback when the app is not installed and must never expose health or private-account data.
