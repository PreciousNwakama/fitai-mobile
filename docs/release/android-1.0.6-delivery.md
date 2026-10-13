# Android 1.0.6 delivery

User approved a replacement phone APK. Standalone Android version 1.0.6, version code 9, runtime 1.0.6 replaces version code 8 using the existing package and signing identity. OTA updates remain disabled; real authentication remains enabled.

Includes the completed chat, group, story, profile and channel repairs, including native video preparation and story splitting. Six Expo SDK 57 patch dependencies were updated to the SDK-compatible versions before building.

Release checks: TypeScript and both translation audits passed (existing app-wide English-match warnings remain); mobile preflight passed 85 checks; standalone configuration checks passed. Native media preparation is registered in Android autolinking.

EAS build `4af87014-2a6f-40d6-8edf-b96af0d03d69` finished successfully from pushed commit `a012f06f7f5bd2ce99768365eef7f3e7ca256c65`.

- [Download APK](https://expo.dev/artifacts/eas/KsHz91Lvy9_ycSIYf80j-Slyl-070EPKWCxJtK-ikNY.apk)
- [Build receipt](https://expo.dev/accounts/preciousai/projects/fitai-mobile/builds/4af87014-2a6f-40d6-8edf-b96af0d03d69)
- APK SHA-256: `B0CB981153D6C4144352AE518B628910B40029A7F6722E99B8D14B76A66588E2`.
- Signing certificate SHA-256: `837d46dfda72d147b68b4ed53ed0526ad9449723a44e7d8a610f40b945ced497`; EAS reused Peefit Android Production credentials.

Artifact inspection passed: package `com.peefit.mobile`, version `1.0.6`, version code `9`, valid APK signature, embedded `assets/index.android.bundle`, native `FitAIMediaPreparationModule` class, notification and microphone permissions, and native Expo Updates disabled. Native media preparation Kotlin/Java compilation passed in the successful Gradle release build.

Physical phone acceptance remains pending and is separate from source/build verification. No USB device was connected during delivery. Install as an update without uninstalling or clearing account data. Verify startup/sign-in, channel discovery/publication/media/sharing/engagement/moderation/notifications between two accounts, plus group QR onboarding, Saved privacy and native video compression/story splitting on the device.
