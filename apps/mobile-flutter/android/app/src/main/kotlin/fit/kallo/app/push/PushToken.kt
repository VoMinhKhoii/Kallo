package fit.kallo.app.push

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging

internal object PushToken {
  fun isConfigured(context: Context): Boolean = FirebaseApp.getApps(context).isNotEmpty()

  @Suppress("DEPRECATION")
  fun fetch() {
    FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
      if (task.isSuccessful) {
        PushEvents.send("onToken", task.result)
      } else {
        PushEvents.send("onTokenError", task.exception?.message ?: "unknown")
      }
    }
  }
}
