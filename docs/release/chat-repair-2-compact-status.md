# Chat repair 2: compact recovery status

Removed the large yellow chat-load banner and the separate read-status notice. Recovery now uses a short localized subtitle beneath the recipient name and an accessible 48px retry control in the existing header. Failed sends retain their individual bubble actions. Normal background refreshes do not replace the recipient subtitle with a loading indicator.

History and older-page failures are classified as connection, session, unavailable conversation or unknown; only connection failures set offline state. Successful loads clear stale failure state. Storage errors and pending read receipts have distinct compact text. Retry invokes the appropriate history, older-page, resolution or read-status operation. All six new strings cover all 11 supported languages.

Previously verified conversation metadata is cached per account/thread so a connection failure during reopening can still hydrate local history and the persisted outbox. This fallback is restricted to connection failures, matches the requested recipient/type, and never bypasses backend validation for sending or permits a permission/session failure to reuse cached membership.

Validation: TypeScript, Chat/general translation audits, Expo dependency compatibility, header-status tests, destination recovery tests, inbox tests and 36 reliability scenarios passed. Existing app-wide translation warnings are unchanged. Strict integration smoke results: 18 passed, zero warnings or failures.

Physical acceptance pending a separately approved replacement APK: confirm no full-width warning, compact connection/session/access status, usable composer and saved history during reconnect, individual failed-send retry, recovery removing stale status, and accessible header control. Item 3 has not started; stop for feedback.
