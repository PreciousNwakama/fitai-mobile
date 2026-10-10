# Group redesign milestone 5 — invitations

Implemented shared seven-day group QR invitations, QR PNG/link sharing, explicit limited join previews, sign-in/onboarding handoff, immediate or approved joining, and searchable multi-recipient contact invitations. The Add tile and Group QR row are active. Chats opens the scanner, which still recognizes profile codes. Notification taps open invitation previews rather than joining automatically.

Server operations lock the group before renewing/resetting invitations or changing membership. Confirmation rechecks the current token, expiry, lifecycle, block rules and 500-member capacity. Pending requests and contact delivery IDs are idempotent. Rejoining establishes a new history boundary; old local revocation events are reconciled before confirmation. Contact batches persist per account/group, retry only unfinished recipients, and are removed on access revocation.

## Source and deployed checks

- TypeScript and both translation audits passed: 11 languages, 609 chat copy keys. The ten existing app-wide untranslated-value warnings are unchanged.
- Production invitation service tests cover hostile links, stable join IDs, durable partial delivery/retry, changed sessions and sign-in handoff races.
- Group conversation, directory, management, personal settings, history and push dispatch regressions passed. Push dispatch suppresses stale invitations and disabled community alerts.
- Chat reliability (45 scenarios), inbox and forwarding checks passed.
- Strict integration smoke: 18 passed, zero warnings/failures.
- Deployed rolled-back invitation fixtures passed for owner/admin/member/nonmember and anonymous preview: seven-day expiry/renewal/reset, no automatic membership, limited preview, pending-request deduplication, approval, direct join, rejoin, blocked users, stable deliveries, 500-member limit, disband and notification eligibility.
- Existing rolled-back group management fixtures passed, including authorization, history/search/storage boundaries and owner invariants.
- Migration `20261027000000_group_invitations.sql` applied and recorded; `send-push-notifications` deployed.

The fixtures serialize operations within rolled-back transactions. They verify locking paths and invariants but are not a simultaneous multi-session load test. No real invitation was sent to an external recipient during checks.

## Device verification pending

No APK build was requested or performed. Installed clients require a separately approved replacement APK to use these screens. Verify QR rendering/export, native sharing, scanner permissions, share → scan → sign-in → confirm, two-account contact invitations, pending approval, reset/expiry, restart and navigation on real phones.

Shared links use `peefit://group-invite/<token>` and assume Peefit is installed. HTTPS invitation parsing is supported, but a new public website/universal-link installation flow is outside this milestone. No new web hosting was created.

Independent closed-app notification dispatch and complete notice/invitation/approval notification navigation/device delivery remain milestone 6. Existing signed attachment URLs can remain usable until their expiry, as documented in milestone 4; new authorization and client caches enforce joining/removal boundaries.

Stop after this commit/push. Milestone 6 requires user approval.
