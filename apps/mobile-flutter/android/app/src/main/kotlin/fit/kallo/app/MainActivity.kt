package fit.kallo.app

import android.os.Bundle
import fit.kallo.app.health.HealthPlugin
import fit.kallo.app.push.PushPlugin
import fit.kallo.app.push.PushTap
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine

class MainActivity : FlutterActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    if (savedInstanceState != null) PushTap.forget(intent)
    super.onCreate(savedInstanceState)
  }

  override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
    super.configureFlutterEngine(flutterEngine)
    flutterEngine.plugins.add(PushPlugin())
    flutterEngine.plugins.add(HealthPlugin())
  }
}
