package expo.modules.billtext

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BillTextModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BillText")

    // Fractions of the upright picture, measured from its top left.
    AsyncFunction("read") { uri: String, promise: Promise ->
      try {
        val image = InputImage.fromFilePath(appContext.reactContext!!, Uri.parse(uri))
        val turned = image.rotationDegrees % 180 != 0
        val width = (if (turned) image.height else image.width).toDouble()
        val height = (if (turned) image.width else image.height).toDouble()
        TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).process(image)
          .addOnSuccessListener { seen ->
            promise.resolve(seen.textBlocks.flatMap { it.lines }.mapNotNull { line ->
              val c = line.cornerPoints ?: return@mapNotNull null   // top left, top right, bottom right, bottom left
              val across = (c[1].x - c[0].x) / width
              mapOf(
                "text" to line.text,
                "x" to c[0].x / width,
                "y" to (c[0].y + c[1].y + c[2].y + c[3].y) / 4.0 / height,
                "h" to (c[3].y - c[0].y) / height,
                "slope" to if (across > 0) (c[1].y - c[0].y) / height / across else 0.0
              )
            })
          }
          .addOnFailureListener { promise.reject(CodedException("BILL_TEXT", it)) }
      } catch (e: Exception) {
        promise.reject(CodedException("BILL_TEXT", e))
      }
    }
  }
}
