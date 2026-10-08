# Image 5A/5B: local inbox visibility and new-chat recovery

Implemented only Image 5. Image 6 awaits user feedback.

## 5A: conversations with local activity

- Account-scoped, serialized local inbox storage merges drafts and pending/sending/failed messages with server conversations without duplicate rows. Local edits refresh the visible inbox without making network requests on each keystroke.
- The outbox publishes its local summary before sending and after state changes. A secondary index failure does not discard the authoritative outgoing queue or prevent its delivery.
- Drafts are indexed while messages are loading. Hydration readiness prevents overwriting a saved draft with an initial empty value.
- Existing UUID-thread drafts and outgoing caches from the earlier APK are imported on first index load. Other accounts' keys are excluded.
- Server metadata, unread counts and archive state are respected. Confirmed clear cutoffs filter old previews/queue entries, and explicit inbox deletion forgets its local entry.
- Draft labels are translated across all 11 supported languages; status/attachment previews reuse localized Chat copy. A missing cached recipient is omitted from navigation so verified thread metadata can resolve it.

## 5B: tapping the plus button

- Modal focus uses the installed React Native host-reference accessibility API, only when a screen reader is active. Missing native targets, late removal and API failures are caught instead of escaping into the app error boundary.
- Directory name ordering falls back safely if the native Intl collator is unavailable.
- The new-chat drawer mounts only while open. A drawer-specific error boundary provides Retry/Close for render failures while preserving the underlying inbox.

The exact phone crash stack was not captured. These are implemented guards and recovery paths, not a claim that an unobserved native crash has been reproduced or proven eliminated.

## Checks and phone acceptance

`npm run check` passes (448 Chat keys across 11 languages; existing broader warning summaries unchanged). New inbox/focus tests cover local statuses, restart, legacy import, account isolation, stale metadata, clear/delete, serialized edits, offline inbox, missing Intl, and failed native focus. The reliability suite passes 35 scenarios; voice/native checks pass 23; integration smoke passes 18.

Physical acceptance remains pending on an APK containing these commits: create a draft and return immediately during loading; send offline, restart, then retry online; verify one reconciled row and correct user/status; switch accounts; clear/delete; open/close plus twenty times, test offline search, group/broadcast transitions and TalkBack focus. No APK or OTA is published by this source milestone. Installed APK 1.0.4 does not contain these changes.
