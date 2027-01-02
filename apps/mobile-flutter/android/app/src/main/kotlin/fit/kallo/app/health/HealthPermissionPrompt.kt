package fit.kallo.app.health

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.health.connect.HealthConnectManager
import android.net.Uri
import android.os.Build
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import io.flutter.embedding.engine.plugins.activity.ActivityPluginBinding
import io.flutter.plugin.common.PluginRegistry
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

internal class HealthPermissionPrompt :
  PluginRegistry.RequestPermissionsResultListener, PluginRegistry.ActivityResultListener {
  private var binding: ActivityPluginBinding? = null
  private var pending: CompletableDeferred<Unit>? = null
  private val turn = Mutex()

  fun attach(activityBinding: ActivityPluginBinding) {
    binding = activityBinding
    activityBinding.addRequestPermissionsResultListener(this)
    activityBinding.addActivityResultListener(this)
  }

  fun detach(recreating: Boolean) {
    binding?.removeRequestPermissionsResultListener(this)
    binding?.removeActivityResultListener(this)
    binding = null
    if (!recreating) pending?.completeExceptionally(HealthFailure("failed"))
  }

  @Suppress("DEPRECATION")
  suspend fun request(permissions: Set<String>) = turn.withLock {
    val activity = activity()
    val completion = CompletableDeferred<Unit>()
    pending = completion
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        activity.requestPermissions(permissions.toTypedArray(), REQUEST_CODE)
      } else {
        val contract = PermissionController.createRequestPermissionResultContract()
        activity.startActivityForResult(contract.createIntent(activity, permissions), REQUEST_CODE)
      }
      completion.await()
    } finally {
      pending = null
    }
  }

  fun openSettings(availability: String) {
    if (availability == "unavailable") throw HealthFailure("unavailable")
    val activity = activity()
    if (availability == "needsInstall") {
      val listing = "details?id=$PROVIDER_PACKAGE"
      activity.openWithFallback(
        Intent(Intent.ACTION_VIEW, Uri.parse("market://$listing")).setPackage("com.android.vending"),
        Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/$listing")),
      )
    } else {
      val home = Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        activity.openWithFallback(
          Intent(HealthConnectManager.ACTION_MANAGE_HEALTH_PERMISSIONS)
            .putExtra(Intent.EXTRA_PACKAGE_NAME, activity.packageName),
          home,
        )
      } else {
        activity.startActivity(home.setPackage(PROVIDER_PACKAGE))
      }
    }
  }

  private fun Activity.openWithFallback(preferred: Intent, fallback: Intent) {
    try {
      startActivity(preferred)
    } catch (_: ActivityNotFoundException) {
      startActivity(fallback)
    }
  }

  private fun activity(): Activity = binding?.activity ?: throw HealthFailure("failed")

  override fun onRequestPermissionsResult(
    requestCode: Int, permissions: Array<out String>, grantResults: IntArray,
  ): Boolean = complete(requestCode)

  override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?): Boolean =
    complete(requestCode)

  private fun complete(requestCode: Int): Boolean {
    if (requestCode != REQUEST_CODE) return false
    return pending?.complete(Unit) == true
  }

  private companion object {
    const val REQUEST_CODE = 4181
    const val PROVIDER_PACKAGE = "com.google.android.apps.healthdata"
  }
}
