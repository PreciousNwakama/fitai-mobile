# Peefit QA Baseline

Last updated: 2026-07-14

## Current Test Surface

- Browser testing is the active day-to-day test path.
- iOS device testing is blocked until the Apple account is enrolled in the paid Apple Developer Program.
- Expo Go is not reliable for this project because the app uses SDK/native capabilities that require a development build.

## Verified This Pass

- TypeScript compile passes.
- Expo dependency check passes.
- Expo Doctor passes.
- Web export bundles successfully.
- Bottom navigation has exactly four tabs: Today, Fuel, Move, Progress.
- Profile and More tools are reachable from the top-right action on the main screens.
- No stale navigation calls to the removed Profile bottom tab were found.
- No empty no-op button handlers were found in the active screen scan.

## Browser-Testable Flows

- Welcome, sign in, sign up, email verification messaging, and password reset request.
- Optional onboarding and profile editing.
- Today dashboard with manual step fallback.
- Fuel search, manual food logging, water logging, saved meals, and barcode lookup by manual entry.
- Move workout library, workout detail, active workout flow, and exercise detail.
- Progress analytics and report export fallback.
- Profile and More tools.
- AI coach rule-based chat and chat history.
- Body report generation and report history.
- Calendar screen with local app events.
- Gym Finder external map links.
- Community feed post, like, comment, and local fallback behavior.
- Settings and language preferences.

## Native-Only Validation Later

- HealthKit step sync on iOS.
- Health Connect step sync on Android.
- Camera barcode scanning on a real device.
- Native calendar event creation/removal.
- Push/local notifications and reminder scheduling.
- Haptics and sound behavior on device.
- Apple/Google social login redirects.

## Known Release Gates

- Paid Apple Developer enrollment is required for iOS development builds and App Store distribution.
- Native privacy prompts and permissions must be tested on physical devices.
- Store-facing Privacy Policy, Terms of Service, and Help Center screens/links need final production content.
- Community moderation/reporting should be added before public launch.
