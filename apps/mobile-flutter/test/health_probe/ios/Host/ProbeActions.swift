import HealthKit

final class ProbeActions {
  let bridge = HealthStore()
  let store = HKHealthStore()
  let calendar = Calendar.current
  let energy = HKObjectType.quantityType(forIdentifier: .dietaryEnergyConsumed)!
  let protein = HKObjectType.quantityType(forIdentifier: .dietaryProtein)!
  let iron = HKObjectType.quantityType(forIdentifier: .dietaryIron)!
  let defaults = UserDefaults.standard

  lazy var base = calendar.startOfDay(for: Date()).addingTimeInterval(60)
  var range: Range<Date> { base..<base.addingTimeInterval(900) }

  func at(_ offset: Int = 0) -> Date {
    calendar.date(byAdding: .day, value: offset, to: base)!
  }

  func milliseconds(_ date: Date) -> Int64 {
    Int64((date.timeIntervalSince1970 * 1000).rounded())
  }

  func meal(_ version: Int, nutrients: [String: Double]) -> HealthArguments {
    HealthArguments(values: [
      "id": "probe-meal", "name": "Probe meal", "version": version, "at": milliseconds(at()),
      "nutrients": nutrients,
    ])
  }

  func weight(_ id: String) -> HealthArguments {
    HealthArguments(values: [
      "id": id, "version": 1, "at": milliseconds(at()), "kg": 68.0,
    ])
  }

  func run(_ action: String) async throws -> String {
    switch action {
    case "writer-ask":
      try await store.requestAuthorization(
        toShare: [energy, protein, iron, HealthStore.weight], read: [])
      let state = try await bridge.getAccess()
      return state["meals"] == "granted"
        && store.authorizationStatus(for: protein) == .sharingDenied ? "pass" : "fail grants"
    case "writer-save":
      try await bridge.saveMeals([meal(1, nutrients: ["caloriesKcal": 150, "ironMg": 2, "proteinG": 7])])
      try await bridge.saveWeights([weight("probe-own-weight")])
    case "writer-edit":
      try await bridge.saveMeals([meal(2, nutrients: ["caloriesKcal": 170, "proteinG": 9])])
    case "writer-own":
      let meals = try await bridge.readOwnMeals(range)
      let weights = try await bridge.readOwnWeights(range)
      guard meals.count == 1, meals.first?["id"] as? String == "probe-meal",
        meals.first?["version"] as? Int == 2,
        weights.count == 1, weights.first?["id"] as? String == "probe-own-weight"
      else { return "fail own records" }
    case "writer-delete":
      try await bridge.deleteMeals(["probe-meal", "unknown"])
    case "writer-read-ask":
      try await store.requestAuthorization(toShare: [], read: [HealthStore.weight, HealthStore.steps])
    case "writer-initial":
      return try await initialWeight()
    case "writer-late":
      let changes = try await readChanges()
      let readings = changes["readings"] as? [[String: Any]]
      guard readings?.count == 1, readings?.first?["at"] as? Int64 == milliseconds(at(-7)),
        readings?.first?["kg"] as? Double == 72
      else { return "fail late reading" }
    case "writer-deleted":
      let changes = try await readChanges()
      guard let id = defaults.string(forKey: "initial-id"),
        (changes["deleted"] as? [String])?.contains(id) == true,
        (changes["readings"] as? [[String: Any]])?.isEmpty == true
      else { return "fail deleted UUID" }
    case "writer-steps":
      let formatter = DateFormatter()
      formatter.locale = Locale(identifier: "en_US_POSIX")
      formatter.dateFormat = "yyyy-MM-dd"
      let days = try await bridge.readSteps(from: formatter.string(from: at(-2)), to: formatter.string(from: at()))
      guard days.count == 2,
        days[0]["date"] as? String == formatter.string(from: at(-2)), days[0]["steps"] as? Int == 120,
        days[1]["date"] as? String == formatter.string(from: at()), days[1]["steps"] as? Int == 240
      else { return "fail steps" }
    case "refused-ask":
      try await store.requestAuthorization(toShare: [energy], read: [HealthStore.weight])
    case "refused-read":
      let changes = try await bridge.readWeights(since: at(-10), cursor: nil)
      guard (changes["readings"] as? [[String: Any]])?.isEmpty == true,
        let cursor = changes["cursor"] as? String
      else { return "fail refused read" }
      defaults.set(cursor, forKey: "anchor")
    case "refused-after":
      let changes = try await readChanges()
      let initial = try await bridge.readWeights(since: at(-10), cursor: nil)
      let anchored = (changes["readings"] as? [[String: Any]])?.count ?? -1
      let fresh = (initial["readings"] as? [[String: Any]])?.count ?? -1
      return fresh > 0 ? "pass saved anchor count \(anchored) fresh count \(fresh)" : "fail read access still refused"
    case "refused-save":
      do {
        try await bridge.saveMeals([meal(1, nutrients: ["caloriesKcal": 160])])
      } catch {
        return HealthFailure.code(for: error) == "noAccess" ? "pass" : "fail wrong error"
      }
      return "fail save with refused access"
    default:
      return try await other(action)
    }
    return "pass"
  }

  func initialWeight() async throws -> String {
    let result = try await bridge.readWeights(since: at(-1), cursor: nil)
    let readings = result["readings"] as? [[String: Any]]
    guard readings?.count == 1, readings?.first?["kg"] as? Double == 71,
      let id = readings?.first?["id"] as? String, UUID(uuidString: id) != nil,
      (result["deleted"] as? [String])?.isEmpty == true,
      let cursor = result["cursor"] as? String
    else { return "fail initial weight" }
    defaults.set(id, forKey: "initial-id")
    defaults.set(cursor, forKey: "anchor")
    return "pass"
  }

  func readChanges() async throws -> [String: Any] {
    let cursor = defaults.string(forKey: "anchor")
    let changes = try await bridge.readWeights(since: at(-1), cursor: cursor)
    defaults.set(changes["cursor"], forKey: "anchor")
    return changes
  }
}
