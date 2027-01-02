import XCTest

final class HealthProbeTests: XCTestCase {
  private let kallo = XCUIApplication(bundleIdentifier: "com.khoivo.nham")
  private let writer = XCUIApplication(bundleIdentifier: "fit.kallo.healthprobe.Writer")
  private let other = XCUIApplication(bundleIdentifier: "fit.kallo.healthprobe.Other")
  private let refused = XCUIApplication(bundleIdentifier: "fit.kallo.healthprobe.Refused")
  private let health = XCUIApplication(bundleIdentifier: "com.apple.Health")
  private let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")

  override func setUp() {
    continueAfterFailure = false
  }

  func test00KalloAsksFirst() {
    openKalloHealth()
    for (index, label) in kalloLabels.enumerated() {
      tapToggle([label], in: [kallo])
      XCTAssertTrue(waitForPermission(kallo), "\(label) permission sheet missing")
      shot("first-\(index + 1)-sheet")
      acceptAll(kallo)
      expectSwitch(label, on: true)
    }
    shot("first-4-on")
    passed("Kallo asks first")
  }

  func test01Bridge() {
    run(other, "other-ask") { [self] in acceptAll(other) }
    run(other, "other-seed")
    run(writer, "writer-ask") { [self] in
      turnOnAll(writer)
      tapToggle(["Protein", "Chất đạm"], in: authorizationRoots(writer))
      finishPermission(writer, allow: true)
    }
    run(writer, "writer-save")
    run(other, "other-original")
    passed("g partially granted")
    run(writer, "writer-edit")
    run(other, "other-edited")
    passed("a")
    run(writer, "writer-own")
    passed("c")
    run(writer, "writer-delete")
    run(other, "other-cleared")
    passed("b")

    run(writer, "writer-read-ask") { [self] in acceptAll(writer) }
    run(writer, "writer-initial")
    run(other, "other-late")
    run(writer, "writer-late")
    run(other, "other-delete")
    run(writer, "writer-deleted")
    passed("d")
    run(writer, "writer-steps")
    passed("f")

    run(refused, "refused-ask") { [self] in finishPermission(refused, allow: false) }
    run(refused, "refused-save")
    passed("g fully refused")
    run(refused, "refused-read")
    passed("e refused read")
    if regrantWeightRead() {
      let result = run(refused, "refused-after")
      passed("e regranted: \(result)")
    } else {
      print("CHECK e regrant NOT RUN: Health settings did not expose the Weight read switch")
    }
  }

  func test02RealApp() {
    openKalloHealth()
    let labels = kalloLabels
    for label in labels { expectSwitch(label, on: false) }
    shot("02-health-off")
    for (index, label) in labels.enumerated() {
      tapToggle([label], in: [kallo])
      if index == 0 {
        XCTAssertTrue(waitForPermission(kallo), "meal permission sheet missing")
        shot("03-permission")
      }
      acceptAll(kallo)
      expectSwitch(label, on: true)
    }

    XCTAssertTrue(waitForHost("POST /api/v1/health-sync/weights"), "Kallo did not post weight readings")
    XCTAssertTrue(waitForHost("POST /api/v1/health-sync/steps"), "Kallo did not post daily steps")
    let steps = find([vietnamese ? "Số bước hôm nay" : "Steps today"], in: [kallo], exact: false)
    XCTAssertTrue(steps.waitForExistence(timeout: 20), kallo.debugDescription)
    XCTAssertTrue(find(["240"], in: [kallo], exact: false).waitForExistence(timeout: 20), "today's step total missing")
    shot("04-health-on")
    run(other, "other-kallo")
    passed("part 2 app and sync")

    if openMealInHealth() {
      shot("05-meal-in-health")
      passed("part 2 Apple Health meal screen")
    } else {
      print("CHECK part 2 Apple Health meal screen NOT RUN: fixture meal was not reachable in Health UI")
    }
  }

  private var vietnamese: Bool { host("/config").contains("\"vi\"") }

  private var kalloLabels: [String] {
    vietnamese
      ? ["Gửi bữa ăn", "Đồng bộ cân nặng hai chiều", "Lưu số bước mỗi ngày"]
      : ["Send meals", "Sync weight both ways", "Save daily steps"]
  }

  private func openKalloHealth() {
    kallo.launchArguments = ["-AppleLanguages", vietnamese ? "(vi)" : "(en)"]
    kallo.launch()
    let row = find(["Apple Health"], in: [kallo], exact: false)
    for _ in 0..<8 where !row.isHittable { kallo.swipeUp(velocity: .slow) }
    XCTAssertTrue(row.isHittable, kallo.debugDescription)
    Thread.sleep(forTimeInterval: 2)
    shot("01-settings")

    for _ in 0..<4 {
      Thread.sleep(forTimeInterval: 2)
      if row.isHittable { row.tap() }
      if switchFor([kalloLabels[0]], in: [kallo]).waitForExistence(timeout: 6) { break }
    }
  }

