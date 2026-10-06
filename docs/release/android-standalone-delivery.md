# Android standalone delivery

The user requested an Android app they can open whenever they want, with all current changes, without the computer or a Metro connection. This authorizes an Android standalone APK build. It does not authorize an OTA publication or an iOS build.

The EAS `standalone` profile extends the existing internal preview APK profile and explicitly disables the development client. It uses the preview environment, including real authentication and the configured native service keys. Expo version/runtime 1.0.3 and Android versionCode 6 identify the new native delivery and permit an update from versionCode 5.

`PEEFIT_STANDALONE_BUILD=true` disables Expo Updates only for this profile. The app opens its embedded current JavaScript instead of obtaining an older preview-channel update. Existing development, preview, and production update behavior is retained. Future code changes require another approved APK or a separately approved update strategy; this APK does not automatically receive future changes.

The standalone APK contains the completed Chat directory, accessibility, 11-language localization, reliability, voice messages, and Expo patch compatibility fixes. It runs without Metro, a tunnel, or the computer. Internet remains necessary for sign-in and online features such as sending/synchronizing Chat. Existing offline cache and outgoing retry behavior remain available.

Physical Android/iOS acceptance remains pending. APK build completion and configuration checks must not be recorded as hardware acceptance. Build ID, source commit, artifact link, and packaged configuration verification will be recorded after EAS completes.

Pre-build validation passes: `npm run check`, 23 voice scenarios, 24 reliability scenarios, 85 mobile preflight checks, and all 18 integration smoke checks. `npm run test:android-standalone` verifies the release profile, real authentication, version/runtime/code, and native update settings using Expo config introspection; existing profiles retain their update behavior. The general translation audit still reports its 10 existing broader-app warning summaries; the focused Chat audit passes all 439 keys across 11 languages.
