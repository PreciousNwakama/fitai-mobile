# Chat repair 7: searchable forwarding picker

Single-message Forward and selection-toolbar Forward now open the same native searchable picker. It supports multiple people/conversations, existing groups and public contacts without a prior private chat. Search uses the authorized directory and existing conversation service; duplicate people, self and the source conversation are excluded. Recipient choices survive search changes and have accessible checkbox states.

A forwarding batch is persisted per account before any delivery. Each destination/message receives a stable message ID. Destination threads are created/resolved using the existing authenticated path and checked before sending. Selected messages are delivered sequentially per recipient; confirmed messages and completed recipients are skipped on retry. Per-recipient progress/results remain visible. Unfinished work survives reopening/restart; users can resume it or cancel remaining delivery without undoing successful sends. No retry is reported as delivered from a local bubble alone.

Source messages are read through the authenticated, user-visible message lookup. Recalled/unavailable sources fail safely. Albums retain all ordered attachments and one caption; voice, single attachments, text, location and shared posts retain their payloads. Media is downloaded through authorized source renewal and copied/uploaded under the destination's own thread/message paths before atomic publication. Reusing source-thread private URLs is avoided. Lost acknowledgement recovery checks the existing stable message ID before accessing media again.

## Validation

- TypeScript, Expo compatibility and translation audits passed. Chat copy includes 465 keys in all 11 supported languages; the 10 existing app-wide localization warning summaries are unchanged.
- Forwarding regressions passed: recipient merging/search, new contacts, source/self exclusion, ordered delivery, multiple destinations, partial failure/restart, stable retry IDs, storage-before-send, repeated-send guard, full album/one caption, voice/shared content, destination media payload, lost acknowledgement and recalled source rejection.
- Existing bulk-action regressions and all 39 Chat reliability scenarios passed.
- Strict integration smoke passed: 18 checks, zero warnings/failures.
- Rolled-back live database acceptance under two existing account identities passed new authenticated private destination creation, recipient-visible ordered three-photo album/one caption, destination media access, source history/media isolation and source-path reuse rejection. This checks deployed authorization, not phone rendering or actual file transfer through the mobile client.

## Phone acceptance pending

No APK or OTA was built/published. The installed APK disables OTA and requires an approved replacement build to test these changes. Test long-press Forward and multi-selection, new contacts, groups, multiple recipients, albums/voice/attachments/shared posts, actual recipient playback, offline interruption, reopening/restart and retries without duplicates. Shared content remains subject to its existing access rules. Unsent or recalled/deleted source messages cannot be forwarded as delivered content.

Item 7 stops after commit/push for user feedback.
