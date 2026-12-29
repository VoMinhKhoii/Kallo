# 0029. Meal sharing refreshes every cached day, sends explicit parts, and holds the send behind Undo

Status: Accepted (2026-12-02)
Code: `hooks/social/sharing/use-meal-share-invites.ts` (`useAcceptMealShareInvite`, `useStageCheatMealShareInvite`), `hooks/social/sharing/use-log-shared-meal.ts` (`useLogSharedMeal`), `hooks/social/sharing/use-share-meal-with-friends.ts`, `hooks/social/sharing/use-share-meal.ts`, `hooks/social/sharing/use-share-draft.ts` (`useShareDraft`), `hooks/social/sharing/use-share-submit.ts` (`useShareSubmit`), `hooks/social/responses/use-toggle-reaction.ts` (`useToggleReaction`)

## Context

A meal copied from a friend, by accepting an invite or by logging a visible share, lands at the source meal's instant: the same eating event seen from the recipient's diary. That is often an earlier day than today. A copy made from last Tuesday's post files on last Tuesday.

The web keeps meals in two caches. The logging feed reads `loggingDayKeys`, and the dashboard calorie ring reads `useDailyMeals(today)` through `dailyMealsKeys`. The date picker's timeline reads `['meal-dates', …]`, whose `staleTime` is 60 s.

Splits are counted in 20 parts (`TOTAL_PARTS`), as the 2026-09-16 meal share redesign spec sets out (`docs/superpowers/specs/2026-09-16-meal-share-redesign-design.md`). Twenty parts cannot express thirds, so the meter draws an even three-way split as 7/7/6 (35/35/30). `useShareDraft` is the web twin of `ShareMealDraft` in `share_meal_draft.dart`.

## Decision

- Accepting an invite, staging a cheat invite and logging a shared meal invalidate `loggingDayKeys.all` (and `dailyMealsKeys.all` where the meal lands in the diary). Both are prefix keys, so whichever day the copy landed on refetches.
- They also invalidate `['meal-dates']`. Without it the timeline has no dot for a day that had no entries before, the picker reads empty, and the toast says "logged" while the meal is nowhere the user thinks to look. For a cheat invite it matters more: taking the offer spends it, and the staged card on its own past day is the only way back to it. Staging also invalidates the day queries so the card is already cached when `/logging` mounts.
- `useLogSharedMeal` cancels in-flight `loggingDayKeys` and `dailyMealsKeys` reads before it invalidates them, so a read that started before the save cannot dedupe onto the refetch and clobber the logged meal. `hooks/social/sharing/__tests__/use-log-shared-meal.test.tsx` pins both caches and the cancel-before-invalidate order.
- A split rescales the logger's own meal down to their share, so `useShareMealWithFriends` invalidates both `loggingDayKeys.all` and `dailyMealsKeys.all`; otherwise the ring keeps the pre-split total until it goes stale. `useShareMeal` invalidates the day meals so each card seeds its share toggle from fresh server state.
- `submission` always sends `myParts` and `splits` for a split, even an untouched even one. The server's no-parts path divides 20 by 3 exactly, so the user would confirm 7/7/6 and the database would store another allocation.
- Adding the first friend starts an even split. Later friends take their floor from whoever can most afford it (`partsAfterAdd`), so adding someone never resets a hand-set split. `removeSeat` takes a meter index where seat 0 is the viewer, so friend `i` is seat `i + 1`.
- `useShareSubmit` sends nothing when the dialog closes. The request waits out a 5000 ms toast and is posted only when the toast closes without Undo, so Undo just drops it: no server round trip, and no friend is notified of a share that was taken back. This is the same shape as removing a meal (`use-meal-card-actions.ts`). sonner can fire both `onAutoClose` and `onDismiss`, so a `settled` flag makes the send happen once. A failure toast retries the same request, because the dialog and its draft are gone by then. The draft owns the wire format and the submit path never rebuilds it.
- `useToggleReaction` updates every mounted feed optimistically and, on failure, restores the snapshot it took in `onMutate`. Toggling back on error would invert any authoritative update that landed while the request was in flight.

## Consequences

Invalidating only today's key, or skipping `['meal-dates']`, files a copied meal on a day the UI does not show. Dropping the cancel lets a stale read overwrite a just-logged meal. Sending no parts for an even three-way split stores a different allocation from the one the user confirmed. Posting the share on dialog close makes Undo a second request and notifies friends of a share the user took back.
