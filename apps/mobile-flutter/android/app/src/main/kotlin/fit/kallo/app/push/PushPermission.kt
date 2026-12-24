package fit.kallo.app.push

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import io.flutter.plugin.common.PluginRegistry
import java.io.File

internal class PushPermission(private val activity: Activity) :
  PluginRegistry.RequestPermissionsResultListener {
  private val asked = File(activity.noBackupFilesDir, "push_permission_asked")
  private var waiting: ((Boolean) -> Unit)? = null

  fun state(): String = when {
    isAllowed(activity) -> GRANTED
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !asked.exists() -> CAN_ASK
    else -> BLOCKED
  }

  fun openSettings() {
    activity.startActivity(
      Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
        .putExtra(Settings.EXTRA_APP_PACKAGE, activity.packageName),
    )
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
