import HealthKit

enum HealthFailure: String, Error {
  case unavailable, noAccess, locked, failed

  static func code(for error: Error) -> String {
    if let failure = error as? HealthFailure { return failure.rawValue }
    switch (error as? HKError)?.code {
    case .errorHealthDataUnavailable, .errorHealthDataRestricted: return unavailable.rawValue
    case .errorAuthorizationDenied, .errorAuthorizationNotDetermined: return noAccess.rawValue
    case .errorDatabaseInaccessible: return locked.rawValue
    default: return failed.rawValue
    }
  }
}

final class HealthStore {
  static var isAvailable: Bool { HKHealthStore.isHealthDataAvailable() }
  static let food = HKCorrelationType.correlationType(forIdentifier: .food)!
  static let weight = HKQuantityType.quantityType(forIdentifier: .bodyMass)!
  static let steps = HKQuantityType.quantityType(forIdentifier: .stepCount)!
  static let kilograms = HKUnit.gramUnit(with: .kilo)
  private lazy var healthStore = HKHealthStore()

  func availableStore() throws -> HKHealthStore {
    guard Self.isAvailable else { throw HealthFailure.unavailable }
    return healthStore
  }

  static func metadata(id: String, version: Int) -> [String: Any] {
    [HKMetadataKeySyncIdentifier: id, HKMetadataKeySyncVersion: version]
  }

  func ownSamples(
    _ type: HKSampleType, matching filter: NSPredicate
  ) async throws -> [HKSample] {
    let store = try availableStore()
    let predicate = NSCompoundPredicate(andPredicateWithSubpredicates: [
      HKQuery.predicateForObjects(from: HKSource.default()), filter,
    ])
    return try await withCheckedThrowingContinuation { continuation in
      let query = HKSampleQuery(
        sampleType: type, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil
      ) { _, samples, error in
        if let error {
          continuation.resume(throwing: error)
        } else {
          continuation.resume(returning: samples ?? [])
        }
      }
      store.execute(query)
    }
  }

  func ownSamples(_ type: HKSampleType, in range: Range<Date>) async throws -> [HKSample] {
    guard !range.isEmpty else { return [] }
    let predicate = HKQuery.predicateForSamples(
      withStart: range.lowerBound, end: range.upperBound, options: .strictStartDate)
    return try await ownSamples(type, matching: predicate).filter { range.contains($0.startDate) }
  }

  func ownSamples(_ type: HKSampleType, ids: [String]) async throws -> [HKSample] {
    guard !ids.isEmpty else { return [] }
    let predicate = HKQuery.predicateForObjects(
      withMetadataKey: HKMetadataKeySyncIdentifier, allowedValues: ids)
    return try await ownSamples(type, matching: predicate)
  }
}
