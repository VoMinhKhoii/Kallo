import SwiftUI

struct CalorieDialView: View {
  let radius: Double
  let day: TodaySnapshot
  let theme: WidgetTheme
  /// Signed out: "Sign in to track" under the dial. False on the large
  /// widget, which says it in its empty meal area instead.
  var signInBelow = true

  var body: some View {
    let m = GaugeReadout.calorieLines(radius)
    let drain = day.showRemaining && day.target.kcal > 0
    let unit = day.showRemaining ? day.copy.kcalRemaining : day.copy.kcalEaten
    let long = GaugeReadout.fitsUnit(
      width: WidgetFont.width(unit, regular: m[1].size), radius: radius)
    let wording =
      day.signedIn
      ? CalorieWording(day: day, long: long) {
        WidgetFont.width($0, regular: m[2].size) <= radius * 2
      }
      : CalorieWording.signedOut(long: long, signInBelow: signInBelow, copy: day.copy)
    GaugeDialView(
      radius: radius,
      progress: day.target.kcal > 0 ? Double(day.eaten.kcal) / Double(day.target.kcal) : 0,
      fill: drain ? theme.track : theme.accent,
      track: drain ? theme.accent : theme.track, overFill: theme.offTarget,
      lines: [
        .init(text: wording.figure, metrics: m[0], font: WidgetFont.medium(m[0].size),
              color: theme.ink, tracking: -0.02 * m[0].size),
        // Ink, not muted: the word binds UP to the figure it names.
        .init(text: wording.unit, metrics: m[1], font: WidgetFont.regular(m[1].size),
              color: theme.ink),
        // Past target the detail carries the overshoot in the off-target pigment.
        .init(text: wording.detail, metrics: m[2], font: WidgetFont.regular(m[2].size),
              color: wording.isOver ? theme.offTarget : theme.muted),
      ])
  }
}

struct CalorieWording: Equatable {
  let figure: String
  let unit: String
  let detail: String
  let isOver: Bool

  /// Signed out: the same dial, empty, with a dash for every number (the
  /// app's mark for a value it does not have). The detail line is either
  /// "Sign in to track" or the usual wording, dashed: "—/— left".
  static func signedOut(long: Bool, signInBelow: Bool, copy: TodaySnapshot.Copy)
    -> CalorieWording
  {
    let dash = GaugeReadout.noValue
    let detail =
      signInBelow
      ? copy.signedOut
      : long
        ? WidgetFormat.fill(copy.leftOfTarget, ["left": dash, "target": dash])
        : WidgetFormat.fill(copy.fraction, ["logged": dash, "target": dash])
    return CalorieWording(
      figure: dash, unit: long ? copy.kcalEaten : copy.eatenShort, detail: detail,
      isOver: false)
  }

  private init(figure: String, unit: String, detail: String, isOver: Bool) {
    self.figure = figure
    self.unit = unit
    self.detail = detail
    self.isOver = isOver
  }

  init(day: TodaySnapshot, long: Bool, fitsDetail: (String) -> Bool) {
    let copy = day.copy
    let format = WidgetFormat(day.locale)
    let atLeast = day.floors.contains("kcal")
    // A floor on what was eaten (or over) is a ceiling on what is left.
    let eatenText = (atLeast ? "≥" : "") + format.count(day.eaten.kcal)
    let targetText = format.count(day.target.kcal)
    let left = day.target.kcal - day.eaten.kcal
    let fraction = ["logged": eatenText, "target": targetText]
    isOver = left < 0
    if day.showRemaining {
      figure = (atLeast ? "≤" : "") + format.count(max(0, left))
      unit = long ? copy.kcalRemaining : copy.remainingShort
      let logged = WidgetFormat.fill(copy.loggedOfTarget, fraction)
      detail = fitsDetail(logged) ? logged : WidgetFormat.fill(copy.fraction, fraction)
      return
    }
    figure = eatenText
    guard long else {
      unit = copy.eatenShort
      detail = WidgetFormat.fill(copy.fraction, fraction)
      return
    }
    unit = copy.kcalEaten
    detail =
      left >= 0
      ? WidgetFormat.fill(
        copy.leftOfTarget,
        ["left": (atLeast ? "≤" : "") + format.count(left), "target": targetText])
      : WidgetFormat.fill(
        copy.overTargetBy,
        ["over": (atLeast ? "≥" : "") + format.count(-left), "target": targetText])
  }
}
