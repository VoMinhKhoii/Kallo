import XCTest

final class NotifyTests: XCTestCase {
  let app = XCUIApplication(bundleIdentifier: "com.khoivo.nham")
  let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let settings = XCUIApplication(bundleIdentifier: "com.apple.Preferences")
  var vi = false

  func word(_ en: String, _ viet: String) -> String { vi ? viet : en }
  var title: String { word("Turn on notifications?", "Bật thông báo nhé?") }
  var turnOn: String { word("Turn on", "Bật") }
  var notNow: String { word("Not now", "Để sau") }
  var reminders: String { word("Meal reminders", "Nhắc ghi bữa ăn") }
  var logAgain: String { word("Log again", "Ghi lại") }
  var addYesterday: String { word("Add to yesterday", "Nhập hôm qua") }
  var thatWasAll: String { word("That was all", "Đã nhập đủ") }
  var logMeal: String { word("Log a meal", "Ghi món") }
  var logMore: String { word("Log more", "Ghi thêm") }

  @discardableResult
  func host(_ path: String, _ body: [String: Any]? = nil, get: Bool = false) -> String {
    var request = URLRequest(url: URL(string: "http://127.0.0.1:8765" + path)!, timeoutInterval: 150)
    request.httpMethod = get ? "GET" : "POST"
    if let body = body { request.httpBody = try? JSONSerialization.data(withJSONObject: body) }
    let done = expectation(description: path)
    var text = ""
    URLSession.shared.dataTask(with: request) { data, _, _ in
      text = data.flatMap { String(data: $0, encoding: .utf8) } ?? ""
      done.fulfill()
    }.resume()
    wait(for: [done], timeout: 160)
    return text
  }

  var log: String { host("/log", get: true) }

  func waitForLog(_ text: String, times: Int = 1, _ seconds: TimeInterval = 25) -> Bool {
    let end = Date().addingTimeInterval(seconds)
    repeat {
      if log.components(separatedBy: text).count - 1 >= times { return true }
      Thread.sleep(forTimeInterval: 0.5)
    } while Date() < end
    return false
  }

  func shot(_ name: String) { host("/shot/\(name)") }

  func find(_ label: String, in root: XCUIApplication? = nil) -> XCUIElement {
    let root = root ?? app
    return root.descendants(matching: .any)
      .matching(NSPredicate(format: "label == %@", label)).firstMatch
  }

  func containing(_ label: String, in root: XCUIApplication? = nil) -> XCUIElement {
    let root = root ?? app
    return root.descendants(matching: .any)
      .matching(NSPredicate(format: "label CONTAINS %@", label)).firstMatch
  }

  var prompt: XCUIElement { springboard.alerts.firstMatch }

  func answer(allow: Bool) {
    XCTAssertTrue(prompt.waitForExistence(timeout: 15), "the system prompt never came")
    let labels = allow ? ["Allow"] : ["Don’t Allow", "Don't Allow"]
    for label in labels where prompt.buttons[label].exists {
      prompt.buttons[label].tap()
      return
    }
    XCTFail("no button \(labels) in \(prompt.debugDescription)")
  }

  func open(_ route: String = "/dashboard", signedIn: Bool = true) {
    host("/config", ["route": route, "signedIn": signedIn])
    app.terminate()
    app.launch()
    XCTAssertTrue(waitForLog("launch \(route)", 60), "the app never started")
  }

  func expectOffer(_ seconds: TimeInterval = 40) {
    XCTAssertTrue(containing(title).waitForExistence(timeout: seconds), "no offer. \(log)")
  }

  func expectNoOffer(_ seconds: TimeInterval = 12) {
    XCTAssertFalse(containing(title).waitForExistence(timeout: seconds), "an offer nobody wanted")
    XCTAssertFalse(prompt.exists, "a system prompt nobody wanted")
  }

  func tapSoon(_ element: XCUIElement, _ name: String, _ seconds: TimeInterval = 15) {
    XCTAssertTrue(element.waitForExistence(timeout: seconds), "missing \(name)")
    element.tap()
  }

  var reminderSwitch: XCUIElement {
    app.switches.matching(NSPredicate(format: "label CONTAINS %@", reminders)).firstMatch
  }

