# Peefit 1.0.5 Android delivery

The user explicitly approved a replacement downloadable Android APK containing the screenshot corrections. This release uses the existing standalone EAS profile and signing identity, package `com.peefit.mobile`, app/runtime version `1.0.5`, Android versionCode `8`.

The APK embeds the current app, with no development-client launcher or Metro dependency. Expo Updates remains disabled for standalone delivery, so an older channel update cannot replace the embedded fixes. Online features still require connectivity. No OTA or iOS build is part of this delivery.

Included source corrections: independent comment likes; Chat read/clear/send handling; inbox drafts/outbox and drawer recovery; repeated notification visits and preference errors; ten-item carousels and concurrent upload progress; transactional post/media publication and attachment Retry; full-screen reel paging, playback and recovery. The atomic post backend migration `20261017000000` is already applied and recorded.

Pre-build checks cover TypeScript, translation audits, Expo dependency compatibility, standalone config introspection, mobile preflight, Chat reliability/voice/inbox, comment likes, network recovery, uploads/publication, notification requests, and reels/thumbnail recovery. Existing app-wide translation warnings remain. Physical Android acceptance is pending; passing source checks or producing an APK is not hardware acceptance.

Build identifier, download link, artifact verification, and completion time will be recorded after EAS finishes.