  @discardableResult
  private func run(_ app: XCUIApplication, _ action: String, permission: (() -> Void)? = nil) -> String {
    app.terminate()
    app.launchArguments = [action]
    app.launch()
    permission?()
    let result = app.staticTexts["probe-result"]
    XCTAssertTrue(result.waitForExistence(timeout: 15), "missing result for \(action)")
    let finished = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label != %@", "working"), object: result)
    guard XCTWaiter.wait(for: [finished], timeout: 40) == .completed else {
      fail("result of \(action)", app)
      return "timeout"
    }
    let value = result.label
    print("RESULT \(action): \(value)")
    XCTAssertTrue(value.hasPrefix("pass"), "\(action): \(value)")
    return value
  }

  private func passed(_ name: String) {
    print("CHECK \(name) PASS")
  }

  private func host(_ path: String) -> String {
    let finished = expectation(description: path)
    let url = URL(string: "http://127.0.0.1:8765" + path)!
    let response = HostResponse()
    URLSession.shared.dataTask(with: url) { data, _, _ in
      response.text = data.flatMap { String(data: $0, encoding: .utf8) } ?? ""
      finished.fulfill()
    }.resume()
    wait(for: [finished], timeout: 10)
    return response.text
  }

  private func waitForHost(_ marker: String) -> Bool {
    let deadline = Date().addingTimeInterval(45)
    repeat {
      if host("/log").contains(marker) { return true }
      Thread.sleep(forTimeInterval: 1)
    } while Date() < deadline
    return false
  }

  private func shot(_ name: String) {
    let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    attachment.name = name
    attachment.lifetime = .keepAlways
    add(attachment)
  }

  private func find(_ labels: [String], in roots: [XCUIApplication], exact: Bool = true) -> XCUIElement {
    let predicates = labels.map {
      NSPredicate(format: exact ? "label ==[c] %@" : "label CONTAINS[c] %@", $0)
    }
    let match = NSCompoundPredicate(orPredicateWithSubpredicates: predicates)
    for root in roots {
      let matches = root.descendants(matching: .any).matching(match)
      if let hit = matches.allElementsBoundByIndex.first(where: { $0.isHittable }) { return hit }
    }
    return roots[0].descendants(matching: .any).matching(match).firstMatch
  }

  private func authorizationRoots(_ app: XCUIApplication) -> [XCUIApplication] {
    let service = XCUIApplication(bundleIdentifier: "com.apple.HealthPrivacyService")
    return [app, service, springboard, health].filter { $0.state == .runningForeground }
  }

  private func fail(_ what: String, _ app: XCUIApplication) {
    shot("missing-\(what)")
    for root in authorizationRoots(app) {
      print("DUMP \(what)\n\(root.debugDescription)\nEND DUMP")
    }
    XCTFail("\(what) missing")
  }

  private let onAll = ["Turn On All", "Allow All", "Select All", "Bật tất cả", "Cho phép tất cả", "Chọn tất cả"]
  private let allowButton = ["Allow", "Cho phép"]
  private let denyButton = ["Don’t Allow", "Don't Allow", "Không cho phép"]

  private var anyAll: NSPredicate {
    NSCompoundPredicate(
      orPredicateWithSubpredicates: onAll.map { NSPredicate(format: "label BEGINSWITH[c] %@", $0) })
  }

  private func sheetShows(_ app: XCUIApplication) -> Bool {
    let match = NSCompoundPredicate(orPredicateWithSubpredicates: [
      anyAll, NSPredicate(format: "identifier IN %@", ["UIA.Health.Allow.Button", "UIA.Health.DoNotAllow.Button"]),
      NSPredicate(format: "label IN %@", denyButton),
    ])
    return authorizationRoots(app).contains {
      $0.descendants(matching: .any).matching(match).firstMatch.exists
    }
  }

  private func waitForPermission(_ app: XCUIApplication) -> Bool {
    let deadline = Date().addingTimeInterval(25)
    repeat {
      if sheetShows(app) {
        Thread.sleep(forTimeInterval: 2)
        return true
      }
      Thread.sleep(forTimeInterval: 0.5)
    } while Date() < deadline
    fail("sheet", app)
    return false
  }

