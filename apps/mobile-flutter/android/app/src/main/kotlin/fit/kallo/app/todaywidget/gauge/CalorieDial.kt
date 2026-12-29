package fit.kallo.app.todaywidget.gauge

import fit.kallo.app.todaywidget.TodaySnapshot
import fit.kallo.app.todaywidget.WidgetFormat
import fit.kallo.app.todaywidget.WidgetTheme
import fit.kallo.app.todaywidget.draw.WidgetType
import fit.kallo.app.todaywidget.draw.width

/**
 * [maxLineWidth]: a line wider than this is ellipsized (a card too narrow for
 * a sentence at any radius).
 */
fun calorieDial(
  radius: Double,
  day: TodaySnapshot,
  theme: WidgetTheme,
  type: WidgetType,
  promptBelow: Boolean = true,
  maxLineWidth: Double = Double.MAX_VALUE,
): GaugeDial {
  val m = GaugeReadout.calorieLines(radius)
  val unitPaint = type.paint(type.regular, m[1].size, theme.ink)
  val long = GaugeReadout.fitsUnit(unitPaint.width(CalorieWording.unit(day, true)), radius)
  val detailPaint = type.paint(type.regular, m[2].size, theme.muted)
  val wording = CalorieWording.of(day, long, promptBelow) { detailPaint.width(it) <= radius * 2 }
  return GaugeDial(
    radius = radius,
    progress = if (day.target.kcal > 0) day.eaten.kcal.toDouble() / day.target.kcal else 0.0,
    fill = if (day.countsDown) theme.track else theme.accent,
    track = if (day.countsDown) theme.accent else theme.track, overFill = theme.offTarget,
    lines = listOf(
      DialLine(wording.figure, m[0], type.paint(type.medium, m[0].size, theme.ink, -0.02 * m[0].size)),
      // Ink, not muted: the word binds UP to the figure it names.
      DialLine(wording.unit, m[1], unitPaint),
      // Past target the detail carries the overshoot in the off-target pigment.
      DialLine(wording.detail, m[2], detailPaint.apply { if (wording.isOver) color = theme.offTarget }),
    ),
    maxLineWidth = maxLineWidth,
  )
}

data class CalorieWording(val figure: String, val unit: String, val detail: String, val isOver: Boolean) {
  companion object {
    /**
     * A [day]'s wording; the one place the dial and the card's
     * TalkBack description read it from, so the two never drift apart.
     */
    fun of(
      day: TodaySnapshot,
      long: Boolean,
      promptBelow: Boolean = true,
      fitsDetail: (String) -> Boolean = { true },
    ): CalorieWording = when {
      !day.hasTotals -> withoutTotals(day, long, promptBelow)
      "kcal" in day.unknown -> unknown(day, long)
      else -> counted(day, long, fitsDetail)
    }

    private fun unknown(day: TodaySnapshot, long: Boolean) = CalorieWording(
      GaugeReadout.NO_VALUE, unit(day, long),
      WidgetFormat.fill(day.copy.goal, mapOf("target" to day.format.count(day.target.kcal))), false,
    )

    fun unit(day: TodaySnapshot, long: Boolean): String = when {
      day.showRemaining -> if (long) day.copy.kcalRemaining else day.copy.remainingShort
      long -> day.copy.kcalEaten
      else -> day.copy.eatenShort
    }

    private fun withoutTotals(day: TodaySnapshot, long: Boolean, promptBelow: Boolean): CalorieWording {
      val copy = day.copy
      val dash = GaugeReadout.NO_VALUE
      val detail = when {
        promptBelow -> day.dialPrompt
        day.waiting -> ""
        long -> WidgetFormat.fill(copy.leftOfTarget, mapOf("left" to dash, "target" to dash))
        else -> WidgetFormat.fill(copy.fraction, mapOf("logged" to dash, "target" to dash))
      }
      return CalorieWording(dash, unit(day, long), detail, false)
    }

    private fun counted(day: TodaySnapshot, long: Boolean, fitsDetail: (String) -> Boolean): CalorieWording {
      val copy = day.copy
      val format = day.format
      val atLeast = "kcal" in day.floors
      // A floor on what was eaten (or over) is a ceiling on what is left.
      val eatenText = (if (atLeast) "≥" else "") + format.count(day.eaten.kcal)
      val targetText = format.count(day.target.kcal)
      val left = day.target.kcal - day.eaten.kcal
      val fraction = mapOf("logged" to eatenText, "target" to targetText)
      if (day.showRemaining) {
        val figure = (if (atLeast) "≤" else "") + format.count(maxOf(0, left))
        val logged = WidgetFormat.fill(copy.loggedOfTarget, fraction)
        val detail = if (fitsDetail(logged)) logged else WidgetFormat.fill(copy.fraction, fraction)
        return CalorieWording(figure, unit(day, long), detail, left < 0)
      }
      if (!long) {
        val detail = WidgetFormat.fill(copy.fraction, fraction)
        return CalorieWording(eatenText, unit(day, long), detail, left < 0)
      }
      val detail =
        if (left >= 0) {
          WidgetFormat.fill(
            copy.leftOfTarget,
            mapOf("left" to (if (atLeast) "≤" else "") + format.count(left), "target" to targetText),
          )
        } else {
          WidgetFormat.fill(
            copy.overTargetBy,
            mapOf("over" to (if (atLeast) "≥" else "") + format.count(-left), "target" to targetText),
          )
        }
      return CalorieWording(eatenText, unit(day, long), detail, left < 0)
    }
  }
}
