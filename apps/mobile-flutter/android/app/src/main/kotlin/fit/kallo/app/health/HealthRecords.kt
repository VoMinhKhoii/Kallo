package fit.kallo.app.health

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.metadata.DataOrigin
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.health.connect.client.units.Mass
import io.flutter.plugin.common.MethodCall
import java.time.Instant
import java.time.ZoneId
import kotlin.reflect.KClass

internal class HealthRecords(context: Context) {
  private val client = HealthConnectClient.getOrCreate(context)
  private val ownOrigin = DataOrigin(context.packageName)

  suspend fun run(call: MethodCall): Any? = when (call.method) {
    "readOwnMeals" -> readOwn(NutritionRecord::class, call) { it.startTime }.mapNotNull { record ->
      record.metadata.clientRecordId?.let {
        mapOf("id" to it, "version" to record.metadata.clientRecordVersion)
      }
    }
    "saveMeals" -> save(requireNotNull(call.argument<List<Map<String, Any>>>("meals")).map(::mealRecord))
    "deleteMeals" -> delete(NutritionRecord::class, call)
    "readOwnWeights" -> readOwn(WeightRecord::class, call) { it.time }.mapNotNull { record ->
      record.metadata.clientRecordId?.let { mapOf("id" to it, "kg" to record.weight.inKilograms) }
    }
    "saveWeights" -> save(requireNotNull(call.argument<List<Map<String, Any>>>("weights")).map { weight ->
      val at = weight.instant("at")
      WeightRecord(
        time = at,
        zoneOffset = ZoneId.systemDefault().rules.getOffset(at),
        weight = Mass.kilograms((weight.getValue("kg") as Number).toDouble()),
        metadata = weight.metadata(),
      )
    })
    "deleteWeights" -> delete(WeightRecord::class, call)
    "readWeights" -> readWeights(client, ownOrigin, call.instant("since"), call.argument("cursor"))
    "readSteps" -> readSteps(
      client, requireNotNull(call.argument<String>("from")), requireNotNull(call.argument<String>("to")),
    )
    else -> error("Invalid health method")
  }

  private suspend fun save(records: List<Record>): Nothing? {
    if (records.isNotEmpty()) client.insertRecords(records)
    return null
  }

  private suspend fun delete(type: KClass<out Record>, call: MethodCall): Nothing? {
    val ids = requireNotNull(call.argument<List<String>>("ids")).distinct()
    if (ids.isNotEmpty()) client.deleteRecords(type, emptyList(), ids)
    return null
  }

  private suspend fun <T : Record> readOwn(
    type: KClass<T>, call: MethodCall, timestamp: (T) -> Instant,
  ): List<T> {
    val from = call.instant("from")
    val to = call.instant("to")
    if (from >= to) return emptyList()
    return client.readAll(type, TimeRangeFilter.between(from, to), setOf(ownOrigin))
      .filter { it.metadata.dataOrigin == ownOrigin && timestamp(it) >= from && timestamp(it) < to }
  }
}

internal suspend fun <T : Record> HealthConnectClient.readAll(
  type: KClass<T>, range: TimeRangeFilter, origins: Set<DataOrigin> = emptySet(),
): List<T> = buildList {
  var page: String? = null
  do {
    val response = readRecords(ReadRecordsRequest(type, range, origins, pageToken = page))
    addAll(response.records)
    page = response.pageToken
  } while (!page.isNullOrEmpty())
}

internal fun Map<String, Any>.metadata(): Metadata =
  Metadata.manualEntry(getValue("id") as String, (getValue("version") as Number).toLong())

internal fun Map<String, Any>.instant(key: String): Instant =
  Instant.ofEpochMilli((getValue(key) as Number).toLong())

private fun MethodCall.instant(key: String): Instant =
  Instant.ofEpochMilli(requireNotNull(argument<Number>(key)).toLong())
