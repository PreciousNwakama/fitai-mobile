# Peefit media preparation

Local Expo module, autolinked on Android and iOS. `metadataAsync(uri)` reads display dimensions, duration and audio presence. `prepareAsync(id, uri, outputUri, bitrate)` exports the complete video to a new MP4 in Expo's `peefit-prepared` cache directory. `progressAsync(id)` reports a 0–1 fraction; `cancelAsync(id)` cancels and settles the pending export. Source files are never modified or deleted.

Android uses Media3 Transformer 1.9.0 to match Expo Video, forces H.264/AAC encoding with a duration-based video bitrate budget and 128 kbps audio, and scales down within a 1280×720 box adjusted for orientation. iOS uses AVFoundation's 1280×720 export preset with original orientation and audio; that preset controls bitrate rather than the shared interface's Android bitrate argument. Both validate output codecs. The TypeScript layer validates actual size, complete duration, aspect ratio and audio before upload. If an export still exceeds 100 MB, it is rejected with the original selection retained; no duration is silently removed.

The TypeScript native binding is optional so older clients remain usable for media that does not need compression. Oversized videos require a replacement native build. Windows can validate Android compilation and both autolinking configurations, but iOS compilation requires macOS/Xcode. Real codec quality, HDR support, playback and cancellation require device acceptance.

Platform references: [Media3 Transformer](https://developer.android.com/media/media3/transformer/getting-started), [Apple export presets](https://developer.apple.com/documentation/avfoundation/export-presets).
