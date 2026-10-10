# Screenshot repair 7: long story video batches

Source implementation completed on 2026-10-10. Device acceptance remains pending.

## Behavior

- Long videos are prepared as consecutive H.264/AAC MP4 frames of at most 60 seconds. A 180-second video produces three frames; the composer previews the frame count before publication.
- Android uses Media3 clipping and iOS uses AVFoundation export time ranges. Each output is validated for duration, audio presence, orientation/aspect ratio and the existing 100 MB file limit.
- Account-scoped drafts retain a private local copy of the selected source, stable batch/frame identifiers, completed exports and upload paths. Preparation can be cancelled; failed or interrupted publication retains the draft for retry.
- All uploads finish before one database transaction publishes the ordered frames, caption, audience and shared 24-hour expiry. Saved publication receipts prevent duplicate frames after a lost acknowledgment.
- Existing single-image and legacy stories remain supported. Story viewing timing and hold-to-pause belong to item 8 and are unchanged here.

## Verification

- TypeScript passed.
- Translation audit passed for all 11 supported languages, including four new story strings; the ten existing general warning summaries remain unchanged. Chat copy audit covers 494 keys.
- Story batch and composer regressions passed: 59/60/61/180/181-second ranges, partial final frames, image stories, cancellation, interrupted preparation/upload, restart, lost upload/publication acknowledgment, stable order, draft retention and sanitized errors.
- Existing video-preparation, post-publication, mixed-post and category-interest regressions passed.
- Strict integration smoke checks passed: 18 checks, no warnings or failures.
- Android native module `compileDebugKotlin` passed. No APK was assembled.
- Migration `20261021000000_atomic_story_batches` was deployed. Rolled-back SQL fixtures passed atomic rollback, three-frame order, legacy timestamp order, caption/audience/expiry, duplicate prevention, owner-only pending-media inspection, recipient visibility and expiry authorization checks.

## Remaining device checks

Native media calls in JavaScript regression tests are mocked. SQL storage fixtures establish authorization and transactional behavior, not physical video playback. Actual encoding, audio continuity at segment boundaries, output playback and restart on a phone require a separately approved replacement APK. No Android device was connected. iOS native compilation and playback require macOS/Xcode and an iOS device.

Phone acceptance should cover 59-, 60-, 61- and 180-second videos, a final partial clip, preparation cancellation, interrupted upload/retry, ordered playback after reload, audience visibility with two accounts and common expiry. This repair is source-complete, not phone-verified.
