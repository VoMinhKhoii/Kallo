package fit.kallo.app.todaywidget.gauge

import fit.kallo.app.todaywidget.TodaySnapshot
import fit.kallo.app.todaywidget.WidgetFormat
import fit.kallo.app.todaywidget.WidgetTheme
import fit.kallo.app.todaywidget.draw.WidgetType
import fit.kallo.app.todaywidget.draw.width

/**
 * [signInBelow]: signed out, "Sign in to track" goes under the dial. False on
 * the large widget, which says it in its empty meal area instead.
 * [maxLineWidth]: a line wider than this is ellipsized (a card too narrow for
 * a sentence at any radius).
 */
fun calorieDial(
  radius: Double,
  day: TodaySnapshot,
  theme: WidgetTheme,
  type: WidgetType,
  signInBelow: Boolean = true,
  maxLineWidth: Double = Double.MAX_VALUE,
): GaugeDial {
  val m = GaugeReadout.calorieLines(radius)
  val drain = day.showRemaining && day.target.kcal > 0
  val unitPaint = type.paint(type.regular, m[1].size, theme.ink)
  val unit = if (day.showRemaining) day.copy.kcalRemaining else day.copy.kcalEaten
  val long = GaugeReadout.fitsUnit(unitPaint.width(unit), radius)
  val detailPaint = type.paint(type.regular, m[2].size, theme.muted)
  val wording =
    if (day.signedIn) {
      CalorieWording.of(day, long) { detailPaint.width(it) <= radius * 2 }
    } else {
      CalorieWording.signedOut(long, signInBelow, day.copy)
    }
  return GaugeDial(
    radius = radius,
    progress = if (day.target.kcal > 0) day.eaten.kcal.toDouble() / day.target.kcal else 0.0,
    fill = if (drain) theme.track else theme.accent,
    track = if (drain) theme.accent else theme.track, overFill = theme.offTarget,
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
     * Signed out: the same dial, empty, with a dash for every number. The
     * detail is either "Sign in to track" or the usual wording, dashed.
     */
    fun signedOut(long: Boolean, signInBelow: Boolean, copy: TodaySnapshot.Copy): CalorieWording {
      val dash = GaugeReadout.NO_VALUE
      val detail = when {
        signInBelow -> copy.signedOut
        long -> WidgetFormat.fill(copy.leftOfTarget, mapOf("left" to dash, "target" to dash))
        else -> WidgetFormat.fill(copy.fraction, mapOf("logged" to dash, "target" to dash))
      }
      return CalorieWording(dash, if (long) copy.kcalEaten else copy.eatenShort, detail, false)
    }

    fun of(
      day: TodaySnapshot,
      long: Boolean,
      fitsDetail: (String) -> Boolean = { true },
    ): CalorieWording {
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
        val unit = if (long) copy.kcalRemaining else copy.remainingShort
        val logged = WidgetFormat.fill(copy.loggedOfTarget, fraction)
        val detail = if (fitsDetail(logged)) logged else WidgetFormat.fill(copy.fraction, fraction)
        return CalorieWording(figure, unit, detail, left < 0)
      }
      if (!long) {
        val detail = WidgetFormat.fill(copy.fraction, fraction)
        return CalorieWording(eatenText, copy.eatenShort, detail, left < 0)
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
      return CalorieWording(eatenText, copy.kcalEaten, detail, left < 0)
    }
  }
}
