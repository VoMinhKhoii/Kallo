import Flutter
import UIKit

@MainActor
final class HealthBridge {
  private let health = HealthStore()
  private var pending: Task<Void, Never>?

  static func register(with messenger: FlutterBinaryMessenger) {
    let bridge = HealthBridge()
    let channel = FlutterMethodChannel(name: "com.khoivo.nham/health", binaryMessenger: messenger)
    channel.setMethodCallHandler { call, result in
      let previous = bridge.pending
      bridge.pending = Task {
        await previous?.value
        do {
          result(try await bridge.handle(call))
        } catch {
          result(FlutterError(code: HealthFailure.code(for: error), message: nil, details: nil))
        }
      }
    }
  }

  private func handle(_ call: FlutterMethodCall) async throws -> Any? {
    if call.method == "getAvailability" {
      return HealthStore.isAvailable ? "available" : "unavailable"
    }
    if call.method == "openHealthSettings" {
      guard let url = URL(string: UIApplication.openSettingsURLString),
        await UIApplication.shared.open(url)
      else { throw HealthFailure.failed }
      return nil
    }

    let args = HealthArguments(values: call.arguments as? [String: Any] ?? [:])
    switch call.method {
    case "getAccess":
      return try await health.getAccess()
    case "requestAccess":
      return try await health.requestAccess(args.get("kinds"))
    case "readOwnMeals":
      return try await health.readOwnMeals(args.range())
    case "saveMeals":
      try await health.saveMeals(args.entries("meals"))
    case "deleteMeals":
      try await health.deleteMeals(args.get("ids"))
    case "readOwnWeights":
      return try await health.readOwnWeights(args.range())
    case "saveWeights":
      try await health.saveWeights(args.entries("weights"))
    case "deleteWeights":
      try await health.deleteWeights(args.get("ids"))
    case "readWeights":
      let cursor: String? = try args.optional("cursor")
      return try await health.readWeights(since: args.date("since"), cursor: cursor)
    case "readSteps":
      return try await health.readSteps(from: args.get("from"), to: args.get("to"))
    default:
      return FlutterMethodNotImplemented
    }
    return nil
  }
}

