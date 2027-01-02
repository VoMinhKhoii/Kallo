import HealthKit

extension HealthStore {
  func readWeights(since: Date, cursor: String?) async throws -> [String: Any] {
    let store = try availableStore()
    let anchor = cursor.flatMap { Data(base64Encoded: $0) }.flatMap {
      try? NSKeyedUnarchiver.unarchivedObject(ofClass: HKQueryAnchor.self, from: $0)
    }
    do {
      return try await weightChanges(store: store, since: since, anchor: anchor)
    } catch let error as HKError where anchor != nil && error.code == .errorInvalidArgument {
      return try await weightChanges(store: store, since: since, anchor: nil)
    }
  }

  private func weightChanges(
    store: HKHealthStore, since: Date, anchor: HKQueryAnchor?
  ) async throws -> [String: Any] {
    let ownSource = HKSource.default()
    var next = anchor
    var readings: [[String: Any]] = []
    var deleted: [String] = []
    let pageSize = 500
    while true {
      let page = try await weightPage(store: store, anchor: next, limit: pageSize)
      next = page.anchor
      for weight in page.samples where weight.sourceRevision.source != ownSource
        && (anchor != nil || weight.startDate >= since)
      {
        readings.append([
          "id": weight.uuid.uuidString,
          "at": Int64((weight.startDate.timeIntervalSince1970 * 1000).rounded()),
          "kg": weight.quantity.doubleValue(for: Self.kilograms),
        ])
      }
      if anchor != nil {
        deleted.append(contentsOf: page.deleted.map { $0.uuid.uuidString })
      }
      if page.samples.count + page.deleted.count < pageSize {
        let data = try NSKeyedArchiver.archivedData(
          withRootObject: page.anchor, requiringSecureCoding: true)
        return ["cursor": data.base64EncodedString(), "readings": readings, "deleted": deleted]
      }
    }
  }

  private func weightPage(
    store: HKHealthStore, anchor: HKQueryAnchor?, limit: Int
  ) async throws -> (samples: [HKQuantitySample], deleted: [HKDeletedObject], anchor: HKQueryAnchor) {
    try await withCheckedThrowingContinuation { continuation in
      let query = HKAnchoredObjectQuery(
        type: Self.weight, predicate: nil, anchor: anchor, limit: limit
      ) { _, samples, deleted, next, error in
        if let error {
          continuation.resume(throwing: error)
        } else if let next {
          continuation.resume(returning: (
            samples?.compactMap { $0 as? HKQuantitySample } ?? [],
            deleted ?? [], next
          ))
        } else {
          continuation.resume(throwing: HealthFailure.failed)
        }
      }
      store.execute(query)
    }
  }
}
