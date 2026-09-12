# Restore the UI preceding 1.0.1

The user identified the version immediately before installing the 1.0.1 APK as the design reference. EAS preview update `be4c2178-b0ca-485a-9815-2da626b4ec5a` identifies source commit `222454bc140ac553e6ace346134f5aaf80ec7a3e` for that version.

Restored the original shared palette, social-screen colors, per-screen floating navigation, Move hero/card proportions, and exercise detail styles and section order from that revision. HUB remains the fourth tab; Me retains Analytics, and Settings retains Progress / Analytics.

Kept the functional barcode camera, permission handling, lookup cancellation, working drawer controls, full real exercise catalog, saved favorites, correct exercise IDs, and session pause/skip/finish behavior. Live values and unavailable-media states remain truthful rather than restoring placeholder nutrition/activity values. Large-screen and accessibility layout protections remain where they do not change the original phone layout.

Android release version is 1.0.2, versionCode 4, runtime 1.0.2. The distinct runtime prevents the 1.0.1 UI update from replacing this restored release. No native dependency changes.

EAS build `2f7c4fb4-db6d-462c-a6ff-ab43246e2ccb` finished successfully on September 12, 2026, from commit `d939e15`. [Download APK](https://expo.dev/artifacts/eas/Jks979bOTjEG497LBmLnYojX27mfzw23ukQLjNuUSc8.apk).

Validation: TypeScript, translation audit, mobile preflight, Move catalog/navigation checks, Fuel scanner/drawer interaction checks, and restored tab callback checks passed. Translation and store-readiness warnings remain as documented in earlier releases. No physical phone or configured emulator was available; camera hardware, authenticated end-to-end flows, and pixel-level on-device comparison require device validation.
