# Channel milestone 6 — discovery and source verification

Source/backend implementation complete. Device acceptance remains pending; no APK was built.

## Delivered

- Labelled Search channels action beside the HUB channel heading, opening Discover with the search field focused. HUB summaries show persisted avatars and localized member counts; Create channel and Browse all open their actual stack routes.
- Native cream/lavender/purple directory: My channels / Discover, category filters, search by name/handle/description, paginated newest-first results, real membership/moderator/owner/pending-request states, loading/retry/empty handling and immediate account isolation. Private channels are excluded from Discover and remain accessible in My channels only to their actual owner/members.
- Literal substring search and stable timestamp/ID pagination; client retains timestamp precision. Existing private-channel and explicit joining rules are preserved. No inferred trending or educator claims in the directory.
- Removed the old channel creation sheet containing placeholder Story/Live actions. Creation uses localized labels/validation/errors, retained inputs on failure, keyboard spacing and accessible field/switch labels. The five bottom tabs are unchanged.
- Server-generated notifications for newly published posts, pending join requests and approval/rejection results. Notifications and delivery jobs are created in the same database transaction; repeated publication/request/decision operations do not generate duplicate events. Current membership, post existence, manager role, request status, global preferences and channel mute are checked before dispatch.
- Post notifications resolve to the authorized channel/post through the existing authenticated link screen; manager request notifications open ChannelRequests. Both push taps and in-app notification taps use server resolution and expected-account validation. Group/message navigation remains compatible.
- Notification copy is localized for all 11 languages in the app and server dispatcher. No message caption, attachment URL or token is included in push navigation data; the payload carries a notification ID.

## Backend rollout

Inspected deployed policies, notification constraints and triggers before changes. Applied and recorded `20261103000000_channel_discovery_notifications`. Deployed `dispatch-notifications` and `send-push-notifications` with the shared channel copy. Existing `peefit-notification-dispatch` cron is active every minute, so dispatch does not depend on a recipient opening the app. An unsigned request to the deployed worker returned 401. An initial Node HTTP check encountered ECONNRESET; the native PowerShell HTTP check succeeded.

## Source evidence

- TypeScript and both translation audits pass. Existing English-match warnings remain unchanged: de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132.
- Production directory/service/HUB tests: search entry, real avatar, Create/Browse actions, pending status, post navigation, precise pagination, stale search response rejection, failed refresh retention/retry and account switching. Eleven-language member counts are rendered through i18next, including Russian/Polish plural forms.
- Publication, engagement, post interaction UI, mixed albums, composer/viewer, links, menu UI, Saved and channel management regressions pass. Notification dispatcher and route/token regressions pass; dispatcher copy matches every mobile catalog.
- Rolled-back deployed discovery/notification fixtures cover owner, moderator, member, nonmember and service-role eligibility; private exclusion, actual counts/status, literal searches, 67-channel pagination, transactionally queued notifications, request retries/results, mute, deleted targets and account isolation. Management, channel links/menu and group moderation/dispatch fixtures also pass.
- Strict technical integration smoke passes all 18 checks.

Database queue/eligibility tests and mocked Expo transport tests establish source behavior; they do not prove delivery or playback on a physical phone.

## Replacement-APK acceptance gate

After separate build approval, install a replacement APK and record each check below using two accounts, with owner/moderator/member roles where appropriate.

| Area | Required phone checks | Status |
| --- | --- | --- |
| Discovery | Search from HUB, My/Discover, category changes, pagination, private exclusion, empty/error/retry | Pending |
| Membership | Explicit open join, approval request/review/result, repeated taps, Leave, updated counts | Pending |
| Publication | Ten photos; nine photos plus one video; video-first/image-first albums; preparation/upload failure and retry | Pending |
| Media | Reload/restart and recipient visibility of every attachment; swiping, full-screen entry, audio and visible-video playback | Pending |
| Sharing | Channel/post share, signed-out link retention, sign-in, access denial and deleted post | Pending |
| Engagement | Rapid like/unlike, comments/settings, all Saved entries, menu dismissal, authorized edit/pin/delete/report | Pending |
| Management | Counts, editing, request review, member lookup/profile opening, promotion/demotion with open composer | Pending |
| Notifications | App foreground/background/normally closed; permission denial; mute/unmute; post/request/result taps; cross-account guard | Pending |
| Accessibility | Small screen, long names, larger text, screen reader, keyboard and safe-area spacing | Pending |

No channel milestone is claimed to be fully phone-verified. No public website or installation flow was introduced.
