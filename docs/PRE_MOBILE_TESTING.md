# Peefit Pre-Mobile Testing Checklist

Use this checklist before testing Peefit on iOS or Android development builds.

## 1. Local Preflight

Run:

```bash
npm.cmd run preflight:mobile
npm.cmd run check
npx.cmd expo export --platform web --clear
```

Fix any preflight failures. Warnings are acceptable for optional services if you are intentionally testing fallback behavior.

## 2. Supabase Setup

Apply all migrations before testing features that save data:

```bash
supabase db push
```

Confirm these storage buckets exist:

- `avatars`
- `food_photos`
- `verification_documents`
- `message_media`

Confirm these feature areas have database support:

- profiles and onboarding
- food logs and water logs
- body report history
- chat history and direct messages
- community posts/comments/likes/saves
- creator notification preferences
- verification requests
- message thread memberships, media messages, followers, and friend requests
- calendar events
- exercise dataset and favorites

## 3. Environment Keys

Required:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

Recommended for full feature testing:

- `EXPO_PUBLIC_SENTRY_DSN`
- `EXPO_PUBLIC_SPOONACULAR_API_KEY`
- `EXPO_PUBLIC_USDA_API_KEY`
- `EXPO_PUBLIC_UNSPLASH_ACCESS_KEY`
- `EXPO_PUBLIC_APP_ENV`

Keep server-only keys in Supabase secrets, not in `.env`:

- `OPENAI_API_KEY`
- `OPENAI_MODEL`
- `SERVICE_ROLE_KEY`
- `GOOGLE_MAPS_API_KEY`

## 4. Development Builds

Create fresh development builds after native dependency or permission changes:

```bash
npx.cmd eas build --profile development --platform ios
npx.cmd eas build --profile development --platform android
```

Use physical devices for camera, microphone, health data, notifications, maps, and calendar testing.

## 5. Phone Smoke Test Order

1. Sign up, sign in, wrong-password error, sign out.
2. Onboarding: personal info, goal, activity level.
3. Today: steps, manual steps, settings, notifications, action buttons.
4. Fuel: manual food, barcode, photo capture, macro estimate, edit/delete, water.
5. Move: filters, exercise GIFs, detail screen, timer, next workout.
6. Body Report: generate report, history filter dates, PDF export/share.
7. AI Coach: message, history, clear chat, voice settings.
8. Calendar: add drawer, AM/PM time picker, edit/delete, reminders.
9. Gym Finder: map, drawer collapse/expand, search, filters, in-app directions.
10. Community: feed, post creation, private/group/archive chat, creators, live, marketplace.
11. Creator Profile: follow, subscribe, notification switch, feed tabs.
12. Live Workout: back, like animation, share, volume, chat input, toggles.
13. Referral: copy/share invite, QR view, social buttons.
14. Verification: upload document, answer questions, submit pending request.
15. Profile/Settings: avatar, dark mode switch, language, units, account deletion.

## 6. Known Non-Blocking Items Before Internal Testing

- Some creator, live workout, marketplace, and referral data is still demo-seeded for product validation.
- Public community launch still needs moderation/reporting/blocking policy hardening.
- Full production store release still needs live public support, privacy, and terms URLs.
- `npm audit` is currently clean after package overrides. Keep running `npm.cmd audit --audit-level=moderate` after dependency changes.
- Supabase CLI must be available and authenticated before remote migrations/functions can be deployed.
