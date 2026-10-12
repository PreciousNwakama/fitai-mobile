# Channel repairs milestone 2: engagement and private Saved

Source and deployed backend completed; physical phone acceptance remains pending.

Channel feed and detail now share persisted, immediate like/unlike controls, paginated comments with retained failed drafts and stable retry IDs, private bookmarks, and permission-aware post menus. Managers can edit captions, pin, change comments and confirm deletion. Members can report posts and edit/delete their own comments. Menus close through outside tap, Close and Android Back. Report reasons use a controlled sheet so all four choices work on Android.

Saved combines existing HUB bookmarks with channel bookmarks in chronological pagination, resolves authorized author/media data, opens channel details through the correct route, and retains removable unavailable entries. Account and content-type scopes prevent bookmark collisions. Serialized writes preserve the latest intent even after an earlier request loses its acknowledgment.

The deployed migration adds role-aware moderation, engagement tables, private reports, server-derived counters and channel bookmark authorization. Column grants protect authors, identities and counters. Moderator assignment and publishing, the channel-level menu and sharing remain in their approved later milestones.

## Passed checks

- TypeScript and both translation audits; new copy covers all 11 languages. Existing English-match warnings remain unchanged (10 language files); these are not introduced by this milestone.
- Production service and UI regression harnesses for channel engagement, account changes, retry, reporting, menu dismissal and confirmed deletion.
- Existing Saved, publication, profile engagement and comment-like regressions.
- Deployed rolled-back owner/moderator/member/nonmember authorization fixture, plus existing Saved and channel publication fixtures.
- Strict integration smoke: 18 passed, zero warnings or failures.

## Phone checks pending

After a separately approved replacement APK, verify two-account like/comment/save/restart flows, rapid taps and offline retry, native keyboard and menu dismissal, all report choices, moderation and inaccessible Saved removal. No APK was built and no phone results are claimed.
