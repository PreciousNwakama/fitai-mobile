# Image 2: read-status synchronization

The screenshot warning means loading completed but saving read status failed. It does not establish a network outage or successful message delivery.

The deployed `mark_chat_read(uuid)` definition and schema were inspected. Authenticated acceptance against the linked database passed for an empty private thread, incoming private messages, repeated read marking without repeat writes, and outsider denial. Fixtures were rolled back. The phone's exact failing server response was not available; no backend cause is claimed and no schema change was made.

Implemented changes:

- Skip read requests for empty/outgoing-only conversations unless explicitly marked unread.
- Coalesce overlapping read requests while preserving a subsequent request for arrivals during an in-flight operation.
- Retry recognized temporary failures after 1, 5, and 15 seconds. Permission/unclassified errors are not automatically retried by this read operation. Existing foreground/periodic conversation synchronization can attempt again after a refresh.
- Stop retry timers when leaving a conversation and ignore late completions.
- Preserve history, outgoing queue, and independent load/storage errors when read marking fails. After retries exhaust, provide a compact read-status notice and a read-only Retry action instead of the large Wi-Fi warning banner.
- Remove the hardcoded Online label: no presence is asserted without evidence.
- Log only a diagnostic error code/classification, never message content, credentials, or user identifiers.

Checks: 29 production-controller/service reliability scenarios; TypeScript; translation audits (existing general warning summaries unchanged); Expo compatibility; 18 integration smoke checks; private read-status SQL acceptance; diff whitespace check.

Physical verification remains pending on a new APK containing this commit. Verify private unread counts across two accounts, empty conversations, temporary outages, persistent read failures, manual retry, and leaving during synchronization. This source milestone does not build/publish an APK or OTA. Image 3 remains pending user feedback.