  func showSwitch() {
    XCTAssertTrue(
      containing(word("Settings", "Cài đặt")).waitForExistence(timeout: 40), "settings never opened")
    for _ in 0..<6 {
      if reminderSwitch.exists && reminderSwitch.isHittable { break }
      app.swipeUp(velocity: .slow)
    }
    XCTAssertTrue(reminderSwitch.waitForExistence(timeout: 10), app.debugDescription)
  }

  func flip() {
    let wide = reminderSwitch.frame.width > 120
    host("/note", ["line": "switch frame \(reminderSwitch.frame)"])
    reminderSwitch.coordinate(withNormalizedOffset: CGVector(dx: wide ? 0.92 : 0.5, dy: 0.5)).tap()
  }

  func expectRegistered() {
    if waitForLog("api POST /api/v1/notifications/push-tokens", times: 1, 20) { return }
    XCTAssertTrue(host("/asked-apple").contains("ASKED"), "never asked Apple for a token. \(log)")
  }

  func expectSwitch(_ on: Bool, _ seconds: TimeInterval = 15) {
    let wanted = NSPredicate(format: "value == %@", on ? "1" : "0")
    let seen = expectation(for: wanted, evaluatedWith: reminderSwitch)
    let result = XCTWaiter().wait(for: [seen], timeout: seconds)
    XCTAssertEqual(
      result, .completed, "switch reads \(String(describing: reminderSwitch.value)), wanted \(on)")
  }

  func pick(_ label: String) {
    let row = settings.descendants(matching: .any)
      .matching(NSPredicate(format: "label == %@ OR label BEGINSWITH %@", label, label + ",")).firstMatch
    for _ in 0..<8 {
      if row.exists && row.isHittable { break }
      settings.swipeUp(velocity: .slow)
    }
    XCTAssertTrue(row.exists, "no \(label) in \(settings.debugDescription)")
    row.tap()
    Thread.sleep(forTimeInterval: 2)
  }

  func allowInSettings() {
    XCTAssertTrue(settings.wait(for: .runningForeground, timeout: 20), "Settings never opened")
    Thread.sleep(forTimeInterval: 3)
    shot("\(tag)-landed-on")
    settings.terminate()
    settings.launch()
    Thread.sleep(forTimeInterval: 3)
    pick("Apps")
    pick("Kallo")
    shot("\(tag)-kallo-page")
    pick("Notifications")
    let toggle = settings.switches["Allow Notifications"].firstMatch
    XCTAssertTrue(toggle.waitForExistence(timeout: 10), settings.debugDescription)
    XCTAssertEqual(toggle.value as? String, "0")
    toggle.coordinate(withNormalizedOffset: CGVector(dx: 0.92, dy: 0.5)).tap()
    Thread.sleep(forTimeInterval: 2)
    XCTAssertEqual(toggle.value as? String, "1")
    shot("\(tag)-settings-allowed")
  }

  var tag: String {
    name.replacingOccurrences(of: "-[NotifyTests test", with: "")
      .replacingOccurrences(of: "]", with: "")
  }

  override func setUp() {
    continueAfterFailure = false
    vi = host("/config", get: true).contains("\"vi\"")
    host("/reset")
    host("/note", ["line": "=== \(tag)"])
  }

  override func tearDown() {
    if (testRun?.failureCount ?? 0) > 0 {
      shot("FAIL-\(tag)")
      let tree = XCTAttachment(string: app.debugDescription + "\n" + log)
      tree.lifetime = .keepAlways
      add(tree)
    }
    app.terminate()
  }

  func test01TurnOnAllow() {
    open()
    expectOffer()
    shot("\(tag)-offer")
    XCTAssertFalse(prompt.exists)
    find(turnOn).tap()
    XCTAssertTrue(prompt.waitForExistence(timeout: 15))
    shot("\(tag)-prompt")
    answer(allow: true)
    expectRegistered()
    open()
    expectNoOffer()
    open("/settings")
    showSwitch()
    expectSwitch(true)
    shot("\(tag)-switch-on")
  }

