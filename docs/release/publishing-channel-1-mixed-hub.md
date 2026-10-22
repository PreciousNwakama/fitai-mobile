# Milestone 1 — mixed HUB publication recovery

Inspected deployed publish_community_post, post/media RLS and community-media bucket:
100 MB per file and JPEG/PNG/WebP/HEIC/HEIF/MP4/QuickTime remain supported.
The original deployed mixed-media fixture passes; the screenshot's exact device
failure is not yet reproduced. Confirmed defects were random upload paths and no
stable publication ID, making interrupted attempts repeat uploads or publication.

The client now retains ordered source files in account-specific document storage
before uploading and persists an attempt ID/signature. An unchanged retry reuses
that attempt across service reloads, checks stable remote paths and retains completed
uploads. Changed payloads receive a new attempt. Confirmed publication clears its
attempt and retained sources; failure retains them. The visible composer continues
to retain caption, audience and selection; automatic draft restoration/independent
background queue belongs to milestone 3. Abandoned replacement attempts may leave
local retained files for a later retention policy; no unsent content is deleted.

The backward-compatible 20261108000000 migration accepts an optional post ID.
Transaction-scoped locking serializes retries; an existing owned ID returns its
original post without rewriting content. RLS and media-owner validation remain
unchanged. Older APKs without IDs keep their existing behavior. Account identity is
checked again before publication. Safe retention/preparation/validation/upload/
publication diagnostics exclude tokens, captions, paths and server error messages.
Existing translated retry copy is reused with a technical stage/code reference.

Passed: TypeScript, both translation audits; durable attempt restart/account/disk
failure checks; mixed-media publication, composer recovery and 17 upload recovery
scenarios. Pre-deployment migration/authorization fixtures rolled back successfully.
Applied and recorded the migration, then repeated the rolled-back fixture against
deployed functions: two photos/one video preserve order/caption and recipient media
access, same-ID replay returns the original, another account cannot reuse it, and
missing media leaves no partial post. Ten-media coverage also passed.

Existing translation warnings: de152, es8, fr145, hi133, it151, ko133, pl138,
ru133, tr134, zh132. No new translation keys or styling changes.

Phone acceptance remains pending on a separately approved APK: repeat the reported
two-photo/video Friends post with its actual source clip, verify recipient playback,
reopen after restart, interrupt/retry transfers and simulate lost acknowledgments.
Database storage fixtures do not exercise real codecs or device transfers. This
milestone improves confirmed recovery defects and diagnostics; it does not establish
that the screenshot's underlying device failure is resolved. Milestones 2–7 and
new APK creation have not started.
