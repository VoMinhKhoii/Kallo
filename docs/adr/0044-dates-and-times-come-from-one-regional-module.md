# 0044. Dates, times and the week start come from one regional module, and the country decides them

Status: Accepted (2026-12-24)
Code: `lib/core/regional/regional.ts` (`resolveRegional`), `hooks/regional/use-regional.ts` (`useRegional`), `apps/mobile-flutter/lib/shared/regional/regional.dart` (`Regional`), `apps/mobile-flutter/lib/shell/regional/regional_country_scope.dart` (`RegionalCountryScope`), `scripts/data/regional/generate-regions.mjs`

## Context

Dates were written by about 50 separate formatters. The same day read `9/12` on the weight chart, `Dec 9` on Home and `9 Dec 2026` on Nutrition, and an American reads `9/12` as September 12. Vietnamese widgets put the month first. The clock was 24-hour on the widget and 12-hour in the app.

The platform formatters cannot settle this. `en-VN` is not a locale that `Intl` in Node 22 or Flutter's `intl` 0.20.3 knows, and both turn it into US English. For the same Vietnamese day `Intl` writes `Th 4` and Flutter writes `Thứ 4`.

## Decision

- **Language picks the words. The country of residence picks the order of day and month in English and the 12 or 24-hour clock.** Vietnamese always writes the day first. With no country, English dates and times follow the United States and Vietnamese ones follow Vietnam.
- English never shows a date as numbers only.
- Each platform has one module with one set of named formats: full day, day, short day, axis day, dated day, month, month name, month span, range, weekday, weekday initial and time. Both write their own words, so a browser or an OS update cannot change them.
- A date outside this year carries its year. An axis day never does, and a dated day always does; the subscription row uses the dated day.
- The country table comes from Unicode CLDR through `generate-regions.mjs`, which writes it for both platforms. Nobody edits it by hand. A profile holds the country's English name or, on older accounts, its two-letter code; both resolve.
- Both platforms run the same cases, `lib/core/regional/__tests__/cases.json`.
- **The week starts on the country's day** (Monday, Sunday or Saturday), or on the day saved in `user_profiles.week_starts_on`. Settings saves the pick only when it differs from the country's day, so someone who later moves still follows the new country. With no country it is Monday.
- The week start changes one set of numbers: Nutrition's `7d` range is the current calendar week, so its totals, averages and previous-week comparison move with it. `GET /api/v1/nutrition/overview` takes `weekStart`; without it the week starts on Monday, which is what installed apps expect.
- The heatmap API always answers Monday-first. Every cell carries its date, so each client regroups the weeks itself (`lib/domain/dashboard/heatmap-weeks.ts`, `apps/mobile-flutter/lib/features/dashboard/logic/heatmap_weeks.dart`, sharing `heatmap-weeks.json`). Installed apps label the rows themselves and would mislabel a reordered grid.
- Public pages have no reader to ask, so they use the language alone.
- The phone keeps the last country in a file, because the profile arrives after the first frame and every launch would otherwise start in US order and then switch. Signing out deletes it.
- The home-screen widgets draw the date themselves at midnight without the app. The snapshot carries `monthFirst` for them, and one written by an older app reads as month first.

`bun check:conventions` fails on a new `Intl.DateTimeFormat`, `toLocaleDateString`, `toLocaleTimeString`, `toLocaleString()` without a language, or Dart `DateFormat`.

## Consequences

Using a platform formatter again brings back two spellings of one day. Passing `en` plus a country to `Intl` looks right and prints US order for most countries.

A new language needs its weekday and month names in both modules, and cases for it.
