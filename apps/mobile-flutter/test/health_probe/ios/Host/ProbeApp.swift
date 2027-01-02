import HealthKit
import SwiftUI

@main
struct ProbeApp: App {
  @State private var result = "working"

  var body: some Scene {
    WindowGroup {
      Text(result)
        .accessibilityIdentifier("probe-result")
        .padding()
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .task { result = await outcome() }
    }
  }

  private func outcome() async -> String {
    let action = ProcessInfo.processInfo.arguments.dropFirst().first ?? ""
    do {
      return try await ProbeActions().run(action)
    } catch {
      let ns = error as NSError
      return "error \(HealthFailure.code(for: error)) \(ns.domain) \(ns.code)"
    }
  }
}
