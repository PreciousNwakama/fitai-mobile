# Chat 4A accessibility

Implementation milestone: accessibility only, based on `efd6138` (contact directory and discovery).

## Changes

- Inbox and directory: named search and icon controls; selected tab states; unread, pinned, and muted descriptions; a Chat options accessibility action equivalent to swipe/long press; separate contact and friend-request buttons with disabled/busy states.
- Conversations: named profile, menu, attachment, composer, selection, and reply controls. Every message has an options button, which toggles selection when selection mode is active. Attachment, location, and shared-post controls remain separate accessibility elements.
- Group chat: named controls, channel selection and reaction states, disabled empty composer, and attachment controls on their own row so larger targets leave room for message entry.
- Interactive controls use at least 48-point targets, including the independently scrollable alphabet index. Message-action, inbox-action, and location sheets scroll when space is limited.
- Shared native modal handling focuses a named close button on show, supports accessibility escape and Android Back, dismisses the keyboard, isolates modal content, and restores focus to a screen landmark on dismissal.
- Search result counts, newly received/sent messages, selection counts, reply context, and location selection expose status information. Existing history is excluded from new-message announcements.
- Map pin placement has North/South/East/West buttons equivalent to tapping the map.

## Checks

- `npm.cmd run typecheck`: passed.
- `npm.cmd run audit:translations`: passed with 10 existing English-fallback warnings (de, es, fr, hi, it, ko, pl, ru, tr, zh).
- `npm.cmd run integration:smoke`: 18 passed, zero warnings, zero failures. This script checks existing technical integrations; it does not run TalkBack/VoiceOver UI tests.
- Source review: control names/states, separate nested interactive controls, traversal order, modal focus callbacks, keyboard tap handling, and target dimensions.

TalkBack/VoiceOver traversal, focus restoration timing, large-font layouts, native date/video controls, and keyboard behavior still need physical-device acceptance in sub-milestone 5. No device acceptance, APK, EAS build, or OTA publication was performed for 4A.

## Remaining sequence

1. 4B localization: every supported Peefit language, including new accessibility strings.
2. Reliability: resume paused work preserved on remote `wip/chat-reliability-submilestone-2` at `ef00748`. It remains partially implemented, not completed. Retry controls introduced there must receive accessibility semantics when that work is resumed.
3. Voice messages: recording, upload, playback, permissions, cancellation, and native dependency validation.
4. Device acceptance: explicit build/OTA approval required.

Each sub-milestone requires its own checks, commit, push, and approval before starting the next one.
