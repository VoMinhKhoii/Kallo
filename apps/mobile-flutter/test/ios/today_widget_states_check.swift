import Foundation

@main
enum TodayWidgetStatesCheck {
  static var failed = false

  static func check<T: Equatable>(_ name: String, _ got: T, _ want: T) {
    if got == want {
      print("ok \(name)")
    } else {
      print("FAIL \(name): \(got) != \(want)")
      failed = true
    }
  }

  static func calories(
    _ day: TodaySnapshot, long: Bool = true, promptBelow: Bool = true
  ) -> [String] {
    let wording = CalorieWording.of(day, long: long, promptBelow: promptBelow)
    return [wording.figure, wording.unit, wording.detail]
  }

  static func protein(_ day: TodaySnapshot) -> [String] {
    let wording = MacroWording.of(
      day, key: "protein", eaten: day.eaten.protein, target: day.target.protein)
    return [wording.figure, wording.detail]
  }

  static func main() throws {
    let folder = URL(fileURLWithPath: CommandLine.arguments[1])
    func stored(_ name: String) throws -> TodaySnapshot? {
      TodaySnapshotStore.decode(
        try String(contentsOf: folder.appendingPathComponent("\(name).json"), encoding: .utf8))
    }

    for name in [
      "version1", "version2", "mainVersion2", "recoveryVersion2", "missingShowRemaining",
      "missingWaiting", "missingUnknown", "garbage",
    ] {
      check("\(name) is unavailable", try stored(name) == nil, true)
    }

    let fallback = TodaySnapshot.unavailable(language: "en-US")
    check("fallback dial", calories(fallback), ["—", "Kcal eaten", "Open Kallo"])
    check("fallback macro", protein(fallback), ["—g", "/—g"])
    check(
      "fallback large dial", calories(fallback, promptBelow: false), ["—", "Kcal eaten", ""])
    check("fallback large message", fallback.mealAreaMessage, "Open Kallo to refresh your day.")
    check("fallback language", TodaySnapshot.unavailable(language: "fr-FR").locale, "en")
    let vietnamese = TodaySnapshot.unavailable(language: "vi-VN")
    check("vietnamese fallback", calories(vietnamese), ["—", "Kcal đã ghi", "Mở Kallo"])

    let waiting = try stored("waiting")!
    check("waiting dial", calories(waiting), ["—", "Kcal eaten", "Open Kallo"])
    check("waiting message", waiting.mealAreaMessage, "Open Kallo to refresh your day.")
    check(
      "waiting survives midnight", waiting.shown(on: "2026-12-20").mealAreaMessage,
      "Open Kallo to refresh your day.")

    let signedOut = try stored("signedOut")!
    check("signed-out dial", calories(signedOut), ["—", "Kcal eaten", "Sign in to track"])
    check(
      "signed-out large dial", calories(signedOut, promptBelow: false),
      ["—", "Kcal eaten", "—/— left"])
    check("signed-out message", signedOut.mealAreaMessage, "Sign in to track")
    check(
      "signed out survives midnight", signedOut.shown(on: "2026-12-20").mealAreaMessage,
      "Sign in to track")

    let empty = try stored("empty")!
    check("empty keeps zero", calories(empty), ["0", "Kcal eaten", "1,932/1,932 left"])
    check("empty macro keeps zero", protein(empty), ["0g", "/145g"])
    check("empty message", empty.mealAreaMessage, "No meals logged yet.")
    check("a new day is unconfirmed", empty.shown(on: "2026-12-20").mealAreaMessage, nil)

    let unknown = try stored("unknown")!
    check("unknown calories", calories(unknown), ["—", "Kcal eaten", "Goal 1,932"])
    check("unknown short dial", calories(unknown, long: false), ["—", "Eaten", "Goal 1,932"])
    check("unknown macro keeps its goal", protein(unknown), ["—", "/145g"])
    check("unknown day lists its meals", unknown.mealAreaMessage, nil)
    check(
      "midnight clears unknown", calories(unknown.shown(on: "2026-12-20")),
      ["0", "Kcal eaten", "1,932/1,932 left"])

    let partial = try stored("partial")!
    check("partial calories", calories(partial), ["≥400", "Kcal eaten", "≤1,532/1,932 left"])
    check("partial macro", protein(partial), ["≥20g", "/145g"])

    let stale = try stored("stale")!
    check("stale keeps totals", calories(stale), ["450", "Kcal eaten", "1,482/1,932 left"])
    check("stale stamp", stale.lastUpdated, "Last updated 12:40")
    check("midnight clears the stamp", stale.shown(on: "2026-12-20").lastUpdated, nil)
    check("midnight clears the meals", stale.shown(on: "2026-12-20").meals.isEmpty, true)
    check("fresh has no stamp", partial.lastUpdated, nil)

    let cutting = try stored("cutting")!
    check("cutting calories", calories(cutting), ["1,482", "Kcal left", "Ate 450/1,932"])
    check("cutting short dial", calories(cutting, long: false), ["1,482", "Left", "Ate 450/1,932"])
    let cramped = CalorieWording.of(cutting, long: false, promptBelow: true) { _ in false }
    check("cutting cramped dial", cramped.detail, "450/1,932")
    check("cutting counts down", cutting.countsDown, true)
    check("cutting keeps its stamp", cutting.lastUpdated, "Last updated 12:40")
    let nextDay = cutting.shown(on: "2026-12-20")
    check("cutting at midnight", calories(nextDay), ["1,932", "Kcal left", "Ate 0/1,932"])
    check("cutting counts down after midnight", nextDay.countsDown, true)

    let over = try stored("cuttingOver")!
    check("cutting past target", calories(over), ["0", "Kcal left", "Ate 2,000/1,932"])
    check(
      "cutting past target is over",
      CalorieWording.of(over, long: true, promptBelow: true).isOver, true)
    check(
      "cutting partial", calories(try stored("cuttingPartial")!),
      ["≤1,532", "Kcal left", "Ate ≥400/1,932"])

    let cuttingUnknown = try stored("cuttingUnknown")!
    check("cutting unknown", calories(cuttingUnknown), ["—", "Kcal left", "Goal 1,932"])
    check("cutting unknown leaves the arc empty", cuttingUnknown.countsDown, false)
    check("eaten first never counts down", partial.countsDown, false)
    check("fallback never counts down", fallback.countsDown, false)

    exit(failed ? 1 : 0)
  }
}
