# Group redesign milestone 6 — reporting and notification dispatch

Source implementation is ready. Real-phone acceptance remains pending; no APK was built and `adb devices` reported no connected device.

## Changes

- Group Info includes Report with spam, harassment, unsafe content and other reasons, optional notes, submission progress and localized retry feedback. Failed submissions retain the form. Reports enter the existing private `message_thread_reports` moderation queue. The reporter and explicitly authorized moderation reviewers can read them; group ownership/admin status does not grant report access. Reviewer provisioning remains a privileged backend operation, with no public self-assignment route.
- Message, notice, join-request and approval-result events now have specific notification targets. Message taps open the conversation and an authorized message when available; notices open Group Info; pending requests open Management; approved members open their group. Rejected requests can reopen only their original still-valid invitation. An older result cannot expose a replacement QR token after reset.
- The server runs `dispatch-notifications` once a minute through Supabase Cron/pg_net. It no longer relies on the recipient opening the app. The scheduler uses an expiring, single-use capability checked by a service-only function; no long-lived credential goes through the HTTP request queue. Supabase documents the underlying [scheduled Edge Function mechanism](https://supabase.com/docs/guides/functions/schedule-functions).
- Delivery claims use row locks, leases and bounded retries. Device-level acknowledgments prevent resending already accepted devices during partial failures. The worker checks current membership, lifecycle, mute, community preferences, request status and recalled/deleted-message status. Invalid devices are removed, malformed replies are failures, and Expo receipt results are recorded. Provider rate-limit errors requeue only the affected device.
- Each physical push token has one current account owner. Registration validates the expected account, and old asynchronous registration is paused/drained before sign-out. Sign-out waits for device deregistration; if that fails, the session remains and the user can retry. Group push copy supports all eleven languages and follows each device's saved language, including subsequent language changes.

## Validation

- TypeScript and both translation audits passed: eleven languages, 615 chat copy keys. The ten existing app-wide untranslated-value warnings remain unchanged. Server group notification copy is checked against the same mobile catalogs.
- Production dispatcher tests passed for current eligibility, network/malformed replies, partial device delivery, invalid tokens, receipt reconciliation, safe payloads, scheduler forgery rejection and authenticated caller scoping.
- Notification service tests passed for validated destination routes, message focus, changed accounts, device registration and durable deregistration retry.
- Group conversation, member directory, management, personal settings, history and invitation regressions passed. Chat reliability passed 45 scenarios; inbox, forwarding, bulk actions and message reminders passed.
- Strict integration smoke passed all 18 checks, with no warnings/failures.
- Deployed, rolled-back fixtures passed across owner/admin/member/nonmember roles: private report visibility, explicit reviewer access, validation/idempotency, changed-account rejection, notification routes, mute, approval/rejection, QR-reset protection, device ownership/language, internal-function permissions, single-use worker authentication, exclusive claims, expired-lease recovery and backoff. Existing management/invitation authorization fixtures also passed.
- Both migrations are applied/recorded and both dispatch functions deployed. The cron job is active, its SQL run succeeded, and the protected worker returned HTTP 200 with an empty queue. An unauthenticated POST returned HTTP 401. No real report or recipient push was created by the rolled-back fixtures.

The empty-queue invocation proves server execution, not phone delivery. An Expo ticket or provider receipt is also not a device-display guarantee; [Expo explains this distinction](https://docs.expo.dev/push-notifications/sending-notifications/). A lost Expo acknowledgment can still repeat an alert; durable message IDs and the chat outbox are unchanged. Locking fixtures run in rolled-back transactions, not a simultaneous multi-session load test.

## Retained Group Info controls

| Control | Implemented behavior | Device acceptance |
|---|---|---|
| Member grid, More, directory search | Profile navigation, pagination, roles/aliases and indexing | Pending |
| Add members, QR | Contact invitations, sharing/scanning, explicit preview/confirmation | Pending |
| Name, Notice, Manage Group | Server role checks, pending requests, admin/owner actions | Pending |
| Mute, Pin, Alias, nickname display | Account-scoped persisted preferences and rendering/inbox updates | Pending |
| Background | Themes, durable private phone photo and Reset | Pending |
| Search Chat History | Group-scoped text/date/sender/media results and message navigation | Pending |
| Clear history | Confirmed account-only server cutoff | Pending |
| Report | Private moderation submission with reasons/notes | Pending |
| Leave/disband | Confirmation, ownership requirements and access/cache revocation | Pending |

## Replacement APK and phone gate

The approved plan requires separate APK approval. Legacy token registrations are excluded from scheduled delivery until the replacement app registers them through the account-safe interface. Historical pending alerts were preserved in the inbox without replaying the pre-rollout push backlog.

After an approved build, use owner, admin, member and nonmember accounts to check every retained row, permission denial, account switching, failed/ retried sign-out, restart, report privacy, QR sharing/scanning/joining, message/media delivery, notice/request/result navigation and notification display in foreground, background and normally closed states. Check language switching and muted groups on the phone. Record actual device evidence before marking milestone 6 fully verified.

Stop after commit/push and wait for feedback/build approval.
