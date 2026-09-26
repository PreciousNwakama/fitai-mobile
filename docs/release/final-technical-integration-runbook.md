# Final Technical Integration Runbook

Date: 2026-09-14

## Current implementation choices

- Gym Finder uses the dedicated native `GymFinderScreen` with `react-native-maps` when native map support is available.
- Gym Finder live place search and in-app route previews use Supabase Edge Functions backed by Geoapify.
- External directions open Apple Maps on iOS and Google Maps directions URLs on Android/web.
- Barcode scanning uses Expo Camera and Open Food Facts for global packaged-food lookup.
- Food photo recognition uses GPT-6 Luna image input through the `food-photo-recognition` Supabase Edge Function and the same `OPENAI_API_KEY` used by Peefit Coach.
- AI Coach uses the `ai-coach` Supabase Edge Function and requires `OPENAI_API_KEY` for real AI responses.

## Required private setup before public publishing

Run these from an authenticated local terminal or CI runner with Supabase CLI installed:

```bash
supabase secrets set OPENAI_API_KEY=...
supabase secrets set OPENAI_MODEL=gpt-6-luna
supabase secrets set GEOAPIFY_API_KEY=...
supabase secrets set SERVICE_ROLE_KEY=...

supabase functions deploy ai-coach
supabase functions deploy food-photo-recognition
supabase functions deploy gym-finder-search
supabase functions deploy gym-finder-route
supabase functions deploy send-push-notifications
supabase functions deploy delete-account
```

Configure mobile build environment values before beta/public builds:

```bash
EXPO_PUBLIC_SENTRY_DSN=...
EXPO_PUBLIC_UNSPLASH_ACCESS_KEY=...
```

## Verification commands

Use the normal release check during development:

```bash
npm.cmd run release:check
npx.cmd expo-doctor
npm.cmd run integration:smoke
```

Use the strict gate before publishing:

```bash
npm.cmd run prepublish:technical
```

The strict gate expects:

- AI Coach returns `mode: "ai"`.
- Food photo recognition returns `source: "openai"` and a reviewable nutrition estimate.
- Gym Finder search returns `mode: "geoapify"`.
- Gym Finder route returns `mode: "geoapify"`.
- Sentry and Unsplash build env values are present.
- Open Food Facts sample barcode lookup works.

## Non-destructive smoke-test boundaries

The smoke test does not invoke `delete-account` or `send-push-notifications`, because those can delete real data or mutate notification delivery state. Those must be tested manually with a throwaway account during physical-device QA.

## Real-device QA order

After strict checks pass, create a fresh Android preview build and test on a physical device:

1. First install, sign up, sign in, onboarding.
2. Today recommendations and workout cards.
3. Fuel photo meal recognition, review/edit, save, and Today/Fuel refresh.
4. Barcode scanner with a real packaged food and manual barcode fallback.
5. Manual meal edit/delete and water logging.
6. Move filters, favorites, selected exercise, start/complete exercise.
7. AI Coach chat and voice permissions.
8. Gym Finder location permission, live nearby search, in-app route, and external directions.
9. HUB feed, post, comment, like, messages.
10. Me/Profile, Settings, Progress, notifications, and delete account with a throwaway account.
