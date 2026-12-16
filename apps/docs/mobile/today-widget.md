# The home-screen "Today" widget (iOS and Android)

Small, medium and large, in English and Vietnamese. Design: direction "I · Dial row", approved
2026-11-04. The app writes the day; a WidgetKit extension (iOS) or an `AppWidgetProvider`
(Android, [below](#android)) draws it. There is no network call, no l10n and no business rule
on either native side.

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
- **The snapshot** (`logic/today_widget_snapshot.dart` ↔ `TodayWidget/TodaySnapshot.swift`): the
  local date, the locale the user chose in Kallo, targets, totals (rounded once, as the dials
  round), `floors` for totals that left out a meal's unknown value (drawn `≥`), today's saved meals
  oldest first (time in 24-hour `H:mm` in both languages, text capitalised as `MealBlock` does, kcal
  through `fmtKcal`), and the dial wording with its `{placeholders}` still in place. Staged,
  unconfirmed analyses are left out, as the dials leave them out.
- **Calorie headline.** Snapshot v2 carries `showRemaining` from the app's `calorieFraming` rule.
  Cutting shows kcal left, down to zero, with intake against target underneath. Bulking,
  maintenance and an unset goal show kcal eaten. The accent covers the remaining portion
  for cutting and the eaten portion otherwise. Both keep the over-target cap.
  If a meal has unknown calories, intake is a lower bound (≥) and calories left an upper bound (≤).
- **A new day.** The widget compares the snapshot's date with its own entry's date. A snapshot
  from an earlier day renders as an empty day with the same targets and headline choice.
  The app writes the new day the next time it is resumed.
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

Themes follow the hour, not the app's Appearance (owner ruling, 2026-11-04): the light card 06:00–18:00, Aurora (with the
board's two corner lights) otherwise. The timeline schedules entries at 06:00, 18:00 and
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
provider's class name and manifest entry, the tap link), so drift fails `flutter test`. CI builds
no Android on a pull request; that test is what stands in for it.

What differs from iOS, and why:

- **One bitmap.** The provider draws the whole card into a bitmap (`TodayWidgetRenderer`) and
  hands it to a single `ImageView`. A launcher-side `TextView` cannot set Be Vietnam Pro, and the
  dial is a drawing. The fonts are read from the TTFs the app already bundles
  (`flutter_assets/assets/google_fonts/`), so there is no second copy. TalkBack reads the calorie
  dial's own words from the content description.
- **Sizes come from the launcher**, not from three fixed families. The renderer picks the layout
  from the size it is given: under 250dp wide is the small card (calorie dial alone), 250dp tall
  adds the meals (large), otherwise medium. The large card sizes its dial row as a 170dp-tall
  medium would. Launchers vary far more than iPhones do (2 to 5 cells across, rows of any
  height, landscape), so the layout is searched, not assumed: the largest calorie radius, from
  that size down to 20, whose row fits the card across and down. When no radius fits four dials
  (a 3-cell widget in Vietnamese, a short landscape row), the calorie dial is drawn alone. A line
  no radius can narrow enough (a long signed-out sentence on a 2-cell card) is ellipsized and the
  arc keeps the largest size that fits; so are the date header and the large card's "Sign in to
  track". A card shorter than the date over a radius-20 dial (112.5dp; a 2-row widget in landscape
  on a short screen) is laid out at that height and drawn whole at a smaller scale.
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
