package fit.kallo.app.push.notice

import android.annotation.SuppressLint
import android.app.Notification
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.graphics.drawable.IconCompat
import fit.kallo.app.MainActivity
import fit.kallo.app.R
import fit.kallo.app.push.PushTap
import fit.kallo.app.push.reminder.ReminderActions

internal class NoticeDrawer(private val context: Context) {
  private val manager = NotificationManagerCompat.from(context)

  @SuppressLint("MissingPermission")
  fun draw(notice: PushNotice) {
    if (!manager.areNotificationsEnabled()) return
    NoticeChannel.createAll(context)
    try {
      manager.notify(notice.id, 0, fromPerson(notice) ?: plain(notice).build())
    } catch (failure: Exception) {
      Log.w("KalloPush", "sender style failed; showing the plain notice", failure)
      manager.notify(notice.id, 0, plain(notice).build())
    }
    notice.sender?.let { runCatching { withdrawConversation(it) } }
  }

  private fun plain(notice: PushNotice): NotificationCompat.Builder {
    val builder = NotificationCompat.Builder(context, notice.channel.id)
      .setSmallIcon(R.drawable.ic_notice)
      .setColor(BRAND_BROWN)
      .setContentTitle(notice.title)
      .setContentText(notice.body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(notice.body))
      .setContentIntent(PushTap.opening(context, notice.id, notice.payload))
      .setGroup(notice.conversationId ?: notice.id)
      .setAutoCancel(true)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setDefaults(NotificationCompat.DEFAULT_ALL)
    ReminderActions.addTo(builder, context, notice)
    return builder
  }

  private fun fromPerson(notice: PushNotice): Notification? {
    val sender = notice.sender ?: return null
    val side = context.resources.getDimensionPixelSize(android.R.dimen.notification_large_icon_width)
    val avatar = SenderAvatar.load(sender, side)
    val person = Person.Builder()
      .setKey(sender.id)
      .setName(sender.name)
      .setIcon(IconCompat.createWithBitmap(avatar))
      .build()
    val reader = Person.Builder().setName(context.getString(R.string.push_reader)).build()
    val style = NotificationCompat.MessagingStyle(reader)
      .addMessage(notice.body, System.currentTimeMillis(), person)
    publishConversation(sender, person)
    return plain(notice)
      .setCategory(NotificationCompat.CATEGORY_MESSAGE)
      .setShortcutId(sender.conversationId)
      .setStyle(style)
      .apply { if (!messagesShowTheirSender) setLargeIcon(avatar) }
      .build()
  }

  private fun publishConversation(sender: NoticeSender, person: Person) {
    val shortcut = ShortcutInfoCompat.Builder(context, sender.conversationId)
      .setShortLabel(sender.name)
      .setIcon(person.icon)
      .setPerson(person)
      .setLongLived(true)
      .setIntent(Intent(Intent.ACTION_MAIN).setClass(context, MainActivity::class.java))
      .build()
    ShortcutManagerCompat.pushDynamicShortcut(context, shortcut)
  }

  private fun withdrawConversation(sender: NoticeSender) =
    ShortcutManagerCompat.removeDynamicShortcuts(context, listOf(sender.conversationId))

  private companion object {
    val messagesShowTheirSender = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
    const val BRAND_BROWN = 0xFF2C2416.toInt()
  }
}
