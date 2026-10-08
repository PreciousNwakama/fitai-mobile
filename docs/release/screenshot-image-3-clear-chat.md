# Image 3: clear chat history

Only the clear-history correction is implemented in this milestone. The original phone error was generic and its exact server response was unavailable; this record does not claim that response was reproduced.

Changes:

- `clear_chat_history(uuid)` authorizes the authenticated participant and stores a monotonic server cutoff for that participant only. It preserves pinned/muted/archived preferences, resets marked-unread, and never deletes the other participant's messages.
- Both inbox and conversation clear actions use this RPC instead of a device timestamp/direct preference upsert.
- A confirmed cutoff is stored separately from the conversation cache so clearing from the inbox also applies during an offline reopen. Cache failures after server confirmation are reported separately from server failures.
- The conversation applies the confirmed cutoff immediately, persists filtered history, removes old unsent queue entries, and preserves sends already in flight. Late history requests cannot restore messages before the cutoff. Newer messages remain visible.
- Repeated clear confirmation is guarded while the request is active. Server failures leave visible history intact and surface the actual error rather than assuming every failure is a connection problem.

Backend migration `20261016000000_clear_chat_history.sql` is applied and recorded in linked migration history. `supabase/tests/chat_clear_acceptance.sql` passes for private/group access, peer history preservation, unrelated preferences, server cutoff, repeat clear, outsider rejection, and newer messages. All test fixtures are rolled back.

Validation: 32 reliability scenarios, TypeScript, translation audits with existing general warnings unchanged, Expo compatibility, 18 integration smoke checks, and whitespace check.

Physical acceptance is pending on an APK containing this commit. Verify clear from both entry points, refresh, restart/offline reopen, recipient history, new messages, and failure recovery. Existing APK 1.0.4 does not use the new operation. No APK or OTA is published by this source milestone. Image 4 remains pending user feedback.
