# Peefit Release Readiness

## Build Profiles

- Development: Expo Dev Client internal build for local device testing.
- Preview: Internal distribution build for QA and stakeholder testing.
- Production: Store-ready build with auto-incremented native build numbers.

Commands:

```bash
npx.cmd eas build --profile development --platform ios
npx.cmd eas build --profile development --platform android
npx.cmd eas build --profile preview --platform all
npx.cmd eas build --profile production --platform all
```

## Store Metadata

Store listing metadata lives in:

```text
docs/release/store-metadata.json
```

The live Peefit store-support details are:

- `Support@peefit.com`
- `https://peefit.com/support`
- `https://peefit.com/privacy-policy`
- `https://peefit.com/terms`
- `https://peefit.com/delete-account`
- `https://peefit.com/contact`
- `https://peefit.com/blog`
- `https://peefit.com/download`

## Legal Pages

Local legal templates:

- `docs/privacy-policy.html`
- `docs/terms-of-service.html`

These must be hosted publicly before App Store or Google Play submission.

## Screenshot Prompts

Screenshot generation prompts live in:

```text
docs/release/screenshot-prompts.md
```

## Required Manual Store Steps

- Apple Developer Program membership is required for TestFlight/App Store builds.
- Google Play Console account is required for internal testing and production release.
- Sentry DSN should be set in `.env` and EAS secrets before production crash reporting.
- Supabase migrations and Edge Functions must be deployed before production testing.
- OAuth providers for Google and Apple sign-in must be configured before release if those buttons remain visible.

## Current Verification Commands

Run these before each mobile build:

```bash
npm.cmd run check
npm.cmd run preflight:mobile
npm.cmd audit --audit-level=moderate
npx.cmd expo export --platform web --clear
```

The current expected result is:

- TypeScript passes.
- Translation key/encoding audit passes, with warnings only for new feature strings still matching English.
- Expo dependency check passes.
- npm audit reports `0 vulnerabilities`.
- Web export completes without a blank-screen bundling failure.

## Supabase Deployment

The linked project ref is `nmqodwrvmkplexkpxqrx`. Apply migrations and deploy functions from an authenticated Supabase CLI session:

```bash
supabase link --project-ref nmqodwrvmkplexkpxqrx
supabase db push
supabase functions deploy ai-coach
supabase functions deploy gym-finder-search
supabase functions deploy gym-finder-route
```

Required server-side secrets:

```bash
supabase secrets set OPENAI_API_KEY=...
supabase secrets set GOOGLE_MAPS_API_KEY=...
supabase secrets set SERVICE_ROLE_KEY=...
```
