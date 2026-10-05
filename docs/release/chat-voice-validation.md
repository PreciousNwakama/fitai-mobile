# Chat sub-milestone 3: voice messages

## Delivered

Private and backend group Chat now support permission-gated AAC/M4A recording, a native two-minute limit, stop/review, playback preview, explicit discard, and send. Preview remains available when local queue persistence fails. Successfully queued voice messages use the reliability milestone's durable outgoing queue, stable IDs, account/thread cache, retry controls, and private staged media files.

Playback supports play/pause, replay, elapsed/total duration, errors and retry. Competing players and delayed requests share audio focus; recording stops playback. Recording/playback stop on background/navigation changes. Native interruptions clean up and expose an error. Cleanup from a previous recording cannot reset a newer recorder's audio focus. Forwarding creates a new private object belonging to the destination thread so its recipients can renew their signed URL.

Controls have accessible names, hints, roles, disabled/busy states, 48-point touch targets, and status/error announcements. Voice strings are translated across all 11 supported languages. Text drafts remain independent of voice previews. Voice messages expose relevant reply/forward/recall/delete actions; text-only copy/translation/read/search actions are omitted for audio.

## Native dependency and configuration

Added only `expo-audio ~57.0.5`, matching Expo SDK 57's bundled native module version. Config plugins enable Android RECORD_AUDIO and the iOS microphone description for Chat/coaching/logging. Background recording/playback services are explicitly disabled. Expo native config introspection passes without generating Android/iOS projects or building an app.

Older Dev Clients render an accessible update-required fallback without importing the unavailable native audio module. Recording/playback on devices requires a Dev Client containing expo-audio; actual hardware behavior remains the separately gated device-acceptance milestone. No APK, EAS build, or OTA publication was performed.

API reference: [Expo Audio documentation](https://docs.expo.dev/versions/latest/sdk/audio/). Installed package types and native implementation were also checked for recorder lifecycle, duration resets, interruption events, and configuration support.

At voice milestone completion, `expo install --check` identified four pre-existing patch-version advisories. The subsequent approved pre-build fix updates expo to 57.0.26, expo-camera to 57.0.6, expo-constants to 57.0.20, and expo-updates to 57.0.24, including the lockfile. The audio module remains 57.0.5 and passes the exact SDK-version assertion and native plugin checks.

After those patches, `npm run check` passes TypeScript, the translation audit, and Expo dependency compatibility (dependencies up to date). All 23 voice scenarios, including native config introspection, and all 24 reliability scenarios pass again. Mobile preflight passes all 85 checks. Integration smoke passes all 18 checks on retry; the first run had one external Open Food Facts connection timeout. Expo's transitive expo-modules-core dependency also advances to 57.0.20. Physical device acceptance remains pending; no build or OTA was started for this fix.

## Backend

`20261013000000_chat_voice_messages.sql` was executed successfully through the linked Supabase Management API. Post-application queries verified that the messages constraint accepts voice, message_media remains private, audio/mp4 is allowed, and signed-media renewal requires sender ownership or membership in the exact message/object thread, excluding deleted/recalled messages. Existing message types remain accepted. No live Chat messages or user records were created by tests.

## Checks

- TypeScript: passed.
- `npm run test:chat-voice`: 23 passing behavior/native-configuration scenarios, including permission denial, cancellation races, interruption, preview/durable-send lifecycle, short/overlong/empty recordings, stale audio focus, missing-native fallback, signed source validation, M4A upload retry, production voice insert/hydration, cancellation during staging/persistence, forwarding cleanup, and Expo native introspection.
- `npm run test:chat-reliability`: all 24 existing behavior scenarios passed.
- Translation audit: passed; Chat audit checks 439 copy keys in 11 languages. The general audit retains 10 existing broader-app warning summaries.
- Integration smoke: 18 passed, no warnings or failures.

## Next approval gate

Sub-milestone 5 is physical Android/iOS acceptance. It must verify real microphone prompts, denied/revoked permissions, short/maximum recordings, interruption/background behavior, speaker/headset playback, offline send/relaunch/retry, private/group recipients, expired links, recall/deletion, accessibility, and locale switching. An updated Dev Client build and any OTA publication require explicit user approval before proceeding.
