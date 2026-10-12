# Profile cleanup milestone 2: private Saved posts

Own member/creator profiles now include Posts, Saved and About. Other profiles retain Posts and About; visitors can bookmark authorized posts privately through the profile preview. Saved reads the authenticated account's existing `user_saves` rows directly, with stable newest-first pagination independent of the feed/profile's loaded posts. Existing bookmarks are preserved. No schema migration or permission changes were needed.

The shared save service uses expected-account validation, explicit desired state, serialized writes per account/post and conflict-safe inserts. HUB and profile bookmark controls update immediately; pending intent overlays stale feed responses. Failures restore confirmed state and offer localized feedback/retry. Account changes clear relevant screen state and discard stale loads. Actual server records survive app restart; no fabricated selections or private collection belonging to another profile are shown.

Saved renders author identity, captions and every ordered image/video. Images open full-screen; the media pager adapts to its available width and mounts video playback only on its current page. Missing/restricted/deleted posts become removable unavailable entries, without captions or media. Current database audience/premium policies apply before media resolution, and signed media failures remain retryable. This milestone does not add Me/HUB collection entry-point unification or persisted profile likes; those remain milestone 3.

Validation:

- TypeScript and both translation audits passed. New Saved copy covers all eleven languages; the ten pre-existing app-wide warning groups are unchanged.
- Production-service regression tests cover rapid save/unsave during an in-flight write, failure recovery, changed-account rejection, independent pagination, complete ordered mixed media and unavailable entries.
- Deployed policies were inspected. Rolled-back two-account fixtures proved private bookmark reads, rejected cross-account inserts, ineffective cross-account deletes, duplicate-safe inserts, own unsave and restricted-post reads. Fixtures created no permanent posts or bookmarks.
- Mixed-media publication/composer and comment-like UI/controller regressions passed. Strict integration smoke passed 18 checks without warnings/failures.

Phone verification remains pending a separately approved replacement APK. Test HUB save → own profile Saved → restart → unsave, rapid toggles/offline retry, albums/videos, later pages, unavailable content, account switching and private visibility from a second account. Source tests mock media playback and network replies; they do not prove native playback or real-device display.

Stop after commit/push and wait for milestone 3 approval.
