# Android 1.0.7 delivery

User approved the replacement Android phone build on October 15, 2026. Version/runtime 1.0.7, version code 10, package com.peefit.mobile; existing standalone profile and signing identity. OTA remains disabled and authentication enabled.

Includes all earlier repairs plus upload stall recovery, Saved per-item recovery, story first-upload/cancellation repair, simplified HUB, deferred Live/Creators/Reel/Highlight creation, and working Me Post/Story entry points. Source readiness baseline: 020972e. See android-launch-readiness-2026-10-14.md for validation and remaining device acceptance.

EAS build `d5cdb54d-a28a-48ce-97ae-72810d7e8c2c` finished successfully from pushed commit `f242c66da2c1215927746059650542e3373ac891` at 00:59:35 Asia/Shanghai on October 15, 2026.

- Direct APK: https://expo.dev/artifacts/eas/AJ-UQdXmlKDftAFHgkJFQ5qInHUikKiiRR_QummrBMU.apk
- Build receipt: https://expo.dev/accounts/preciousai/projects/fitai-mobile/builds/d5cdb54d-a28a-48ce-97ae-72810d7e8c2c
- APK size: 242,635,268 bytes.
- APK SHA-256: `5DEEB64D494A5D88EFC6DE04D29E7B504C5EB833E59D390DCFF32FA4F55CBBB6`.
- Signing certificate SHA-256: `837d46dfda72d147b68b4ed53ed0526ad9449723a44e7d8a610f40b945ced497`, matching the delivered 1.0.6 APK.

Artifact verification passed: valid APK signature, package com.peefit.mobile, version 1.0.7/code 10, no debuggable application flag, native Expo Updates disabled, embedded app bundle (13,791,604 bytes), and native FitAIMediaPreparationModule present. Embedded bundle markers confirm upload-timeout recovery, Saved recovery, story publication repair and deferred-feature link handling are included.

Release preparation passed TypeScript, both translation audits (existing warnings unchanged), all 85 mobile preflight checks and standalone native configuration checks. The preceding readiness audit records 50 passing regression suites and 12 deployed authorization fixtures.

Physical phone acceptance remains pending and separate from build/artifact checks. Install as an update without uninstalling or clearing account data. Test Saved, camera story publication, video upload on mobile data and the simplified HUB first, then complete the two-account readiness matrix in android-launch-readiness-2026-10-14.md.
