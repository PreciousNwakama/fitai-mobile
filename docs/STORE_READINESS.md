# Peefit Store Readiness Notes

Peefit is ready for internal mobile testing once Supabase migrations, environment keys, and EAS account credentials are confirmed. It is not yet public-store-ready because public release still needs real device QA, live store URLs, final support details, and policy review.

## Current Status

- React Native app with Expo Dev Client.
- Supabase auth and profile persistence are wired.
- Food, workout, chat, nutrition, body report, reminders, health preview, gym finder, community, and calendar sync foundations exist.
- Food photo logging, in-app Gym Finder maps, creator/community flows, direct messaging, verification, referral rewards, and pitch/store assets are now present.
- Paid services are avoided where possible, with graceful fallbacks when optional API keys are not configured.

## Before App Store / Play Store Submission

- Confirm generated app icon, adaptive icon, splash assets, and screenshots match final brand.
- Confirm final bundle identifiers and app display name.
- Replace placeholder production privacy policy, terms, support, and website URLs with live URLs.
- Review all health, nutrition, AI, and community safety disclaimers.
- Test iOS and Android builds through EAS.
- Configure push notification credentials if remote notifications are added.
- Confirm HealthKit and Health Connect policy requirements before enabling native sync.
- Confirm moderation/reporting before enabling public community content.
- Confirm creator verification storage/review workflow is restricted to the submitting user and admins.

## EAS Build Profiles

- `development`: internal Expo Dev Client build.
- `preview`: internal installable build.
- `production`: store build with version auto-increment.

## Pre-Mobile Testing Command

Run this before creating a dev build:

```bash
npm.cmd run preflight:mobile
```

Warnings are acceptable for optional services during internal testing. Failures should be fixed before a phone build.

## Free-First / Fallback Features To Replace Later

- AI coach currently has a free/local fallback when paid AI is unavailable.
- Food photo recognition falls back to a reviewable estimate when LogMeal is not configured.
- Gym Finder falls back to local preview data if Geoapify Places/Routes secrets are not configured.
- Health sync uses preview/manual data until native platform permissions are tested.
- Some social/creator/live/referral flows use demo data until backend moderation and marketplace rules are finalized.

## Current Production Blockers

- Supabase CLI is not available in this workspace, so migrations/functions must be deployed from an authenticated local shell or CI runner.
- `EXPO_PUBLIC_SENTRY_DSN` and `EXPO_PUBLIC_UNSPLASH_ACCESS_KEY` are not configured in the local `.env`; LogMeal, OpenAI, and Geoapify must be configured as Supabase secrets before production testing.
- Peefit support, privacy, terms, account-deletion, contact, blog, and download pages are live on `peefit.com` and are recorded in the store metadata.
- Camera, health, notification, voice, and map behavior still need real-device QA on iOS and Android.
