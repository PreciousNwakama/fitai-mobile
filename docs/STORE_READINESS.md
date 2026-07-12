# FitAI Store Readiness Notes

FitAI is not store-ready yet, but the app now has the foundation needed for internal builds and final launch preparation.

## Current Status

- React Native app with Expo Dev Client.
- Supabase auth and profile persistence are wired.
- Food, workout, chat, nutrition, body report, reminders, health preview, gym finder, community, and calendar sync foundations exist.
- Paid services are avoided for now where possible.

## Before App Store / Play Store Submission

- Create real app icon, adaptive icon, splash assets, and screenshots.
- Decide final bundle identifiers and app display name.
- Add production privacy policy URL and support URL.
- Review all health, nutrition, AI, and community safety disclaimers.
- Test iOS and Android builds through EAS.
- Configure push notification credentials if remote notifications are added.
- Confirm HealthKit and Health Connect policy requirements before enabling native sync.
- Confirm moderation/reporting before enabling public community content.

## EAS Build Profiles

- `development`: internal Expo Dev Client build.
- `preview`: internal installable build.
- `production`: store build with version auto-increment.

## Free-First Features To Replace Later

- AI coach currently has a free/local fallback when paid AI is unavailable.
- Gym Finder uses preview data and external maps handoff instead of Places API.
- Health sync uses preview data until native platform permissions are tested.
- Community feed is local-only until realtime/database/storage/moderation are ready.
