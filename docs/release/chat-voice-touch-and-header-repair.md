# Chat recording gestures and private header repair

Phone report on delivered APK 1.0.7/build 10: recording preparation appears and disappears, for tap and hold. Also requested removing the Creator subtitle from the private chat header.

## Source repair

- Short taps no longer begin a hold that immediately cancels on release during asynchronous preparation. Tap starts recording; tap again stops into the existing preview/Send flow. A 250 ms long press records in hold mode and actual release queues a valid clip once.
- A layout-induced Pressable press-out with an active touch no longer finishes/cancels recording. Native touch-end handles actual release; touch cancellation only cancels a still-active hold. A late cancellation after finger release cannot discard a finishing clip. Slide cancellation, early permission/preparation release, background/navigation cancellation and failed-send retention remain.
- The private/group ChatDetail composer uses bottom-aligned controls without wrapped-row redistribution when the recording panel opens, reducing the previous oversized panel reservation from 320 to 208 points. The microphone remains mounted.
- Removed the private header role subtitle and renamed its menu entry to the existing localized View profile. Creator was the default fallback role text, not proof of a creator entitlement. Account roles and permissions are unchanged. Name/avatar, group count and genuine recovery status remain.
- Updated tap/hold accessibility guidance in all 11 languages.

## Validation and limits

Passed TypeScript and both translation audits (existing English-match warnings unchanged), 31 existing voice behavior/native-configuration checks, the new production-component gesture harness, group conversation, compact header and inbox regressions. New tests exercise delayed tap preparation, tap-stop preview, layout press-out during hold, exactly-once release, late native cancellation, early permission release and header/composer regressions.

Recording hardware, Android responder/layout behavior and actual recipient playback have not been verified on a connected phone. No replacement APK was built in this repair. The installed 1.0.7/build 10 predates these changes; a separately approved replacement APK is required because OTA is disabled. Phone acceptance must include first permission request, tap/start/stop/send, hold/release, slide cancel, keyboard open/closed, short recordings, background/restart, failed-send retry and recipient playback in private and group chats.
