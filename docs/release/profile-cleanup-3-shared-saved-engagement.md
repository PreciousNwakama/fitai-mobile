# Profile cleanup milestone 3

Me and the active HUB now have Saved posts shortcuts opening the authenticated SavedPosts stack route. The profile Saved tab uses the same collection component. The unused legacy HUB collection sheet also uses that component; its inferred Highlight view is removed. The five bottom tabs remain unchanged.

Profile tiles and Saved entries open one authorized post-detail sheet built from HUB's post card, carousel, video viewer and comments sheet. Albums retain every ordered attachment, photos open full-screen, and video/comment controls use the existing native implementations. The old profile's temporary preview likes and sample comments are removed. Actual likes, comments, replies, editing/deletion/pinning, bookmarking, reposting, sharing and authorized post deletion use backend operations. Post details revalidate their target/account rather than trusting a cached Saved preview.

Post likes share an account-scoped desired-state controller with HUB. Rapid taps update heart/count immediately and serialize writes independently per post. Failure restores confirmed state; stale reads cannot discard a newer request. Viewer checks and idempotent own-user inserts/deletes protect mutations. Reads use real authorized engagement rather than stale cached post counters.

The backward-compatible 20261029000000 migration adds security-invoker get_profile_post_page and get_post_likes interfaces. Both retain existing table RLS; profile pages also check linked-profile availability. Posts and reposts share a timestamp/entry-key cursor and bounded 20-entry pages, with a lookahead and authorized total. Timestamp precision is preserved for tied entries. The deployed policies were inspected before changes, and the migration was applied/recorded through the linked database query interface after the direct database connection reset.

Validation:

- TypeScript and both translation audits pass. Added Saved posts/Open post copy supports all eleven languages; ten existing app-wide warning groups remain unchanged.
- Production engagement/page tests cover immediate independent serialized likes, unlike rollback, persistence and account checks, full ordered media, bounded page mapping and precise cursor forwarding.
- Rolled-back fresh-account database fixtures cover 64 tied mixed post/repost entries, older pages without duplicates, profile/audience privacy, actual engagement counts, duplicate-safe likes and cross-account unlike rejection. No fixture accounts, posts or likes remain.
- Saved service, publication/composer, category-interest, comment-like, carousel, reel/thumbnail and video-preparation regressions pass. Strict integration smoke passes 18 checks with no warnings/failures.

Phone verification remains pending a separately approved replacement APK. Check every Saved entry against the same real bookmarks; open mixed albums, videos and comments; rapidly like/unlike, retry offline errors, close/reopen and restart; access posts beyond 50 and tied reposts; delete/restrict a saved post and switch accounts. Tests mock native surfaces and provider replies and do not prove physical gestures/playback or device UI.

Milestone 4 remains unstarted. Stop after this commit is pushed and wait for approval.
