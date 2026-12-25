# The home-screen "Today" widget (iOS and Android)

Small, medium and large, in English and Vietnamese. Design: direction "I · Dial row", approved
2026-11-04. The app writes the day. A WidgetKit extension (iOS) or an `AppWidgetProvider`
(Android, [below](#android)) draws it without contacting the server. Each includes English
and Vietnamese text for the first render before a usable snapshot arrives.

## Data flow

```
loggingDayProvider(today) ─┐                                  App Group group.com.khoivo.nham
profileProvider ───────────┼─► TodayWidgetSync ─► home_widget ─► UserDefaults "today.snapshot" (JSON)
signed-in user, locale ────┘   (lib/features/today_widget)       + WidgetCenter.reloadTimelines
                                                                       │
                                     ios/TodayWidget  ◄── reads ───────┘
```

- **What triggers a write.** `TodayWidgetSync` (mounted in `MaterialApp.builder`, `app.dart`)
  *watches* the day's saved meals and the profile's goal and targets, the same providers the Today and Log
  screens read. Logging, editing, deleting, a refetch and a target edit all change one of them, so
  there is no list of call sites to keep. An identical snapshot is not re-sent
  (`TodayWidgetStore` remembers the last one), so rebuilds cost nothing and WidgetKit's reload
  budget is spent only on real changes.
- **Below the localizations, on purpose.** easy_localization's `tr()` returns the bare key above
  `MaterialApp`'s Localizations. Mounted in `main.dart`, the widget would print `dashboard.protein`.
- **Snapshot v3.** The app sends the local date, locale, goals, rounded totals, saved meals
  oldest first and localized copy with its `{placeholders}`. Meal times follow the person's country (`Regional.time`), and `monthFirst` tells the widget how to order its own date.
  Staged analyses and account identifiers stay out of the payload. A missing, unreadable or
  older snapshot draws dashes and an Open Kallo prompt in the phone's language.
  Both earlier v2 formats lack part of the information needed to draw the dial.
- **Calorie headline.** The snapshot carries `showRemaining` from the app's `calorieFraming` rule.
  Cutting shows kcal left, down to zero, with intake against target underneath. Bulking,
  maintenance and an unset goal show kcal eaten. The accent covers the remaining portion
  for cutting and the eaten portion otherwise. Both keep the over-target cap.
  With partial calories, intake is a lower bound (≥) and calories left an upper bound (≤).
  When every calorie value is missing, the cutting arc stays empty.
- **Switching accounts.** Until the new account has a profile and day, `waiting` replaces
  the previous account's meals, totals and goals with an anonymous prompt. The app requests
  a redraw immediately. The operating system schedules the redraw.
- **Reopening offline.** The app keeps one private file named day.json in the today-widget
  subdirectory of Application Support. It holds the account ID, goal, targets, meals, sync time and
  refresh status. The app restores it only for a matching account and clears it on sign-out
  or account change. The native widgets have no need to read this file.
- **Failed refresh.** Keep today's numbers. The `staleAt` field gives the local time of the last
  successful day read. A narrow card can shorten the label to the time. Redrawing or editing
  a meal locally does not advance the clock. A new successful day read clears the label.
- **Missing nutrition.** For each nutrient, `unknown` means no meal reported it. Show a dash
  and keep the goal. A partial sum belongs in `floors` and shows ≥. A measured zero stays zero.
- **Empty days and midnight.** Only a confirmed day without saved meals sets `empty` and shows
  “No meals logged yet.” on large widgets. At midnight the widget keeps goals, resets totals,
  meals, nutrition flags and the timestamp, and waits for confirmation of the new day. The
  signed-out and waiting states survive the date change.
- **Sign-out** writes the signed-out card: no targets, no totals, no meals. The widget still
  draws its dials, empty, with "—" for every number ("—g", "/—g", "—/— left"), and "Sign in to
  track" under the calorie dial (small, medium) or in the middle of the meal area (large), in the
  last language used.
- **Tap.** `widgetURL("nham://today")`. `TodayWidgetSync` listens with `app_links` and routes
  to `/dashboard`; signed out, the router's redirect takes it to sign-in.

**The bridge is `home_widget`** (0.10.0; owner ruling, 2026-11-04). `TodayWidgetStore` calls
`HomeWidget.saveWidgetData<String>('today.snapshot', json, appGroupId: 'group.com.khoivo.nham')`,
which the plugin stores with `UserDefaults(suiteName:)`, then `HomeWidget.updateWidget(iOSName:
'TodayWidget')`, which is `WidgetCenter.reloadTimelines(ofKind:)`. The widget UI is native SwiftUI;
the extension links nothing from the plugin and reads the suite directly, taking the group's name
from `KalloAppGroup` in its Info.plist (Kallo Beta has its own group). The plugin only claims
URLs carrying a `homeWidget` query item, so the plain `nham://today` tap still reaches `app_links`.

## The drawing

The dial is a port, not a redraw. `test/ios/today_widget_test.dart` holds each Swift constant to
its source, so a change on one side fails the suite until the other side follows:

| Swift | Ported from |
|---|---|
| `Gauge/GaugeGeometry.swift` | `lib/shared/widgets/gauge/rounded_sector_path.dart`, `gauge_arc_geometry.dart` (sector, corner fit, min sweep, the over-target cap) |
| `Gauge/GaugeReadout.swift` | web `lib/core/ui/gauge-figure-size.ts`, `components/shared/gauge/gauge-lines.ts`, `lib/core/ui/gauge-readout-layout.ts`, `gauge-strip-metrics.ts` (type sizes from the radius, the second line on the tips, `alignCentres`) |
| `WidgetTheme.swift` | `lib/theme/palette/kallo_palette_values.dart` (`_light`, `_aurora`) |

Two rules differ from the app's, and why:

- **Radius.** The calorie dial is the largest whole radius, up to 57, whose readout fits the
  small widget's height under the 16 margin and the date. That is 57 on a 170pt widget
  (Pro Max) and 53 on the iPhone 17 Pro's 164pt. The large widget draws the medium's row, so
  it sizes from the small/medium height, not its own: WidgetKit reports only the family it asks
  about, so a small or medium request remembers its height for the large one (an estimate from
  the shared width until then). Macro dials sit at the web's floor, 26.
- **Unit length.** The widget measures “Kcal left” or “Kcal eaten” in the app language.
  If it takes more than 90% of the tip opening, the dial uses “Left” or “Eaten”.
  When counting down, the intake line keeps its verb whenever the line fits the dial width.

**More meals than fit** (owner ruling, 2026-11-04): WidgetKit cannot scroll, so the large widget
reads as if its list were scrolled to the bottom: the newest meals that fit, oldest first, newest
last, the oldest dropped, with no "+N more" and no count. A tap opens Today, which has the whole
day. The rule is `MealFit.firstShown` (`ios/TodayWidget/Meals/MealFit.swift`), run for real by
`test/ios/meal_fit_test.dart`.

The light card runs from 06:00 to 18:00 local time. Aurora runs overnight with two corner lights.
Across all three sizes its unfilled gauge arcs use Aurora text at 23% opacity over the gradient.
The timeline schedules entries at 06:00, 18:00 and
midnight, so the theme, the date and the empty new day all change with the app closed. On iOS 26
the system lifts the top of a dark widget a little on its own (measured +23 on #131114). That
lift is not ours.

## Testing it on the Simulator

Build and run the app as usual (`tool/run_dev.sh`), go home, long-press → Edit → Add Widget →
search "Kallo". In this repo's automation, `idb ui button HOME` and the swipe-home gesture are not
reliable on iOS 26; the Simulator menu works:
`osascript -e 'tell application "System Events" to tell process "Simulator" to click menu item "Home" of menu "Device" of menu bar 1'`.

To render a crafted day without the app overwriting it, terminate the app, write the snapshot, and
reinstall the same build (an install reloads every timeline):

```bash
G=$(xcrun simctl get_app_container booted com.khoivo.nham groups | awk '/group.com.khoivo.nham/{print $2}')
P="$G/Library/Preferences/group.com.khoivo.nham.plist"
xcrun simctl spawn booted defaults write "$P" today.snapshot -string "$(cat day.json)"
# Debug builds only: force a theme, since the Simulator runs on the Mac's clock.
xcrun simctl spawn booted defaults write "$P" today.debugTheme -string aurora   # or light
xcrun simctl install booted build/ios/iphonesimulator/Runner.app
```

Delete `today.debugTheme` afterwards. The override is compiled out of release builds.

## Android

The same card, drawn by `android/app/src/main/kotlin/fit/kallo/app/todaywidget/`. The Dart side
is shared: `TodayWidgetStore` makes the same two `home_widget` calls on Android. The plugin
ignores the App Group there and saves the JSON under `today.snapshot` in its own
SharedPreferences file, `HomeWidgetPreferences`; `updateWidget(qualifiedAndroidName:
'fit.kallo.app.todaywidget.TodayWidgetProvider')` then broadcasts `APPWIDGET_UPDATE` to that
class, which redraws. The full class name is used because `androidName` resolves against the
application id, not the namespace the class lives in.

| Kotlin | Ported from (Swift) |
|---|---|
| `TodaySnapshot.kt` | `TodaySnapshot.swift`: the same JSON, version check and `shownOn(day)` |
| `WidgetTheme.kt` | `WidgetTheme.swift`: both palettes, the 06–18 light hours, Aurora's two lights |
| `gauge/GaugeGeometry.kt`, `gauge/GaugeReadout.kt` | `Gauge/GaugeGeometry.swift`, `Gauge/GaugeReadout.swift`, line for line |
| `gauge/CalorieDial.kt`, `MacroDial.kt`, `DialRow.kt`, `GaugeDial.kt` | the `Gauge/` views |
| `meals/MealFit.kt`, `meals/MealList.kt` | `Meals/`: newest meals that fit, two lines each |
| `TodayWidgetRenderer.kt` | `TodayWidgetView.swift`: margins, date header, the three layouts |
| `TodayBoundary.kt` | `TodayTimeline.swift`'s boundaries: midnight, 06:00, 18:00 |
| `draw/WidgetType.kt`, `draw/TextLine.kt` | `WidgetFont.swift`, `ReadoutText.swift`: the fonts, and one line centred in its box |

`test/android/today_widget_test.dart` pins the Kotlin to the same sources the iOS test pins the
Swift to (palette, dial and readout constants, card sizes, JSON keys, the prefs file and key, the
provider's class name and manifest entry, the tap link), so drift fails `flutter test`. CI
compiles the Kotlin when `android/` changes (`android-release-build-check.yml`), but a build cannot
see that kind of drift.

What differs from iOS, and why:

- **One bitmap.** The provider draws the whole card into a bitmap (`TodayWidgetRenderer`) and
  hands it to a single `ImageView`. A launcher-side `TextView` cannot set Be Vietnam Pro, and the
  dial is a drawing. The fonts are read from the TTFs the app already bundles
  (`flutter_assets/assets/google_fonts/`), so there is no second copy. TalkBack reads the calorie
  dial's own words from the content description.
- **Sizes come from the launcher**, not from three fixed families. The renderer picks the layout
  from the size it is given: under 250dp wide is the small card (calorie dial alone), 250dp tall
  adds the meals (large), otherwise medium. The large card sizes its dial row as a 170dp-tall
  medium would. The renderer tries smaller calorie radii down to 30dp to leave room for the
  unit between the tips. If four dials cannot fit, it draws the calorie dial alone. It scales
  the whole layout down on very short cards. A narrow header drops the weekday, then tries
  a numeric date to make room for the last update time. Long prompts can end in an ellipsis.
- **Orientation.** Portrait (narrowest width, tallest height) and landscape (widest, shortest)
  each get a bitmap drawn at their own size, so a rotated home screen never shows a stretched
  card.
- **Bitmap memory.** The system refuses a widget update whose bitmaps pass 1.5 × the screen's own
  ARGB size. The provider draws both cards at the screen density, or at a lower scale that keeps
  them under half that budget (a large card in both orientations can pass it on a small phone or a
  foldable's cover screen). If the system still refuses, it tries the portrait card alone at half
  the scale, four times over, and last a card with no bitmap that still opens Today. It never keeps
  the previous card, which after a sign-out or at midnight would show the old day.
- **Centred dials.** Android's cells are taller than iOS's (a 2x2 Pixel cell is about 172x224dp
  to the iPhone's 170x170), so on the small and medium cards the dials are centred in the room
  between the date and the bottom margin rather than leaving the extra height under them. The
  large card keeps them at the top, with the meals underneath.
- **Even macro spacing.** iOS spreads the macro dials with `space-between`, so the gaps vary with
  the length of each label ("PROTEIN" against "FAT"). Android puts the four arcs on one even gap.
  Each pair of labels keeps 8dp between them, and the calorie arc keeps 12dp from the first macro
  arc. The gaps are measured from the calorie arc, not from its widest text line, which sits
  below the macro row. When the card is too narrow for one gap everywhere (long Vietnamese
  labels), the macros hold their least gap and the gap beside the calorie dial takes the rest
  (never under 12dp), so the calorie dial keeps its size.
- **Corners** are the system widget radius on Android 12+ (16dp before), clipped into the bitmap.
- **The clock.** No `updatePeriodMillis`. Each redraw sets one inexact alarm for the next
  midnight, 06:00 or 18:00, so the date, the theme and the empty new day change with the app
  closed (it may land a few minutes late; inexact alarms need no permission). `TIME_SET`,
  `TIMEZONE_CHANGED` and `LOCALE_CHANGED` redraw too.
- **Tap** is a `PendingIntent` for `nham://today`, which `MainActivity` declares an intent filter
  for; `app_links` hands it to `TodayWidgetLink` as on iOS.
- **The picker** shows "Today" / "Hôm nay" (`res/values*/today_widget_strings.xml`) and a
  preview captured from the emulator (`res/drawable-nodpi/today_widget_preview.png`, a sample day
  in English, light theme).

### Testing it on the emulator

Install a debug build, go home, long-press the wallpaper → Widgets → search "Kallo" → Add, then
long-press the widget to drag its handles (4 wide for medium, 4 high for large). To render a
crafted day, stop the app (it rewrites the snapshot when it runs), write the prefs file, and
reinstall the same APK, which makes the launcher redraw every widget:

```bash
adb shell am force-stop fit.kallo.app
adb push prefs.xml /data/local/tmp/prefs.xml
adb shell "run-as fit.kallo.app sh -c 'cat /data/local/tmp/prefs.xml > shared_prefs/HomeWidgetPreferences.xml'"
adb install -r build/app/outputs/flutter-apk/app-debug.apk
```

`prefs.xml` is a SharedPreferences map holding the JSON (XML-escaped) as
`<string name="today.snapshot">`. Debug builds also read `<string name="today.debugTheme">`
(`light` or `aurora`) from the same file to force a theme; release builds ignore it.

## Not in this widget

Push updates (iOS 26 `WidgetPushHandler`), interactive buttons, lock-screen and StandBy families,
Android 15's generated (Glance) picker previews.
