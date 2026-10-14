# Android launch readiness — October 14, 2026

**Status: source validation passed; device release acceptance incomplete.** This report does not authorize store submission or claim perfect phone behavior.

Source tested: milestone 3 baseline `369d80a` plus the milestone 4 changes committed with this report. Installed/delivered APK: 1.0.6, version code 9, build `4af87014-2a6f-40d6-8edf-b96af0d03d69`, built from `a012f06`. That APK predates upload recovery and HUB milestones 1–4. No replacement APK was built in this milestone. No USB device was connected.

## Repairs and release scope

- Me Post and Story now open the working HUB composers through a consumed `create` route parameter. Story previously opened a local-only placeholder publisher that dismissed selected media without publishing. Publication now uses the durable, authorized post/story paths and their existing retry behavior.
- User explicitly approved hiding Me's Reel and Highlight creation shortcuts for version one. Shared release switches hide those choices and guard stale actions/composer state. Implementations and existing media remain; no content was deleted.
- Live and Creators remain deferred by milestone 3. Core tabs remain Today, Fuel, Move, HUB and Me. Subscription structure and Me redesign remain separate approved work.
- Regression harness corrections: comment UI test lacked the subsequently added channel-management subscription mock; button scanning falsely flagged a nested error-handler callback as an empty top-level button action.
- Historical recall fixture setup was updated for server-assigned group send/join times. Two setup triggers are transactionally suspended only while privileged fixtures are seeded, then restored before authenticated checks. Deferred owner constraints are flushed before restoration. All fixtures roll back. A post-run query verified both production triggers enabled. No production schema, functions or policies were changed.

## Source and deployed results

| Check | Result and limit |
| --- | --- |
| TypeScript and both translation audits | Passed; existing English-match warnings unchanged: de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132. No new user copy in milestone 4. |
| Full regression set | 50/50 `test-*.js` suites passed, covering publication, media, Saved, likes/comments, chat/group/channel operations, links, notification dispatch, reminders, accounts and offline recovery. Native/device transport is mocked where noted by suites. |
| Navigation/control audit | Five tabs, registered literal destinations and nonempty button actions passed across 249 imported files. This proves wiring, not physical usability. |
| Fuel/Move/remaining navigation | Drawer, scanner permission/cancellation, nutrition, workout catalog/favorites/timer/save retry and restored navigation checks passed. |
| Mobile preflight | 85 passed, no failures. |
| Expo Doctor | 21/21 checks passed. |
| Strict technical integration smoke | 18 passed, no failures. Includes live deployed AI/food/location lookups where the smoke script performs them; existence checks are not treated as feature acceptance. |
| Android JS export | Standalone-config Metro/Hermes Android export succeeded, 4,753 modules. This is not a signed APK or device test. Local Sentry export warned about org/project settings supplied by EAS build environment. |
| Deployed authorization | 12 rolled-back fixtures passed: Saved, posts, photo stories, video story batches, private chat, bulk deletion/recall, forwarding, group management/invitations, channel engagement/management/discovery. |
| Notification scheduler | `peefit-notification-dispatch` active every minute; latest recorded run succeeded. This does not prove actual phone delivery. |

The initial bulk-recall failure was caused by fixture timestamps being overwritten by production group triggers, not an accepted expired recall in production. Corrected historical fixtures passed private/group expiry, direct-update rejection, ownership, recipient content clearing and account-only deletion.

## Visible-control acceptance matrix

| Area | Source audit/check coverage | Required phone acceptance |
| --- | --- | --- |
| Sign-in and account | Existing account/session guards, auth routes and integration configuration | Sign-in/out, expired session, password recovery, account switching; no previous account content visible |
| Today | Notifications, day selection, weight editor, recommendations, motivation and insight navigation | Save/reopen weight, date changes, permissions and restart; verify actual step source/status |
| Fuel | Meal add/edit/delete, photo/barcode/manual entry, meal/date filters, water, guidance and drawer controls | Persist/reload entries; denied camera, failed scan, retry and keyboard behavior |
| Move | Search/filters, catalog paging, favorites, exercise detail, timer/pause/sets, leave/save/retry | Save/reopen workout; interruption and repeated save do not duplicate activity |
| HUB feed | Photo/video/mixed publication, captions/audience, menu, swipe/viewer, likes/comments, repost/share, interests | Camera/gallery publication, reload and second-account visibility; all attachments playable |
| Stories | Durable camera source, preparation/upload/publish, cancellation, retry, stable batch IDs, audience, expiry, progress/hold | Camera photo and five-minute video on mobile data; note actual bytes/progress/time. Foreground/background/restart, audio, ordered segments and timing |
| Saved/profile | Shared collection, per-item failures, removed media, private bookmarks, real engagement and pagination | HUB/profile/Me show the same saved records; restart/unsave; cross-account privacy |
| Private/group chat | Send/receive, offline outbox, lost acknowledgment, voice/albums, recall/delete/forward, member roles/settings/QR | Two-account actual delivery and playback, restart, leave/removal, QR share/scan/sign-in/join |
| Channels | Discovery/search, joins/requests, publication/playback, comments/likes/Saved, menus, links, moderation and counts | Owner/member/nonmember flows; shared links, access after removal and actual notification delivery |
| Me/tools | Profile/edit/avatar, Saved, settings/analytics connections and existing routes; working Post/Story creation | Edit/reopen profile, photo permission, Settings/tool navigation, correct create menu and large text |
| Notifications/reminders | Server eligibility/mute, dispatch/retry and navigation; permission/scheduling regressions | Foreground/background/normally closed delivery, denied permission, tap correct target, stale/recalled target handling |

Static control checks and service regressions do not certify every screen's physical taps, layout, performance or platform behavior. Run the matrix on the replacement APK before release.

## Remaining release blockers and next gate

1. Separately approve a replacement standalone Android APK containing all repairs. Proposed version 1.0.7/code 10; final artifact/signature/version/native-module verification must be recorded after build. OTA remains disabled; install over the existing app without clearing data.
2. Complete two-account phone matrix above, including mobile-data publication and recipient playback. Record APK/build ID, device/Android version, network, permissions and outcomes. Failed critical cases remain blockers until repaired and retested.
3. Review subscription structure and Me in their separately approved work. This audit does not certify purchasing, entitlement restoration or store billing readiness.
4. Complete store submission/artwork/privacy/support/release configuration review. Passing source checks is not store approval, and no approval date is guaranteed.

No remaining confirmed source security/publication blocker was found by these checks after the scoped repairs. Device behavior and the separately planned billing/release work remain unverified; the app is not yet marked launch-ready.
