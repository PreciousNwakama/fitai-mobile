# Screenshot repairs milestone 6 — private chat profile wording

Updated the existing `chatUi.viewProfile` copy to **View user profile**, with equivalent
wording in all 11 languages. This reuses the already implemented normal UserProfile
route and menu; it does not reintroduce a separate creator destination. The private
header continues to show only the recipient name, with genuine recovery status when
needed. Group Info behavior is unchanged.

Verified thread metadata now takes priority over stale recipient hints. The display
name uses loaded recipient identity rather than an outdated route label. Loaded
identity is scoped to account/thread/recipient, so old identity does not carry into
another conversation or account while refreshing.

Passed TypeScript, both translation audits, private menu/recipient regression tests,
chat header status, destination resolution, microphone touch gestures and all 31
voice behavior/native configuration scenarios. Menu tests execute production handlers
for the recipient profile route, group preservation, outside dismissal and Android
Back, and check all 11 translated values. Existing translation warnings remain:
de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132.

No backend changes or microphone implementation changes. The committed tap/hold voice
repair remains included in source for the next APK. Phone checks remain pending on a
separately approved replacement APK: correct recipient profile, menu dismissal,
name-only private header and tap/hold recording. Installed APK 1.0.7 does not contain
these repairs. No phone-verification claim.
