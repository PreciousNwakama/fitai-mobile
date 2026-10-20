# Android 1.0.9 screenshot-repair acceptance

The user approved milestone 9 directly after milestone 7. Milestone 8 (external
exact-post links, website fallback and domain association) remains unimplemented.
This release does not claim that those links are repaired.

Build input: `84008e3cf260313d53f69801a3b104ec39987260`.
EAS build: `1d4af060-e057-4aa4-aec4-55a9e73f491e`.
Package: `com.peefit.mobile`; version/runtime 1.0.9; Android version code 12.
Standalone APK, embedded application code, real authentication, OTA startup disabled.

## Download and artifact verification

Verified and delivered October 21, 2026 (Asia/Shanghai).

- [Direct Android APK](https://expo.dev/artifacts/eas/zV_-wNLPsIbALckdHbgyQTWPMvOEa2iFTJ23iEaIY_Y.apk)
- [EAS build receipt](https://expo.dev/accounts/preciousai/projects/fitai-mobile/builds/1d4af060-e057-4aa4-aec4-55a9e73f491e)
- Size: 242,775,456 bytes (about 243 MB).
- SHA-256: `03E268812939B8CE65BA979D5518529299CEAA1AC4561209B34F8A4B9C36FD70`.
- Signing certificate SHA-256: `837d46dfda72d147b68b4ed53ed0526ad9449723a44e7d8a610f40b945ced497`.

Install as an update over 1.0.8; the signing certificate matches. Do not uninstall
or clear application data to install this update. The artifact host currently
reports automatic expiry on November 3, 2026; download before that date.

The HTTPS URL returned HTTP 200 and the complete APK was downloaded. Android SDK
apksigner verified the signature and matching certificate; aapt verified package,
version/code, no debuggable application flag and disabled Expo Updates startup.
Embedded bundle size is 13,931,796 bytes. Bundle markers confirm the separate v2
outbox, forwarding queue, story reply drafts/references and earlier channel repairs.
DEX inspection confirms Expo Audio, Expo Video and FitAIMediaPreparation modules.
EAS source metadata matches the pushed build-input commit. Generated APKs, download
parts and verification logs remain local and untracked.

Includes approved milestones 1–7: hidden chat recording controls (existing audio
playback retained), reliable comment deletion, compact profile header, immediate
Follow and explicit friendship feedback, durable captioned-video outgoing queue,
destination forwarding progress and safe-area layout, and story likes/private
replies. Earlier Saved, channel, story lifecycle and group realtime repairs remain.
No content or deferred-feature implementation was deleted.

## Source and server evidence

Release TypeScript and both translation audits passed; 11 languages, 649 chat keys.
All 85 mobile preflight checks and standalone native configuration checks passed.
Regressions passed for recording visibility, comment deletion, profile header,
Follow/friendship, 54 chat reliability scenarios, forwarding queues, story
engagement/playback and shared queue lifecycle.

Existing English-matching translation warnings remain separately outstanding:
de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132.
Previous milestone reports document deployed-policy inspection and rolled-back
authorization fixtures. This build milestone changes no backend policies.
Database notification checks do not establish device push delivery.

## Physical phone acceptance: pending

No Android device is attached. Source, server fixtures and APK inspection do not
establish phone acceptance. Run the following on this exact replacement build with
two accounts, recording results and retesting failures:

| Case | Required result | Phone result |
| --- | --- | --- |
| Recording visibility | No private/group/legacy recording shortcuts; existing audio plays | Pending |
| Comment deletion | Text, emoji and replies stay deleted; unauthorized deletion denied | Pending |
| Profile layout | No banner/bell; long names/bios and larger text fit | Pending |
| Social actions | Follow updates without reload; requests/accept/decline persist | Pending |
| Captioned videos | Private/group recipient receives full clip and caption | Pending |
| Queue recovery | Restart/offline/lost acknowledgment retains content without duplicates | Pending |
| Forwarding | Mixed message types show progress/results in destination conversations | Pending |
| Story interactions | Frame likes private as intended; private reply and notification arrive | Pending |
| Expired story quote | Reply text remains; unauthorized media preview becomes unavailable | Pending |
| Prior screenshot repairs | Group Info, Saved privacy, avatars, drawers, story completion, channel photo/read state | Pending |

Include mobile data, permission denial, background/foreground, keyboard, larger
text and Android gesture/three-button navigation. Unresolved sending, privacy,
authentication, crash or content-loss failures block release acceptance. Broader
performance work remains deferred. Milestone 9 phone acceptance is not complete.
