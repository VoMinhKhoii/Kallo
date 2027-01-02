import HealthKit

extension ProbeActions {
  func other(_ action: String) async throws -> String {
    switch action {
    case "other-ask":
      try await store.requestAuthorization(
        toShare: [HealthStore.weight, HealthStore.steps, energy],
        read: [HealthStore.weight, energy, protein, iron])
    case "other-seed":
      let ownMeal = HKCorrelation(
        type: HealthStore.food, start: at(), end: at(),
        objects: [quantity(energy, .kilocalorie(), 111, at())], metadata: [
          HKMetadataKeyFoodType: "Other fixture meal",
          HKMetadataKeySyncIdentifier: "foreign-meal", HKMetadataKeySyncVersion: 1,
        ])
      try await store.save([
        ownMeal, quantity(HealthStore.weight, HealthStore.kilograms, 71, at()),
        quantity(HealthStore.steps, .count(), 120, at(-2), length: 300),
        quantity(HealthStore.steps, .count(), 240, at(), length: 300),
      ])
    case "other-late":
      try await store.save(quantity(HealthStore.weight, HealthStore.kilograms, 72, at(-7)))
    case "other-delete":
      let weights = try await samples(HealthStore.weight, in: range, source: Bundle.main.bundleIdentifier!)
      try await store.delete(weights)
    case "other-original":
      return try await checkMeal(energy: 150, iron: 1)
    case "other-edited":
      return try await checkMeal(energy: 170, iron: 0)
    case "other-cleared":
      return try await checkMeal(energy: nil, iron: 0)
    case "other-kallo":
      let appSource = "com.khoivo.nham"
      let recent = at(-3)..<at(1)
      let meals = try await samples(HealthStore.food, in: recent, source: appSource)
      let weights = try await samples(HealthStore.weight, in: recent, source: appSource)
      return meals.count == 2 && weights.count == 1 ? "pass" : "fail Kallo writes"
    default:
      return "fail unknown action"
    }
    return "pass"
  }

  private func quantity(
    _ type: HKQuantityType, _ unit: HKUnit, _ value: Double, _ at: Date, length: Double = 0
  ) -> HKQuantitySample {
    HKQuantitySample(
      type: type, quantity: HKQuantity(unit: unit, doubleValue: value),
      start: at, end: at.addingTimeInterval(length))
  }

  private func checkMeal(energy expected: Double?, iron expectedIron: Int) async throws -> String {
    let writer = "fit.kallo.healthprobe.Writer"
    let meals = try await samples(HealthStore.food, in: range, source: writer)
    let energySamples = try await samples(energy, in: range, source: writer)
    let ironSamples = try await samples(iron, in: range, source: writer)
    let proteinSamples = try await samples(protein, in: range, source: writer)
    let wantCount = expected == nil ? 0 : 1
    guard meals.count == wantCount, energySamples.count == wantCount,
      ironSamples.count == expectedIron, proteinSamples.isEmpty,
      (energySamples.first as? HKQuantitySample)?.quantity.doubleValue(for: .kilocalorie()) == expected
    else { return "fail meal, energy, iron or protein count" }
    return "pass"
  }

  private func samples(_ type: HKSampleType, in dates: Range<Date>, source: String) async throws -> [HKSample] {
    let predicate = HKQuery.predicateForSamples(
      withStart: dates.lowerBound, end: dates.upperBound, options: .strictStartDate)
    return try await withCheckedThrowingContinuation { continuation in
      let query = HKSampleQuery(sampleType: type, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) {
        _, samples, error in
        if let error {
          continuation.resume(throwing: error)
        } else {
          continuation.resume(returning: (samples ?? []).filter { $0.sourceRevision.source.bundleIdentifier == source })
        }
      }
      store.execute(query)
    }
  }
}
