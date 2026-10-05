# Chat sub-milestone 2: reliability

Implemented after accessibility (18ed6fd) and localization (e395331). The original paused implementation remains preserved on remote branch `wip/chat-reliability-submilestone-2` at ef00748. This milestone integrates and completes that work on main without rewriting either prior milestone.

## Delivered behavior

- Private and backend group conversations load timestamp-and-ID cursor pages, preserving PostgreSQL microsecond precision. Older history and search-result navigation retain message identity and scroll position.
- Account/thread scoped storage retains the latest 200 confirmed messages, outgoing queue, user state, and composer text. The inbox has an account scoped cache. Older history remains available from the server; it is not all downloaded for offline use.
- Text, location, and private-chat attachments are saved before the composer clears. Attachments are copied from picker cache into private app storage. Failed sends retain their client IDs, support retry/removal, and retry on successful synchronization.
- Stable message IDs and upload paths prevent duplicates after ambiguous network responses. A committed message remains successful when ancillary thread metadata updates fail.
- Realtime updates/deletes, reconnects, foreground changes, and a 30-second foreground refresh reconcile recalls, clear/delete cutoffs, muted state, and read receipts. Failed loads retain cached content. Late responses cannot update a disposed conversation or overwrite newer inbox/search results.
- Retry controls retain accessible labels, busy/disabled states, touch targets, and translated status/error copy in all 11 supported languages.

## Validation

- `npm run typecheck`: passed.
- `npm run test:chat-reliability`: 24 passing behavior scenarios exercising production controllers, query construction, send logic, realtime handlers, and media delivery with injected storage/network failures. Covers restart, queue hydration, lost acknowledgement, disk-full handling, concurrent retries, same-timestamp pagination, stale-page races, history search, corrupt cache, read-state idempotence, account isolation, and attachment retry/cleanup. These tests do not mutate live Chat data.
- `npm run audit:translations`: passed; focused Chat audit verifies 420 keys across 11 languages. The general audit reports 10 existing warning summaries for broader app translations.
- `npm run integration:smoke`: 18 passed, zero warnings or failures. This checks configured backend integrations and is distinct from the controlled Chat failure tests.

## Remaining milestone gates

Physical Android/iOS acceptance, including actual airplane-mode/relaunch behavior and native screen-reader interaction, remains sub-milestone 5. No APK, EAS build, or OTA publication is part of this change. Voice messages require separate approval and native dependency/permission validation.
