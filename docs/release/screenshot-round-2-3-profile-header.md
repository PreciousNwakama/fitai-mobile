# Screenshot repair round 2, milestone 3: compact profile header

Both UserProfile and CreatorProfile routes use CommunityProfileScreen. That screen
now starts with a cream safe-area navigation row and a lavender Back button,
followed immediately by the avatar/name/handle card. The cover-image/gradient
banner and top notification button are no longer rendered. Negative banner/card
and avatar offsets are removed. Compact or larger-text layouts stack identity
information and give the name/handle full available width.

The statistic is now Post/Posts with count-aware copy in all 11 languages,
including Polish and Russian plural categories. Its existing total of authorized
posts and reposts is unchanged. Stored cover images, profile loaders, permissions,
bio, badges, profile actions, creator alert preferences, QR access, post/repost
opening and the owner's private Saved tab remain intact. Other notification entry
points and all five bottom tabs are unchanged. Follow/friend behavior belongs to
milestone 4 and was not changed here.

Passed TypeScript and both translation audits. New production-component regression
checks exercise own/other member/creator route variants at ordinary, compact and
large-text settings: first content is identity rather than a banner, no cover or
bell renders, Back/fallback navigation works, counts/reposts and actions remain,
Saved stays owner-only, and real i18next plural resolution works in 11 languages.
Existing profile engagement, Saved grid and private-chat profile menu regressions
also passed. Source structural checks are not physical layout verification.

Existing translation warnings remain unchanged: de 152, es 8, fr 145, hi 133,
it 151, ko 133, pl 138, ru 133, tr 134, zh 132. No backend changes or authorization
policy changes were needed, so no database migrations or fixtures were run.

Phone acceptance awaits a separately approved replacement APK: confirm the compact
header, no top bell/banner, long names/bios, large text, Back navigation, profile
actions, QR and Saved privacy with two accounts. Installed APK 1.0.8 is unchanged.
No APK was built and milestone 4 was not started.
