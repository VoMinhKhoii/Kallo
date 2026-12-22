package fit.kallo.app.push.reminder

import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat
import fit.kallo.app.push.PushTap
import fit.kallo.app.push.notice.PushNotice

internal object ReminderActions {
  private data class Buttons(val open: String, val closesDay: Boolean)

  private val categories = mapOf(
    "REMINDER_YESTERDAY" to Buttons(open = "addToYesterday", closesDay = true),
    "REMINDER_LOG" to Buttons(open = "logMeal", closesDay = false),
    "REMINDER_EVENING" to Buttons(open = "logMore", closesDay = true),
  )

  private val nativeCodeReachesKallo = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q

  fun addTo(builder: NotificationCompat.Builder, context: Context, notice: PushNotice) {
    val buttons = categories[notice.category] ?: return
    ReminderStore.title(context, buttons.open)?.let {
      builder.addAction(0, it, PushTap.opening(context, notice.id, notice.payload))
    }
    val token = notice.payload["actionToken"]
    if (!buttons.closesDay || token == null || !nativeCodeReachesKallo) return
    ReminderStore.title(context, "closeDay")?.let {
      builder.addAction(
        0, it, CloseDayReceiver.closing(context, notice.id, token, notice.payload["date"]),
      )
    }
  }
}
