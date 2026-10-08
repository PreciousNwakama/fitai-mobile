# Image 4: sending and conversation presentation

Implemented only the Image 4 correction; Image 5 remains pending user feedback.

Sending uses the stored conversation to resolve its actual private recipient or group target, rather than trusting a possibly stale screen recipient. Stable message IDs and lost-acknowledgement reconciliation remain intact. Failure classifications are saved with pending messages; permission/session/unknown failures no longer assert that the phone is offline. An unsuccessful head-of-queue message cannot create an automatic retry loop merely because later messages are pending.

Presentation changes:

- Timestamp-adjacent indicators for queued, sending, failed, server-saved, and read messages. A server acknowledgement is shown as sent, not proof of device delivery.
- Tap a failed bubble/indicator to access Retry, remove pending message, and Cancel. Oversized failure instruction/button rows and disabled pending-message options buttons are removed.
- One compact composer row with attachments, expanding text input, microphone, and a send button when text/media is ready.
- Recording/preview controls remain mounted while expanding, preserving the native recording lifecycle. Existing permission, cancellation, preview, and send safeguards remain.
- Camera/photo/video/location choices open in an accessible attachment drawer with 48px-or-larger controls, backdrop/back dismissal, keyboard dismissal, and picker error handling.

Validation: 34 reliability scenarios, 23 voice/native configuration scenarios, TypeScript, translation audits (existing broader warnings unchanged), Expo compatibility, 18 integration smoke checks, and whitespace checks. `supabase/tests/chat_send_acceptance.sql` passes with authenticated sender/recipient roles for private delivery, duplicate-ID rejection, incorrect-recipient rejection, and read receipts. Fixtures are rolled back.

The screenshot's exact failing phone request was not captured, so this change does not claim every possible delivery failure is eliminated. Physical testing is pending: verify successful delivery between two accounts, failed/retried messages without duplication, keyboard and large text layout, attachment choices, microphone recording/preview/cancel, and leaving the conversation. No APK or OTA is built/published by this source milestone; the installed 1.0.4 APK does not contain these changes.
