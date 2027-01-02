package fit.kallo.app.health

import android.content.Context
import android.os.Build
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord

internal object HealthAvailability {
  fun get(context: Context): String {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return "unavailable"
    return when (HealthConnectClient.getSdkStatus(context)) {
      HealthConnectClient.SDK_AVAILABLE -> "available"
      HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "needsInstall"
      else -> "unavailable"
    }
  }
}

internal class HealthAccess(private val context: Context) {
  suspend fun get(): Map<String, String> {
    val granted = granted()
    return accessPermissions().mapValues { (_, permission) ->
      if (permission in granted) "granted" else "denied"
    }
  }

  suspend fun missing(kinds: List<String>): Set<String> {
    val permissions = accessPermissions()
    return kinds.flatMap { kind ->
      when (kind) {
        "meals" -> listOf(permissions.getValue("meals"))
        "weight" -> listOf(permissions.getValue("weightOut"), permissions.getValue("weightIn"))
        "steps" -> listOf(permissions.getValue("steps"))
        else -> throw IllegalArgumentException()
      }
    }.toSet() - granted()
  }

  private suspend fun granted(): Set<String> =
    HealthConnectClient.getOrCreate(context).permissionController.getGrantedPermissions()

  companion object {
    fun denied(): Map<String, String> =
      mapOf("meals" to "denied", "weightOut" to "denied", "weightIn" to "denied", "steps" to "denied")

    private fun accessPermissions() = mapOf(
      "meals" to HealthPermission.getWritePermission(NutritionRecord::class),
      "weightOut" to HealthPermission.getWritePermission(WeightRecord::class),
      "weightIn" to HealthPermission.getReadPermission(WeightRecord::class),
      "steps" to HealthPermission.getReadPermission(StepsRecord::class),
    )
  }
}
