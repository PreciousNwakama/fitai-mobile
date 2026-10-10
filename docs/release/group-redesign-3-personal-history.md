# Group redesign milestone 3: personal settings and history

Implemented account-scoped mute, pin, group alias and nickname display controls in Group Info. Themes and imported photo backgrounds stay local to the account/device; imported photos are copied to durable private app storage. Clear history uses the existing requesting-account server cutoff.

Added a group-only history screen with text, sender, inclusive local date and media filters, stable cursor pagination, authorized media URL renewal and navigation to the selected message. Realtime changes conceal stale search results immediately before reloading; older responses cannot restore recalled content.

Applied migration `20261025000000_group_personal_settings_history` to the linked backend and deployed `send-push-notifications`. Group messages create notification inbox records; muted recipients do not receive queued push delivery, and dispatch rechecks current mute state. Independent closed-app dispatch and full device notification verification remain milestone 6.

## Validation

- TypeScript and both translation audits pass. All 540 chat keys cover 11 languages; the ten existing app-wide English-value warnings remain unchanged.
- Production service tests cover durable background isolation/cleanup, failed saves, session changes, preference updates, history filters and attachment authorization.
- Production history tests cover pagination/retry, range retention, recall/clear invalidation, stale responses, access/account isolation and date boundaries.
- Production push-handler tests cover muted, unmuted and unrelated notification delivery without sending real notifications.
- Existing group info/conversation, chat reliability (41 scenarios), inbox and bulk-action regression checks pass.
- Live rolled-back fixtures cover owner/admin/member/nonmember access, alias and preference isolation, queue/dispatch mute, sender/date/media/cursor search, recall/hide/clear and the future membership history boundary. No fixture accounts/messages remain.
- Strict integration smoke: 17 checks passed; the unrelated Open Food Facts barcode lookup failed with a network `ETIMEDOUT`. This is not reported as a fully passing smoke run.

## Phone acceptance still required

Verify settings survive restart, account switching does not leak preferences, imported backgrounds remain available, text remains readable, native date filters work, result navigation highlights the message, clear affects only the actor, pin updates inbox ordering and real notifications respect mute. No APK build was requested or produced. A replacement APK requires separate approval.

Stop after the milestone commit/push; milestone 4 requires user approval.
