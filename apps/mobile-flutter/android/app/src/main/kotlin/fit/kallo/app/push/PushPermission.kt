package fit.kallo.app.push

import android.Manifest
import android.app.Activity
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationManagerCompat
import io.flutter.plugin.common.PluginRegistry
import java.io.File

internal class PushPermission(private val activity: Activity) :
  PluginRegistry.RequestPermissionsResultListener {
  private val asked = File(activity.noBackupFilesDir, "push_permission_asked")
  private var waiting: ((Boolean) -> Unit)? = null

  fun askOnce(answer: (Boolean) -> Unit) {
    val needsPrompt = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !isAllowed(activity)
    if (!needsPrompt || !asked.createNewFile()) {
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

    fun isAllowed(context: Context): Boolean =
      NotificationManagerCompat.from(context).areNotificationsEnabled()
  }
}
