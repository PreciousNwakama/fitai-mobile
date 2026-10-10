# Chat polish 1: Peefit styling

Source completed on 2026-10-10. Phone visual acceptance remains pending.

## Approved sequence

1. Match inbox tabs and conversations to Peefit styling.
2. Dismiss the conversation header menu by tapping outside or toggling the three dots.
3. Dismiss message actions by tapping outside.
4. Remove Favourite and Search from message actions.
5. Conceal recalled content and quoted/attachment content for sender and recipient.
6. Make message bubbles and spacing compact using the supplied WeChat reference.

Implement one item, run checks, commit and push, then wait for user approval. APK builds require separate approval. Only item 1 is completed by this change.

## Changes

Added a shared chat palette matching the HUB's Luminous Vitality colors: cream background, light surfaces, lavender controls, purple accents and dark readable text. Private, Groups and Archived tabs use the same palette, as do private/group conversations opened from those tabs. Outgoing bubbles and send controls use Peefit purple; incoming bubbles remain light. Header/composer surfaces, avatars, separators, selection indicators and attachment controls share these colors.

The flat inbox layout is retained. Bubble dimensions, padding, typography sizes, message/menu behavior and recall behavior are unchanged; compact sizing belongs to item 6.

## Checks

- TypeScript and translation audits passed: 11 languages, 509 chat copy keys, no new copy; ten existing general warning summaries unchanged.
- Existing inbox, compact header and bulk-action regressions passed.
- Strict integration smoke: 18 passed, zero warnings/failures.
- Production style inspection verified consistent inbox/conversation backgrounds and active accents, unchanged non-color layout properties, and 6.68:1 white-text contrast on outgoing purple bubbles.
- No database changes or APK build. Phone verification remains pending for populated/empty inbox tabs, private/group conversations, readability, media and composer controls. A replacement APK requires separate approval because the installed APK disables OTA updates.
