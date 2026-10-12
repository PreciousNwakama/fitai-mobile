# Channel repairs milestone 1

## Source changes

- New private channel-media bucket (100 MB/file) with publisher upload checks and authorized channel readers. Publication validates stored object references; device-local URLs cannot be inserted into new posts.
- Photos upload before insertion. Account/channel-scoped drafts and durable app-private photo copies retain selections after failure/restart. Stable IDs and upload lookup make unchanged retries safe after lost acknowledgments.
- Feed uses server pagination with timestamp/ID boundaries, counts pinned posts, and maintains a linked pinned spotlight. Loading/recovery errors do not masquerade as empty data. Focus and pull-to-refresh reload the feed; account/target guards discard stale results.
- Card/caption opens channel post detail; image opens full-screen viewing. Current public author identity replaces the fabricated Channel Owner label. Missing/private author identity uses the localized member fallback.
- New error and action copy supports all 11 languages. Unfinished poll/challenge composer choices are hidden; complete mixed-media composer work remains milestone 3.
- Added ChannelPostDetail stack route; five bottom tabs unchanged. Shared upload helper accepts an optional bucket without changing existing community callers.

## Backend deployment and checks

Inspected deployed channel/table/storage policies before changes. Applied and recorded migration 20261030000000_channel_publication.

- TypeScript and both translation audits passed. Existing app-wide warnings remain unchanged (de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132).
- Production publication/data regressions passed: retained drafts, signed reads/actual author, interrupted upload, lost acknowledgment without duplicate upload/post, account changes, serialized draft writes, 20-row pagination and precise cursors, error propagation.
- Rolled-back deployed fixtures passed: owner publication, 46 tied/pinned-inclusive entries, member media access, nonmember private-post/media denial, and local-reference rejection. Moderator privileges are not introduced until milestone 5; the future-moderator fixture retains ordinary-member permissions here.
- Existing HUB publication/composer and profile engagement regressions passed.
- Strict integration smoke passed 18/18 on retry. Initial Open Food Facts request timed out.

## Device acceptance pending

No APK build or physical-device verification is claimed. A separately approved replacement APK is required.

Use two authenticated accounts: publish a photo with caption; open its card and full-screen image; reload/restart; verify an authorized second account receives the actual uploaded image. Check a pinned-only feed, older pages, offline failure/retry, restart with retained draft, lost acknowledgment, account switching and private-channel nonmember rejection.

Existing posts are preserved. Historical phone-local photos are automatically uploaded when the original publisher opens the channel and the file still exists on that device. If the original bytes are gone, the server cannot recover them; the caption is preserved and the publisher must supply the original photo again. New publications prevent this broken format.

Reactions/comments/Saved/post menus, video albums, sharing/channel menus, dashboard/roles and discovery remain the separately gated milestones 2-6. Stop after commit/push and await feedback.
