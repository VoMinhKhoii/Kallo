package fit.kallo.app.push

import android.os.Handler
import android.os.Looper
import io.flutter.plugin.common.MethodChannel

internal object PushEvents {
  private val main = Handler(Looper.getMainLooper())
  private var channel: MethodChannel? = null

  fun attach(live: MethodChannel) {
    channel = live
  }

  fun detach(gone: MethodChannel) {
    if (channel === gone) channel = null
  }

  fun send(method: String, argument: Any?) {
    main.post { channel?.invokeMethod(method, argument) }
  }
}
