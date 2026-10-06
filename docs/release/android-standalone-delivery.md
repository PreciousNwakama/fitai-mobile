# Android standalone delivery

The user requested an Android app they can open whenever they want, with all current changes, without the computer or a Metro connection. This authorizes an Android standalone APK build. It does not authorize an OTA publication or an iOS build.

The EAS `standalone` profile extends the existing internal preview APK profile and explicitly disables the development client. It uses the preview environment, including real authentication and the configured native service keys. Expo version/runtime 1.0.3 and Android versionCode 6 identify the new native delivery and permit an update from versionCode 5.

`PEEFIT_STANDALONE_BUILD=true` disables Expo Updates only for this profile. The app opens its embedded current JavaScript instead of obtaining an older preview-channel update. Existing development, preview, and production update behavior is retained. Future code changes require another approved APK or a separately approved update strategy; this APK does not automatically receive future changes.

The standalone APK contains the completed Chat directory, accessibility, 11-language localization, reliability, voice messages, and Expo patch compatibility fixes. It runs without Metro, a tunnel, or the computer. Internet remains necessary for sign-in and online features such as sending/synchronizing Chat. Existing offline cache and outgoing retry behavior remain available.

Physical Android/iOS acceptance remains pending. APK build completion and configuration checks must not be recorded as hardware acceptance.

Pre-build validation passes: `npm run check`, 23 voice scenarios, 24 reliability scenarios, 85 mobile preflight checks, and all 18 integration smoke checks. `npm run test:android-standalone` verifies the release profile, real authentication, version/runtime/code, and native update settings using Expo config introspection; existing profiles retain their update behavior. The general translation audit still reports its 10 existing broader-app warning summaries; the focused Chat audit passes all 439 keys across 11 languages.

## Completed build and installation

- EAS build: `2f35d89d-d135-48f0-97a7-1a11e3893ff5`, profile standalone, source commit `de25963934e3cac037a8727e236c44c52b3625c3`.
- Finished successfully on October 6, 2026 at 13:21 Asia/Shanghai; Gradle reports BUILD SUCCESSFUL and assembleRelease.
- [Download Peefit 1.0.3 Android APK](https://expo.dev/artifacts/eas/DvRERPeMNW3vCOL3bFjACsgU4c1meAWjqO4ssJGgtXM.apk), 241,444,855 bytes (about 241 MB).
- Packaged verification reads original archive entries by byte range: application package com.peefit.mobile, version 1.0.3, Android versionCode 6, microphone permission present, native ExpoAudio module found in classes5.dex, embedded assets/index.android.bundle present (13,109,736 compressed bytes), and native expo.modules.updates.ENABLED=false. The manifest does not enable debuggable mode. No OTA was published.
- Signing uses the existing remote Peefit Android Production keystore. No new signing identity was created.

Download the APK on the Android phone, open the downloaded file, allow installation from that browser if Android asks, and install/open Peefit. It opens the embedded app directly. No computer, same-Wi-Fi connection, Metro URL, or Development Build launcher step is required. Sign in normally; online services require internet. If installation reports a signing conflict, preserve the existing app/data and investigate before uninstalling or clearing anything.

Future app-code changes require a new approved APK delivery for this standalone profile. This artifact contains the current completed changes; it does not automatically receive future edits from the IDE.
