package fit.kallo.app.health

import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.changes.DeletionChange
import androidx.health.connect.client.changes.UpsertionChange
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.metadata.DataOrigin
import androidx.health.connect.client.request.ChangesTokenRequest
import androidx.health.connect.client.time.TimeRangeFilter
import java.time.Instant

internal suspend fun readWeights(
  client: HealthConnectClient, ownOrigin: DataOrigin, since: Instant, cursor: String?,
): Map<String, Any> {
  if (!cursor.isNullOrEmpty()) {
    readWeightChanges(client, ownOrigin, cursor)?.let { return it }
  }
  val freshCursor = client.getChangesToken(ChangesTokenRequest(setOf(WeightRecord::class)))
  val readings = client.readAll(WeightRecord::class, TimeRangeFilter.after(since))
    .filter { it.metadata.dataOrigin != ownOrigin && it.time >= since }
  return weightPage(freshCursor, readings, emptyList())
}

private suspend fun readWeightChanges(
  client: HealthConnectClient, ownOrigin: DataOrigin, cursor: String,
): Map<String, Any>? {
  var token = cursor
  val readings = mutableListOf<WeightRecord>()
  val deleted = mutableListOf<String>()
  do {
    val response = try {
      client.getChanges(token)
    } catch (_: IllegalArgumentException) {
      return null
    }
    if (response.changesTokenExpired) return null
    for (change in response.changes) {
      when (change) {
        is UpsertionChange -> {
          val record = change.record as? WeightRecord ?: continue
          if (record.metadata.dataOrigin != ownOrigin) readings.add(record)
        }
        is DeletionChange -> deleted.add(change.recordId)
      }
    }
    token = response.nextChangesToken
  } while (response.hasMore)
  return weightPage(token, readings, deleted)
}

private fun weightPage(
  cursor: String, readings: List<WeightRecord>, deleted: List<String>,
): Map<String, Any> = mapOf(
  "cursor" to cursor,
  "readings" to readings.map {
    mapOf("id" to it.metadata.id, "at" to it.time.toEpochMilli(), "kg" to it.weight.inKilograms)
  },
  "deleted" to deleted,
)
