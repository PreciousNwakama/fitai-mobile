# Image 9: full-screen video reels

The existing full-screen viewer and action rail were retained. The inline expand target now has an explicit layer above the native video surface. Carousel/repost video identifiers use a shared helper so tapping the second video opens that video. Unresolved video attachments also offer an accessible route into the viewer.

The viewer measures its modal height for paging, preserves the active reel by identity during feed refreshes, recovers initial scrolling, and offers Previous/Next buttons alongside vertical swiping. Playback starts when ready, pauses for overlays/background activity, and advances after completion. Completion during a swipe or overlay is deferred until navigation/playback is available. The last item supports replay. Paused playback has a visible play control.

Protected-video Retry obtains a fresh signed URL and replaces the source asynchronously with recoverable errors. Active sources stay stable during metadata refreshes so likes/saves do not restart playback. Share failures no longer escape the viewer. Existing like, comments, repost, share, save, follow, profile, mute and post-options callbacks remain connected.

Thumbnail construction/release failures no longer block the preview queue. Empty sources are skipped and preview caching is bounded.

A follow-up review added a current-state playback gate: a protected-URL retry that completes after backgrounding, opening an overlay, or starting a swipe cannot resume playback using stale state. Replay and manual playback use the same gate.

Validation: TypeScript, translation audits (existing general warnings unchanged), online Expo dependency compatibility, reel cursor regressions, thumbnail native-dependency mock regressions, post-publication regressions, and all 18 integration smoke tests passed.

Physical acceptance remains pending. No APK or OTA was created. These checks do not prove the exact reported phone tap failure was reproduced or that native playback/gestures passed on hardware.

After installing a replacement APK, tap inline video and a carousel's second video, verify full-screen playback, swipe both directions, let a clip finish and confirm automatic advance, pause/resume/mute/replay, use action buttons and return from comments, background/foreground the app, interrupt connectivity and retry, close with Android Back, and reopen a different video. Confirm only the active reel plays and likes/saves preserve position.
