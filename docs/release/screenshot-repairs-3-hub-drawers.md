# Screenshot repairs milestone 3 — HUB drawers

Create, post and story drawers now reserve the device bottom safe-area inset plus
content spacing. Create options are scrollable for shorter screens and larger text;
post/story content retains its scroll and keyboard avoidance. Android keyboard
avoidance uses no artificial vertical offset.

Post dismissal routes share a handler: outside tap, Close and Android Back cancel
preparation/upload and retain caption, ordered media, audience and premium setting.
The old hidden-sheet reset was removed; successful publication clears the draft.
Existing selections prevent automatically reopening the picker when resuming a draft.
Composers remount on account changes, isolating in-memory selections.

Publication exposes an explicit commit boundary from the existing post service through
the HUB hook. Cancellation is checked immediately before the boundary. Once committing,
dismissal remains blocked until the server result; publication is not reported as
cancelled. Story dismissal likewise cancels preparation/upload, preserves its durable
batch draft and caption/audience, and protects its existing publishing phase. Expected
cancellation does not show a false publication-failure alert.

Android native camera/library picker configuration and dismissal are unchanged.
System-picker Back returns to the Peefit composer; this must still be confirmed on
the replacement APK.

Passed: TypeScript, both translation audits, production drawer dismissal tests,
post composer recovery/publication, story composer/batches, legacy composers, native
video preparation, shared uploads and HUB release visibility regressions. Existing
translation warnings are unchanged: de 152, es 8, fr 145, hi 133, it 151, ko 133,
pl 138, ru 133, tr 134, zh 132. No new copy or backend permission/schema changes.

Phone verification pending on a separately approved replacement APK: photo and video
entry points, Post/Story Create options, outside/Close/Back dismissal, draft reopening,
upload cancellation and commit protection, large text/keyboard layout, gesture and
three-button Android navigation. Installed APK 1.0.7 does not contain this repair.
