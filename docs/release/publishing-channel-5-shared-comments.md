# Milestone 5 — shared HUB/channel comments

Extracted the HUB comments sheet into a shared native component; its old import
remains a compatibility re-export. Channel posts now use the same drawer, avatars,
emoji shortcuts, reply threads, likes, editing, deletion confirmation/rollback and
pin presentation. Separate channel adapters enforce membership/settings and expose
loading, retry and pagination. Managers can moderate; members can edit/delete their
own comments. Disabled comments block replies, edits and new likes while retaining
read access, permitted removal and unlike actions. New copy covers all 11 languages;
affected shared errors/placeholders reuse existing localized copy.

Inspected deployed comment schema, policies, triggers and channel-access functions.
Migration 20261109000000 adds nullable same-post root-parent references with cascading
deletion, pin metadata, comment likes, authenticated action/page RPCs and realtime
likes. Existing flat comments remain unchanged. Server-derived identities, private
channel visibility, role checks, text limits, disabled settings and immutable comment
ownership remain enforced. Direct editing policy also respects disabled settings.
Comment creation times place replies after parents; chronological cursor pages keep
microseconds intact so pagination cannot orphan or skip replies.

The controller preserves IDs across lost add acknowledgments, serializes desired like
states, retains pagination, tombstones confirmed deletions against stale reads and
restores failed deletions. Account/unmount checks reject late responses. Realtime
instances register callbacks before subscribing and remove only their own instance.
Legacy channel-post menus and engagement actions remain intact.

Passed TypeScript, both translation audits, shared comment deletion/like regressions,
channel engagement and new production channel-controller tests. Tests cover emoji
retries, replies/edit/pin, desired likes, cascade rollback, stale pages, realtime
deletion and account isolation. Migration plus authorization fixture passed in a
rolled-back transaction before deployment. Applied/recorded migration; repeated
threaded-comment and existing channel-engagement authorization fixtures afterward.
Temporary users/content/likes and policy test mutations were rolled back.

Existing translation warnings unchanged: de152, es8, fr145, hi133, it151, ko133,
pl138, ru133, tr134, zh132. No APK built. Physical phone acceptance remains pending:
two accounts comment/reply/like, edit/delete/reopen, exercise manager moderation and
disabled comments, test keyboard/larger text and reconnect/account switching, then
verify persisted server state. Source/database fixtures do not establish native
phone completion. Milestone 6 has not started.
