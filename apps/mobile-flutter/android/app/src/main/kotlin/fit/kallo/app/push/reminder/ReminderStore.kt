package fit.kallo.app.push.reminder

import android.content.Context
import android.content.SharedPreferences

internal object ReminderStore {
  private const val API_BASE = "apiBase"
  private const val CLOSED_DAYS = "closedDays"
  private const val TITLE = "title."

  private fun preferences(context: Context): SharedPreferences =
    context.getSharedPreferences("KalloReminders", Context.MODE_PRIVATE)

  fun saveCategories(context: Context, titles: Map<String, String>?, apiBase: String?) {
    val editor = preferences(context).edit()
    if (!apiBase.isNullOrEmpty()) editor.putString(API_BASE, apiBase)
    titles?.forEach { (key, title) -> editor.putString(TITLE + key, title) }
    editor.apply()
  }

  fun apiBase(context: Context): String? = preferences(context).getString(API_BASE, null)

  fun title(context: Context, key: String): String? =
    preferences(context).getString(TITLE + key, null)

  @Synchronized
  fun addClosedDay(context: Context, day: String) {
    val days = preferences(context).getStringSet(CLOSED_DAYS, null).orEmpty()
    preferences(context).edit().putStringSet(CLOSED_DAYS, days + day).commit()
  }

  @Synchronized
  fun takeClosedDays(context: Context): List<String> {
    val days = preferences(context).getStringSet(CLOSED_DAYS, null).orEmpty().sorted()
    if (days.isNotEmpty()) preferences(context).edit().remove(CLOSED_DAYS).apply()
    return days
  }
}
