package fit.kallo.app.todaywidget

import android.content.Context
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.util.Calendar
import java.util.GregorianCalendar
import java.util.Locale

/**
 * What the app hands the widget: one JSON string in home_widget's
 * SharedPreferences.
 *
 * Written by `lib/features/today_widget/` (Dart) after anything changes today's
 * meals or targets. The same shape the iOS extension decodes
 * (`ios/TodayWidget/TodaySnapshot.swift`): the widget never calls the network
 * and never formats a sentence of its own; every word arrives here, in the
 * language the user chose in Kallo.
 */
data class TodaySnapshot(
  val v: Int,
  /** The local day the totals belong to, `yyyy-MM-dd`. */
  val date: String,
  /** "en" or "vi": the language chosen in Kallo, not the phone's. */
  val locale: String,
  val monthFirst: Boolean,
  val signedIn: Boolean,
  val showRemaining: Boolean,
  val waiting: Boolean,
  val empty: Boolean,
  val target: Macros,
  val eaten: Macros,
  /** Totals that left out a meal's unknown value. Each reads as a floor ("≥"). */
  val floors: List<String>,
  val unknown: List<String>,
  val staleAt: String,
  /** Today's meals, oldest first. */
  val meals: List<Meal>,
  val copy: Copy,
) {
  data class Macros(val kcal: Int, val protein: Int, val carbs: Int, val fat: Int) {
    companion object {
      val zero = Macros(0, 0, 0, 0)
    }
  }

  /** Time ("8:12") and kcal ("380 kcal") arrive formatted by the app. */
  data class Meal(val time: String, val text: String, val kcal: String)

  /** The app's own wording (`assets/l10n/<locale>.json`), resolved by the app. */
  data class Copy(
    val kcalEaten: String,
    val eatenShort: String,
    val kcalRemaining: String,
    val remainingShort: String,
    val loggedOfTarget: String,
    /** "{left}/{target} left" */
    val leftOfTarget: String,
    /** "{over} over {target}" */
    val overTargetBy: String,
    /** "{logged}/{target}": the short dial's bare fraction. */
    val fraction: String,
    val protein: String,
    val carbs: String,
    val fat: String,
    val signedOut: String,
    val open: String,
    val refresh: String,
    val lastUpdated: String,
    val empty: String,
    val goal: String,
  ) {
    companion object {
      val english = Copy(
        kcalEaten = "Kcal eaten", eatenShort = "Eaten", kcalRemaining = "Kcal left",
        remainingShort = "Left", loggedOfTarget = "Ate {logged}/{target}", leftOfTarget = "{left}/{target} left",
        overTargetBy = "{over} over {target}", fraction = "{logged}/{target}", protein = "Protein",
        carbs = "Carbs", fat = "Fat", signedOut = "Sign in to track", open = "Open Kallo",
        refresh = "Open Kallo to refresh your day.", lastUpdated = "Last updated {time}",
        empty = "No meals logged yet.", goal = "Goal {target}",
      )

      val vietnamese = Copy(
        kcalEaten = "Kcal đã ghi", eatenShort = "Đã ghi", kcalRemaining = "Kcal còn lại",
        remainingShort = "Còn lại", loggedOfTarget = "Đã ghi {logged}/{target}", leftOfTarget = "Còn {left}/{target}",
        overTargetBy = "Vượt {over}/{target}", fraction = "{logged}/{target}", protein = "Đạm",
        carbs = "Carb", fat = "Chất béo", signedOut = "Đăng nhập để theo dõi", open = "Mở Kallo",
        refresh = "Mở Kallo để cập nhật hôm nay.", lastUpdated = "Cập nhật lúc {time}",
        empty = "Chưa ghi bữa ăn nào.", goal = "Mục tiêu {target}",
      )
    }
  }

  /**
   * The day as it should be SHOWN on [day]: a snapshot written on an earlier
   * date is a new, empty day with the same targets, never yesterday's meals.
   */
  fun shownOn(day: String): TodaySnapshot =
    if (day == date) this
    else copy(
      date = day, empty = false, eaten = Macros.zero, floors = emptyList(), unknown = emptyList(),
      staleAt = "", meals = emptyList(),
    )

  /** [shownOn] the local day [millis] falls on. */
  fun shownAt(millis: Long): TodaySnapshot = shownOn(dayKey(millis))

  /** Number and date formatting in the language chosen in Kallo. */
  val format: WidgetFormat get() = WidgetFormat(locale, monthFirst)

  val hasTotals: Boolean get() = signedIn && !waiting

  val countsDown: Boolean
    get() = showRemaining && hasTotals && target.kcal > 0 && "kcal" !in unknown

  val dialPrompt: String get() = if (waiting) copy.open else copy.signedOut

  val mealAreaMessage: String?
    get() = when {
      waiting -> copy.refresh
      !signedIn -> copy.signedOut
      empty -> copy.empty
      else -> null
    }

  val lastUpdated: String?
    get() = if (staleAt.isEmpty()) null else WidgetFormat.fill(copy.lastUpdated, mapOf("time" to staleAt))

  companion object {
    const val VERSION = 3

    fun unavailable(language: String = Locale.getDefault().language): TodaySnapshot {
      val vietnamese = language.startsWith("vi", ignoreCase = true)
      return TodaySnapshot(
        v = VERSION, date = "", locale = if (vietnamese) "vi" else "en", monthFirst = !vietnamese,
        signedIn = false,
        showRemaining = false, waiting = true, empty = false, target = Macros.zero, eaten = Macros.zero,
        floors = emptyList(), unknown = emptyList(), staleAt = "", meals = emptyList(),
        copy = if (vietnamese) Copy.vietnamese else Copy.english,
      )
    }

    /**
     * `yyyy-MM-dd` for [millis] in the phone's time zone, on the Gregorian
     * calendar: the same key the app's `todayDateString()` builds.
     */
    fun dayKey(millis: Long): String {
      val c = GregorianCalendar().apply { timeInMillis = millis }
      return String.format(
        Locale.ROOT, "%04d-%02d-%02d",
        c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH),
      )
    }

    /** Throws on a malformed or partial snapshot; [TodaySnapshotStore.read] catches. */
    fun parse(json: String): TodaySnapshot {
      val o = JSONObject(json)
      fun macros(m: JSONObject) =
        Macros(m.getInt("kcal"), m.getInt("protein"), m.getInt("carbs"), m.getInt("fat"))
      fun strings(a: JSONArray) = List(a.length()) { a.getString(it) }
      val c = o.getJSONObject("copy")
      val meals = o.getJSONArray("meals")
      return TodaySnapshot(
        v = o.getInt("v"),
        date = o.getString("date"),
        locale = o.getString("locale"),
        monthFirst = !o.has("monthFirst") || o.getBoolean("monthFirst"),
        signedIn = o.getBoolean("signedIn"),
        showRemaining = o.getBoolean("showRemaining"),
        waiting = o.getBoolean("waiting"),
        empty = o.getBoolean("empty"),
        target = macros(o.getJSONObject("target")),
        eaten = macros(o.getJSONObject("eaten")),
        floors = strings(o.getJSONArray("floors")),
        unknown = strings(o.getJSONArray("unknown")),
        staleAt = o.getString("staleAt"),
        meals = List(meals.length()) {
          val m = meals.getJSONObject(it)
          Meal(m.getString("time"), m.getString("text"), m.getString("kcal"))
        },
        copy = Copy(
          kcalEaten = c.getString("kcalEaten"),
          eatenShort = c.getString("eatenShort"),
          kcalRemaining = c.getString("kcalRemaining"),
          remainingShort = c.getString("remainingShort"),
          loggedOfTarget = c.getString("loggedOfTarget"),
          leftOfTarget = c.getString("leftOfTarget"),
          overTargetBy = c.getString("overTargetBy"),
          fraction = c.getString("fraction"),
          protein = c.getString("protein"),
          carbs = c.getString("carbs"),
          fat = c.getString("fat"),
          signedOut = c.getString("signedOut"),
          open = c.getString("open"),
          refresh = c.getString("refresh"),
          lastUpdated = c.getString("lastUpdated"),
          empty = c.getString("empty"),
          goal = c.getString("goal"),
        ),
      )
    }
  }
}

object TodaySnapshotStore {
  /** home_widget's own file (`HomeWidgetPlugin.PREFERENCES`), which `saveWidgetData` writes. */
  const val PREFERENCES = "HomeWidgetPreferences"

  /** `kTodayWidgetKey` in Dart. */
  const val KEY = "today.snapshot"

  fun read(context: Context): TodaySnapshot? {
    val json =
      context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE).getString(KEY, null)
        ?: return null
    return try {
      TodaySnapshot.parse(json).takeIf { it.v == TodaySnapshot.VERSION }
    } catch (_: JSONException) {
      null
    }
  }
}
