# Image 6: profile notification bell

Scope: repeated profile-bell visits, notification refresh lifecycle, and notification preference failure handling. Images 7–9 remain outside this milestone.

Both the member/creator profile and Me header now permit one notification navigation per focused visit. Returning to the profile resets the guard, so the third and subsequent legitimate visits remain available.

Notification requests coalesce realtime bursts, ignore completions after screen disposal, and retain visible rows on refresh failure. Loading notifications no longer waits for push dispatch. Recoverable errors and Retry stay inside the notification screen; failed loads no longer show a misleading empty success state. Unsafe remote text fields are normalized before rendering. Unused sample notifications were removed.

Reminder switches prevent overlapping writes. Remote preference errors are checked before local storage is updated. Creator-alert requests catch rejected promises and restore the switch on failure. Error messages are translated in all 11 supported languages.

Validation: TypeScript, translation audits, online Expo dependency compatibility, notification request regression tests, and integration smoke tests (18 passed). Existing general translation warnings remain unchanged.

The exact third-tap Android crash has not been reproduced: no device crash stack was supplied. Physical acceptance is pending. Source changes require a replacement APK before they can be checked on the installed phone; this milestone creates no APK or OTA.

Device acceptance: open Notifications from the same profile, return, and repeat at least ten times; rapidly tap the bell; repeat with network disabled/restored; verify Retry preserves existing rows; toggle creator alerts and reminder switches during failed requests; confirm the screen remains usable and preferences agree after reopening.
