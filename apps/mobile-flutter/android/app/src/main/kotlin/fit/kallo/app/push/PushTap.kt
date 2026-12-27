package fit.kallo.app.push

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.core.app.NotificationManagerCompat
import fit.kallo.app.MainActivity

internal object PushTap {
  private const val ACTION = "fit.kallo.app.push.OPEN"
  private const val PAYLOAD = "fit.kallo.app.push.PAYLOAD"
  private const val NOTICE = "fit.kallo.app.push.NOTICE"

  fun opening(context: Context, noticeId: String, payload: Map<String, String>): PendingIntent {
    val intent = Intent(context, MainActivity::class.java)
      .setAction("$ACTION:$noticeId")
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      .putExtra(NOTICE, noticeId)
      .putExtra(PAYLOAD, Bundle().apply { payload.forEach(::putString) })
    return PendingIntent.getActivity(
      context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  fun take(context: Context, intent: Intent): Map<String, String>? {
    val payload = intent.getBundleExtra(PAYLOAD) ?: return null
    forget(intent)
    val reopenedFromRecents = intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
    if (reopenedFromRecents) return null
    intent.getStringExtra(NOTICE)?.let { NotificationManagerCompat.from(context).cancel(it, 0) }
    return payload.keySet().mapNotNull { key -> payload.getString(key)?.let { key to it } }.toMap()
  }

  fun forget(intent: Intent) {
    intent.removeExtra(PAYLOAD)
  }
}
