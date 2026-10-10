# Chat polish item 2: conversation menu dismissal

The private/group conversation header menu now uses a transparent full-screen touch layer. Tapping outside closes the menu and consumes that tap, so it cannot also send a message or navigate. Menu actions remain available, and an overlaid three-dot button preserves the toggle. Android Back closes the menu before leaving the conversation. The underlying header is hidden from accessibility while the menu is open.

Validation: TypeScript and translation audits passed (11 languages, 509 chat keys; ten unchanged app-wide warning summaries). Chat header and inbox regression checks passed. Strict integration smoke checks passed: 18 checks, zero warnings or failures. No new copy or messaging/backend changes.

Phone acceptance remains pending: outside taps over history, header and composer; repeated three-dot toggles; each menu action; keyboard open/closed; private/group conversations; Android Back and screen-reader navigation. No APK was built. Item 3 requires user approval.