  func test02NotNowThenSavedMealAsks() {
    open()
    expectOffer()
    find(notNow).tap()
    XCTAssertFalse(prompt.waitForExistence(timeout: 6), "Not now must not prompt")
    open()
    expectNoOffer()
    open("/logging")
    tapSoon(find(logAgain), "log again", 40)
    XCTAssertTrue(waitForLog("/duplicate"), "the meal was not saved")
    XCTAssertTrue(prompt.waitForExistence(timeout: 15), "saving a meal did not ask")
    shot("\(tag)-prompt-after-save")
    answer(allow: true)
    expectRegistered()
  }

  func test03DenyThenSwitchOpensSettings() {
    open()
    expectOffer()
    find(turnOn).tap()
    answer(allow: false)
    open("/settings")
    showSwitch()
    expectSwitch(false)
    shot("\(tag)-switch-off")
    flip()
    allowInSettings()
    app.activate()
    XCTAssertTrue(app.wait(for: .runningForeground, timeout: 15))
    showSwitch()
    expectSwitch(true)
    expectRegistered()
    shot("\(tag)-switch-on-after")
  }

  func skipped00WhereTheLinksLand() {
    continueAfterFailure = true
    open()
    expectOffer()
    find(turnOn).tap()
    answer(allow: false)
    for (name, link) in [("general", "app-settings:"), ("notifications", "app-settings:notifications")] {
      for start in ["cold", "warm", "warm-on-kallo"] {
        if start == "cold" { settings.terminate() }
        if start != "cold" {
          settings.activate()
          Thread.sleep(forTimeInterval: 3)
        }
        host("/config", ["link": link])
        app.terminate()
        app.launch()
        XCTAssertTrue(waitForLog("link \(link) opened", 60))
        Thread.sleep(forTimeInterval: 8)
        shot("00-\(name)-\(start)")
        let front = settings.state == .runningForeground
        let bars = settings.navigationBars.allElementsBoundByIndex.map { $0.identifier }.joined(separator: ",")
        let row = settings.descendants(matching: .any)
          .matching(NSPredicate(format: "label BEGINSWITH 'Notifications'")).firstMatch.exists
        host("/note", ["line": "LANDED \(name) \(start) front=\(front) bars=\(bars) notificationsRow=\(row) toggle=\(settings.switches["Allow Notifications"].exists)"])
      }
    }
    host("/config", ["link": NSNull()])
    host("/crashes")
  }

