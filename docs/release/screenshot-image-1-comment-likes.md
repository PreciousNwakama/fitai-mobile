# Image 1: independent comment likes

Implemented only the first reported correction. Image 2 and later corrections remain pending user feedback.

- Heart taps set the requested state for the selected comment/account. Repeating a like is idempotent; unlike deletes only that account's like on that comment.
- Double-tapping comment text adds a like; it does not toggle an existing like off.
- Per-comment pending guards prevent overlapping writes. Local intentions survive stale list refreshes; a failed operation rolls back only its target.
- Feed requests begun before a like mutation cannot replace newer state. Comment/like query failures retain the last successful feed instead of treating failed reads as empty results.
- The like button exposes selected/busy/disabled accessibility states during persistence.

Validation: `node scripts/test-comment-likes.js`, `npm run check`, final TypeScript check, integration smoke, and `git diff --check`. Regression scenarios cover A/B independence, stale refresh responses, double-tap intent, repeated requests, failure rollback, other-account isolation, and deletion of another comment from the displayed list.

Physical acceptance is pending. On an APK containing this commit, like A and B, unlike A, and verify B stays liked. Repeat using double taps; reopen the drawer; restart the app; delete A and verify B's state persists. Test poor connectivity and retries. The existing 1.0.4 APK does not contain this correction; no new APK or OTA is included in this source milestone.
