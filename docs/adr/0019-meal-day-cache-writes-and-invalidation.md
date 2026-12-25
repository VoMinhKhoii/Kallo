# 0019. Meal writes update the day cache by key prefix, and a pre-save fetch never lands last

Status: Accepted (2026-12-02)
Code: `lib/domain/meals/save/save-choreography.ts` (`applyOptimisticMeal`, `reconcileSavedMeal`, `rollbackOptimisticMeal`, `settleMealSave`), `hooks/meals/mutations/use-confirm-meal.ts` (`useConfirmMeal`), `hooks/meals/mutations/use-save-manual-meal.ts`, `hooks/meals/mutations/use-duplicate-meal.ts`, `hooks/meals/mutations/use-delete-meal.ts` (`useDeleteMeal`), `hooks/meals/mutations/use-update-meal.ts` (`useUpdateMeal`), `hooks/meals/feed/use-feed-invalidation.ts` (`handleAnalysisComplete`, `handleBarcodeSuccess`), `lib/domain/meals/query-keys.ts` (`loggingDayKeys`, `dailyMealsKeys`)

## Context

A day's meals are cached twice. The logging page's ring reads `useLoggingDay`, cached under `loggingDayKeys.byUserDateOffset`, a 4-element key that ends in the timezone offset. The dashboard's ring reads `useDailyMeals`, cached under `dailyMealsKeys.byDate`. The timeline sidebar reads per-day totals from `['meal-dates']`, and the nutrition page caches one overview per (range, dayScope) selection under `nutritionKeys.all` with a 5-minute `staleTime`.

Saving a meal has many moving parts: an optimistic insert, a server commit that cannot be aborted, and those two rings reading two different queries. The saved meal's numbers also differ from the optimistic estimate, because the server applies goal adjustment.

A day fetch that started before a write read the pre-write snapshot. If it resolves after the write, it puts the old day back: the saved meal disappears from the ring, or a deleted meal or discarded card comes back. That fetch can be a first load, a window-focus or `staleTime` refetch, or the heal refetch of an earlier save.

## Decision

### Keys

Writes and invalidations use `loggingDayKeys.byUserDate`, the 3-element prefix of the registered key, and rely on TanStack Query's default prefix matching to reach it. Nothing passes `exact: true` there. Every write is scoped by the `originDate` the caller passes, never by a "today" the hook computes, so a quick save and undo stays on the right day across a midnight rollover.

### Saves (confirm, manual save, log again)

`useConfirmMeal`, `useSaveManualMeal` and `useDuplicateMeal` share the steps in `save-choreography.ts`. The meal id is minted on the client, so the optimistic card and the saved row share one id.

- `onMutate` (`applyOptimisticMeal`) cancels the day fetch, snapshots the cache and seeds the optimistic meal. It inserts into an empty day even when no pending row is cached, which is the normal state for the first meal of a day.
- `onSuccess` (`reconcileSavedMeal`) awaits cancels of both day queries, then overwrites the optimistic meal in place with the server's meal. It appends to the day's other meals, removes only the confirmed pending row, and keeps other pending rows. Because it writes after the cancel, it also puts the meal back if a stale read clobbered the cache during the save.
- When a day query's fetch was cut short by those cancels, the in-place write cannot hold meals that never loaded, so `reconcileSavedMeal` re-arms an active refetch after the write. The signals are: an entry with `undefined` data; an `undefined` logging-day entry in the `onMutate` snapshot (the optimistic seed hides the first load); `dayFetchCancelled`, which covers a second save cancelling the first save's heal; and a daily-meals query still fetching over defined but stale data.
- If the response has no `meal` (a version-skewed server), `reconcileSavedMeal` refetches both day queries actively.
- `onError` restores the snapshots, so the ring returns to its earlier total with no phantom meal.
- `onSettled` (`settleMealSave`) cancels and then invalidates both day queries and `['meal-dates']`: `refetchType: 'none'` after a success, active after an error. It invalidates rather than refetching only active queries, so the dashboard's daily-meals query is marked stale while it is unmounted and refreshes when it is shown again. `useConfirmMeal` also invalidates `['recent-cheat-occasions']`, so a newly saved cheat occasion shows in the "log it again" chips, and `relogCandidatesKeys.all`, because a confirmed meal gains an occurrence and re-ranks in the relog picker.

### Analysis complete, barcode saves and the nutrition overview

When an analysis completes, `handleAnalysisComplete` invalidates the day with `refetchType: 'none'`. The pending card already renders from the local streamed message, and a background refetch there would capture the pre-save snapshot and could resolve after a confirm. The confirm's settle reconciles the day with the server.

After any meal write, the nutrition overview is invalidated by the `nutritionKeys.all` prefix with `refetchType: 'none'`. The nutrition page is not mounted on the feed and refetches on its next visit.

The barcode flow saves directly, without the confirm mutation and its cancel and optimistic steps. `handleBarcodeSuccess` therefore cancels any in-flight fetch of both day queries first, and only then invalidates both, plus `['meal-dates']`.

### Edits and deletes

`useUpdateMeal` cancels the day fetch before the edit lands, upserts the server's meal by id into both caches, and invalidates `['meal-dates']`. An edit recomputes `meals.calories_kcal`, and the timeline sidebar's per-day total reads from that cache.

`useDeleteMeal` (the dashboard's delete) cancels both day queries, then drops the meal from the logging-day cache and the dashboard's daily-meals cache. On failure it restores both and refetches the logging day actively, because the snapshot it restores was taken after the cancel and is `undefined` when an initial load never landed.

`useDiscardPending` cancels the day fetch before it drops a discarded card from the cache.

## Consequences

Adding `exact: true` to a `byUserDate` call matches nothing, and the day view and the yesterday prompt show stale totals after a relog.

Any write that skips its cancel, or invalidates before the cancel finishes, lets a pre-write fetch land last: a saved meal leaves the ring, a deleted meal comes back, or the ring sits at zero until a manual refresh. A background refetch on analysis complete has the same effect on the next confirm.

Dropping a re-armed heal undercounts the ring. The test cases are concrete: a day with a never-loaded meal of 300 and a new save of 480 must show 780, and two back-to-back saves of 480 over that day must show 1260.

Refetching only active queries on settle leaves the dashboard on its cached empty day after a meal is logged from the logging page. Without the `['meal-dates']` invalidation on edit, the card shows the new calories while the sidebar keeps the old ones. Without the nutrition invalidation, the nutrition page shows pre-log numbers for up to 5 minutes, and cached selections of different ages read as the day-scope toggle changing numbers on its own.

These regressions are invisible to the per-hook unit tests. `hooks/meals/mutations/__tests__/save-flow-rings.test.tsx` and `save-flow-inflight-heal.test.tsx` drive the real hooks and a real `QueryClient` against an in-memory server and assert the rendered totals on both rings. The unit tests in the same folder (`fixtures.ts` registers the day under the 4-element key on purpose) and `hooks/meals/feed/__tests__/use-feed-invalidation.test.tsx` pin the cancel-before-invalidate order.
