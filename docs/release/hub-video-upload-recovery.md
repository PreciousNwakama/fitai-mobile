# HUB video upload recovery

Phone report: Android 1.0.6 composer remains on Uploading media with a selected video. Screenshot cannot prove network/storage root cause or file size. Source inspection confirmed unbounded native upload/signing waits and a HUB cancellation signal omitted from upload calls.

Shared upload service now bounds file/signing setup to 30 seconds, cancels after 90 seconds without increasing transmitted bytes, and bounds total transfer time to 15 minutes. Progressing transfers refresh the idle deadline; repeated byte callbacks do not. Abort/timeout releases the operation independently of native cancellation completion, and timers/listeners are cleaned up. HUB now passes the same signal through preparation and upload. Existing localized retry feedback and composer draft retention are reused, without new copy or backend policy changes.

Passed: TypeScript, both translation audits (existing English-match warnings unchanged), upload regression tests including hung signing, idle transfer, hung native cancellation, progress, total deadline and cancellation; composer recovery, mixed-post publication, ordered media, channel albums and story batches. Native encoding/network/storage are mocked in regression tests.

Source completion is separate from phone acceptance. This change is newer than the delivered 1.0.6/build 9 APK and requires a separately approved replacement APK because OTA is disabled. Real video upload, network recovery, retry and recipient playback remain pending. No claim that the reported underlying transfer failure has been reproduced on a device.
