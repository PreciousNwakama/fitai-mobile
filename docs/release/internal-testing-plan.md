# Peefit Internal Testing Plan

## TestFlight

Group name: Peefit Internal QA.

Recommended testers:
- Founder/product owner
- iOS smoke tester
- Nutrition flow tester
- Workout flow tester
- Accessibility/language tester

Invite message:
Peefit 1.0.0 is ready for internal testing. Please install the TestFlight build, complete onboarding, test food logging, water tracking, workouts, progress charts, AI Coach, body reports, notifications, language switching, account deletion, and report any crash or layout issue with screenshots.

Core test path:
1. Create a new account and verify email.
2. Complete onboarding.
3. Log food and water.
4. Complete a workout.
5. Generate a body report.
6. Open AI Coach and send a message.
7. Change language and notification preferences.
8. Sign out and sign back in.
9. Confirm account deletion shows a confirmation and success flow.

## Google Play Internal Testing

Track name: Internal testing.

Tester group name: Peefit Internal QA.

Invite message:
Peefit 1.0.0 Android internal build is ready. Please test the complete daily wellness flow, including food logging, workouts, progress, AI Coach, calendar, notifications, language switching, and account deletion.

Core test path:
1. Install from Google Play internal testing invite.
2. Create or sign into an account.
3. Complete onboarding.
4. Test Today, Fuel, Move, and Progress tabs.
5. Test Profile/More tools: Settings, Body Report, Calendar, Gym Finder, Community, and AI Coach.
6. Verify permissions are optional and fallback manual entry works.
7. Report crashes, blocked navigation, untranslated text, and broken layouts.

## Release Gate

Do not promote to external testing or production until:
- No blocker crash is open.
- Account deletion works.
- Privacy Policy and Terms URLs are live.
- Store screenshots match the current app UI.
- Health, camera, calendar, microphone, and notification permission prompts match actual app behavior.
- Testers confirm onboarding, food logging, workout completion, progress charts, and AI Coach all work.
