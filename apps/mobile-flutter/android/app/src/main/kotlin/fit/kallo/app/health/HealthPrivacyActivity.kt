package fit.kallo.app.health

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import java.util.Locale

class HealthPrivacyActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val locale = if (Locale.getDefault().language == "vi") "vi" else "en"
    try {
      startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://kallo.fit/$locale/docs/legal/privacy")))
    } catch (_: ActivityNotFoundException) {
    } finally {
      finish()
    }
  }
}
