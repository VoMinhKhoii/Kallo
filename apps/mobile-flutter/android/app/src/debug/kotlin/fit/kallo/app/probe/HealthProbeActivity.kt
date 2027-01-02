package fit.kallo.app.probe

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Bundle
import android.util.Log
import fit.kallo.app.health.HealthPlugin
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine

class HealthProbeActivity : FlutterActivity() {
  private val recreation = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = recreate()
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    Log.i("HealthProbe", "activity created")
    if (Build.VERSION.SDK_INT >= 34) {
      registerReceiver(recreation, IntentFilter(RECREATE), Context.RECEIVER_EXPORTED)
    }
  }

  override fun onDestroy() {
    if (Build.VERSION.SDK_INT >= 34) unregisterReceiver(recreation)
    super.onDestroy()
  }

  override fun provideFlutterEngine(context: Context): FlutterEngine? = retained

  override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
    super.configureFlutterEngine(flutterEngine)
    if (!flutterEngine.plugins.has(HealthPlugin::class.java)) {
      flutterEngine.plugins.add(HealthPlugin())
    }
    retained = flutterEngine
  }

  override fun shouldDestroyEngineWithHost(): Boolean = false

  private companion object {
    const val RECREATE = "fit.kallo.app.probe.RECREATE"
    var retained: FlutterEngine? = null
  }
}
