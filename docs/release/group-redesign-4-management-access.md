# Group redesign milestone 4: management and access

Group Info now offers role-aware group name/notice editing, notice reading, Manage Group and confirmed Leave. The conversation shows the current notice. Management supports invitation approval settings, pending request approval/decline, QR reset, member removal, owner-only admin assignment/removal, ownership transfer and confirmed disband. Admins cannot remove owners or peer admins. Owners must transfer or disband before leaving, including the final owner.

QR reset invalidates the current token and creates a seven-day replacement. QR viewing/sharing/scanning and submission of new invitation requests remain milestone 5; the current screen handles pending server requests without implementing onboarding early.

## Backend rollout

Applied and recorded `20261026000000_group_management_access`. Existing group memberships retain a NULL visibility boundary and their prior history; new/rejoining memberships receive server time. Group/message/storage policies now require active membership rather than a legacy creator shortcut. History search, global search, realtime authorization and attachment signing honor the boundary, hidden messages and clear/delete cutoffs. Direct membership promotion and direct group mutations are blocked.

Management, membership insertion and group sending lock the group row. Deferred constraints require exactly one owner in every active group; capacity enforcement caps membership at 500. The recall window still lasts two minutes and now compares actual server time rather than the transaction-start timestamp.

Account-readable revocation events remain available after membership deletion. Open conversations close, active previews unmount, queued sends stop, staged media and scoped cache/draft/inbox records are cleared. Serialized writes and late send responses cannot restore revoked content. The app also reconciles revocations on restart, foreground, reconnect and polling when no conversation is mounted. Unsent drafts receive explicit feedback.

Notice changes create member notifications through the existing delivery queue, respecting mute. Full independent closed-app dispatch remains milestone 6. The existing signed-URL mechanism cannot revoke a previously issued bearer URL before its expiry, or erase media already downloaded outside the app; the new policies deny subsequent signing/access requests. Device revocation feedback requires connectivity to learn about the removal.

## Validation

- TypeScript and both translation audits pass: 570 chat keys in all 11 languages, with ten unchanged app-wide English-value warnings.
- Live rolled-back owner/admin/member/nonmember fixtures validate direct API/RLS rejection, legacy/new/rejoining history, actual storage-row visibility and upload rejection, search boundaries, current notice, muted notice queue suppression, ownership transfer, creator leave, revocation events, idempotent request approval, recall, 500-member capacity, deferred owner invariant and disband. Fixture accounts, notifications and storage metadata are rolled back.
- Production reliability tests pass 45 scenarios, including authorization before cache hydration, boundary filtering, late acknowledgment rejection and draining repeated revocation/persistence races.
- Production management service/root observer checks pass authenticated mutation and account isolation, empty/false values, scoped cleanup, media release, serialized writes, restart deduplication and failed cleanup retry.
- Group conversation/info/history, personal settings, push mute, inbox, bulk actions, forwarding and 31 voice scenarios pass.
- Strict integration smoke passes all 18 checks.

## Device acceptance pending

No APK was built. A separately approved replacement build is needed to verify the native layout, large text/keyboard behavior, real multi-account notifications, notice refresh, role changes, transfer/removal races, leave/disband while previews or recording are active, offline/restart cleanup and rejoin visibility. The rollback tests validate locking and owner/capacity invariants but are not a multi-session load/stress test.

Stop after commit/push. Milestone 5 requires explicit approval.
