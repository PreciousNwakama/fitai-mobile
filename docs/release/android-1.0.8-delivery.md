# Android 1.0.8 screenshot-repair delivery

User approved the replacement APK after screenshot-repair milestone 8. EAS build
`e1b7858c-8373-44a5-accc-ff5b13377e98` finished successfully from pushed source
`8b07b7f7889de9c520c0a2d372466bf03787fdc2` on October 17, 2026. Artifact verification
and download delivery were completed October 19, 2026.

- Direct APK: https://expo.dev/artifacts/eas/uodSwfNvN40EO-MCtrR0mKz-fc_nRsRn_UXOXjxZxxM.apk
- Build receipt: https://expo.dev/accounts/preciousai/projects/fitai-mobile/builds/e1b7858c-8373-44a5-accc-ff5b13377e98
- Package `com.peefit.mobile`; version/runtime 1.0.8; Android version code 11.
- APK size: 242,683,640 bytes.
- SHA-256: `9315FF4B6521DC767C6DD01830ECB642B31485FC7327C70F19959600D928F100`.
- Certificate SHA-256: `837d46dfda72d147b68b4ed53ed0526ad9449723a44e7d8a610f40b945ced497`.

The signing certificate matches delivered 1.0.7. Install as an update without
uninstalling or clearing account data. The standalone profile embeds the app code
and disables OTA startup; real authentication remains enabled.

The source includes all eight screenshot-repair milestones and microphone repair
`31da537`: Group Info realtime isolation; durable prepared chat video/location retry
and diagnostics; safe-area drawers and retained composer drafts; private Saved grid
and matching avatars; story video lifecycle/once-only completion; private chat profile
wording/name-only header; owner-managed channel photos; channel-focused inbox and
secure persistent bulk read. Earlier HUB/profile/channel repairs are retained.

Passed source checks: TypeScript, both translation audits, all 85 mobile preflight
checks, native standalone configuration, 31 voice scenarios, microphone touch
gestures, installed realtime SDK regression, story playback/lifecycle, Saved grid,
drawer dismissal and channel inbox regression. Milestone-specific checks and deployed
authorization results remain documented in screenshot-repairs-1 through -8 reports.
Existing translation warnings are unchanged.

Downloaded APK verification passed: valid signature, matching certificate,
package/version/code, no debuggable application flag, RECORD_AUDIO permission,
native ExpoAudio/ExpoVideo/FitAIMediaPreparation modules, updates disabled and embedded
application bundle (13,839,980 bytes). Bundle markers confirm the new channel read
operations, channel photo storage, profile wording and voice UI are included. EAS
source metadata and Git ancestry confirm all committed repairs are build inputs.

Physical phone acceptance remains pending; no Android phone was attached. This is
build/artifact verification, not a claim that two-account phone acceptance passed.
Retest all screenshot cases on this exact build: microphone tap/hold/send, Group Info
navigation, photo/video/location receipt, drawer safe areas/dismissal, Saved privacy,
matching avatars, story completion/navigation, recipient profile, channel photo
create/edit and channel bulk read. Include mobile data, restart, backgrounding,
permission denial, large text and both Android navigation modes. Any failures must
be recorded and retested before declaring milestone 9 phone acceptance complete.

Generated APKs, download parts and verification logs remain local and untracked.
