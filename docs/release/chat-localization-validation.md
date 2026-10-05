# Chat 4B localization

Localization implementation is complete on top of accessibility commit `18ed6fd`.

## Coverage

All 11 supported Peefit languages: English, Chinese, Spanish, French, German, Italian, Turkish, Russian, Hindi, Polish, and Korean.

- Inbox tabs, search, result sections, contact relationships, directory discovery, friend requests, thread actions, report reasons, confirmations, empty states, and status/error dialogs.
- Private and group conversation controls, composers, attachment labels, selection/reply context, message actions, forwarding, reminders, shared posts, and location sharing/navigation.
- Accessibility names, hints, modal headings/close buttons, unread descriptions, and announcements.
- Existing Chat sample copy and generic UI metadata respond to language changes. User-authored messages, names, handles, searched place names, and filenames remain content rather than translation keys.
- All 11 message-translation targets appear by their native names in a scrollable React Native picker. The existing translation server call is retained.
- Native i18next plural rules cover unread counts, selected messages, message-search matches, and member counts, including Polish/Russian few/many and French/Spanish/Italian many forms.
- Chat dates, times, numbers, coordinates, and reminder previews use the selected app locale. The shared locale formatter now also recognizes Turkish, Russian, Hindi, Polish, and Korean for coach context chips.
- Directory grouping and navigation support accented Latin names, Cyrillic, Devanagari, Hangul initials, and Chinese characters with locale-aware sorting.
- Coach drawer history timestamps, count labels, context units, and empty history previews are localized.

## Validation

- `npm.cmd run typecheck`: passed.
- `npm.cmd run audit:translations`: passed. It now also runs the focused Chat audit. The general audit retains 10 warning summaries for other feature copy and legitimate shared/borrowed words; they do not indicate missing Chat translations.
- `npm.cmd run audit:chat-localization`: passed for all 11 languages and 403 copy keys. Checks catalog coverage, English fallback detection with reviewed local loanwords, placeholders, encoding, untranslated JSX/dialog literals, and actual i18next rendering with English fallback disabled.
- Runtime checks exercise 0, 1, 2, 5, 11, 21, 22, 25, 101, and 1,000 across plural families, language changes, date/time/number formatting, non-Latin directory indexing, generic metadata translation, and user-content preservation.
- `npm.cmd run integration:smoke`: 18 passed, zero warnings, zero failures.
- `git diff --check`: passed.

Physical-device font/layout, TalkBack/VoiceOver, keyboard, and system-owned picker/media localization acceptance remains in sub-milestone 5. This milestone performs no APK, EAS build, or OTA publication.

## Next milestone gate

Reliability sub-milestone 2 remains paused and partially implemented on remote `wip/chat-reliability-submilestone-2` at `ef00748`. No pagination, retry, offline, or synchronization implementation from that branch is included in 4B.

After approval, resume reliability from its preserved work, integrate accessibility/localization into its UI, run its behavior checks, commit, and push separately. Voice messages follow reliability; physical-device acceptance stays last and requires explicit build/OTA approval.
