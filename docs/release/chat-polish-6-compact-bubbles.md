# Chat polish item 6: compact conversation bubbles

Private and group messages now use tighter horizontal/vertical padding, 12-point corners with a small directional corner, regular-weight body text, compact date/quote styling, and six-point row spacing. The timestamp and delivery indicator share a compact aligned metadata row. Sent bubbles retain Peefit purple; received bubbles remain white on the cream conversation background. Timestamp contrast is increased on sent messages.

Body text remains 14 points with a 20-point line height and normal system font scaling. Message options and actionable failed-send controls retain their 48-point targets. Existing media previews, voice controls, composer behavior, selection and recall rules remain in place.

Validation: TypeScript, translation audits (11 languages, 509 chat keys), all 41 reliability scenarios, inbox/modal-focus and bulk-action regressions passed. Strict integration smoke: 18 passed, zero warnings or failures. Ten existing app-wide translation warning summaries are unchanged. No new copy or database changes.

Phone visual verification remains pending: short/long text, larger system text, quoted/recalled messages, media/voice/location/shared posts, both participants, private/group conversations, selection and failed-send retry. No APK built. This completes the six approved chat-polish source items; device acceptance remains separate.
