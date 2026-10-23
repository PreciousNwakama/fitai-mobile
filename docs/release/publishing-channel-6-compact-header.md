# Milestone 6 — compact channel identity

Removed the channel detail cover image, overlay, fixed-height banner and absolute
identity positioning. Stored covers and channel photo/content records are untouched.
The safe-area navigation row contains Back and the existing channel menu, followed
by the publication strip. The scrolling content starts with the channel avatar,
wrapping name/verification badge, handle and localized member count on cream.
The menu has an optional light presentation for readable purple controls here;
other menu surfaces retain their existing appearance and actions.

Description, badges, role-dependent dashboard/publish/join/share actions, feed and
pagination remain. Action rows wrap; identity text has flexible width and no fixed
banner height. The publish floating button uses bottom safe-area spacing, and the
feed has matching bottom clearance so its final controls are not covered.

Passed TypeScript, both translation audits, channel photo/inbox regressions and
publication queue tests. No new copy, backend changes or APK build. Existing
translation warnings unchanged: de152, es8, fr145, hi133, it151, ko133, pl138,
ru133, tr134, zh132.

Phone layout acceptance remains pending on a separately approved replacement APK:
owner/moderator/member views, long channel names/handles/descriptions, larger text,
small screens and Android gesture/three-button navigation. Confirm Back/menu,
publication status, join/share/dashboard/publish and final feed controls remain
accessible. Source checks are not physical-phone layout verification.
Milestone 7 has not started.
