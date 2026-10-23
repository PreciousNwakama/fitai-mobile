# Android 1.0.10 — publishing/channel repair acceptance

User approved milestone 7 and the replacement APK. Build input:
`e9db7a3d4774e28a2de82c1af594ecf74709783f`.
EAS build: `305fe07d-1691-4fe2-89d3-9957c971e3ee`.
Package `com.peefit.mobile`; version/runtime 1.0.10; Android version code 13.
Standalone APK embeds its code, disables OTA startup and retains real authentication.

## Verified APK delivery — October 23, 2026

Direct HTTPS download:
https://expo.dev/artifacts/eas/7wQghbyVBxkOastRtGKa99IZpEEu0_BL8a23Lt7hP0Y.apk

Build receipt:
https://expo.dev/accounts/preciousai/projects/fitai-mobile/builds/305fe07d-1691-4fe2-89d3-9957c971e3ee

- Size: 242,827,640 bytes (about 243 MB).
- APK SHA-256: `0E5B6E859D4568033DCC2E883C289B846FB9756DB661D74314C64FC124F2CFAF`.
- Certificate SHA-256: `837d46dfda72d147b68b4ed53ed0526ad9449723a44e7d8a610f40b945ced497`.

The URL returned HTTP 200; the complete APK was downloaded and verified using Android
SDK apksigner/aapt. Package/version/code match; signature matches 1.0.9, so install
as an update without uninstalling or clearing data. No debuggable application flag;
Expo Updates startup is disabled. Embedded bundle is 13,983,980 bytes and contains
publication queue/stage, channel comment RPC and attachment-menu markers. Native DEX
inspection confirms Expo Audio, Expo Video, FitAIMediaPreparation and the new safe
MEDIA_EXPORT_ diagnostics. EAS metadata matches the pushed source commit.

The artifact host reports expiry on November 6, 2026; download before that date.
APKs, download chunks and verification logs remain local and untracked.

Includes publishing/channel milestones 1–6: retained/idempotent mixed HUB post retry,
safe story export diagnostics and hidden frame count, durable independent publication
queue/progress, per-attachment menus and explicit previews, shared HUB/channel
comments with authorized replies/likes/moderation, and compact channel identity with
safe-area controls. Previously approved repairs remain. Outstanding external post
links and the broader performance/payment projects are not included.

## Source/server checks

Passed TypeScript, both translation audits, all 85 mobile preflight checks and
standalone native configuration checks. Eighteen selected regression suites passed:
post attempts/publication/mixed media/composer, upload recovery, native preparation
wrapper, story batches/composer/playback, publication queue, channel attachment
editor, comment deletion/likes/controller, channel engagement/publication/photos/inbox.
Milestone 2 also compiled the actual Android media-preparation module locally.
The deployed threaded-channel-comment authorization fixture passed again for this
release, with fixture data rolled back. Earlier milestone reports retain other
deployed-policy inspection and authorization evidence.

Existing translation warnings unchanged: de152, es8, fr145, hi133, it151, ko133,
pl138, ru133, tr134, zh132. New copy covers all 11 languages.

## Physical phone acceptance: pending

ADB reports no connected device. Source, server fixtures and artifact checks do not
establish physical phone completion. Test this exact build with two accounts:

| Screenshot case | Required result | Phone result |
| --- | --- | --- |
| Two photos plus video | Complete ordered post/caption/audience persist and play for authorized recipient | Pending |
| Channel attachments | Per-item preview/remove/reorder works; published order matches | Pending |
| Channel comments | Shared UI, emoji/replies/likes/edit/delete/pins obey membership and settings | Pending |
| Independent publication | Composer closes after durable acceptance; progress/retry survives navigation/restart | Pending |
| Channel identity | No cover; long names/large text fit; controls clear navigation keys | Pending |
| Story video | Original clip exports/publishes/plays; no visible frame count; retries do not duplicate | Pending |

Include mobile data, offline/reconnect, lost acknowledgments, account changes,
permission denial, background/foreground, keyboard, larger text and gesture/
three-button navigation. Verify actual server persistence and recipient playback.
Retest failures before marking phone acceptance complete. In particular, the original
device-specific story export and mixed-post failures remain unverified on hardware.
Android may suspend background work; unfinished jobs resume in the foreground.
No store submission is part of this delivery.
