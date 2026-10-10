import ExpoModulesCore
import AVFoundation
import AudioToolbox

public class FitAIMediaPreparationModule: Module {
  private struct Job { let session: AVAssetExportSession; let output: URL }
  private var jobs: [String: Job] = [:]
  private var cancelled = Set<String>()
  private func metadata(_ uri: String) async throws -> [String: Any] {
    guard let url = URL(string: uri) else { throw NSError(domain: "Media", code: 1) }
    let asset = AVURLAsset(url: url)
    let duration = try await asset.load(.duration)
    guard let track = try await asset.loadTracks(withMediaType: .video).first else { throw NSError(domain: "Media", code: 2) }
    let size = try await track.load(.naturalSize)
    let transform = try await track.load(.preferredTransform)
    let rect = CGRect(origin: .zero, size: size).applying(transform)
    let audio = try await asset.loadTracks(withMediaType: .audio)
    return ["durationMs": CMTimeGetSeconds(duration) * 1000, "width": Int(abs(rect.width)), "height": Int(abs(rect.height)), "hasAudio": !audio.isEmpty]
  }
  private func prepare(_ id: String, _ uri: String, _ output: String, _ startMs: Double? = nil, _ endMs: Double? = nil) async throws -> [String: Any] {
      guard let input = URL(string: uri), let destination = URL(string: output), destination.isFileURL,
        let cache = self.appContext?.config.cacheDirectory,
        destination.pathExtension == "mp4", destination.deletingLastPathComponent().standardizedFileURL == cache.appendingPathComponent("peefit-prepared").standardizedFileURL else { throw NSError(domain: "Media", code: 3) }
      try FileManager.default.createDirectory(at: destination.deletingLastPathComponent(), withIntermediateDirectories: true)
      guard let session = AVAssetExportSession(asset: AVURLAsset(url: input), presetName: AVAssetExportPreset1280x720) else { throw NSError(domain: "Media", code: 4) }
      if let startMs, let endMs {
        let info = try await self.metadata(uri)
        guard startMs.isFinite, endMs.isFinite, startMs >= 0, endMs > startMs, endMs - startMs <= 60000, endMs <= (info["durationMs"] as? Double ?? 0) else { throw NSError(domain: "Media", code: 9) }
        session.timeRange = CMTimeRange(start: CMTime(seconds: startMs / 1000, preferredTimescale: 1000), duration: CMTime(seconds: (endMs - startMs) / 1000, preferredTimescale: 1000))
      }
      session.outputURL = destination; session.outputFileType = .mp4; session.shouldOptimizeForNetworkUse = true
      let wasCancelled = await MainActor.run { () -> Bool in
        if self.cancelled.remove(id) != nil { return true }
        self.jobs[id] = Job(session: session, output: destination); return false
      }
      if wasCancelled { throw NSError(domain: "Media", code: 5) }
      defer { Task { @MainActor in self.jobs.removeValue(forKey: id) } }
      await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in session.exportAsynchronously { continuation.resume() } }
      guard session.status == .completed else { try? FileManager.default.removeItem(at: destination); throw session.error ?? NSError(domain: "Media", code: 6) }
      do {
        let result = AVURLAsset(url: destination)
        guard let video = try await result.loadTracks(withMediaType: .video).first,
          let format = try await video.load(.formatDescriptions).first,
          CMFormatDescriptionGetMediaSubType(format) == kCMVideoCodecType_H264 else { throw NSError(domain: "Media", code: 7) }
        for audio in try await result.loadTracks(withMediaType: .audio) {
          guard let format = try await audio.load(.formatDescriptions).first,
            CMFormatDescriptionGetMediaSubType(format) == kAudioFormatMPEG4AAC else { throw NSError(domain: "Media", code: 8) }
        }
        var info = try await self.metadata(output); info["uri"] = output; return info
      }
      catch { try? FileManager.default.removeItem(at: destination); throw error }
    }

  public func definition() -> ModuleDefinition {
    Name("FitAIMediaPreparation")
    AsyncFunction("metadataAsync") { (uri: String) async throws -> [String: Any] in try await self.metadata(uri) }
    AsyncFunction("prepareAsync") { (id: String, uri: String, output: String, bitrate: Int) async throws -> [String: Any] in try await self.prepare(id, uri, output) }
    AsyncFunction("prepareClipAsync") { (id: String, uri: String, output: String, bitrate: Int, startMs: Double, endMs: Double) async throws -> [String: Any] in try await self.prepare(id, uri, output, startMs, endMs) }
    AsyncFunction("progressAsync") { (id: String) async -> Double in await MainActor.run { Double(self.jobs[id]?.session.progress ?? 0) } }
    AsyncFunction("cancelAsync") { (id: String) async in await MainActor.run { if let job = self.jobs[id] { job.session.cancelExport() } else { self.cancelled.insert(id) } } }
    OnDestroy { Task { @MainActor in for job in self.jobs.values { job.session.cancelExport() }; self.jobs.removeAll(); self.cancelled.removeAll() } }
  }
}
