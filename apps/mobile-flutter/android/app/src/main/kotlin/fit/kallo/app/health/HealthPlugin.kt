package fit.kallo.app.health

import android.content.Context
import android.os.UserManager
import io.flutter.embedding.engine.plugins.FlutterPlugin
import io.flutter.embedding.engine.plugins.activity.ActivityAware
import io.flutter.embedding.engine.plugins.activity.ActivityPluginBinding
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class HealthPlugin : FlutterPlugin, ActivityAware, MethodChannel.MethodCallHandler {
  private lateinit var context: Context
  private lateinit var channel: MethodChannel
  private val permissions = HealthPermissionPrompt()
  private val scope = CoroutineScope(Dispatchers.Main)

  override fun onAttachedToEngine(binding: FlutterPlugin.FlutterPluginBinding) {
    context = binding.applicationContext
    channel = MethodChannel(binding.binaryMessenger, "com.khoivo.nham/health")
    channel.setMethodCallHandler(this)
  }

  override fun onDetachedFromEngine(binding: FlutterPlugin.FlutterPluginBinding) {
    channel.setMethodCallHandler(null)
  }

  override fun onAttachedToActivity(binding: ActivityPluginBinding) = permissions.attach(binding)
  override fun onReattachedToActivityForConfigChanges(binding: ActivityPluginBinding) =
    permissions.attach(binding)
  override fun onDetachedFromActivityForConfigChanges() = permissions.detach(recreating = true)
  override fun onDetachedFromActivity() = permissions.detach(recreating = false)

  override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
    scope.launch {
      try {
        val availability = withContext(Dispatchers.IO) { HealthAvailability.get(context) }
        when (call.method) {
          "getAvailability" -> result.success(availability)
          "openHealthSettings" -> {
            permissions.openSettings(availability)
            result.success(null)
          }
          "getAccess" -> result.success(
            if (availability == "available") withContext(Dispatchers.IO) {
              HealthAccess(context).get()
            } else HealthAccess.denied()
          )
          "requestAccess" -> {
            requireStore(availability)
            val access = HealthAccess(context)
            val missing = withContext(Dispatchers.IO) {
              access.missing(call.argument<List<String>>("kinds").orEmpty())
            }
            if (missing.isNotEmpty()) permissions.request(missing)
            result.success(withContext(Dispatchers.IO) { access.get() })
          }
          "readOwnMeals", "saveMeals", "deleteMeals", "readOwnWeights", "saveWeights",
          "deleteWeights", "readWeights", "readSteps" -> {
            requireStore(availability)
            result.success(withContext(Dispatchers.IO) { HealthRecords(context).run(call) })
          }
          else -> result.notImplemented()
        }
      } catch (error: Exception) {
        val code = when (error) {
          is HealthFailure -> error.code
          is SecurityException -> "noAccess"
          else -> "failed"
        }
        result.error(code, null, null)
      }
    }
  }

  private fun requireStore(availability: String) {
    if (availability != "available") throw HealthFailure("unavailable")
    if (context.getSystemService(UserManager::class.java)?.isUserUnlocked == false) {
      throw HealthFailure("locked")
    }
  }
}

internal class HealthFailure(val code: String) : Exception()
