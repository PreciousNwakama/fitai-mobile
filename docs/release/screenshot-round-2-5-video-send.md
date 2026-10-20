# Screenshot repair round 2, milestone 5: video sending and storage errors

Confirmed source defects: enqueue persisted the full conversation history together
with every outgoing record, so a large/failed history-cache write could reject a
send. Both active chat screens also labelled every enqueue/staging error as local
storage unavailable. Those were code findings; the original phone failure has not
yet been reproduced on an attached device.

Outgoing records now use a separate account/conversation-scoped v2 outbox. History
is bounded and cached independently; cache size or write failures cannot reject an
otherwise durable outgoing message. Legacy pending records are migrated before
rewriting history. Unreadable legacy caches are preserved for later recovery.
Unreadable outboxes cannot be overwritten; storage recovery merges earlier work.
Lost local-write acknowledgements are checked against the saved record. Staged
files are retained when persistence is uncertain. Group revocation and inbox
recovery understand the new key.

The composer clears only after durable queue acceptance, retaining edits made
during enqueue. Identical composer retries reuse the same message ID. Captions,
ordered selections, original clips and prepared outputs remain available across
failed sends/restarts. Pending messages display preparation, upload percentage and
server confirmation in their destination conversation. Failed messages retain safe
stage/code/status diagnostics and retry using their original ID. Existing server
acknowledgement checks and committed-send lookup prevent duplicate delivery after
a lost response. Staging, persistence, preparation, upload and insertion errors
now have distinct localized feedback in all 11 languages.

Inspected the deployed private message_media bucket and message/storage policies.
Its existing upload limit is 16 MB, with video/mp4 accepted. Native preparation
continues to target that limit while preserving full duration/audio/orientation;
the 100 MB HUB/post limit is unchanged. No backend policy, schema or storage-limit
change was required. Rolled-back deployed media authorization fixtures passed for
owner/admin/member photo/video/location persistence and recipient/media access,
with nonmember access denied. Fixtures do not constitute actual video transfer
or phone playback verification.

Passed TypeScript and both translation audits (630 chat keys, 11 languages), 52
production-controller/service reliability scenarios, inbox, destination migration,
forwarding compatibility, full-video preparation, group cleanup/revocation and
hidden-recording regressions. Added scenarios cover independent history failure,
legacy queue migration, unreadable legacy cache preservation, lost local storage
acknowledgement, storage-read recovery and destination preparation progress.
Existing translation warnings remain: de 152, es 8, fr 145, hi 133, it 151,
ko 133, pl 138, ru 133, tr 134, zh 132.

Phone acceptance remains pending a separately approved replacement APK: exchange
captioned videos in private/group conversations between two accounts; observe
preparation/upload/confirmation, full clip playback and server persistence; repeat
with mobile data, restart, interrupted upload, denied file access and retry. No
APK was built, and the installed APK is unchanged. Forwarding UI/worker changes
remain milestone 6; the broader performance project is still deferred.
