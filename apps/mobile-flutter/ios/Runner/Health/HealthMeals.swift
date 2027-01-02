import HealthKit

extension HealthStore {
  func readOwnMeals(_ range: Range<Date>) async throws -> [[String: Any]] {
    try await ownSamples(Self.food, in: range).compactMap { sample in
      guard let id = sample.metadata?[HKMetadataKeySyncIdentifier] as? String,
        let version = sample.metadata?[HKMetadataKeySyncVersion] as? Int
      else { return nil }
      return ["id": id, "version": version]
    }
  }

  func saveMeals(_ entries: [HealthArguments]) async throws {
    let store = try availableStore()
    let meals: [(String, HKCorrelation)] = try entries.compactMap { entry in
      let id: String = try entry.get("id")
      let version: Int = try entry.get("version")
      let name: String = try entry.get("name")
      let at = try entry.date("at")
      let nutrients: [String: Double] = try entry.get("nutrients")
      let samples: [HKSample] = try nutrients.compactMap { key, value in
        guard let nutrient = Nutrients.byKey[key],
          store.authorizationStatus(for: nutrient.type) == .sharingAuthorized
        else { return nil }
        guard value.isFinite, value >= 0 else { throw HealthFailure.failed }
        return HKQuantitySample(
          type: nutrient.type, quantity: HKQuantity(unit: nutrient.unit, doubleValue: value),
          start: at, end: at)
      }
      guard !samples.isEmpty else { return nil }
      var metadata = Self.metadata(id: id, version: version)
      metadata[HKMetadataKeyFoodType] = name
      return (
        id,
        HKCorrelation(type: Self.food, start: at, end: at, objects: Set(samples), metadata: metadata)
      )
    }
    guard entries.isEmpty || !meals.isEmpty else { throw HealthFailure.noAccess }
    guard !meals.isEmpty else { return }
    try await deleteMeals(meals.map(\.0))
    try await store.save(meals.map(\.1))
  }

  func deleteMeals(_ ids: [String]) async throws {
    let store = try availableStore()
    let meals = try await ownSamples(Self.food, ids: ids).compactMap { $0 as? HKCorrelation }
    let objects = Set<HKObject>(meals).union(meals.flatMap(\.objects))
    if !objects.isEmpty {
      try await store.delete(Array(objects))
    }
  }
}
