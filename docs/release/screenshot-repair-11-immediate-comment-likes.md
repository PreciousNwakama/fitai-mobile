# Screenshot repair 11: immediate comment like/unlike

Source implementation completed on 2026-10-10. Phone acceptance remains pending.

## Changes

- Heart taps and the second tap of a double-tap toggle both like and unlike immediately, including the displayed count. Pending hearts stay enabled and expose their selected/busy accessibility state.
- Each comment has independent latest desired state and serialized database writes. Input received during an active request changes the visible state immediately; the next write applies the latest intent. Different comments proceed independently.
- The account-scoped HUB queue survives closing/reopening the comments drawer. All feed updates merge its intent so older responses cannot overwrite the latest state. A successful write no longer waits for a full HUB refresh before allowing the next write.
- Failures reconcile only the affected comment to its last confirmed state. A failure from an older request does not discard newer input. Error feedback and like/unlike accessibility labels cover all 11 supported languages.
- Writes verify the expected account. Queued work from an old account cannot run as a different account. Viewer-scoped idempotent insert/delete behavior is retained.
- Confirmed comment deletion forgets its queued intent. Pending deletion hides the comment/replies from late like refreshes; a failed deletion restores those rows while preserving changes to other comments.

## Verification

- TypeScript passed.
- Translation audits passed: 509 chat copy keys across all 11 supported languages, including four new comment strings. The ten existing general warning summaries remain unchanged.
- `test:comment-likes` passed against production intent management, API functions, UI handlers, drawer and HUB hook with deterministic React/network mocks: immediate second-tap like/unlike, enabled pending hearts, rapid stale-row input, per-comment serialization, alternating comments, stale success/failure, offline rollback/retry, fresh counts, reopening, deletion, idempotent writes and account changes.
- Existing carousel, story-batch and category-interest regressions passed after the shared HUB state changes.
- Strict integration smoke checks passed: 18 checks, zero warnings/failures.
- Rolled-back live SQL fixtures passed idempotence, independent comment targets, viewer-only deletion, audience rejection, identity enforcement and comment deletion cascade. No schema/policy changes were required.

## Phone acceptance

Verify immediate icon taps and repeated double-taps on comments and replies, alternate between two comments, repeat under a slow connection, fail/retry while offline, close/reopen the drawer, reload the post and delete a comment while its request is pending. Check that one comment's unlike/failure leaves other likes intact. Physical touch response and device/network rendering have not been verified by the JavaScript mocks. No APK was built; the installed APK disables OTA and needs a separately approved replacement build for phone testing.
