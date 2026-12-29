# 0020. Marking a day complete waits for the server and refreshes every surface that reads completeness

Status: Accepted (2026-12-02)
Code: `hooks/meals/mutations/use-mark-day-complete.ts` (`useMarkDayComplete`)

## Context

"That's everything I ate" lets the user attest that a day the app thinks is under-logged is in fact complete, so it rejoins the trends at the calories actually logged. The mark is one-way: there is no un-mark route. Every other meal mutation in `hooks/meals/mutations/` is optimistic.

Completeness is read from three places: the logging day (the partial-day notice itself), the dashboard's daily-meals ring, and the nutrition overviews, whose averages and heatmap decide whether the day counts.

## Decision

`useMarkDayComplete` is not optimistic. Nothing claims the mark until the write lands. The refetched day's `markedComplete` is what takes the notice down, so the logging day is invalidated with an active refetch (no `refetchType` override), using the 3-element `byUserDate` prefix. The dashboard's daily-meals query is invalidated too. The nutrition overviews (`nutritionKeys.all`) and `['dashboard']` are not mounted from the feed, so they are marked stale with `refetchType: 'none'` and refetch on the next visit. A failed write shows `markError` and leaves the day as it was.

## Consequences

An optimistic flip would need a rollback as the only way back from a failed write, and for a moment the UI would claim an attestation the server never stored. The cost is one extra round trip on a rare, deliberate click.

Without the nutrition invalidation the heatmap keeps painting the day as set aside until something unrelated refetches it. `hooks/meals/mutations/__tests__/use-mark-day-complete.test.tsx` checks every surface is invalidated and the cache is untouched before the server answers.
