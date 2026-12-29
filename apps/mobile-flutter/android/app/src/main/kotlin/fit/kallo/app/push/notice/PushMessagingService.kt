package fit.kallo.app.push.notice

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import fit.kallo.app.push.PushEvents

class PushMessagingService : FirebaseMessagingService() {
  override fun onMessageReceived(message: RemoteMessage) {
    PushNotice.from(message.data)?.let { NoticeDrawer(this).draw(it) }
  }

  @Deprecated("Deprecated in Java")
  override fun onNewToken(token: String) = PushEvents.send("onToken", token)
}
