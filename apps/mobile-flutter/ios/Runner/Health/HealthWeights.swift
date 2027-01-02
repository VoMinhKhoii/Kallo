import HealthKit

extension HealthStore {
  func readOwnWeights(_ range: Range<Date>) async throws -> [[String: Any]] {
    try await ownSamples(Self.weight, in: range).compactMap { sample in
      guard let weight = sample as? HKQuantitySample,
        let id = sample.metadata?[HKMetadataKeySyncIdentifier] as? String
      else { return nil }
      return ["id": id, "kg": weight.quantity.doubleValue(for: Self.kilograms)]
    }
  }

  func saveWeights(_ entries: [HealthArguments]) async throws {
    let store = try availableStore()
    let weights = try entries.map { entry in
      let id: String = try entry.get("id")
      let version: Int = try entry.get("version")
      let at = try entry.date("at")
      let kg: Double = try entry.get("kg")
      guard kg.isFinite, kg > 0 else { throw HealthFailure.failed }
      return (
        id,
        HKQuantitySample(
          type: Self.weight, quantity: HKQuantity(unit: Self.kilograms, doubleValue: kg),
          start: at, end: at, metadata: Self.metadata(id: id, version: version))
      )
    }
    guard !weights.isEmpty else { return }
    guard store.authorizationStatus(for: Self.weight) == .sharingAuthorized
    else { throw HealthFailure.noAccess }
    try await deleteWeights(weights.map(\.0))
    try await store.save(weights.map(\.1))
  }

  func deleteWeights(_ ids: [String]) async throws {
    let store = try availableStore()
    let samples = try await ownSamples(Self.weight, ids: ids)
    if !samples.isEmpty {
      try await store.delete(samples)
    }
  }
}