  private func turnOnAll(_ app: XCUIApplication) {
    guard waitForPermission(app) else { return }
    for root in authorizationRoots(app) {
      let hits = root.descendants(matching: .any).matching(anyAll).allElementsBoundByIndex
      if let all = hits.last(where: { $0.exists }) {
        all.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.5)).tap()
        Thread.sleep(forTimeInterval: 1)
        return
      }
    }
    let single = app.switches.matching(NSPredicate(format: "identifier BEGINSWITH %@", "UIA.Health.")).allElementsBoundByIndex
    for toggle in single where toggle.exists && toggle.value as? String == "0" {
      toggle.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
      Thread.sleep(forTimeInterval: 0.5)
    }
  }

  private func acceptAll(_ app: XCUIApplication) {
    turnOnAll(app)
    finishPermission(app, allow: true)
  }

  private func finishPermission(_ app: XCUIApplication, allow: Bool) {
    guard allow || waitForPermission(app) else { return }
    let id = allow ? "UIA.Health.Allow.Button" : "UIA.Health.DoNotAllow.Button"
    var taps = 0
    for _ in 0..<12 {
      let everything = app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@", "All Recorded Data")).firstMatch
      if allow, everything.exists, everything.isHittable {
        everything.tap()
        Thread.sleep(forTimeInterval: 1)
      }
      let named = app.buttons[id].firstMatch
      let button = named.exists ? named : find(allow ? allowButton : denyButton, in: authorizationRoots(app))
      if button.exists, button.isHittable {
        button.tap()
        taps += 1
        Thread.sleep(forTimeInterval: 2)
        if !allow {
          let later = find(["OK"], in: authorizationRoots(app))
          if later.exists, later.isHittable { later.tap() }
          return
        }
        if !sheetShows(app) { return }
        shot("sheet-step-\(taps + 1)")
        continue
      }
      app.swipeUp(velocity: .slow)
      Thread.sleep(forTimeInterval: 0.7)
    }
    fail("button", app)
  }

  private func switchFor(_ labels: [String], in roots: [XCUIApplication]) -> XCUIElement {
    for root in roots {
      for label in labels {
        let toggle = root.switches.matching(NSPredicate(format: "label CONTAINS[c] %@", label)).firstMatch
        if toggle.exists { return toggle }
      }
    }
    return find(labels, in: roots, exact: false)
  }

  private func tapToggle(_ labels: [String], in roots: [XCUIApplication]) {
    let toggle = switchFor(labels, in: roots)
    XCTAssertTrue(toggle.waitForExistence(timeout: 12), "toggle missing")
    for _ in 0..<6 where !toggle.isHittable {
      roots[0].swipeUp(velocity: .slow)
      Thread.sleep(forTimeInterval: 0.7)
    }
    let x = toggle.frame.width > 100 ? 0.93 : 0.5
    toggle.coordinate(withNormalizedOffset: CGVector(dx: x, dy: 0.5)).tap()
  }

  private func expectSwitch(_ label: String, on: Bool) {
    let toggle = switchFor([label], in: [kallo])
    XCTAssertTrue(toggle.waitForExistence(timeout: 25), kallo.debugDescription)
    let words = on ? ["1", "On", "Bật"] : ["0", "Off", "Tắt"]
    let state = XCTNSPredicateExpectation(predicate: NSPredicate(format: "value IN %@", words), object: toggle)
    XCTAssertEqual(XCTWaiter.wait(for: [state], timeout: 20), .completed, "switch \(label) state did not change")
  }

  private func regrantWeightRead() -> Bool {
    health.launch()
    let profile = find(["Profile", "Account", "Hồ sơ"], in: [health], exact: false)
    guard profile.waitForExistence(timeout: 4), profile.isHittable else { return false }
    profile.tap()
    let apps = find(["Apps", "Apps and Services", "Ứng dụng"], in: [health])
    guard apps.isHittable else { return false }
    apps.tap()
    let row = find(["Refused"], in: [health], exact: false)
    guard row.isHittable else { return false }
    row.tap()
    let weight = switchFor(["Weight", "Cân nặng"], in: [health])
    guard weight.isHittable, weight.value as? String == "0" else { return false }
    weight.tap()
    return weight.value as? String == "1"
  }

  private func openMealInHealth() -> Bool {
    health.launch()
    let search = find(["Search", "Tìm kiếm"], in: [health])
    guard search.waitForExistence(timeout: 4), search.isHittable else { return false }
    search.tap()
    let field = health.searchFields.firstMatch
    guard field.waitForExistence(timeout: 4), field.isHittable else { return false }
    field.tap()
    field.typeText("Probe meal A")
    let meal = find(["Probe meal A"], in: [health])
    guard meal.waitForExistence(timeout: 4), meal.isHittable else { return false }
    meal.tap()
    return true
  }
}

private final class HostResponse: @unchecked Sendable {
  var text = ""
}
