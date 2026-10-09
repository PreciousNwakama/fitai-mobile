# Screenshot repair 2: nine photos and an oversized video

## Implemented

The shared post publication path prepares local oversized videos before starting any media upload. The source selection remains untouched. Android's local Expo module uses Media3 Transformer 1.9.0 (matching Expo Video), forced H.264/AAC encoding, a duration-based bitrate budget and orientation-aware scaling within 720p. iOS's AVFoundation exporter uses the 1280×720 preset and original orientation/audio. Both validate output codecs; JavaScript verifies actual output size, full duration, audio presence, dimensions and aspect ratio before upload.

Videos already within the 100 MB limit pass through without requiring the new native module. An older client receiving this source safely reports that an updated build is required for oversized videos. Native exports are cancellable, their progress is polled without regressing, and temporary files are cleaned after cancellation, validation failure or upload completion. The composer exposes Cancel during preparation, shows preparation progress and actual upload-byte progress, preserves the original media/description/audience on failure, and publishes all ten ordered attachments atomically. Six new copy keys cover all 11 supported languages.

The storage limit remains 100 MB per file. No video is silently shortened or removed to fit. Some unusually long or difficult-to-encode videos may still exceed the limit or fail codec preparation; they receive recoverable feedback with the original selection retained. The iOS preset controls bitrate independently of Android's requested bitrate parameter; actual output-size verification is authoritative.

## Passed checks

- TypeScript, translation audits and Expo dependency compatibility. The existing 10 general localization warning summaries remain unchanged.
- Production preparation/service regressions: 100 MB threshold, duration/audio/orientation/resolution validation, output-size failure, early/late cancellation, temporary cleanup, native progress monotonicity, missing-module handling, nine-photo/one-video preparation before upload, correct MP4 type/order and no photo-only fallback.
- Existing post publication and rendered composer recovery regressions, ten-file media ordering/bounded upload tests, and 11 upload/error scenarios including real upload-task byte callbacks and cancelled-task handling.
- Android and Apple autolinking discovery. Isolated Android native `:fitai-media-preparation:compileDebugKotlin` succeeded after local Java/SDK prerequisites were installed. No application APK was assembled.
- Metro Android export succeeded with 4707 modules, including the optional native binding.
- Strict integration smoke: 18 passes, zero warnings/failures.
- Rolled-back live database test under two existing account identities: ordered nine-photo/MP4 publication, caption preservation, recipient-visible post/media access and atomic missing-video rejection. Fixture storage rows verify authorization and publication; they are not real encoded media or phone playback.

## Pending device acceptance and gate

No APK or OTA was built/published. This native feature requires an explicitly approved replacement APK before Android phone testing. Test the reported oversized video with nine photos; inspect all ten attachments after reload from another account; verify complete duration/audio/orientation, preparation/upload progress, cancellation, interruption and retry. Test supported MOV/HEVC/HDR inputs on the device; codec capabilities vary.

iOS source and autolinking are present, but native compilation and device encoding require macOS/Xcode and remain unverified in this Windows workspace. Source completion must not be presented as successful phone acceptance.

Item 3 has not started. Stop after commit/push for feedback.
