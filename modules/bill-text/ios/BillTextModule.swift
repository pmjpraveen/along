import ExpoModulesCore
import UIKit
import Vision

public class BillTextModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BillText")

    // Fractions of the upright picture, measured from its top left.
    AsyncFunction("read") { (url: URL) -> [[String: Any]] in
      guard let image = UIImage(data: try Data(contentsOf: url)), let cgImage = image.cgImage else {
        throw Exception(name: "BillText", description: "Couldn't open the picture")
      }
      let request = VNRecognizeTextRequest()
      try VNImageRequestHandler(cgImage: cgImage, orientation: orientation(image.imageOrientation)).perform([request])
      return (request.results ?? []).compactMap { seen in
        guard let text = seen.topCandidates(1).first?.string else { return nil }
        let across = seen.topRight.x - seen.topLeft.x
        return [
          "text": text,
          "x": Double(seen.boundingBox.minX),
          "y": Double(1 - (seen.topLeft.y + seen.topRight.y + seen.bottomLeft.y + seen.bottomRight.y) / 4),
          "h": Double(seen.topLeft.y - seen.bottomLeft.y),
          "slope": across > 0 ? Double((seen.topLeft.y - seen.topRight.y) / across) : 0,
        ]
      }
    }
  }
}

private func orientation(_ o: UIImage.Orientation) -> CGImagePropertyOrientation {
  switch o {
  case .down: return .down
  case .left: return .left
  case .right: return .right
  case .upMirrored: return .upMirrored
  case .downMirrored: return .downMirrored
  case .leftMirrored: return .leftMirrored
  case .rightMirrored: return .rightMirrored
  default: return .up
  }
}
