# Dates, week start and units: audit and proposed standard

Status: 2026-12-24. Dates, times and the week start are built (#786, ADR 0044). Body and food units are not.
Audited at `9b3d99e22`. All example dates are Wednesday 9 December 2026, 20:05.

## The standard

1. **Language picks the words** and the number separators (`1,932.5` or `1.932,5`).
2. **Country of residence picks** day-month order in English, first day of the week, 12 or 24-hour time, and body units.
   Country of origin is not used. Vietnamese always writes the day before the month.
3. **The person can override** weight, height, food units and week start in Settings, Region & language.
4. **No country set:** what they see today stays. English writes `Dec 9`, 12-hour time; Vietnamese is day first, 24-hour time. Monday, kg and cm for both.
5. **English never shows a date as numbers only.**
6. Everything is stored in kg, cm, g and ml. Units convert only for display and typing. Macros stay in g, micronutrients in mg and µg, energy in kcal.
7. **Food and drink amounts** read in oz and fl oz in the United States, g and ml everywhere else. Food under 1 oz stays in g, because 3 g of garlic would read `0.1 oz`. A field keeps the unit it opened with while someone edits it.

### Date formats

| Name | English, US order | English, other order | Vietnamese | Used for |
|---|---|---|---|---|
| Full day | Wednesday, December 9 | Wednesday, 9 December | Thứ Tư, 9 tháng 12 | sheet titles, screen readers |
| Day | Wed, Dec 9 | Wed, 9 Dec | Thứ 4, 9/12 | headers, widgets, calendar tooltips |
| Short day | Dec 9 | 9 Dec | 9/12 | chart axes, tight rows |
| Dated | Dec 9, 2026 | 9 Dec 2026 | 9/12/2026 | billing, docs, any day not in this year |
| Month | Dec 2026 | Dec 2026 | 12/2026 | calendar heads |
| Range | Dec 6 – 12 | 7 – 13 Dec | 7/12 – 13/12 | Nutrition, week labels |
| Time | 8:05 PM | 8:05 PM or 20:05 | 20:05 or 8:05 CH | meals, widget |

- "Today", "Yesterday" and "2h ago" stay where they are used now.
- Weekday column heads: `M T W T F S S` and `T2 … T7 CN`, rotated to the week start.
- A range adds the year only when it is not this year. Billing dates always carry the year.
- Month-only labels on dense axes keep `Dec` and `Th12`.
- Dates written into public pages use the US English order, because those pages are built once for every reader.

### What each country gets

Source: Unicode CLDR 49.1.0 (`weekData`, `timeData`, `unitPreferenceData` and its English formats), over the 59 countries Kallo lists.

- **Month before day in English:** United States, Canada, Philippines, Japan. The other 55 are day first.
- **Week start:** Monday in 32, Sunday in 25, Saturday in 2 (Egypt, Afghanistan).
- **Time:** 24-hour in 38, 12-hour in 21.
- **Weight:** lb in the United States and Hong Kong, stone and pounds in the United Kingdom, kg in the other 56.
- **Height:** ft and in in the United States, Canada, the United Kingdom and India. cm elsewhere.
- **Food and drink:** CLDR gives oz and fl oz to the United States. It also gives the United Kingdom oz and imperial fl oz; the proposal is g and ml there, because British food is sold in g and ml. g and ml elsewhere.
- **Food energy:** kcal everywhere, including Australia, so no kJ setting.

Both proposed departures from CLDR are in the United Kingdom, food amounts above and body weight here: open in kg with ft and in, offer lb, and leave stone out until British users ask. Canada is kg in CLDR although many Canadians say pounds; the override covers them.

## Why the platform formatters cannot do this alone

- `en-VN` is not a real locale in either place. Node 22 (ICU 76.1) and Flutter's `intl` 0.20.3 both turn it into US English.
- `intl` has no `en_PH`, and nothing that knows a country apart from a language.
- For the same Vietnamese day, `Intl` writes `Th 4` and Flutter writes `Thứ 4`.
- The browser week-start API is not in every browser we support.

So both platforms need one small country table and fixed patterns, not a locale tag.

## Where the code lives

- `scripts/`: a generator that reads CLDR and writes one JSON file: country code, day-month order, week start, clock, weight unit, height unit.
- The same generator writes the cases both platforms test against: input, country, language, expected text.
- Web: `lib/core/regional-format/`. Flutter: `lib/shared/regional_format/`. Each has one entry file with the seven formats, the week start and the unit conversions.
- `lib/seo/tools/math.ts` already has `kgToLb` and `lbToKg`; they move into the shared folder.
- Web's country list has no ISO codes; Flutter's does. Web gains them. The stored country name does not change.
- `bun check:conventions` gains a rule: no new `DateFormat(`, `Intl.DateTimeFormat(`, `toLocaleDateString(` or argument-less `toLocaleString()` outside the shared folders.
- Swift and Kotlin widgets: the app sends the date order and clock in the snapshot. The widget still builds the date itself, because it must work after midnight without the app.

## Schema and API

- `user_profiles`: add nullable `weight_unit`, `height_unit`, `food_unit`, `week_start`. Null means "follow the country".
- `user_profiles.aggression`: widen from `numeric(2,1)` to `numeric(3,2)`. See risk 2.
- Nutrition overview: accepts an optional `weekStart`. The heatmap stays Monday first and each client regroups the weeks from the cell dates. Without it the answer is Monday first, exactly as now, so installed apps keep working.
- The four profile fields go into the export document and the OpenAPI shapes (`docs/DATABASE.md`).

## Risks, checked

1. **Typed weights come back unchanged.** Every 0.1 lb value from 66.1 to 661.4 lb survives storage as kg with two decimals, which is what the column holds. With one decimal, 3,253 of 5,954 values would change.
2. **Pace does not survive today's column.** Pace is stored to 0.1 kg. In lb a week, 1.0 would come back as 1.1. Two decimals fix all 17 steps from 0.2 to 1.8 lb. The same column already affects web Settings, whose slider moves in 0.05 kg steps: 0.55 is stored as 0.6.
3. **Height must only be saved when edited.** Whole inches survive storage as whole cm. A stored cm height shown in ft and in, then saved again, changes for 92 of the 151 heights between 100 and 250 cm.
4. **Limits per unit.** 30 to 300 kg is 66.2 to 661.3 lb. 100 to 250 cm is 3 ft 4 in to 8 ft 2 in.
5. **Habit.** Someone used to kg could type 70 into a field that now says lb. 70 lb is inside the limits and would save as 31.8 kg. The field opens on the last weight in lb; a value far from the last one asks before saving.
6. **Week start changes numbers in one place.** Nutrition's 7-day view is the current calendar week. Its totals, averages and comparison with the previous week change with the week start. The 30 and 90-day views count back from today and do not change. Meals are stored by day, so no history is rewritten.
7. **Heatmap rows are Monday first in the API.** Installed apps label the rows themselves, so the server must not reorder them unless asked. Month labels shift with the columns too.
8. **Chart steps.** The axis picks steps of 0.5, 1, 2 or 5 from the range on screen. That works in lb once the values are converted before the axis is built. `150.8 lb` is one character longer than `68.4 kg`.
9. **Food amounts.** Every 0.1 oz and 0.1 fl oz from 1 to 100 survives storage as whole g or ml. As with height, an amount is only saved when edited: 170 g reads `6 oz`, and saving that again would write 170.1 g.
10. **Older apps** ignore the new fields and keep showing kg. Someone who picks lb on the web sees kg on the phone until they update.

## Inventory

Paths under `lib/` with a `.dart` file are in `apps/mobile-flutter/`.

### Errors people can see today

| Where | Shows | Problem |
|---|---|---|
| `ios/TodayWidget/WidgetFormat.swift:26`, `:28`; Android `WidgetFormat.kt:23` | `Th 4, thg 12 9` | Vietnamese month before day. Android's short form (`:25`) is right, iOS's is not |
| `components/dashboard/progress/adherence-heatmap.tsx:32` | `M T W T F S S` | English letters in Vietnamese |
| `components/dashboard/progress/heatmap-month-headers.tsx:58`, from `lib/domain/dashboard/adherence.ts:100` | `Dec` | English months in Vietnamese. Flutter translates them |
| `components/dashboard/current/compact-weight-log.tsx:83` with `lib/core/validation/weight.ts:10` | `Cân nặng phải lớn hơn…` | Vietnamese error in English |
| `dashboard.weightCard.invalid`, `apps/mobile-flutter/assets/l10n/{en,vi}.json` | `0–500 kg` | The real limits are 30 to 300 |
| `components/onboarding/body-metrics/aggression-slider.tsx:37`, `:69`, `:81` | `kg/week`, `Moderate`, `Translates to a` | English in Vietnamese |
| `components/settings/profile/plan-controls.tsx:72` | `0.55 kg/wk` | English in Vietnamese; stored as 0.6 |
| `lib/seo/tools/copy/en/site.ts:43`, `:44`, `:52`; `components/seo/tools/tdee-calculator.tsx:79`; `deficit-calculator.tsx:78` | `0.5 kg a week` | Pace stays in kg after picking lb |

### Dates

| Surface | Platform | File | Shows today (en / vi) | Clash |
|---|---|---|---|---|
| Weight chart axis | Flutter | `lib/features/dashboard/logic/weight_chart_axis.dart:157` | `9/12` / `9/12` | US readers see September 12 |
| Weight chart axis, 30 days | Web | `components/dashboard/progress/weight-chart/weight-chart-utils.ts:83` | `9/12` | same |
| Weight chart axis, 90 days | Web | same file `:82` | `9 Dec` / `9 thg 12` | not what the 30-day view shows |
| Nutrition week axis | Both | `macro-trend-utils.ts:189`, `format_date.dart:26` | `9/12` | same as weight |
| Nutrition range | Both | `lib/domain/nutrition/bucket-detail.ts:149`, `lib/features/nutrition/logic/bucket_detail.dart:119` | `7 – 13 Dec 2026` / `7 – 13 thg 12 2026` (web), `7 – 13 tháng 12 2026` (app) | day first in English; platforms differ in Vietnamese |
| Home day title | Flutter | `lib/features/dashboard/screens/dashboard_content.dart:133` | `Wed, Dec 9` / `Thứ 4, 9 thg 12` | |
| Heatmap tooltip | Both | `heatmap-day-label.tsx:32`, `lib/features/dashboard/logic/heatmap_day_label.dart:15` | `Wed, Dec 9` / `Th 4, …` (web), `Thứ 4, …` (app) | weekday text |
| Confirm day title | Both | `awaiting-day-dialog.tsx:52`, `awaiting_day_sheet.dart:116` | `Wednesday, December 9` / `Thứ Tư, 9 tháng 12` | |
| Heatmap months | Flutter | `lib/models/profile/heatmap.dart:116` | `Dec` / `Tháng 12` | web is English only |
| Week strip | Flutter | `lib/features/dashboard/widgets/chrome/week_day_cell.dart:61` | `Wed` / `Thứ 4` | centred on the day, no week start |
| Log calendar head | Flutter | `lib/features/logging/widgets/days/log_week_header.dart:40` | `December` `2026` / `Tháng 12` `2026` | web sidebar says `12/2026` |
| Log day rows | Flutter | `lib/features/logging/widgets/days/log_day_row.dart:59`, l10n `logging.days.dayFormat` | `Wed 9` / `Thứ 4, 9` | |
| Log day rings | Flutter | `lib/features/logging/widgets/days/log_week_rings.dart:39`, `:43`, `:68` | `Wed` or `W` / `T4` | |
| Log day picker | Flutter | `lib/features/logging/logic/timeline_utils.dart:39`, `timeline_day_cell.dart:33` | `Wed, Dec 9` / `Thứ 4, 9 thg 12` | |
| Sidebar months | Web | `components/logging/sidebar/timeline-sidebar.tsx:180` | `12/2026` in both | numbers only in English |
| Sidebar weeks and days | Web | `components/logging/sidebar/timeline-utils.ts:58`, `:70`, `:166`, `:258`, `:291` | `Dec 7 - Dec 13`, `Wed, Dec 9` | hyphen here, dash in Nutrition |
| Sidebar strip | Web | `components/logging/sidebar/timeline-strip-day.tsx:34`, `:39` | `Wed` / `Th 4` | |
| Sidebar calendar | Web | `components/logging/sidebar/calendar/timeline-calendar-panel.tsx:38`, `:108` | `December 2026` / `Tháng 12, 2026` | third month style |
| Recent cheat meals | Flutter | `lib/features/logging/widgets/cheat/cheat_recents_picker.dart:131` | `Wed, Dec 9 · 8:05 PM` | |
| Circle day heads | Both | `components/groups/timeline/thread-day.ts:24`, `lib/features/circle/data/feed_time.dart:85` | `December 9` / `9 tháng 12` | full month, no weekday |
| "Added to …" toast | Both | `hooks/social/sharing/use-log-shared-meal.ts:40`, `feed_time.dart:124` | `Dec 9` | |
| Subscription date | Web | `components/billing/subscription/premium-state.tsx:19` | `December 9, 2026` | app shortens it |
| Subscription date | Flutter | `lib/features/settings/widgets/account/subscription_section.dart:107` | `Dec 9, 2026` | |
| Paywall renewal date | Flutter | `lib/features/paywall/logic/plan_offer.dart:186`, `paywall_purchase_face.dart:176` | `Dec 9` | no year, even for a yearly plan |
| Widget header | iOS, Android | `WidgetFormat.swift:26`, `WidgetFormat.kt:23`–`27` | `Wed, Dec 9`; Android falls back to `12/9` | numbers only in English |
| Launch emails | Email | `lib/domain/launch/outbox.ts:37` | `Dec 9, 2026, 8:05:00 PM GMT+7` | seconds shown; language only |
| Docs "Last updated" | Web | `components/docs/last-updated.tsx:29` | `December 9, 2026` | |
| Food pages | Web | `lib/seo/food-pages/page-copy.ts:57`, `:110` | `December 9, 2026` / `ngày 9 tháng 12 năm 2026` | |
| App comparisons | Web | `lib/seo/alternatives/chrome.ts:12` | `9 December 2026` | British order, other pages US |
| Calorie deficit result | Web | `components/seo/tools/tool-calculator.tsx:69` | `December 9, 2026` | |

### Times

| Surface | Platform | File | Shows (en / vi) | Clash |
|---|---|---|---|---|
| Meals, all lists | Web | `lib/core/date/format-time.ts:5` | `08:05 PM` / `20:05` | extra zero |
| Meals, all lists | Flutter | `lib/shared/logic/display_format.dart:94`; also `meal_entry.dart:141`, `persisted_meal_card.dart:127`, `staged_meal_card.dart:69`, `feed_footer.dart:93`, `awaiting_day_meals.dart:73` | `8:05 PM` / `20:05` | |
| Widget meals and "last updated" | iOS, Android | `lib/features/today_widget/logic/today_widget_snapshot.dart:82` | `20:05` in both | app says 8:05 PM |
| Elapsed time | Both | `lib/core/date/format-elapsed.ts:5`, `feed_time.dart:25` | `2h ago` / `2 giờ trước` | none |

### Week start

All Monday, all hardcoded.

| Surface | File | Changes a number? |
|---|---|---|
| Nutrition 7 days | `lib/domain/nutrition/pattern/date-range.ts:44` | **Yes**: totals, averages, previous week |
| Fitted heatmap span | `lib/domain/dashboard/heatmap-range.ts:94` | Only how many days are drawn |
| Heatmap rows and columns | `lib/domain/dashboard/adherence.ts:48`, `:139`, `:201` | No |
| Heatmap day letters | `adherence-heatmap.tsx:32`, `adherence_heatmap.dart:38` | No |
| Sidebar weeks | `timeline-utils.ts:86`–`175`, `buildWeekStrips` | No, but "Week 2" can cover other days |
| Sidebar calendar | `timeline-calendar-panel.tsx:108` | No |
| Log calendar | `lib/features/logging/logic/days/log_calendar.dart:56`, `this_week.dart:14`, `log_week_rings.dart` | No |

### Body units

| Surface | Platform | File |
|---|---|---|
| Weight card | Web | `components/dashboard/progress/progress-story.tsx:46`, `:48`, `:51`; tooltip `weight-chart-tooltip.tsx:35`; axis `weight-chart-utils.ts:139` |
| Weight card | Flutter | `weight_chart.dart:121`, `:123`, `:175`; `weight_chart_series.dart:116`; `weight_chart_axis.dart:330` |
| Log weight | Web | `compact-weight-log.tsx:106`, `:121`; label `dashboard.weightCard.inputLabel` ("Weight in kilograms") |
| Log weight | Flutter | `compact_weight_log.dart:125`, `weight_amount_field.dart:76` |
| Onboarding weight and height | Web | `components/onboarding/body-metrics/about-you-fields.tsx:75`, `:102` |
| Onboarding weight and height | Flutter | `lib/features/onboarding/screens/step_about_you.dart:166`, `:181`, `widgets/fields/unit_field.dart` |
| Settings weight and height | Web | `components/settings/profile/metrics-fields.tsx:127`, `:133` |
| Settings profile summary | Flutter | `lib/features/settings/logic/profile_summaries.dart:31`–`36` |
| Pace | Web | `aggression-slider.tsx:36`, `plan-controls.tsx:72`, `target-hero.tsx:86` |
| Pace | Flutter | `step_goal.dart:87`, `pace_ruler.dart:73`, `profile_summaries.dart:49` |
| Limits in error text | Both | `validation.bodyMetrics.*` in both languages |
| Calculators | Web | `components/seo/tools/body-fields.tsx`, `fields.tsx`: kg/cm and lb/ft switch, English only |

The weight figures use `toFixed(1)` or `toStringAsFixed(1)`, so Vietnamese shows `68.4` where every other number has a comma.

### Food weight, volume, energy

`lib/domain/nutrition/ocr` and `lib/ai` read units from labels and typed text, and do not change.

| Surface | File | In the United States |
|---|---|---|
| Edit meal amounts | `lib/domain/meals/meal-edit/meal-edit-format.ts:17`, `meal_edit_format.dart:14` | `170 g` becomes `6 oz`, `355 ml` becomes `12 fl oz` |
| Portion ruler and readout | `components/logging/feed/meal-entry/portion/portion-display.ts:47`, `tape/vessel-tape.tsx:75`; `lib/features/logging/logic/portion/portion_display.dart:51`, `portion_piece_body.dart:46`, `portion_ruler_control.dart:32` | oz or fl oz; ruler marks need their own steps |
| Bowl and glass sizes | `lib/features/logging/logic/portion/vessel_data.dart:55`–`130`, web `VESSEL_FAMILIES` | `300 ml` becomes `10 fl oz`, rounded to whole fl oz |
| Plate sizes | `vessel_data.dart:85`–`106` | `25 cm` becomes `10 in`, with food units |
| Food search and manual add | `manual-meal-items.tsx:49`, `manual-amount-card.tsx:91`, `manual-search-page.tsx`; `manual_search_results.dart:137`, `manual_vessel_ruler.dart:106`, `manual_amount_card.dart` | amounts in oz, calories `per oz` in place of `per 100 g` |
| Barcode amount, serving, pack | `lib/domain/scan/amount.ts:176`, `lib/features/logging/logic/scan/amount.dart:37`, scan `amount/` widgets | oz or fl oz; lb from 16 oz; steps of 10 g or ml become 0.5 oz or fl oz |
| Text saved with a scanned pick | `lib/domain/barcode/service.ts:173`, `scan_purpose.dart:119` | unchanged, it is stored text. Prints a point in Vietnamese |
| Label review and editor | `lib/domain/scan/editor.ts:90`, l10n `logging.labelScan.basis.*` | unchanged, it copies what the package prints |
| Macros, alcohol, nutrients | `macro-scale.tsx:106`, `format.dart:14`, `cheat-slider-card.tsx:141` | g, mg, µg, as US labels print them |
| Calories | all | kcal |

### Number separators

- Settings on the web calls `toLocaleString()` with no language, so it follows the browser: `save-bar.tsx:63`, `target-hero.tsx:61`, `:69`, `:92`, `plan-controls.tsx:73`; also `goal-tuning.tsx:63` in onboarding.
- Shared meal image: `app/api/og/macro-card/[shareId]/_components/calorie-ring.tsx:76` uses the server's language.
- `lib/domain/logging/manual-logging.ts:31`, `lib/features/logging/logic/format.dart:44` and `portion_anchors.dart:38` always print a point.

### Checked and left out

- Push notifications contain no dates, times or units.
- Prices come from Apple, Google and Paddle in the store's own format.
- `lib/ai` already reads typed lb and oz, and does not change.
- Day keys (`2026-12-09`), the data export file, logs, the OpenAPI document and admin tools are for machines.
- Terms and other legal pages, and the iron-per-kg tables in `content/docs/*/tracking/nutrient-targets.mdx`, are written text about published figures.
- The production database was not read, so the number of people per country is unknown.

## The Home design canvas

It should show, for English in the US: Sunday first, `Saturday, December 12`, `Dec 2026`, and weight in lb. For Vietnamese in Vietnam: Monday first, `12/2026`, `9/12` on the chart, `68,4 kg`. Its date and week-start mocks already match; only the English weight changes, from kg to lb.
