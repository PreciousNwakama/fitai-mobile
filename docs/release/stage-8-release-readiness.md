# Stage 8 Release Readiness Audit

Date: 2026-09-14

## Completed checks

- Verified Expo permission coverage through `npm run release:check` mobile preflight:
  - camera
  - photo library
  - location
  - notifications
  - microphone/speech
  - HealthKit/step tracking metadata
  - calendar access
- Verified bottom navigation remains exactly: Today, Fuel, Move, HUB, Me.
- Verified preview and production build profiles use real auth and real onboarding flow.
- Aligned Expo SDK 57 patch dependencies with Expo Doctor expectations.
- Added the `expo-font` config plugin required by the installed SDK.
- Updated `app.config.js` so the dynamic config consumes Expo's passed base config while preserving the existing `app.json` values and environment overrides.

## Commands run

- `npm run release:check`
- `npx expo-doctor`
- `node node_modules/expo/bin/cli config --json --full`

## Results

- `npm run release:check`: passed, 58 checks passed, 0 failures.
- `npx expo-doctor`: passed, 21 checks passed, 0 issues detected.
- Expo config load: passed.

## Remaining production warnings

These do not block the current internal/beta readiness check, but should be resolved before public store submission:

- Several non-English translation files still contain English fallback values.
- `EXPO_PUBLIC_SENTRY_DSN` is not set, so crash reporting uses fallback behavior.
- `EXPO_PUBLIC_UNSPLASH_ACCESS_KEY` is not set, so related imagery uses fallback behavior.
- Store support metadata still uses placeholder Peefit domain values; support email, website, privacy policy URL, and terms URL should be confirmed live before submission.

## Manual device validation still recommended

Before a public store release, install the Android preview build on a real phone and retest the critical journeys end to end:

- first install
- sign up
- onboarding
- log meal by photo
- scan barcode
- add water
- start exercise
- favorite exercise
- ask AI coach
- open HUB
- use Gym Finder
- update profile/settings
