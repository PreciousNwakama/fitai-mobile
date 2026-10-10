# Screenshot repair 9: flat chat lists

Source implementation completed on 2026-10-10. Phone acceptance remains pending.

## Changes

Private, Groups and Archived share a flat list directly on the screen. The enclosing rounded card, background surface, clipping, elevation and 230-pixel minimum height were removed. Rows use the screen background, preserve separators and retain a compact accessible height. Empty states use content-driven spacing instead of a 260-pixel minimum height; loading uses compact vertical spacing.

Avatars, unread counts, pinned/muted indicators, delivery/draft previews, timestamps, swipe actions, long-press actions, tab selection and search behavior are retained. Flexible row text and tab labels remain compatible with narrow screens. No new copy or database changes were introduced.

## Verification

- TypeScript passed.
- Translation audits passed: 505 chat copy keys across all 11 supported languages. The ten existing general warning summaries are unchanged.
- Existing chat-inbox regressions passed: draft/outbox visibility, statuses, restart, account isolation, server reconciliation, clear/delete, serialized edits, offline inbox and safe modal focus.
- Production style inspection passed: no list card or row background/elevation/radius, no forced empty-state minimum height, separators and accessible row sizing retained, flexible row text and tab labels preserved. All three tabs use the same list renderer.
- Strict integration smoke checks passed: 18 checks, zero warnings/failures. These service checks do not establish phone visual acceptance.
- Phone visual acceptance is pending for populated and empty Private/Groups/Archived tabs, narrow screens, search and swipe actions. No APK was built; a replacement APK requires separate approval because the installed APK disables OTA updates.
