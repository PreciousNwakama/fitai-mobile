# Screenshot repair 3: one video and three photos

## Source changes

All community-post publication entry points now use the shared media preparation and atomic publication path. The main HUB composer already supplied per-attachment types. The older CommunityScreen composer still displayed a video placeholder and capped photos at five; it now keeps a typed, ordered mixed selection of up to ten files and actually submits selected videos. CommunityFeedScreen also accepts typed video/image selections. Both older composers show localized preparation/upload progress, offer preparation cancellation, guard duplicate submissions, and retain captions and selections on failure.

The shared publication path validates type-array alignment and resolves legacy post-wide type flags without classifying neighbouring photos as videos. Videos use item 2's native oversized-video preparation. Every prepared local file must exist, have a finite positive size and fit the existing 100 MB per-file limit before any upload starts. Upload-time validation remains in place. Failed preparation/preflight cleans temporary exports; failed bounded uploads settle and clean successful uploads without publishing a text-only or partial fallback. Successful publication retains the exact carousel ordering and the existing audience/author rules.

The unused HubMediaComposerSheet has no callers. Story and chat upload paths remain separate milestones. No new copy keys were added: progress, Cancel, publication errors and Video reuse existing translated keys. No native module or database migration changed in this item.

## Passed verification

- TypeScript and translation audits: all 11 languages and 474 chat copy keys pass. The same ten existing general translation warning summaries remain.
- Expo dependency compatibility check passed.
- Production publication tests cover video-first and image-first four-file selections, complete preflight before uploads, missing-file rejection, interrupted-upload cleanup, retained originals, retry publishing exactly one complete post, and subsequent feed reload with ordered typed signed URLs, caption and audience.
- Rendered main HUB recovery checks cover ten photos and both mixed-media orders. Older composer tests exercise duplicate-submit prevention, caption/media/audience preservation, localized failure, unlocking and successful retry reset.
- Existing native preparation wrapper/core tests, ten-file bounded media tests, atomic publication tests and fifteen upload/error scenarios pass, including empty/invalid file sizes and byte progress.
- Strict integration smoke: 18 passes, zero warnings or failures.
- Deployed database/storage authorization check under two existing account identities passes: four-file video-first and image-first posts, order preservation, complete recipient-visible post/media metadata and atomic missing-file rejection. All fixture changes roll back. Fixture storage rows do not contain physical media.

## Pending phone acceptance

No APK or OTA was built. The installed APK cannot receive these client changes through OTA; a replacement APK needs separate approval. On that build, publish the reported video with three photos in each order, inspect all four attachments after reload from a second account, verify full video duration/audio/orientation and carousel playback, and interrupt preparation/upload then retry. Actual native encoding and phone playback remain unverified. Item 2's iOS native compilation/device checks still require macOS/Xcode.

Item 4 has not started. Stop after the item 3 commit/push and wait for feedback.
