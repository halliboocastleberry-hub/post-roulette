import ExpoModulesCore
import AVFoundation
import CoreVideo
import UIKit

public final class PostRouletteRendererModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PostRouletteRenderer")

    AsyncFunction("encode") { (frames: [String], fps: Int, width: Int, height: Int, promise: Promise) in
      let encoder = FrameEncoder(frames: frames, fps: fps, width: width, height: height, promise: promise)
      encoder.start()
    }
  }
}

// Each export has its own serial queue and settles its promise exactly once.
private final class FrameEncoder {
  private let frames: [String]
  private let fps: Int
  private let width: Int
  private let height: Int
  private let promise: Promise
  private let queue = DispatchQueue(label: "postroulette.mp4", qos: .userInitiated)
  private var writer: AVAssetWriter?
  private var output: URL?
  private var settled = false
  private var finishing = false
  private var index = 0
  private var timeout: DispatchWorkItem?

  init(frames: [String], fps: Int, width: Int, height: Int, promise: Promise) {
    self.frames = frames
    self.fps = fps
    self.width = width
    self.height = height
    self.promise = promise
  }

  func start() {
    queue.async { self.prepare() }
  }

  private func prepare() {
    do {
      guard (1...60).contains(fps), !frames.isEmpty, frames.count <= fps * 30,
        (2...1920).contains(width), (2...1920).contains(height), width % 2 == 0, height % 2 == 0 else {
        throw failure("Choose a video up to 30 seconds with even output dimensions.")
      }
      let manager = FileManager.default
      let documents = try manager.url(for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
      let directory = documents.appendingPathComponent("exports", isDirectory: true)
      try manager.createDirectory(at: directory, withIntermediateDirectories: true)
      let destination = directory.appendingPathComponent("post-\(UUID().uuidString).mp4")
      output = destination
      let writer = try AVAssetWriter(outputURL: destination, fileType: .mp4)
      self.writer = writer
      let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
        AVVideoCodecKey: AVVideoCodecType.h264,
        AVVideoWidthKey: width,
        AVVideoHeightKey: height,
        AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 6_000_000, AVVideoExpectedSourceFrameRateKey: fps]
      ])
      input.expectsMediaDataInRealTime = false
      guard writer.canAdd(input) else { throw failure("The phone could not prepare MP4 export.") }
      writer.add(input)
      let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
        kCVPixelBufferWidthKey as String: width,
        kCVPixelBufferHeightKey as String: height,
        kCVPixelBufferCGImageCompatibilityKey as String: true,
        kCVPixelBufferCGBitmapContextCompatibilityKey as String: true,
        kCVPixelBufferIOSurfacePropertiesKey as String: [:]
      ])
      guard writer.startWriting() else { throw writer.error ?? failure("MP4 export could not start.") }
      writer.startSession(atSourceTime: .zero)
      let watchdog = DispatchWorkItem { self.fail(self.failure("The MP4 encoder took too long. Try a shorter video.")) }
      timeout = watchdog
      queue.asyncAfter(deadline: .now() + 120, execute: watchdog)
      input.requestMediaDataWhenReady(on: queue) {
        guard !self.settled, !self.finishing else { return }
        while input.isReadyForMoreMediaData && !self.settled {
          if self.index == self.frames.count {
            self.finishing = true
            input.markAsFinished()
            writer.endSession(atSourceTime: CMTime(value: Int64(self.frames.count), timescale: Int32(self.fps)))
            writer.finishWriting {
              self.queue.async {
                guard !self.settled else { return }
                if writer.status == .completed {
                  self.settled = true
                  self.timeout?.cancel()
                  self.timeout = nil
                  self.promise.resolve(destination.absoluteString)
                } else {
                  self.fail(writer.error ?? self.failure("The MP4 file could not finish saving."))
                }
              }
            }
            return
          }
          do {
            try autoreleasepool {
              let value = self.frames[self.index]
              let url = value.hasPrefix("/") ? URL(fileURLWithPath: value) : URL(string: value)
              guard let url, url.isFileURL, let image = UIImage(contentsOfFile: url.path)?.cgImage else {
                throw self.failure("A rendered frame could not open. Please export again.")
              }
              guard let pool = adaptor.pixelBufferPool else { throw self.failure("The video frame pool is unavailable.") }
              var optionalBuffer: CVPixelBuffer?
              guard CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault, pool, &optionalBuffer) == kCVReturnSuccess,
                let buffer = optionalBuffer else { throw self.failure("The phone ran out of video memory.") }
              CVPixelBufferLockBaseAddress(buffer, [])
              defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
              let bitmapInfo = CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
              guard let context = CGContext(data: CVPixelBufferGetBaseAddress(buffer), width: self.width, height: self.height,
                bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buffer), space: CGColorSpaceCreateDeviceRGB(),
                bitmapInfo: bitmapInfo) else { throw self.failure("A video frame could not be drawn.") }
              context.interpolationQuality = .high
              context.draw(image, in: CGRect(x: 0, y: 0, width: CGFloat(self.width), height: CGFloat(self.height)))
              guard adaptor.append(buffer, withPresentationTime: CMTime(value: Int64(self.index), timescale: Int32(self.fps))) else {
                throw writer.error ?? self.failure("A video frame could not be encoded.")
              }
            }
            self.index += 1
          } catch {
            self.fail(error)
            return
          }
        }
      }
    } catch {
      fail(error)
    }
  }

  private func failure(_ message: String) -> NSError {
    NSError(domain: "PostRouletteRenderer", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
  }

  private func fail(_ error: Error) {
    guard !settled else { return }
    settled = true
    timeout?.cancel()
    timeout = nil
    writer?.cancelWriting()
    if let output { try? FileManager.default.removeItem(at: output) }
    promise.reject("ERR_POST_ROULETTE_VIDEO", error.localizedDescription)
  }
}
