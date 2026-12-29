package fit.kallo.app.push

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import fit.kallo.app.push.notice.NoticeChannel
import io.flutter.plugin.common.PluginRegistry
import java.io.File

internal class PushPermission(private val activity: Activity) :
  PluginRegistry.RequestPermissionsResultListener {
  private val asked = File(activity.noBackupFilesDir, "push_permission_asked")
  private var waiting: ((Boolean) -> Unit)? = null

  fun state(): String {
    val allowed = isAllowed(activity)
    val neverAsked = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !asked.exists()
    return when {
      allowed && remindersAreOn() -> GRANTED
      !allowed && neverAsked -> CAN_ASK
      else -> BLOCKED
    }
  }

  private fun remindersAreOn(): Boolean =
    NotificationManagerCompat.from(activity)
      .getNotificationChannelCompat(NoticeChannel.REMINDERS.id)
      ?.importance != NotificationManagerCompat.IMPORTANCE_NONE

  fun openSettings() {
    val page = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
        .putExtra(Settings.EXTRA_APP_PACKAGE, activity.packageName)
    } else {
      Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
        .setData(Uri.fromParts("package", activity.packageName, null))
    }
    activity.startActivity(page)
  }

  fun askOnce(answer: (Boolean) -> Unit) {
    if (state() != CAN_ASK || !asked.createNewFile()) {
      answer(isAllowed(activity))
      return
    }
    waiting = answer
    activity.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQUEST_CODE)
  }

  override fun onRequestPermissionsResult(
    requestCode: Int, permissions: Array<out String>, grantResults: IntArray,
  ): Boolean {
    if (requestCode != REQUEST_CODE) return false
    val promptWasInterrupted = grantResults.isEmpty()
    if (promptWasInterrupted) asked.delete()
    waiting?.invoke(isAllowed(activity))
    waiting = null
    return true
  }

  companion object {
    private const val REQUEST_CODE = 4180
    private const val GRANTED = "granted"
    private const val CAN_ASK = "canAsk"
    private const val BLOCKED = "blocked"

    fun isAllowed(context: Context): Boolean =
      NotificationManagerCompat.from(context).areNotificationsEnabled()
  }
}
