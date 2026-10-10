# Screenshot repair 10: carousel swiping

Source implementation completed on 2026-10-10. Physical gesture and playback acceptance remains pending.

## Changes

- The existing horizontal pager and vertical HUB feed now use the installed gesture-handler ScrollView integration. Nested scrolling and directional locking preserve vertical feed scrolling. Media tap targets use cancelable gesture-handler Pressable controls so a scroll can interrupt a tap. The post-wide press responder was removed; body/image double taps remain available.
- Page widths come from actual layout instead of a fixed fallback. Layout changes re-align the selected page without animation; attachment count changes clamp the selected index.
- The counter and Previous/Next buttons share a bounded index. Drag and momentum events synchronize the index, and a quiet-period fallback handles drags or programmatic scrolling that produce no momentum-end event. Rapid button presses use a synchronous index reference.
- Video playback is limited to the selected page of the active feed card. Pager movement pauses playback; foreground recovery and delayed retries respect that pause. Full-screen entry preserves the tapped media index, including reposts.
- Previous/Next controls reuse existing translations and expose disabled states. No new copy, database changes or native dependencies were introduced.

## Verification

- TypeScript and translation audits passed. All 11 supported languages and 505 chat copy keys remain covered; the ten existing general translation warning summaries are unchanged.
- `test:carousel-paging` passed using the production paging helpers and extracted production components with React/native mocks: measured widths, nested/directional scroll configuration, cancelable media touch targets, slow drag without momentum, momentum settlement, rapid buttons, first/last boundaries, orientation re-alignment, count changes, single attachment behavior, selected-page-only playback, drag/background pause, full-screen media identity and timer/listener cleanup.
- Existing reel/thumbnail regressions and mixed-post publication/composer regressions passed, including ordered media after feed reload. Native media/storage calls are mocked in these regression checks.
- Strict integration smoke checks passed: 18 checks, zero warnings/failures. These service checks do not establish physical swipe behavior.
- Gesture-handler integration follows the installed 2.32 implementation and its [Pressable interruption API](https://docs.swmansion.com/react-native-gesture-handler/docs/components/pressable/).

## Phone acceptance

Verify left/right swipes starting over both images and video surfaces, diagonal/vertical feed scrolling, slow releases and fast swipes, first/last boundaries, button/counter synchronization, orientation changes, selected-video-only playback, mute/retry controls, and tapping a carousel video to enter the correct full-screen reel. The native touch system is not exercised by the JavaScript mocks. No APK was built; phone testing requires a separately approved replacement APK because the installed APK disables OTA updates. This item is source-complete, not phone-verified.
