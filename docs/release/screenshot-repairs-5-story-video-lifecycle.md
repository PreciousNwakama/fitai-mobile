# Screenshot repairs milestone 5 — story video completion lifecycle

The installed expo-video `useVideoPlayer` delegates ownership to Expo's releasing
shared-object hook. Its passive cleanup releases the native player. Story video
cleanup previously called `pause()` afterward, matching the reported released-object
exception. Channel video cleanup contained the same pattern.

Removed both cleanup pause calls; the owning Expo hook releases its player. Layout
cleanup invalidates each player lifetime before native passive release. Queued events,
AppState handlers and retry continuations check their captured lifetime before native
access. Replacing a player invalidates its previous lifetime. Native operations also
handle a release racing an already-queued callback without throwing into navigation.

Story progress, play-to-end and resume-at-end paths share one completion latch, set
before calling the parent. Finished players cannot advance twice. Frame completion,
photo ticks and gesture callbacks ignore an unmounted frame, preventing old callbacks
from navigating a later story. Pause, hold, background and loading gates remain.

Audited related video surfaces. Inline HUB playback now guards foreground/retry
callbacks against release; channel retry checks its lifetime after refreshing media.
The full-screen feed already guards native access and makes no cleanup player call.
Chat video attachment cleanup has no native player call. Thumbnail generation uses
`createVideoPlayer`, owns its manual release and already handles release failure;
that ownership was retained. Existing microphone changes were not modified.

Passed: TypeScript, both translation audits; story playback/completion, feed/reel
navigation, thumbnail ownership/queue recovery and channel composer/viewer regression
suites. The story fixture now poisons every native property after simulated Expo
release, checking no post-release reads/calls or completion, and verifies one advance
when progress and end events arrive together. It also checks late frame completion,
channel/inline cleanup, short videos, hold/pause/loading/background and navigation.
An old test expectation of two completion callbacks was corrected to one.

Existing translation warnings remain unchanged: de 152, es 8, fr 145, hi 133, it 151,
ko 133, pl 138, ru 133, tr 134, zh 132. No new copy, backend changes or APK build.

Phone acceptance remains pending on a separately approved replacement APK: finish a
reposted video as the last story, traverse multiple frames, close during playback,
rapidly navigate/retry, background/resume and hold-to-pause. Source tests simulate
release ordering; they do not execute Android's native player. Installed APK 1.0.7
does not contain these repairs.
