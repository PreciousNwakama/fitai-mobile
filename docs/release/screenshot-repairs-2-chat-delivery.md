# Screenshot repairs milestone 2 — chat video and location delivery

## Confirmed findings

Read-only inspection of deployed message constraints, message/member RLS, storage
object RLS and `can_read_chat_object` confirmed that video and location types are
supported. Private recipients are resolved from the stored thread; group recipients
are SQL NULL. The deployed `message_media` bucket accepts MP4 and has a **16 MiB**
file limit. The chat pipeline previously renamed video inputs to MP4 without native
preparation and allocated a base64 string plus an ArrayBuffer for the upload.
Oversized videos therefore could not meet the deployed storage limit.

No schema, bucket limits or permission changes were made. HUB/channel 100 MiB limits
remain unchanged. No production content or bookmarks were removed.

## Source repairs

- Prepare chat videos through the existing native complete-duration H.264/AAC MP4
  pipeline, targeting the existing 16 MiB bucket limit. Shared preparation now accepts
  a caller-specific byte ceiling, with duration, audio and resolution validation.
- Keep the original queued clip and a durable prepared copy. Publish the prepared
  copy through a temporary file and move so interrupted copying cannot become a
  reusable partial clip. Retry uses the same post/message identifier and object path.
- Use the existing native streaming upload with stalled-transfer recovery rather
  than allocating base64 buffers. Preserve HTTP failure statuses and accept duplicate
  object conflicts on stable-path retries. Authorized signing still follows upload.
- Retain safe preparation/upload/insertion diagnostic codes and HTTP statuses with
  failed queued messages. Retry dialogs show the safe code beside localized feedback;
  protected error text, tokens, URLs and coordinates are not diagnostic fields.
- Keep an original insertion failure when its follow-up acknowledgement lookup also
  fails. Already-committed messages remain recoverable by stable ID, including when
  their local media has been removed.

## Validation

Passed TypeScript and both translation audits; unchanged existing English-match
warnings: de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132.
No new localized copy.

Passed production-code regression suites: chat reliability (47 scenarios), native
video preparation including the 16 MiB target, shared streaming uploads (17 scenarios),
voice (31 scenarios), forwarding, chat destinations and microphone touch gestures.
These cover stable retries, lost acknowledgements, offline/restart queue retention,
full location preservation, sanitized diagnostics and original/prepared media cleanup.

Deployed rolled-back SQL fixtures passed:

- `scripts/chat-location-delivery-acceptance.sql`: private location persistence,
  sender acknowledgement, recipient access, replies/read receipts and invalid receiver
  rejection.
- `scripts/chat-media-delivery-acceptance.sql`: owner/admin/member photo, video and
  location persistence, recipient/media authorization and nonmember denial.

Storage fixtures validate database authorization, not binary HTTP transfer or playback.
The screenshot's exact location failure was **not reproduced** by deployed SQL tests;
the new safe diagnostic preserves evidence if it recurs rather than assuming a cause.

## Phone acceptance still pending

Installed APK 1.0.7 does not contain these repairs. A separately approved replacement
APK must verify two-account private/group photo, complete video and location exchange,
actual recipient playback/map opening, mobile data, reconnect, restart and interrupted
acknowledgements. Videos too long to meet the unchanged limit without violating the
validated preparation floor fail recoverably with `MEDIA_TOO_LARGE`; clips are never
trimmed. This milestone is source/server checked, not phone verified.
