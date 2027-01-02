package fit.kallo.app.health

import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.time.TimeRangeFilter
import java.time.LocalDate
import java.time.Period

internal suspend fun readSteps(
  client: HealthConnectClient, from: String, to: String,
): List<Map<String, Any>> {
  val start = LocalDate.parse(from)
  val end = LocalDate.parse(to)
  if (start > end) return emptyList()
  return client.aggregateGroupByPeriod(
    AggregateGroupByPeriodRequest(
      metrics = setOf(StepsRecord.COUNT_TOTAL),
      timeRangeFilter = TimeRangeFilter.between(start.atStartOfDay(), end.plusDays(1).atStartOfDay()),
      timeRangeSlicer = Period.ofDays(1),
    )
  ).mapNotNull { day ->
    day.result[StepsRecord.COUNT_TOTAL]?.let {
      mapOf("date" to day.startTime.toLocalDate().toString(), "steps" to it)
    }
  }
}
