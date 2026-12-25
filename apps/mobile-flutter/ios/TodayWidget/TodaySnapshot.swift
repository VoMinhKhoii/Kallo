import Foundation

/// What the app hands the widget: one JSON string in the shared App Group.
///
/// Written by `lib/features/today_widget/` (Dart) after anything changes
/// today's meals or targets, through the `home_widget` package. The
/// widget never calls the network and never formats a sentence of its own:
/// every word arrives here, in the language the user chose in Kallo.
struct TodaySnapshot: Codable, Equatable {
  struct Macros: Codable, Equatable {
    let kcal: Int
    let protein: Int
    let carbs: Int
    let fat: Int

    static let zero = Macros(kcal: 0, protein: 0, carbs: 0, fat: 0)
  }

  struct Meal: Codable, Equatable {
    let time: String
    let text: String
    /// "380 kcal" — formatted by the app.
    let kcal: String
  }

  /// The app's own wording (`assets/l10n/<locale>.json`), resolved by the app.
  struct Copy: Codable, Equatable {
    let kcalEaten: String
    let eatenShort: String
    let kcalRemaining: String
    let remainingShort: String
    let loggedOfTarget: String
    /// "{left}/{target} left"
    let leftOfTarget: String
    /// "{over} over {target}"
    let overTargetBy: String
    /// "{logged}/{target}" — the short dial's bare fraction.
    let fraction: String
    let protein: String
    let carbs: String
    let fat: String
    let signedOut: String
    let open: String
    let refresh: String
    let lastUpdated: String
    let empty: String
    let goal: String
  }

  static let version = 3

  let v: Int
  /// The local day the totals belong to, `yyyy-MM-dd`.
  let date: String
  /// "en" or "vi" — the language chosen in Kallo, not the phone's.
  let locale: String
  let monthFirst: Bool?
  let signedIn: Bool
  let showRemaining: Bool
  let waiting: Bool
  let empty: Bool
  let target: Macros
  let eaten: Macros
  /// Totals that left out a meal's unknown value: "kcal", "protein", "carbs",
  /// "fat". Each reads as a floor ("≥").
  let floors: [String]
  let unknown: [String]
  let staleAt: String
  /// Today's meals, oldest first.
  let meals: [Meal]
  let copy: Copy

  /// The day as it should be SHOWN on `day`: a snapshot written on an earlier
  /// date is a new, empty day with the same targets — never yesterday's meals.
  func shown(on day: String) -> TodaySnapshot {
    guard day != date else { return self }
    return TodaySnapshot(
      v: v, date: day, locale: locale, monthFirst: monthFirst, signedIn: signedIn, showRemaining: showRemaining,
      waiting: waiting, empty: false, target: target, eaten: .zero, floors: [], unknown: [],
      staleAt: "", meals: [], copy: copy)
  }

  var format: WidgetFormat { WidgetFormat(locale, monthFirst: monthFirst ?? true) }

  var hasTotals: Bool { signedIn && !waiting }

  var countsDown: Bool {
    showRemaining && hasTotals && target.kcal > 0 && !unknown.contains("kcal")
  }

  var dialPrompt: String { waiting ? copy.open : copy.signedOut }

  var mealAreaMessage: String? {
    if waiting { return copy.refresh }
    if !signedIn { return copy.signedOut }
    return empty ? copy.empty : nil
  }

  var lastUpdated: String? {
    staleAt.isEmpty ? nil : WidgetFormat.fill(copy.lastUpdated, ["time": staleAt])
  }

  static func unavailable(language: String) -> TodaySnapshot {
    let vietnamese = language.lowercased().hasPrefix("vi")
    return TodaySnapshot(
      v: version, date: "", locale: vietnamese ? "vi" : "en", monthFirst: nil,
      signedIn: false,
      showRemaining: false, waiting: true, empty: false, target: .zero, eaten: .zero, floors: [],
      unknown: [], staleAt: "", meals: [],
      copy: vietnamese ? .vietnamese : .english)
  }
}

extension TodaySnapshot.Copy {
  static let english = TodaySnapshot.Copy(
    kcalEaten: "Kcal eaten", eatenShort: "Eaten", kcalRemaining: "Kcal left",
    remainingShort: "Left", loggedOfTarget: "Ate {logged}/{target}",
    leftOfTarget: "{left}/{target} left", overTargetBy: "{over} over {target}", fraction: "{logged}/{target}", protein: "Protein",
    carbs: "Carbs", fat: "Fat", signedOut: "Sign in to track", open: "Open Kallo",
    refresh: "Open Kallo to refresh your day.", lastUpdated: "Last updated {time}",
    empty: "No meals logged yet.", goal: "Goal {target}")

  static let vietnamese = TodaySnapshot.Copy(
    kcalEaten: "Kcal đã ghi", eatenShort: "Đã ghi", kcalRemaining: "Kcal còn lại",
    remainingShort: "Còn lại", loggedOfTarget: "Đã ghi {logged}/{target}",
    leftOfTarget: "Còn {left}/{target}", overTargetBy: "Vượt {over}/{target}", fraction: "{logged}/{target}", protein: "Đạm",
    carbs: "Carb", fat: "Chất béo", signedOut: "Đăng nhập để theo dõi", open: "Mở Kallo",
    refresh: "Mở Kallo để cập nhật hôm nay.", lastUpdated: "Cập nhật lúc {time}",
    empty: "Chưa ghi bữa ăn nào.", goal: "Mục tiêu {target}")
}

enum TodaySnapshotStore {
  /// Shared with the app (`kTodayWidgetAppGroup` in Dart, which `home_widget`
  /// writes through): `Runner.entitlements` and `TodayWidget.entitlements`
  /// both carry it, and both App IDs need it in the developer portal.
  static let appGroup =
    Bundle.main.object(forInfoDictionaryKey: "KalloAppGroup") as? String
  static let key = "today.snapshot"

  static func read(_ defaults: UserDefaults? = UserDefaults(suiteName: appGroup))
    -> TodaySnapshot?
  {
    defaults?.string(forKey: key).flatMap(decode)
  }

  static func decode(_ json: String) -> TodaySnapshot? {
    guard let snapshot = try? JSONDecoder().decode(TodaySnapshot.self, from: Data(json.utf8)),
      snapshot.v == TodaySnapshot.version
    else { return nil }
    return snapshot
  }

  /// `yyyy-MM-dd` for `date` in the phone's current time zone — the same key
  /// the app's `todayDateString()` builds.
  static func dayKey(_ date: Date, calendar: Calendar = .gregorian) -> String {
    let c = calendar.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
  }
}

extension Calendar {
  /// Gregorian in the phone's time zone: Dart's `DateTime` is always
  /// Gregorian, so a phone set to the Buddhist calendar must not shift the year
  /// the two sides key the day on.
  static var gregorian: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = .current
    return calendar
  }
}
