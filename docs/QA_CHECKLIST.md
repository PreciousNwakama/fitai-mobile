# Peefit QA Checklist

Run this checklist before any preview build or release candidate.

## Required Checks

- `npm.cmd run preflight:mobile`
- `npm.cmd run typecheck`
- `npx.cmd expo install --check`
- `npx.cmd expo-doctor`
- Web export smoke test: `npx.cmd expo export --platform web --clear`
- Confirm no secrets are committed: `.env` stays local only.

## Core Flows

- Sign up, verify email, sign in, and sign out.
- Complete onboarding and confirm profile data appears in Profile & More.
- Skip onboarding and confirm editing onboarding from Profile still works.
- Add food manually in Fuel.
- Scan or enter barcode from Food Scanner and save to Fuel.
- Add workout in Move.
- Review Today, Progress, Nutrition Analysis, Body Report, and Activity Calendar.
- Use Settings to change language, units, reminders, health sync preview, and reset preferences.
- Create, like, save, and comment on a Community post.
- Open Community chat, switch Private/Groups/Archived, open a thread, and send a message.
- Open Creator Profile, toggle creator notifications, follow/subscribe, and open creator actions.
- Open Live Workout and test back, like, share, volume, chat input, camera toggle, and chat toggle.
- Search/filter Gym Finder, select a marker/listing, collapse/expand drawer, and preview directions in-app.
- Open Verification and confirm document selection/submission enters Pending Review.
- Open Referral and confirm copy/share/QR/social buttons respond.

## Device-Only Checks

- Camera permission and barcode scanning.
- Local notifications/reminders.
- Device calendar sync.
- Expo Dev Client startup on iOS and Android.
- HealthKit step permission on iOS.
- Health Connect step permission on Android.
- Native map tiles and route camera fitting.
- Food photo capture and macro recognition.
- Voice input and read-aloud settings.

## Release Blockers

- Exposed API keys or service role keys.
- Broken auth/session handling.
- Crashes on empty data states.
- Unclear medical disclaimer.
- Missing privacy policy/support URL for store submission.
- Force-applied dependency audit fixes without a full native retest.
