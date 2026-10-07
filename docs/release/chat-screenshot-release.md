# Android 1.0.4 combined screenshot corrections

Version: 1.0.4; Android version code: 7. The standalone APK embeds the app code, uses real authentication, and does not require Metro or a computer. No OTA or iOS build is included.

## Screenshot review

| Screenshot | Correction | Verification |
| --- | --- | --- |
| 1: Feed videos | Detect video media independently of post topic; autoplay the visible carousel video when ready; pause background playback. | Android bundle/config checks. Physical playback verification pending. |
| 2: Chat connection failure | Replace recursive membership permission checks with a scoped security-definer membership helper. Include group memberships in inbox loading. | Live authenticated SQL acceptance: members can load/send; outsiders cannot read/send. |
| 3: New group | Functional member selection, saved draft, stable request ID, atomic group creation, group conversation, member names/details, text/media/voice/location/replies. | Live group creation/retry/member-send tests; reliability and voice regressions. |
| 4: New contact | Opens member search and real friend-request/conversation controls instead of an explanatory alert. | Existing authorized directory and social service; TypeScript/localization checks. Physical interaction pending. |
| 5: New broadcast | Saved owner-only lists, recipient selection, message composition, private-thread fanout, batch IDs preventing duplicate retries. | Live sending/retry tests; recipient cannot read the sender's list or send from it. |
| 6: Comments/chat controls and GIF | Remove the comments GIF button; preserve wired reply/edit/delete/pin/like actions. Chat deletion now hides only for the selecting account; recall remains separate. | Live comment edit/reply/like/pin/delete tests; delete-for-me and hidden-search tests. This does not control the phone's system keyboard. |
| 7: Repost timeline | Persist repost, show attribution, return to General feed and bring the newly created own repost to the top. | Live repost read/undo test; feed state/source review. Physical timeline verification pending. |
| 8: Post attachments | Visible photo/video buttons, scrolling composer, up to five mixed attachments, removable previews, carousel swipe/buttons and video viewer. | TypeScript, bundle, media upload checks. Physical gestures/keyboard verification pending. |
| 9: Create channel | Install missing channel tables; create a real channel and navigate to it, with loading/error feedback. | Live authenticated channel create/read/publish and private-access denial tests. |
| 10: Username availability | Debounced availability check, green available/red unavailable states, stale-response guard, case-insensitive unique handles; 1–30 supported characters. | Live handle resolution and duplicate rejection; source/TypeScript review. |
| 11: Upload/network errors | Native streaming for post/story uploads, file-size checks, preserved drafts/attachments, accurate errors, foreground token refresh, bounded requests and retry of reads only. | Nine upload/error cases, six network recovery cases, integration smoke. Physical poor-network verification pending. |

Additional chat corrections: private participants can renew attachment URLs without membership rows; forwarded media is copied into the destination thread; deep links resolve the actual conversation; hidden messages remain hidden in history search; read marking avoids repeated writes/realtime loops; membership and hide events refresh the inbox/conversation across devices.

## Checks

- `npm run check`: TypeScript, both translation audits, and Expo dependency compatibility pass. Chat audit covers 447 keys in 11 languages. The ten pre-existing broader translation warning summaries remain.
- `npm run test:chat-reliability`: 24 scenarios pass.
- `npm run test:chat-voice`: 23 scenarios pass.
- `npm run test:community-upload`: nine scenarios pass.
- `npm run test:network-fetch`: six scenarios pass.
- `npm run test:android-standalone`: native configuration and real-authentication checks pass.
- `npm run preflight:mobile`: 85 checks pass.
- `npm run integration:smoke`: 18 checks pass.
- Live SQL acceptance in `supabase/tests/chat_functional_acceptance.sql`, `hub_screenshot_acceptance.sql`, and `hub_channel_acceptance.sql` passes; fixture content is rolled back.

Expo patches are aligned at expo 57.0.27, expo-constants 57.0.21, expo-linking 57.0.12, expo-notifications 57.0.22, and expo-updates 57.0.25. Earlier 1.0.2/1.0.3 feature commits and HUB fix commit `38afa09` remain in the release ancestry.

## Acceptance boundary

Code/backend checks are complete. Physical Android/iOS acceptance is not complete: install the replacement APK and verify all 11 reported interactions, foreground/background transitions, native uploads, keyboard behavior, and poor-network behavior. This release implements the requested Peefit flows; it does not claim complete WhatsApp or Instagram feature parity.

APK submission and artifact verification will be recorded here after the build finishes.
