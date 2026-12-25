package fit.kallo.app.push

import android.content.Context
import android.content.Intent
import fit.kallo.app.push.reminder.ReminderStore
import io.flutter.embedding.engine.plugins.FlutterPlugin
import io.flutter.embedding.engine.plugins.activity.ActivityAware
import io.flutter.embedding.engine.plugins.activity.ActivityPluginBinding
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import io.flutter.plugin.common.PluginRegistry
import java.util.TimeZone

class PushPlugin :
  FlutterPlugin, ActivityAware, MethodChannel.MethodCallHandler, PluginRegistry.NewIntentListener {
  private lateinit var context: Context
  private lateinit var channel: MethodChannel
  private var activity: ActivityPluginBinding? = null
  private var permission: PushPermission? = null
  private var heldTap: Map<String, String>? = null
  private var dartTakesTaps = false

  override fun onAttachedToEngine(binding: FlutterPlugin.FlutterPluginBinding) {
    context = binding.applicationContext
    channel = MethodChannel(binding.binaryMessenger, "com.khoivo.nham/push")
    channel.setMethodCallHandler(this)
    PushEvents.attach(channel)
  }

  override fun onDetachedFromEngine(binding: FlutterPlugin.FlutterPluginBinding) {
    PushEvents.detach(channel)
    channel.setMethodCallHandler(null)
  }

  override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
    when (call.method) {
      "registerForPush" -> registerForPush(result)
      "registerIfAuthorized" -> result.success(register(PushPermission.isAllowed(context)))
      "getPermission" ->
        result.success(if (PushToken.isConfigured(context)) permission?.state() else null)
      "openSettings" -> {
        permission?.openSettings()
        result.success(null)
      }
      "getTimeZone" -> result.success(TimeZone.getDefault().id)
      "setReminderCategories" -> {
        ReminderStore.saveCategories(context, call.argument("titles"), call.argument("apiBase"))
        result.success(null)
      }
      "takeClosedDays" -> result.success(ReminderStore.takeClosedDays(context))
      "getInitialTap" -> {
        dartTakesTaps = true
        result.success(heldTap)
        heldTap = null
      }
      else -> result.notImplemented()
    }
  }

  private fun registerForPush(result: MethodChannel.Result) {
    val prompt = permission
    if (prompt == null || !PushToken.isConfigured(context)) {
      result.success(false)
      return
    }
    prompt.askOnce { allowed -> result.success(register(allowed)) }
  }

  private fun register(allowed: Boolean): Boolean {
    val registers = allowed && PushToken.isConfigured(context)
    if (registers) PushToken.fetch()
    return registers
  }

  override fun onNewIntent(intent: Intent): Boolean {
    val tap = PushTap.take(context, intent) ?: return false
    if (dartTakesTaps) PushEvents.send("onTap", tap) else heldTap = tap
    return true
  }

  override fun onAttachedToActivity(binding: ActivityPluginBinding) {
    val prompt = PushPermission(binding.activity)
    binding.addOnNewIntentListener(this)
    binding.addRequestPermissionsResultListener(prompt)
    activity = binding
    permission = prompt
    PushTap.take(context, binding.activity.intent)?.let { heldTap = it }
  }

  override fun onDetachedFromActivity() {
    activity?.removeOnNewIntentListener(this)
    permission?.let { activity?.removeRequestPermissionsResultListener(it) }
    activity = null
    permission = null
  }

  override fun onReattachedToActivityForConfigChanges(binding: ActivityPluginBinding) =
    onAttachedToActivity(binding)

  override fun onDetachedFromActivityForConfigChanges() = onDetachedFromActivity()
}
