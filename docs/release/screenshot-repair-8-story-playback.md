# Screenshot repair 8: story timing and pause controls

Source implementation completed on 2026-10-10. Phone acceptance remains pending.

## Changes

- Photo frames now last 60 seconds of loaded, visible playback time. Loading, errors, holds, explicit pauses and background time do not consume the photo timer.
- The active top progress segment advances left to right; earlier segments are filled and later segments remain empty. Video progress uses the player's actual position and duration, capped at 60 seconds. Short videos finish naturally.
- Touching the media pauses immediately. Releasing a hold of at least 250 ms resumes without navigation, including a hold with finger movement. Short taps navigate by screen side; quick horizontal swipes move to the previous or next story.
- Accessible Previous, Pause/Resume, Mute/Unmute and Next controls are outside the gesture surface. Caption holds also pause. Safe-area spacing keeps controls clear of system navigation.
- Buffering and error states pause video playback. Backgrounding pauses immediately; foregrounding resumes only when neither a hold nor an explicit pause is active. Failed media has localized Retry feedback.
- Frame state is keyed by story ID; completion guards prevent competing timer/end/tap events from skipping frames. Old video listeners and photo timers are cleaned up during transitions.

## Verification

- TypeScript passed.
- Translation audits passed: 505 chat copy keys across all 11 supported languages. Eleven viewer strings were added; the ten existing general translation warning summaries are unchanged.
- `test:story-playback` passed against production timing helpers and extracted production components using deterministic React/native mocks: 60-second visible time, hold/release, movement during holds, manual pause, background recovery, image-error/retry timing, actual-position progress, short-video completion, buffering/error pause, navigation across frame/group boundaries, duplicate completion guards and cleanup.
- Existing `test:story-batches` passed, covering composer retention, splitting ranges, stable publication retry and ordering.
- Strict integration smoke checks passed: 18 checks, zero warnings/failures. These checks verify existing service integration and do not establish physical playback timing.
- No database changes or APK build were needed for this source repair. Expo Video event handling follows the installed SDK 57 definitions and the [official API documentation](https://docs.expo.dev/versions/latest/sdk/video/).

## Phone acceptance

Native playback and physical gestures are mocked in regression checks. Verify a photo lasts 60 visible seconds, holding pauses the bar and playback, releasing resumes at the same position, a manual pause survives background/foreground, buffering freezes progress, a short video ends naturally, 60-second batch frames transition once in order, and controls remain usable with screen readers and system navigation. A replacement APK requires separate approval because the installed APK disables OTA updates. No new APK was built; this item is not phone-verified.
