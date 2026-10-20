# Screenshot repair round 2, milestone 1: hide chat recording

The shared `chatRelease.voiceRecording` switch is false. Private/group chat and
legacy community chat skip mounting the recording composer. The private/group
composer also skips its reserved 48-pixel spacer and recording overlay; hidden
recording cannot expand composer height or disable typing, attachments or Send.
The shared voice wrapper returns null as a safeguard for other callers, including
older clients without ExpoAudio. No microphone permission request or recorder hook
is initialized by a hidden recording control.

Recording implementation, native dependencies, existing voice messages, audio
playback and voice forwarding are preserved. Coaching voice input is unchanged.
No backend policies, records, permissions, translations or bottom tabs changed.

Source verification passed:

- TypeScript and both translation audits.
- New production-wrapper/screen-branch release regression: zero recorder mounts,
  no spacer/overlay, preserved playback and old-client fallback.
- Preserved microphone gesture regression and 31 voice scenarios.
- Chat reliability: 47 controller/service scenarios, including attachment queueing.
- Forwarding regression, including existing voice messages.
- Git whitespace check.

Existing translation warnings remain unchanged: de 152, es 8, fr 145, hi 133,
it 151, ko 133, pl 138, ru 133, tr 134, zh 132. There is no new user-facing copy.

Phone verification is pending a separately approved replacement APK. Installed
1.0.8 still contains the old recording UI; this source change does not modify that
APK. Check private/group/legacy composers, text and media sending, keyboard and
large text layouts, plus existing audio playback on the replacement build.
No APK was built, and milestone 2 was not started.
