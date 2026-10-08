# Peefit 1.0.5 Android delivery

The user explicitly approved a replacement downloadable Android APK containing the screenshot corrections. This release uses the existing standalone EAS profile and signing identity, package `com.peefit.mobile`, app/runtime version `1.0.5`, Android versionCode `8`.

The APK embeds the current app, with no development-client launcher or Metro dependency. Expo Updates remains disabled for standalone delivery, so an older channel update cannot replace the embedded fixes. Online features still require connectivity. No OTA or iOS build is part of this delivery.

Included source corrections: independent comment likes; Chat read/clear/send handling; inbox drafts/outbox and drawer recovery; repeated notification visits and preference errors; ten-item carousels and concurrent upload progress; transactional post/media publication and attachment Retry; full-screen reel paging, playback and recovery. The atomic post backend migration `20261017000000` is already applied and recorded.

Pre-build checks cover TypeScript, translation audits, Expo dependency compatibility, standalone config introspection, mobile preflight, Chat reliability/voice/inbox, comment likes, network recovery, uploads/publication, notification requests, and reels/thumbnail recovery. Existing app-wide translation warnings remain. Physical Android acceptance is pending; passing source checks or producing an APK is not hardware acceptance.

EAS build `11ff7706-2e9c-465d-b77b-2cbb7b8ad64c` finished successfully on October 8, 2026 at 15:23:50 UTC (23:23:50 Asia/Shanghai), from source commit `a7d15f406ec2bb18901c2014c83b4638c085d351`.

[Download the Android APK](https://expo.dev/artifacts/eas/KWcaL1o0VeL7BeJnOFeUp1aKi_riLCLKM_EDAuWr0w8.apk) — 241,524,823 bytes. [EAS build receipt](https://expo.dev/accounts/preciousai/projects/fitai-mobile/builds/11ff7706-2e9c-465d-b77b-2cbb7b8ad64c).

Artifact inspection verified package `com.peefit.mobile`, version `1.0.5`, versionCode `8`, the embedded Android app bundle, the native ExpoAudio module in `classes5.dex`, and Expo Updates disabled. EAS confirmed the existing remote Android signing identity and a successful release Gradle build. Physical phone behavior remains pending installation and user acceptance.

Final native review found that `expo-audio`'s required `expo-asset` peer was not declared directly and two versions were installed. The release now declares SDK-compatible `expo-asset ~57.0.19` and its config plugin; the lockfile resolves one version. The first EAS attempt (`b838e289-bb48-456d-9526-9deac2b021a7`) was canceled before delivery. Expo Doctor's remaining remote schema check could not reach `exp.host`; its dependency/duplicate checks now pass. Android Metro export succeeded with 4,708 modules and an embedded Hermes bundle.
