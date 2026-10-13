# Channel repairs milestone 3: mixed media composer and viewer

Source implementation completed. Physical phone acceptance remains pending; no APK was built.

The channel composer now accepts caption-only, media-only and mixed photo/video posts with up to ten attachments. It has ordered thumbnails, remove/move controls, a playable preview and separate pin/comment settings. Selected originals are copied into account-scoped private app storage, retained on failure and removed after confirmed publication.

Publication prepares videos through the existing Android Media3/iOS AVFoundation bridge, including format conversion for smaller files. Preparation preserves complete duration, audio, aspect ratio and orientation; its existing output checks enforce the 720p target and 100 MB per-file limit. Native upload tasks provide byte progress and cancellation. Cancellation is offered during preparation/upload, before the final publication request.

Stable post and attachment IDs let retries inspect and reuse completed uploads. The post is inserted only after all attachments are uploaded. Lost acknowledgments resolve the existing post instead of publishing again. Ordered storage references reload into typed image/video attachments with authorized signed reads.

Cards, composer and detail use cream/lavender surfaces and purple actions. Cards and detail reuse the working swipe carousel. Full-screen images use contain scaling; videos offer native playback controls, visible-frame-only playback and pause during dragging, backgrounding or loss of screen focus. Media retry refreshes channel-authorized signed URLs. Existing single-image and legacy post records remain readable; unfinished creation types are hidden.

## Passed checks

- TypeScript and both translation audits. All new composer copy is present in 11 languages; the existing 10 language-file English-match warnings are unchanged.
- Channel album service regressions: ten photos, nine photos/one video, video-first/image-first albums, order, reload resolution, preparation/upload failures, retained originals, cancellation, resumable uploads, lost acknowledgment and account guards.
- Production composer/viewer harness: mixed selection, reorder, preview, retained failed draft, stable retry ID, caption, first-video routing, active-page-only playback, dragging and background/focus behavior.
- Shared publication, engagement, Saved, carousel, video preparation, upload and story-batch regressions.
- Deployed rolled-back four-role album fixture: ten ordered stored references, capacity rejection, pagination, authorized member/moderator reads and nonmember denial. No schema/policy changes were needed.
- Strict integration smoke: 18 passed, zero warnings/failures.

## Device acceptance still required

With a separately approved replacement APK, publish the three requested album combinations and verify every attachment after restart with another authorized account. Check real native conversion, complete-duration audio, portrait/landscape playback, file size, interruption/cancellation/retry, finger gestures, larger text and keyboard layout. Encoding, upload streaming and physical gestures in source harnesses use mocks; the database fixture uses rolled-back storage metadata, not uploaded video bytes. These checks do not prove physical phone playback.

Sharing and the channel-level menu remain milestone 4. Dashboard/moderator management and discovery remain milestones 5 and 6.
