# Screenshot repair round 2, milestone 2: comment deletion

Comment deletion now confirms inside the existing comments modal rather than
opening a separate native alert over it. Reply/Edit/Delete controls have named
button roles and minimum 48-pixel action targets. Delete is available only for
the current author's persisted comments. Newly queued emoji/text comments show
Saving until their server ID is available. Confirmation supports Cancel, outside
tap and Android Back; its underlying drawer is hidden from accessibility focus.

Confirmation immediately hides the comment and its descendant replies. Duplicate
confirmation taps and duplicate HUB-hook requests share one deletion. Failures
restore affected rows while preserving newer unrelated likes and show an in-sheet
Retry action. Missing callbacks fail visibly. Account/post changes, closing and
unmounting invalidate stale UI callbacks. Confirmed account-scoped deletion
tombstones prevent late feed responses from restoring removed comments or counts.

The service scopes DELETE to comment, post and verified author, requests returned
IDs, rejects a still-visible undeleted row and accepts an already-absent retry.
The HUB and shared post-detail callers update comments/counts without relying on
a full-feed/media refresh after confirmation. Ancillary count-refresh failures
cannot turn a committed delete into a failed deletion. The shared detail viewer
also filters stale responses and forgets removed comment-like intents.

Before changes, deployed SELECT/INSERT/UPDATE/DELETE policies, DELETE grant,
constraints and triggers were inspected. The existing author-only DELETE policy
and ON DELETE CASCADE reply/like/pin relationships were sufficient. No migration
or permission change was made. New rolled-back fixtures passed author, post owner,
unrelated account and anonymous checks, emoji/text deletion, wrong-post isolation,
repeated delete, nested reply cascade and unrelated-comment preservation. Existing
comment-like authorization fixtures also passed. All fixture changes rolled back.

Passed TypeScript, both translation audits, new production comment-delete
service/component/detail-callback tests, existing comment-like UI/hook and intent
tests, Saved service/grid regressions and HUB release regression. Tests cover
duplicate actions, in-sheet confirmation/Back, pending IDs, account changes,
optimistic removal, rollback/retry, stale refreshes, descendant collection and
missing callbacks. Six new copy keys are translated in all 11 languages.
Existing translation warnings remain unchanged: de 152, es 8, fr 145, hi 133,
it 151, ko 133, pl 138, ru 133, tr 134, zh 132.

The exact reported phone tap failure was not reproduced on hardware; source and
deployed API tests do not constitute phone acceptance. A separately approved
replacement APK must verify emoji/text deletion from HUB and post detail, parent
and reply deletion, retry after disconnect, reopen/restart, larger text and keyboard
interaction on two accounts. Installed APK 1.0.8 is unchanged. No APK was built,
and milestone 3 was not started.
