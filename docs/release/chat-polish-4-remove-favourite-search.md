# Chat polish item 4: remove Favourite and Search

Removed Favourite and Search from the shared private/group message-actions popup, along with their unused action handlers, action types and icon imports. Remaining actions keep their existing order and eligibility rules. No stored messages or preferences were deleted; ordinary inbox search remains available.

Validation: TypeScript, translation audits (11 languages, 509 chat keys), chat bulk-action and inbox/modal-focus regressions passed. Strict integration smoke: 18 passed, zero warnings or failures. Ten existing app-wide translation warning summaries remain unchanged. No new copy.

Phone verification remains pending: long-press sent/received text, photos, albums and voice notes in private/group conversations; verify the two removed actions are absent, the remaining actions work and outside-tap dismissal still works. No APK built. Item 5 requires user approval.
