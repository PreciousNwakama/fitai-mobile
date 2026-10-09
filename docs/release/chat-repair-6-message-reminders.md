# Chat repair 6: message reminders

## Implemented

- Android opens one controlled date/time dialog. Native OK accepts that value; Cancel keeps the previous value. Closing the sheet dismisses the active dialog and ignores late callbacks.
- The sheet's Set button waits for notification permission, native scheduling and account-scoped storage before showing success. Duplicate presses are blocked. Past times and scheduling/storage failures retain the selection for retry; denied permission offers device Settings.
- Reminders use a dedicated Android notification channel and a date trigger. Stored records include the native notification identifier and account/thread/message target. A storage failure cancels the newly scheduled notification.
- Notification taps are handled for an already running app and cold start, after authentication/navigation are ready. Targets are validated and opened only for the matching account, with the relevant message focused.
- New reminder copy covers all 11 supported languages.

## Validation

- TypeScript and translation audit passed. The audit retains 10 pre-existing app-wide localization warning summaries; Chat localization passes with 462 keys across 11 languages.
- Reminder regression tests passed: production picker OK/Cancel, single-dialog behavior, late callbacks, date/time merging, permission denial, past time, scheduling/storage errors, rollback, account-scoped persistence and notification target validation. Production service tests verify channel/permission/scheduling order, date trigger and notification payload.
- Expo dependency compatibility passed. Strict integration smoke passed: 18 checks, zero warnings or failures.

## Phone acceptance remains pending

No APK was built or OTA published for this milestone. The installed APK disables OTA, so these changes require an approved replacement build before phone acceptance.

Verify repeated OK/Cancel, permission denial/recovery, future-time validation, actual foreground/background/normally closed delivery and notification navigation on the phone. Android permissions, battery management and scheduling restrictions can delay delivery; exact-to-the-second delivery is not promised. Explicit cancellation of all scheduled notifications also cancels message reminders.

Stop after this milestone's commit/push and wait for feedback before item 7 (Forwarding).
