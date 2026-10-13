# Channel milestone 5 — dashboard and management

Source implementation and backend rollout complete; device acceptance pending.

## Implemented

- Native cream/lavender dashboard with actual member, post (including pinned), and pending-request counts. Engagement is the count of currently retained likes/comments created in the past 30 days, with separate counts shown. Unsupported educator tiers, progress and percentage claims are removed from the active channel detail, directory and dashboard.
- Owner-only channel name, handle, description, category, visibility, approval, comments and reactions editing. Failed saves retain inputs.
- Owner/moderator request review with real applicant identity, reasons, confirmed decisions, pagination and recoverable failures. Approval locks the channel and request and creates membership within the same transaction; repeated decisions cannot duplicate or reverse terminal membership decisions.
- Owner/moderator searchable member directory, ordered owner/moderators/members. Only owners can promote/demote existing members; the owner cannot be demoted. Profile rows open actual profiles.
- Moderator publishing and own-prefix media preparation/upload authorization. Author integrity and zero initial engagement counters remain enforced. Demotion revokes future management, publication and uploads.
- Local mutation notifications and authenticated realtime refresh for management, channel detail/composer, directory and HUB channel summaries; account-scoped snapshots suppress prior-account data. Five bottom tabs are unchanged.
- New copy in all 11 languages. Saved, existing channels/content, mixed media and existing permissions remain compatible.

## Backend

Inspected deployed channel/post/request/member/storage policies before mutation. Applied and recorded `20261102000000_channel_management`; backward-compatible RPCs, policies, count triggers, indexes and realtime publication additions. No direct channel-settings or role-update permissions granted to clients.

## Source checks

- TypeScript and both translation audits pass. Existing app-wide English-match warnings remain unchanged: de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132. No new missing/corrupted copy or interpolation regressions.
- `test-channel-management.js`: production service and screen functions, pagination/lookahead, preserved timestamp precision, expected-account validation before/after requests, coalesced event cleanup, immediate account isolation, moderator dashboard, confirmation races, failed request/edit retention and owner role controls.
- Channel publication, engagement, interactions UI, albums, composer UI, links, menu UI and Saved regression scripts pass. Composer checks cover moderator publication and live demotion.
- Deployed rolled-back SQL fixtures: channel management, publication, engagement, albums, links/menu. Four-role authorization, actual counts/30-day filtering, 68-member and 66-request pagination, handle lookup, owner-only settings/roles, moderator storage-object/publication authorization, approval/rejection/idempotency, revocation and deletion-count consistency pass. These are direct database/RLS tests, not device upload/playback tests.
- Strict technical integration smoke: 18 passed, no warnings or failures.

## Phone acceptance still required

No APK built. Following separately approved replacement APK installation, verify dashboard/layout with larger text; owner and moderator posting/playback; request approval/rejection and counts; name/settings updates across accounts; member search/pagination/profile opening; role changes including an already-open composer; retry and account switching/restart. Genuine device notification/discovery completion belongs to milestone 6 and remains approval-gated.

Multi-connection simultaneous approval stress was not run; channel/request row locks and membership uniqueness were inspected and repeated-operation behavior was verified in rolled-back fixtures.
