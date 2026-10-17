# Screenshot repairs milestone 4 — private Saved grid and avatar consistency

Removed the top-right HUB Saved shortcut. Own profiles retain Posts / Saved / About;
other profiles retain Posts / About. Creator and member routes use the same profile
screen. Me's existing Saved entry remains available.

The profile Saved tab now uses a responsive square grid backed by the existing
account-scoped Saved collection and pagination. It includes HUB and channel bookmarks
in bookmark order, photo/video thumbnails, text gradients and video/album indicators.
Large text or narrow screens use two columns instead of three. Tiles open existing
authorized post viewers. Long press exposes Remove; screen readers also receive a
Remove action. Unavailable tiles retain visible Remove, while temporary failures keep
Retry. Removing a bookmark through another entry point removes its grid tile; failed
writes can reload the retained bookmark. No bookmark query, permission or data changes.

Shared ProfileAvatar now displays the supplied profile image or the existing fruit
fallback, including after an image load failure. HUB cards/composer, profile header,
story rail/viewer, chat header/inbox and group senders use it. Group aliases label
messages but no longer change the canonical-name fruit seed; Group Info follows that
same seed. Removed photos no longer fall back to a stale own-profile/header URL.
HUB refreshes after profile realtime updates and on focus; private chat reloads its
recipient identity on focus and account changes. Saved/HUB realtime lifetimes use
distinct channel instances to avoid reuse during pending asynchronous cleanup.

Source checks passed: TypeScript, both translation audits, Saved service and grid UI,
profile engagement, post media, HUB release/drawer, chat header/microphone gesture,
group directory/conversation, story composer/playback regressions. New grid tests cover
HUB/channel opening, media indicators, large text, unavailable removal, retry and
account isolation; shared avatar tests cover failed photos and a changed photo URL.

The deployed rolled-back Saved authorization fixture passed private bookmarks,
idempotent insert, owner unsave and restricted post visibility. No backend changes.
Existing translation warnings remain: de 152, es 8, fr 145, hi 133, it 151, ko 133,
pl 138, ru 133, tr 134, zh 132. No new copy.

Phone checks remain pending on a separately approved replacement APK: save → own
profile grid → authorized viewer → restart → unsave, second-account privacy, larger
text, pagination and matching photos/fruits after editing/removing a profile photo.
Installed APK 1.0.7 does not contain these repairs. No phone-verification claim.
