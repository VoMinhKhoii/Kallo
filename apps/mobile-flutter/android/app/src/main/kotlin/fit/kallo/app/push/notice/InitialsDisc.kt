package fit.kallo.app.push.notice

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import android.graphics.Typeface
import java.text.BreakIterator
import java.util.Locale
import kotlin.math.abs

internal object InitialsDisc {
  private val tints = listOf(
    0x59C9A87C to 0x73E8E6DC,
    0x66B8A890 to 0x599C8C78,
    0x73CFC6BA to 0x59A9A193,
  )
  private const val SURFACE = 0xFFF8F7F4.toInt()
  private const val INK = 0xFF141413.toInt()

  fun draw(sender: NoticeSender, side: Int): Bitmap {
    val disc = Bitmap.createBitmap(side, side, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(disc)
    val middle = side / 2f
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    paint.color = SURFACE
    canvas.drawCircle(middle, middle, middle, paint)
    val (start, end) = tints[tintIndex(sender.tintKey)]
    paint.shader = LinearGradient(0f, 0f, side.toFloat(), 0f, start, end, Shader.TileMode.CLAMP)
    canvas.drawCircle(middle, middle, middle, paint)
    val text = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = INK
      textSize = side * 0.42f
      textAlign = Paint.Align.CENTER
      typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
    }
    canvas.drawText(initial(sender.name), middle, middle - (text.ascent() + text.descent()) / 2, text)
    return disc
  }

  fun tintIndex(key: String): Int = (abs(key.hashCode().toLong()) % tints.size).toInt()

  fun initial(name: String): String {
    val letters = BreakIterator.getCharacterInstance().apply { setText(name) }
    return name.substring(0, letters.next()).uppercase(Locale.ROOT)
  }
}
