import SwiftUI

struct CalorieDialView: View {
  let radius: Double
  let day: TodaySnapshot
  let theme: WidgetTheme
  var promptBelow = true

  var body: some View {
    let m = GaugeReadout.calorieLines(radius)
    let unit = CalorieWording.unit(day, long: true)
    let long = GaugeReadout.fitsUnit(
      width: WidgetFont.width(unit, regular: m[1].size), radius: radius)
    let wording = CalorieWording.of(day, long: long, promptBelow: promptBelow) {
      WidgetFont.width($0, regular: m[2].size) <= radius * 2
    }
    GaugeDialView(
      radius: radius,
      progress: day.target.kcal > 0 ? Double(day.eaten.kcal) / Double(day.target.kcal) : 0,
      fill: day.countsDown ? theme.track : theme.accent,
      track: day.countsDown ? theme.accent : theme.track, overFill: theme.offTarget,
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
