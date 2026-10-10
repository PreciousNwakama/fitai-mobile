# Chat polish item 3: message-actions outside-tap dismissal

The scrollable message-actions popup now places its dismissal touch target inside the scroll content, filling the available area. Previously the full-screen ScrollView covered the separate backdrop target. Tapping around the action card now closes the popup; the card consumes its own background taps and keeps action buttons usable. Existing Close, Android Back, accessibility escape and focus restoration remain available.

Validation: TypeScript, translation audits (11 languages, 509 chat keys), chat inbox/modal-focus checks and bulk-action regressions passed. Strict integration smoke: 18 passed, zero warnings or failures. The ten existing app-wide translation warning summaries are unchanged. No new copy or action changes.

Phone verification is pending: open from text and media in private/group conversations; tap below and beside the card; tap card gaps; use action buttons; repeat open/close; check scrolling on a small screen and Android Back. No APK built. Stop after this item; item 4 requires user approval.
