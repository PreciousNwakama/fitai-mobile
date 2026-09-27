# Peefit association files

This Cloudflare Worker serves Android Digital Asset Links for the Peefit app.

Deploy from this directory after the `peefit.com` zone is active in Cloudflare:

```powershell
npx.cmd wrangler login
npx.cmd wrangler deploy
```

The configured routes serve:

- `https://peefit.com/.well-known/assetlinks.json`
- `https://www.peefit.com/.well-known/assetlinks.json`
- `https://peefit.com/profile/{userId}`
- `https://www.peefit.com/profile/{userId}`

Profile URLs provide a privacy-safe app/download landing page when Peefit is not installed. The Worker does not handle any other website path.
