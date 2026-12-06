# 0024. App nav links prefetch their tab's first data on intent, with the page's own query options

Status: Accepted (2026-12-02)
Code: `hooks/navigation/route-prefetch.tsx` (`RoutePrefetchProvider`, `useNavIntent`, `useRoutePrefetch`)

## Context

A tab's page used to start its TanStack reads only after it mounted. The user signals where they are going earlier than that: the pointer enters a nav link, the link takes keyboard focus, or a finger lands on it. Touch has no hover, and a touch start lands about 100 ms before the click.

## Decision

- `useNavIntent` wires `onPointerEnter`, `onFocus` and `onTouchStart` on a nav link to `useRoutePrefetch`, which calls `queryClient.prefetchQuery` for the tab's first reads: `/dashboard`, `/logging` and `/nutrition`.
- Each prefetch uses the page's own query options (`dailyMealsQueryOptions`, `weightSummaryQueryOptions('30d')`, `loggingDayQueryOptions`, `mealDatesQueryOptions`, `nutritionOverviewQueryOptions`), so the page finds the result under the same key. `prefetchQuery` skips anything still fresh, so hovering back and forth costs nothing.
- Only layout-independent reads are prefetched. The dashboard heatmap's range depends on the measured card width, so it still loads on mount.
- Outside `RoutePrefetchProvider` the context's default is a no-op, and links simply do not prefetch. A signed-out render (`userId` undefined) prefetches nothing.
- The tests observe the nutrition overview one layer down, at the HTTP request, because its query options call the fetcher inside the same module.

## Consequences

A prefetch built from hand-written keys or options that drift from the page's lands under a different key, and the page fetches again on mount. Prefetching the heatmap would guess a range from no layout and fetch the wrong span.
