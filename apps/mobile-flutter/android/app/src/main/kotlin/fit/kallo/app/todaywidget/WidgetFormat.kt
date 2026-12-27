package fit.kallo.app.todaywidget

import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.GregorianCalendar
import java.util.Locale

/**
 * The little formatting the widget must do itself, because it has to keep
 * working at midnight without the app: the date header and the dial figures of
 * a day the app has not written yet. Everything else arrives formatted. The
 * same three rules as `ios/TodayWidget/WidgetFormat.swift`.
 */
class WidgetFormat(identifier: String, private val monthFirst: Boolean) {
  val locale: Locale = Locale.forLanguageTag(identifier.replace('_', '-'))
  private val isVietnamese = locale.language == "vi"

  /** Locale grouping, as the app's `formatCount` (en "1,932", vi "1.932"). */
  fun count(n: Int): String =
    NumberFormat.getIntegerInstance(locale).apply { isGroupingUsed = true }.format(n.toLong())

  fun dateHeader(millis: Long): String {
    if (!isVietnamese) return formatted(millis, if (monthFirst) "EEE, MMM d" else "EEE, d MMM")
    val weekday = GregorianCalendar().apply { timeInMillis = millis }.get(Calendar.DAY_OF_WEEK)
    return "${if (weekday == Calendar.SUNDAY) "CN" else "Thứ $weekday"}, ${shortDateHeader(millis)}"
  }

  fun shortDateHeader(millis: Long): String =
    formatted(millis, if (isVietnamese) "d/M" else if (monthFirst) "MMM d" else "d MMM")

  private fun formatted(millis: Long, pattern: String): String =
    SimpleDateFormat(pattern, locale)
      .apply { calendar = GregorianCalendar(locale) }
      .format(Date(millis))

  companion object {
    /** Fill a `{name}` template from the app's l10n files. */
    fun fill(template: String, values: Map<String, String>): String =
      values.entries.fold(template) { text, (key, value) -> text.replace("{$key}", value) }
  }
}
