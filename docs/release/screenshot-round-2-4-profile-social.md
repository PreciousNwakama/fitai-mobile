# Screenshot repair round 2, milestone 4: Follow and friendship feedback

Follow now changes immediately, including the displayed follower count, without
reloading the profile or clearing its posts. Profile, HUB and post-detail controls
share account-scoped desired states, serialize absolute writes per target, and
roll back failed writes with localized retry feedback. Older reads cannot clear
newer pending intent. Navigation/account changes reject stale UI responses.

Add friend immediately shows pending feedback. Request sent opens a status sheet;
incoming requests offer Accept/Decline; Friends opens a status sheet with Message.
Relationship lookup failures show Retry instead of silently becoming non-friends.
The sheet supports outside tap, Close, Android Back, safe-area spacing and scrolling.
New copy is present in all 11 languages.

Deployed schema, policies, notification triggers and realtime publication were
inspected before changes. Migration 20261106000000 adds authenticated social-state,
absolute-follow and friendship RPCs. Expected-account and linked-profile access
checks protect these calls. Repeated requests preserve IDs; crossed requests do
not bypass recipient consent. A table trigger also prevents direct API callers
from accepting their own request, rewriting participant identities, or resetting
accepted relationships. Existing records and permissions to read participant
relationships are preserved. The previously unpublished relationship tables now
participate in realtime under their existing RLS; renewed declined requests reuse
the existing notification function.

The migration and authorization fixture first passed together inside a rolled-back
transaction. The migration was then applied and recorded in deployed migration
history. The same fixture passed again against the deployed functions, rolling
back all temporary users, profiles, follows, requests and notifications. Checks
covered absolute follow/count, repeated/crossed requests, recipient accept/decline,
persisted reads, and requester/outsider/anonymous/account-spoof/identity rewrite/
accepted-reset/blocked-user denial. No production content was deleted.

Passed TypeScript, both translation audits, profile social service/hook tests,
production profile rendering/action tests, comment UI, profile engagement, Saved
grid, comment deletion and private-chat profile-menu regressions. Tests cover
rapid serialized Follow changes, rollback/retry, count updates, shared state,
lookup failures, pending/accept/decline, stale navigation/account responses and
exact realtime subscriber cleanup. Existing translation warnings are unchanged:
de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132.

Phone acceptance remains pending a separately approved replacement APK. Test two
accounts: Follow/unfollow without profile refresh; network failure and Retry;
pending/status sheet; incoming Accept and Decline; Friends → Message; restart,
account switching and reconnect. Confirm state agrees on both phones. Source and
rolled-back server checks do not establish phone completion. APK 1.0.8 is unchanged;
no APK was built. Milestone 5 has not started.
