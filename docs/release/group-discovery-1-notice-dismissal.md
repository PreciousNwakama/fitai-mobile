# Group discovery milestone 1: dismissible notices

Adds a 48-point X control beside the group-chat notice. The notice itself still opens Group Info, where the full text remains available. No group content or settings are removed.

Dismissal is stored locally under an account/group-specific key and matched against the exact notice text. The same notice stays hidden after navigation and app restart on this device; different notice text appears again. Another account or group does not inherit the dismissal. This does not synchronize dismissal across devices, and republishing identical text is treated as the same notice.

Storage reads are scoped to the mounted account/group/content. Failed writes restore the notice and display existing localized retry feedback. Reuses Close, Group notice and group-management error translations in all 11 languages; no new copy.

## Verification

- TypeScript and both translation audits passed. Existing English-match warnings unchanged: de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132.
- Production-component regression: X, Group Info action, remount/restart, different account/group, changed text and persistence failure rollback passed.
- No backend schema or policy changes required.
- Physical phone acceptance pending: dismiss/reopen/restart, updated notice, two accounts, larger text and touch targets on replacement APK. No APK built in this milestone.

Milestones 2–4 are not started.
