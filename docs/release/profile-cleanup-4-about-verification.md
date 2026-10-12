# Profile cleanup milestone 4

Source implementation complete; physical-device acceptance remains pending.

## Changes

- About displays the actual bio or a localized empty state. Removed invented ratings, visibility claims, generated handles, creator sales statistics and the misleading creator Unlock action.
- Profile statistics use actual follower/following counts and the authorized posts/reposts total, formatted for the selected language.
- Improved long-name wrapping, large-text/small-screen layouts, touch targets, adaptive post grids and scrollable QR content. Removed unused preview code/styles.
- Profiles reload on focus after editing. Account/target guards prevent stale profile content, social state and QR previews from carrying across navigation or account changes.
- Follow/friend actions serialize requests; completed/pending friendship buttons are disabled. Creator notification preferences load from account-scoped storage. Sharing failures are recoverable.
- New copy translated into all 11 supported languages. QR copy no longer claims verification for every profile.

## Source validation

- TypeScript and both translation audits passed. Existing translation warnings unchanged: de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132.
- Production profile engagement/loader regressions passed: missing bio/handle remain empty, real counts, retryable backend failures, safe profile link round trips, serialized likes, pagination and complete ordered media.
- Saved posts, comment interaction and carousel regression checks passed.
- Deployed rolled-back authorization fixture passed: 64 tied timeline entries, older pages, no duplicates, profile/audience privacy and account-scoped likes. No database migration or permission changes.
- Strict integration smoke: 18 passed, zero warnings/failures on retry. Initial AI Coach call encountered an external connection reset.
- Source navigation review: HUB author taps, group member grid/directory and chat profile actions open UserProfile; profile links resolve to the same screen; member and creator routes use the shared layout. EditProfile remains reachable. Shared post detail retains persisted likes/reposts and owner-only confirmed deletion.

## Pending phone acceptance (replacement APK requires separate approval)

Use two accounts to check own/other/creator Posts/About and owner-only Saved; bookmarks across restart/account switch; HUB/chat/member/link navigation; follow, friendship request/accept, profile edit return, repost and authorized deletion. Check long names, small screens, larger text, screen reader labels/disabled states, QR scrolling and keyboard behavior in EditProfile/comments. Confirm full albums/videos/comments and private/premium visibility on both accounts.

No APK was built and no physical-device acceptance is claimed. Stop after the milestone commit/push and await feedback.
