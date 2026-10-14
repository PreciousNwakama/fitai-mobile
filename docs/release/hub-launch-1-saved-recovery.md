# HUB launch milestone 1: Saved recovery

Implemented only the approved Saved repair. Live/Creators visibility, story publishing and subscription changes remain for later milestones.

## Confirmed cause and deployed inspection

Read-only deployed inspection confirmed the Saved queries' columns, account-scoped read/insert/delete policies and channel-bookmark authorization policy. Aggregate inspection found two device-local attachment references among bookmarked HUB posts, plus one bookmark without a matching post. The former loader deliberately refused local references but then threw `Media unavailable`, rejecting the whole page. No private content, tokens or individual account identifiers were printed. No schema or policy changes were required.

## Behavior

Shared Saved loading now isolates HUB/channel read failures, author lookup failures and media signing failures. Missing/deleted/inaccessible posts remain removable without protected content. Authorized captions remain visible when original device-local media is unavailable; local paths are never opened. Temporary failures offer per-item Retry and Remove, and retries revalidate bookmark ownership and post authorization. Unavailable albums are not partially rendered. Author lookup failure uses the existing generic member label and allows retry.

Page refresh failures retain the current collection and offer a styled retry panel. Account changes clear collection/detail/media state; stale asynchronous completions are ignored. Safe diagnostics record only request stage and bounded error codes. Existing bookmarks, Saved entry points, ordering/pagination and serialized save/unsave operations are preserved. Three new recovery messages support all 11 languages.

## Verification

- TypeScript passed; both translation audits passed, with the existing English-match warning counts unchanged.
- Saved production-service tests passed: rapid toggles, rollback, account guards, independent pagination, ordered attachments, device-local references, missing posts, media retry, author fallback, mixed-kind failures and sanitized diagnostics.
- Profile and channel engagement regressions passed.
- Deployed rolled-back Saved authorization fixture passed: two-account privacy, idempotent save, owner unsave, denied cross-account mutations and restricted-post visibility.
- Deployed rolled-back channel engagement fixture passed across owner, moderator, member and nonmember roles.

Source completion does not imply phone verification. Changes are newer than APK 1.0.6/build 9; a separately approved replacement APK is needed. On-device HUB/profile/Me Saved equivalence, restart, network recovery, account switching and authorized media playback remain pending. Device-local legacy originals cannot be reconstructed by this repair and are not silently deleted or replaced.
