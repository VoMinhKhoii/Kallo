import HealthKit
import UIKit

@main
final class ProbeApp: UIResponder, UIApplicationDelegate {
  var window: UIWindow?

  func application(
    _ app: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    let controller = UIViewController()
    controller.view.backgroundColor = .systemBackground
    let result = UILabel()
    result.translatesAutoresizingMaskIntoConstraints = false
    result.accessibilityIdentifier = "probe-result"
    result.text = "working"
    controller.view.addSubview(result)
    NSLayoutConstraint.activate([
      result.topAnchor.constraint(equalTo: controller.view.safeAreaLayoutGuide.topAnchor, constant: 12),
      result.leadingAnchor.constraint(equalTo: controller.view.safeAreaLayoutGuide.leadingAnchor, constant: 12),
    ])
    let window = UIWindow(frame: UIScreen.main.bounds)
    window.rootViewController = controller
    window.makeKeyAndVisible()
    self.window = window

    let action = ProcessInfo.processInfo.arguments.dropFirst().first ?? ""
    Task { @MainActor in
      do {
        let probe = ProbeActions()
        let value = try await probe.run(action)
        result.text = value
      } catch {
        let ns = error as NSError
        result.text = "error \(HealthFailure.code(for: error)) \(ns.domain) \(ns.code)"
      }
    }
    return true
  }
}
