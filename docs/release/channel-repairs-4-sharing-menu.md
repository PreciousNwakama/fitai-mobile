# Channel repairs milestone 4: sharing and channel menu

Source and deployed database work completed; phone acceptance remains pending. No APK was built.

Channel and post Share actions now send canonical `peefit://channel/<channel-id>/<optional-post-id>` links. The resolver is registered outside the authenticated stack, retains a validated target through sign-in/onboarding/restart, revalidates channel/post access after authentication, and opens a channel followed by its requested post. Invalid, deleted and inaccessible targets have localized feedback. Closing a retained link discards that matching pending target. Pending-target IDs prevent an earlier completion from clearing a newer link.

The header menu now offers Share, channel information, persisted Mute/Unmute, confirmed Leave for members, private reports and owner/moderator dashboard access. Outside tap, Close and Android Back dismiss the sheet. Reports have four accessible choices. Account changes hide open menus immediately.

Joining is explicit. Open channels use confirmation; approval channels accept an optional reason and display pending status. Server operations lock the channel and make repeated joins/requests idempotent. Private links cannot create membership. Leaving removes only the authenticated account's membership and pending request, updates member counts and exits the active channel. Owners cannot leave through this operation.

Mute preferences are account-scoped and enforced by the dispatch eligibility function for notifications tagged with the channel ID; dispatch also checks current membership. The existing global/group checks remain intact, and the previous eligibility function is inaccessible to clients so it cannot bypass channel mute. Complete channel notification generation/navigation and real delivery verification remain in milestone 6.

## Passed checks

- TypeScript and both translation audits; new copy covers all 11 languages. Existing English-match warnings are unchanged.
- Production link/menu services: strict parsing, real IDs, retained pending targets, race-safe clearing, authorized resolution and account guards.
- Production UI harness: Share, info, mute/unmute, four report choices, dashboard route, confirmed Leave, outside/Back dismissal, account changes, retained failed request reason and authenticated channel/post navigation stack.
- Existing channel publication, albums, engagement, composer and notification dispatcher/service regressions.
- Deployed rolled-back owner/moderator/member/nonmember fixture: private/deleted links, explicit idempotent joins, approval requests, report/preference privacy, mute dispatch eligibility, owner leave rejection and former-member access.
- Existing group moderation/dispatch authorization fixture passed after the eligibility extension.
- Strict integration smoke: 18 passed, zero warnings/failures on retry. The first run hit an unrelated Gym Finder ECONNRESET (16 passed, one failure); no channel code was changed for that transient network failure.

## Device checks still required

After a separately approved replacement APK, share channels/posts between two accounts, open links while signed out, finish authentication, confirm/request membership, check private/deleted targets, and exercise native Share and menu dismissal. Verify mute/leave against actual channel push alerts when milestone 6 dispatch verification is ready. Source harnesses and rolled-back fixtures do not prove physical notification delivery or OS link handling.

Canonical links assume Peefit is installed. No public website or app-installation flow was added. Dashboard metrics/management remain milestone 5; discovery and complete channel/device verification remain milestone 6.
