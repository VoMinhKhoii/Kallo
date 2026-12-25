# 0016. A day total with a gap is a floor, and the under-logging notices stay down when they would mislead

Status: Accepted (2026-12-02)
Code: `hooks/meals/feed/use-feed-day.ts` (`incompleteTotals`, `markedComplete`), `hooks/meals/feed/use-feed-controller.ts` (`showPartialDayNotice`, `yesterdayPromptDismissed`)

## Context

A saved meal can have an unknown value for calories or a macro. The feed shows day totals on a dial, a "this day looks partly logged" notice on past days, and a once-daily "yesterday looks under-logged" prompt on today.

## Decision

A meal with an unknown value still counts what it knows. `incompleteTotals` marks each total that has a gap, and the dial shows that total as a floor with `≥`. Hiding the whole summary over one blank used to throw away every value that was known.

The partial-day notice stays down when the calorie total has a gap, because a total missing a meal's calories would read as under-logged when it is not. It also stays down when the user attested the day is fully logged (`markedComplete`).

Dismissing the yesterday prompt is session-scoped state in the feed controller. The feed stays mounted across date navigation, so the dismissal survives clicking through to yesterday and back, and a hard reload re-arms the once-daily nudge.

## Consequences

Treating a gap as zero shows a wrong total as if it were exact. Hiding the summary over a gap removes numbers the user can trust. Showing the partial-day notice on a calorie gap, or after the user marked the day complete, nags them about a day that is fine.
