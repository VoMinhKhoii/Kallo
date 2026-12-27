package fit.kallo.app.push.notice

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Shader
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.FutureTask
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

internal object SenderAvatar {
  private const val TIMEOUT_SECONDS = 8L

  fun load(sender: NoticeSender, side: Int): Bitmap =
    sender.avatarUrl?.let { photo(it, side) } ?: InitialsDisc.draw(sender, side)

  private fun photo(url: String, side: Int): Bitmap? {
    val fetch = FutureTask { thumbnail(download(url), side) }
    thread(name = "push-avatar") { fetch.run() }
    return runCatching { fetch.get(TIMEOUT_SECONDS, TimeUnit.SECONDS) }.getOrNull()
  }

  private fun download(url: String): ByteArray {
    val connection = URL(url).openConnection() as HttpURLConnection
    val timeout = TimeUnit.SECONDS.toMillis(TIMEOUT_SECONDS).toInt()
    connection.connectTimeout = timeout
    connection.readTimeout = timeout
    try {
      return connection.inputStream.use { it.readBytes() }
    } finally {
      connection.disconnect()
    }
  }

  private fun thumbnail(data: ByteArray, side: Int): Bitmap? {
    val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(data, 0, data.size, options)
    options.inSampleSize = sampleSize(minOf(options.outWidth, options.outHeight), side)
    options.inJustDecodeBounds = false
    return BitmapFactory.decodeByteArray(data, 0, data.size, options)?.let { circle(it, side) }
  }

  internal fun sampleSize(shortEdge: Int, side: Int): Int =
    Integer.highestOneBit((shortEdge / side).coerceAtLeast(1))

  private fun circle(photo: Bitmap, side: Int): Bitmap {
    val scale = side / minOf(photo.width, photo.height).toFloat()
    val centred = Matrix().apply {
      setScale(scale, scale)
      postTranslate((side - photo.width * scale) / 2, (side - photo.height * scale) / 2)
    }
    val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    paint.shader = BitmapShader(photo, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
      .apply { setLocalMatrix(centred) }
    val disc = Bitmap.createBitmap(side, side, Bitmap.Config.ARGB_8888)
    Canvas(disc).drawCircle(side / 2f, side / 2f, side / 2f, paint)
    return disc
  }
}
