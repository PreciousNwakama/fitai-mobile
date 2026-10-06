# HUB screenshot corrections

Scope: non-chat screenshots 1, 6–11. Chat loading, group creation, contacts, and broadcasts remain paused at the user's request.

Changes:

- Recognize uploaded videos from their media references instead of the post topic, allowing existing videos to use the feed player. Start playback after readiness and keep only the visible carousel video active.
- Add photo/video buttons with visible touch targets, a scrolling composer, up to five mixed attachments, removable previews, and carousel swipe/previous/next controls. Each video can open in the video viewer.
- Remove the app's GIF button from comments. This does not change the phone's system keyboard.
- Return newly created own reposts to the top of the General feed; preserve repost attribution and server persistence.
- Install the missing channel tables with private-channel access controls. Persist creation, open-channel joins, requests, and channel posts. Show creation progress and failures instead of an inactive button or silent local success.
- Check username availability against the existing handle resolver with a debounced request, green available indicator, red unavailable indicator, and protection against stale responses and duplicate names. Allow 1–30 letters/numbers/periods/underscores, excluding leading, trailing, and repeated periods.
- Restart native session refresh on foreground. Retry reads once after transport failures or temporary gateway failures; never automatically repeat writes. Bound requests to 30 seconds per attempt.
- Refresh posts independently from chat, channels, stories, and creators. Retain displayed posts on refresh failure.
- Stream post/story uploads directly from native files using signed upload URLs rather than allocating base64 copies. Preserve selected attachments and draft on upload failure; show actual errors instead of treating every rejection as a connection problem. Keep storage private and validate the 100 MB limit.

Validation:

- TypeScript and translation audits pass; the existing ten broader translation warning summaries remain.
- Upload/error handling: nine scenarios pass.
- Network recovery: six scenarios pass, including write non-repetition and caller cancellation.
- Mobile preflight: 85 checks pass.
- Integration smoke: 18 checks pass.
- Android Hermes export passes (4,682 modules).
- Live channel database acceptance passes creation/read/publish and denies private-channel reading/publishing by another account. All test content is rolled back.

Limitations: this is code and backend validation, not physical-device acceptance. Actual playback, carousel gestures, the native upload transport, foreground/background behavior, keyboard sizing, and poor-network behavior must still be verified on the Android phone. The installed 1.0.3 APK does not receive these source changes automatically. No APK or OTA was published for this checkpoint.

All prior 1.0.2 and 1.0.3 code remains in the current commit ancestry. No source rollback or previous-feature removal was used; the comments GIF control was removed as requested.
