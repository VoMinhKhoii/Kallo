import Foundation

/// The little formatting the widget must do itself, because it has to keep
/// working at midnight without the app: the date header and the dial figures
/// of a day the app has not written yet. Everything else arrives formatted.
struct WidgetFormat {
  static let noValue = "—"

  let locale: Locale
  private let isVietnamese: Bool
  private let monthFirst: Bool

  init(_ identifier: String, monthFirst: Bool? = nil) {
    locale = Locale(identifier: identifier)
    isVietnamese = identifier.hasPrefix("vi")
    self.monthFirst = monthFirst ?? true
  }

  /// Locale grouping, as the app's `formatCount` (en "1,932", vi "1.932").
  func count(_ n: Int) -> String {
    let formatter = NumberFormatter()
    formatter.locale = locale
    formatter.numberStyle = .decimal
    formatter.maximumFractionDigits = 0
    return formatter.string(from: NSNumber(value: n)) ?? String(n)
  }

  func dateHeader(_ date: Date) -> String {
    guard isVietnamese else {
      return formatted(date, monthFirst ? "EEE, MMM d" : "EEE, d MMM")
    }
    let weekday = Calendar.gregorian.component(.weekday, from: date)
    return "\(weekday == 1 ? "CN" : "Thứ \(weekday)"), \(shortDateHeader(date))"
  }

  func shortDateHeader(_ date: Date) -> String {
    formatted(date, isVietnamese ? "d/M" : monthFirst ? "MMM d" : "d MMM")
  }

  private func formatted(_ date: Date, _ pattern: String) -> String {
    let formatter = DateFormatter()
    formatter.locale = locale
    formatter.calendar = .gregorian
    formatter.timeZone = .current
    formatter.dateFormat = pattern
    return formatter.string(from: date)
  }

  /// Fill a `{name}` template from the app's l10n files.
  static func fill(_ template: String, _ values: [String: String]) -> String {
    values.reduce(template) { text, pair in
      text.replacingOccurrences(of: "{\(pair.key)}", with: pair.value)
    }
  }
}

struct CalorieWording: Equatable {
  let figure: String
  let unit: String
  let detail: String
  let isOver: Bool

  static func unit(_ day: TodaySnapshot, long: Bool) -> String {
    if day.showRemaining { return long ? day.copy.kcalRemaining : day.copy.remainingShort }
    return long ? day.copy.kcalEaten : day.copy.eatenShort
  }

  static func of(
    _ day: TodaySnapshot, long: Bool, promptBelow: Bool,
    fitsDetail: (String) -> Bool = { _ in true }
  ) -> CalorieWording {
    let copy = day.copy
    let dash = WidgetFormat.noValue
    let unit = Self.unit(day, long: long)
    let target = WidgetFormat(day.locale).count(day.target.kcal)
    if !day.hasTotals {
      return CalorieWording(
        figure: dash, unit: unit,
        detail: promptBelow ? day.dialPrompt : detailWithoutPrompt(day, long: long), isOver: false)
    }
    if day.unknown.contains("kcal") {
      return CalorieWording(
        figure: dash, unit: unit, detail: WidgetFormat.fill(copy.goal, ["target": target]),
        isOver: false)
    }
    return counted(day, long: long, unit: unit, targetText: target, fitsDetail: fitsDetail)
  }

  private static func detailWithoutPrompt(_ day: TodaySnapshot, long: Bool) -> String {
    if day.waiting { return "" }
    let dash = WidgetFormat.noValue
    return long
      ? WidgetFormat.fill(day.copy.leftOfTarget, ["left": dash, "target": dash])
      : WidgetFormat.fill(day.copy.fraction, ["logged": dash, "target": dash])
  }

  private static func counted(
    _ day: TodaySnapshot, long: Bool, unit: String, targetText: String,
    fitsDetail: (String) -> Bool
  ) -> CalorieWording {
    let copy = day.copy
    let format = WidgetFormat(day.locale)
    let atLeast = day.floors.contains("kcal")
    let eatenText = (atLeast ? "≥" : "") + format.count(day.eaten.kcal)
    let left = day.target.kcal - day.eaten.kcal
    let fraction = ["logged": eatenText, "target": targetText]
    if day.showRemaining {
      let logged = WidgetFormat.fill(copy.loggedOfTarget, fraction)
      return CalorieWording(
        figure: (atLeast ? "≤" : "") + format.count(max(0, left)), unit: unit,
        detail: fitsDetail(logged) ? logged : WidgetFormat.fill(copy.fraction, fraction),
        isOver: left < 0)
    }
    let detail: String
    if !long {
      detail = WidgetFormat.fill(copy.fraction, fraction)
    } else if left >= 0 {
      detail = WidgetFormat.fill(
        copy.leftOfTarget,
        ["left": (atLeast ? "≤" : "") + format.count(left), "target": targetText])
    } else {
      detail = WidgetFormat.fill(
        copy.overTargetBy,
        ["over": (atLeast ? "≥" : "") + format.count(-left), "target": targetText])
    }
    return CalorieWording(figure: eatenText, unit: unit, detail: detail, isOver: left < 0)
  }
}

struct MacroWording: Equatable {
  let figure: String
  let detail: String

  static func of(_ day: TodaySnapshot, key: String, eaten: Int, target: Int) -> MacroWording {
    let dash = WidgetFormat.noValue
    if !day.hasTotals { return MacroWording(figure: "\(dash)g", detail: "/\(dash)g") }
    let detail = "/\(target)g"
    if day.unknown.contains(key) { return MacroWording(figure: dash, detail: detail) }
    return MacroWording(
      figure: (day.floors.contains(key) ? "≥" : "") + "\(eaten)g", detail: detail)
  }
}
