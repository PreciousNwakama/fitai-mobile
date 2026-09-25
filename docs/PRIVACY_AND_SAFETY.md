# Peefit Privacy And Safety Notes

These notes are implementation guidance, not a final legal policy.

## Data Currently Used

- Supabase auth email and session.
- Onboarding/profile fields: age, gender, height, weight, goal, activity level.
- Food logs, workout logs, chat history, and generated analysis.
- Local device preferences for reminders, units, language, and preview sync state.

## Sensitive Areas

- Health and fitness guidance must stay informational.
- AI coach responses should not diagnose, treat, or replace medical advice.
- Community features need moderation, reporting, blocking, and privacy controls before public launch.
- HealthKit, Health Connect, calendar, camera, and notifications require clear permission copy.

## Launch Recommendations

- Publish a privacy policy before store submission.
- Add account deletion and data export/delete controls.
- Keep OpenAI or other paid AI keys server-side only.
- Avoid storing unnecessary health data.
- Add safety copy around body reports, calorie estimates, and AI recommendations.
