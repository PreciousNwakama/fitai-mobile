# FitAI QA Checklist

Run this checklist before any preview build or release candidate.

## Required Checks

- `npm.cmd run typecheck`
- `npx.cmd expo install --check`
- `npx.cmd expo-doctor`
- Browser smoke test: `npx.cmd expo start --web --port 8082`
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
- Search/filter Gym Finder and open directions.

## Device-Only Checks

- Camera permission and barcode scanning.
- Local notifications/reminders.
- Device calendar sync.
- Expo Dev Client startup on iOS and Android.

## Release Blockers

- Exposed API keys or service role keys.
- Broken auth/session handling.
- Crashes on empty data states.
- Unclear medical disclaimer.
- Missing privacy policy/support URL for store submission.
