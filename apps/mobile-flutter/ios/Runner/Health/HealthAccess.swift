import HealthKit

extension HealthStore {
  func getAccess() async throws -> [String: String] {
    let store = try availableStore()
    let nutrients = Nutrients.types.map { store.authorizationStatus(for: $0) }
    let meals =
      if nutrients.contains(.sharingAuthorized) { "granted" }
      else if nutrients.allSatisfy({ $0 == .sharingDenied }) { "denied" }
      else if nutrients.contains(.notDetermined) { "notAsked" }
      else { "unknown" }

    let weightOut =
      switch store.authorizationStatus(for: Self.weight) {
      case .sharingAuthorized: "granted"
      case .sharingDenied: "denied"
      case .notDetermined: "notAsked"
      @unknown default: "unknown"
      }

    async let weightIn = readAccess(Self.weight, store: store)
    async let steps = readAccess(Self.steps, store: store)
    return try await ["meals": meals, "weightOut": weightOut, "weightIn": weightIn, "steps": steps]
  }

  func requestAccess(_ kinds: [String]) async throws -> [String: String] {
    let store = try availableStore()
    var write: Set<HKSampleType> = []
    var read: Set<HKObjectType> = []
    for kind in kinds {
      switch kind {
      case "meals":
        write.formUnion(Nutrients.types)
      case "weight":
        write.insert(Self.weight)
        read.insert(Self.weight)
      case "steps":
        read.insert(Self.steps)
      default:
        throw HealthFailure.failed
      }
    }
    if !write.isEmpty || !read.isEmpty {
      try await store.requestAuthorization(toShare: write, read: read)
    }
    return try await getAccess()
  }

  private func readAccess(_ type: HKObjectType, store: HKHealthStore) async throws -> String {
    let status = try await store.statusForAuthorizationRequest(toShare: [], read: [type])
    return status == .shouldRequest ? "notAsked" : "unknown"
  }
}
