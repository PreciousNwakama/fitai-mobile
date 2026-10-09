# Screenshot repair 1: ten-photo publication

## Cause and repair

The current app sends `location: null` when the composer has no location. The deployed `publish_community_post` function extracted that value as JSONB `null`, which is not SQL NULL. The unchanged `community_posts_location_shape` constraint therefore rejected the post. Earlier acceptance covered an omitted location key but missed explicit JSON null.

Migration `20261020000000_post_location_sql_null` is applied and recorded on the linked backend. It converts JSON null to SQL NULL in the existing publishing function. The location constraint, invoker security, creator checks, owner-scoped media validation and atomic post/media/audience transaction remain intact. Existing APK requests benefit from this backend repair immediately.

The client rejects invalid/nonfinite/out-of-range coordinates before uploading. Publication errors carry their code internally; the post composer shows localized, sanitized feedback instead of raw database messages. All three new copy keys cover 11 languages. A failed submission keeps the description, ten selected attachments, audience and Premium selection; the sheet stays open and its submit lock is released.

## Validation

- TypeScript, translation audit and Expo dependency compatibility passed. Existing 10 app-wide localization warning summaries are unchanged.
- Production publication tests passed ten attachment slots, author identity, no-location/valid-location payloads, invalid-location rejection, atomic payload, signing/feed failure, definite rejection cleanup and uncertain acknowledgement media retention.
- Rendered production composer regression passed draft/media/audience/Premium retention, open-sheet behavior, submit-lock recovery and sanitized error feedback.
- Nine media-upload/error recovery scenarios and ten-file bounded-concurrency/order/progress/failure-cleanup tests passed.
- Rolled-back live backend acceptance passed explicit JSON null and omitted location, ordered ten-photo albums with correct author/description/audience, valid coordinates, invalid location, oversized attachment count, foreign media and missing-upload rejection. Failed publication left no partial post. Storage checks verified access to registered published objects. Fixture object rows model storage authorization; this is not an actual phone upload/playback test.
- Strict integration smoke passed 18 checks, zero warnings/failures.

## Remaining phone acceptance and gate

No new APK or OTA was initiated. Retry the ten-photo post on the installed app to verify the backend repair, then reload and inspect all ten photos. Client-side validation and localized error changes require an approved replacement APK because OTA is disabled. Device tests should also interrupt upload/publication and confirm draft retention.

Item 2 (large-video compression) has not started. Stop after commit/push and wait for feedback.
