package fit.kallo.app.push.notice

import android.content.Context
import androidx.annotation.StringRes
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationManagerCompat
import fit.kallo.app.R

internal enum class NoticeChannel(val id: String, @StringRes val label: Int) {
  MESSAGES("messages", R.string.push_channel_messages),
  CIRCLE("circle", R.string.push_channel_circle),
  REMINDERS("reminders", R.string.push_channel_reminders);

  companion object {
    fun of(type: String): NoticeChannel = when {
      type == "chat.message" -> MESSAGES
      type.startsWith("reminder.") -> REMINDERS
      else -> CIRCLE
    }

    fun createAll(context: Context) {
      NotificationManagerCompat.from(context).createNotificationChannelsCompat(
        entries.map { channel ->
          NotificationChannelCompat.Builder(channel.id, NotificationManagerCompat.IMPORTANCE_HIGH)
            .setName(context.getString(channel.label))
            .build()
        },
      )
    }
  }
}