  func test04OfferWaitsBehindLog() {
    open("/logging")
    XCTAssertTrue(find(logAgain).waitForExistence(timeout: 40), "Log never opened")
    expectNoOffer(8)
    app.coordinate(withNormalizedOffset: CGVector(dx: 0.01, dy: 0.5))
      .press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)))
    expectOffer(20)
    shot("\(tag)-offer-after-log")
  }

  func test05SwitchAsksWhenNeverAsked() {
    open()
    expectOffer()
    find(notNow).tap()
    open("/settings")
    showSwitch()
    expectSwitch(false)
    flip()
    answer(allow: true)
    expectSwitch(true)
    expectRegistered()
    flip()
    XCTAssertTrue(waitForLog("\"mealReminders\":false"))
    expectSwitch(false)
  }

  func test06UpdateFromAllowed() {
    open()
    expectOffer()
    find(turnOn).tap()
    answer(allow: true)
    app.terminate()
    XCTAssertTrue(host("/forget-offer").contains("True"))
    open()
    expectNoOffer()
  }

  func test07UpdateFromDenied() {
    open()
    expectOffer()
    find(turnOn).tap()
    answer(allow: false)
    app.terminate()
    XCTAssertTrue(host("/forget-offer").contains("True"))
    open()
    expectNoOffer()
  }

  func test08SignedOut() {
    open("/dashboard", signedIn: false)
    expectNoOffer(15)
    shot("\(tag)-signed-out")
    XCTAssertTrue(host("/asked-apple").contains("NOTHING"), "asked Apple for a token while signed out")
  }

  func test09LeaveAndReturnWhileOfferIsOpen() {
    open()
    expectOffer()
    XCUIDevice.shared.press(.home)
    Thread.sleep(forTimeInterval: 2)
    app.activate()
    XCTAssertTrue(containing(title).waitForExistence(timeout: 10), "the offer vanished")
    XCTAssertEqual(
      app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", turnOn)).count, 1)
    find(notNow).tap()
    XCTAssertTrue(containing(title).waitForNonExistence(timeout: 8), "a second offer was underneath")
  }

  func banner(_ push: String, _ first: String) -> XCUIElement {
    let button = springboard.buttons[first].firstMatch
    for _ in 0..<3 {
      host("/push/\(push)")
      let note = springboard.descendants(matching: .any)
        .matching(NSPredicate(format: "identifier == 'NotificationShortLookView' OR label CONTAINS 'KALLO' OR label BEGINSWITH 'Kallo,'"))
        .firstMatch
      if note.waitForExistence(timeout: 10) {
        let from = springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.09))
        let to = springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.6))
        from.press(forDuration: 0.1, thenDragTo: to)
        if button.waitForExistence(timeout: 5) { return button }
        note.press(forDuration: 1.5)
        if button.waitForExistence(timeout: 5) { return button }
      }
      XCUIDevice.shared.press(.home)
      Thread.sleep(forTimeInterval: 6)
    }
    return button
  }

  func allowed() {
    open()
    expectOffer()
    find(turnOn).tap()
    answer(allow: true)
    Thread.sleep(forTimeInterval: 2)
  }

  func test10YesterdayButtons() {
    allowed()
    XCUIDevice.shared.press(.home)
    Thread.sleep(forTimeInterval: 2)
    let add = banner("yesterday", addYesterday)
    XCTAssertTrue(add.exists, springboard.debugDescription)
    XCTAssertTrue(springboard.buttons[thatWasAll].exists, springboard.debugDescription)
    shot("\(tag)-buttons")
    springboard.buttons[thatWasAll].tap()
    XCTAssertTrue(waitForLog("native POST /api/v1/reminders/close-day"), "the day was not closed. \(log)")
    XCTAssertNotEqual(app.state, .runningForeground, "closing must not open the app")
    let again = banner("yesterday", addYesterday)
    XCTAssertTrue(again.exists)
    again.tap()
    XCTAssertTrue(app.wait(for: .runningForeground, timeout: 20))
    Thread.sleep(forTimeInterval: 4)
    shot("\(tag)-add-opened-yesterday")
  }

  func test11ButtonsAfterTheAppWasKilled() {
    allowed()
    app.terminate()
    let add = banner("yesterday", addYesterday)
    XCTAssertTrue(add.exists, springboard.debugDescription)
    springboard.buttons[thatWasAll].tap()
    XCTAssertTrue(waitForLog("native POST /api/v1/reminders/close-day"), "the day was not closed. \(log)")
    app.terminate()
    let again = banner("yesterday", addYesterday)
    XCTAssertTrue(again.exists)
    again.tap()
    XCTAssertTrue(app.wait(for: .runningForeground, timeout: 30))
    Thread.sleep(forTimeInterval: 10)
    shot("\(tag)-cold-opened-yesterday")
  }

  func test20CloseAfterKill() {
    allowed()
    app.terminate()
    let add = banner("yesterday", addYesterday)
    XCTAssertTrue(add.exists, springboard.debugDescription)
    host("/tapping")
    springboard.buttons[thatWasAll].tap()
    host("/note", ["line": "TAPPED"])
    let closed = waitForLog("native POST /api/v1/reminders/close-day", 45)
    host("/tap-log/\(closed ? "closed" : "LOST")")
    XCTAssertTrue(closed, "the day was not closed. \(log)")
  }

  func test12OtherButtons() {
    allowed()
    XCUIDevice.shared.press(.home)
    Thread.sleep(forTimeInterval: 2)
    XCTAssertTrue(banner("log", logMeal).exists, springboard.debugDescription)
    shot("\(tag)-log")
    XCUIDevice.shared.press(.home)
    Thread.sleep(forTimeInterval: 6)
    XCTAssertTrue(banner("evening", logMore).exists, springboard.debugDescription)
    XCTAssertTrue(springboard.buttons[thatWasAll].exists)
    shot("\(tag)-evening")
  }
}
