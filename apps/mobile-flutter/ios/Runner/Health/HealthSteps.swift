import HealthKit

extension HealthStore {
  func readSteps(from: String, to: String) async throws -> [[String: Any]] {
    let store = try availableStore()
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = .current
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.calendar = calendar
    formatter.timeZone = calendar.timeZone
    formatter.dateFormat = "yyyy-MM-dd"
    guard let start = formatter.date(from: from), formatter.string(from: start) == from,
      let last = formatter.date(from: to), formatter.string(from: last) == to, start <= last,
      let end = calendar.date(byAdding: .day, value: 1, to: last)
    else { throw HealthFailure.failed }

    return try await withCheckedThrowingContinuation { continuation in
      let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: [])
      let query = HKStatisticsCollectionQuery(
        quantityType: Self.steps, quantitySamplePredicate: predicate, options: .cumulativeSum,
        anchorDate: start, intervalComponents: DateComponents(day: 1))
      query.initialResultsHandler = { _, collection, error in
        if let error, (error as? HKError)?.code != .errorNoData {
          continuation.resume(throwing: error)
          return
        }
        var days: [[String: Any]] = []
        collection?.enumerateStatistics(from: start, to: end) { stats, _ in
          if stats.startDate < end, let sum = stats.sumQuantity() {
            days.append([
              "date": formatter.string(from: stats.startDate),
              "steps": Int(sum.doubleValue(for: .count()).rounded()),
            ])
          }
        }
        continuation.resume(returning: days)
      }
      store.execute(query)
    }
  }
}
