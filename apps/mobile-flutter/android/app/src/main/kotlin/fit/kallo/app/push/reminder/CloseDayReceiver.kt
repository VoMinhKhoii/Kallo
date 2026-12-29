package fit.kallo.app.push.reminder

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import fit.kallo.app.push.PushEvents
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread
import org.json.JSONObject

class CloseDayReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val notice = intent.getStringExtra(NOTICE) ?: return
    val token = intent.getStringExtra(TOKEN) ?: return
    val base = ReminderStore.apiBase(context) ?: return
    val finished = goAsync()
    thread(name = "close-day") {
      try {
        if (post("$base/api/v1/reminders/close-day", token)) {
          intent.getStringExtra(DAY)?.let { day ->
            ReminderStore.addClosedDay(context, day)
            PushEvents.send("onDayClosed", day)
          }
          NotificationManagerCompat.from(context).cancel(notice, 0)
        }
      } catch (failure: IOException) {
        Log.w("KalloPush", "closing the day failed", failure)
      } finally {
        finished.finish()
      }
    }
  }

  private fun post(url: String, token: String): Boolean {
    val connection = URL(url).openConnection() as HttpURLConnection
    try {
      connection.connectTimeout = TIMEOUT_MS
      connection.readTimeout = TIMEOUT_MS
      connection.requestMethod = "POST"
      connection.setRequestProperty("Content-Type", "application/json")
      connection.doOutput = true
      connection.outputStream.use { it.write(JSONObject(mapOf("token" to token)).toString().toByteArray()) }
      return connection.responseCode in 200..299
    } finally {
      connection.disconnect()
    }
  }

  companion object {
    private const val ACTION = "fit.kallo.app.push.CLOSE_DAY"
    private const val NOTICE = "notice"
    private const val TOKEN = "token"
    private const val DAY = "day"
    private const val TIMEOUT_MS = 10_000

    fun closing(context: Context, noticeId: String, token: String, day: String?): PendingIntent {
      val intent = Intent(context, CloseDayReceiver::class.java)
        .setAction("$ACTION:$noticeId")
        .putExtra(NOTICE, noticeId)
        .putExtra(TOKEN, token)
        .putExtra(DAY, day)
      return PendingIntent.getBroadcast(
        context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }
  }
}
