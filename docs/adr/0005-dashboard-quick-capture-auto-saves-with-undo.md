# 0005. Dashboard quick capture saves automatically and retries the failed step

Status: Accepted (2026-12-02), amended 2026-12-13 and 2026-12-30

## Context

Dashboard and Circle share the Logging composer. Its Instant mode analyzes the submitted description, saves the staged meal and offers Undo. Dictation only fills the draft. An analysis can fail after the server has staged a row. A confirmation can fail on the client after the server has already saved the meal. Starting another analysis in the second case can incur another charge and create another meal.

## Decision

`createQuickLog` in `lib/domain/dashboard/quick-log.ts` owns one snapshot per bar. `useDashboardMealLog` in `hooks/dashboard/use-dashboard-meal-log.tsx` subscribes to it. Each handler, stream effect and promise advances only the snapshot it started from. The transition happens synchronously before a request starts. This prevents a second tap or a replayed effect from starting the same work twice, even before React renders. A retry creates a fresh snapshot so a late callback from the previous run cannot settle it.

- A submission captures the text, mode, chosen intensity, attempt ID, day and time. An analysis failure keeps that request for Retry. The attempt ID lets the server reuse any pending row.
- A cheat meal waits in review. A clarifying answer continues the same attempt on the same day. Only an explicit Save with the chosen levels and a staged analysis ID starts confirmation. Closing the sheet restores the draft. Sending the same draft again reopens its estimate without a new analysis.
- Once the Instant stream supplies a result and analysis ID, the bar constructs the confirmation once. It includes a new meal UUID, the original day, the parsed meal, the text and the staged timestamp, falling back to submission time if the stream omits it. Retry after a save failure sends that exact confirmation again. The shared mutation forwards the analysis ID and meal UUID to the server. Recovery after a lost reply depends on the server returning the owner's saved meal for that UUID when the pending row has already been consumed.
- A second surface can save or discard the pending analysis while the sheet is closed. When both the pending analysis and the caller's saved meal ID are absent, `confirmPendingMealAction` returns an empty meal. The bar asks the person to check Logging and offers **Analyze again**. Only an explicit retry or resubmission runs the analysis. It keeps the original draft, day, time, clarification and attempt. A replacement cheat estimate requires a new slider confirmation. Network errors and lost responses still retry the original save.
- Dashboard and Circle show save errors once in the bar. The warning and both actions wrap on narrow screens. Logging keeps its usual error toast.
- Dismissal, declined consent, a payment lock and an interrupted analysis return the draft. A payment lock also opens the paywall. The same text, mode and intensity resume the previous step. A change to any of them starts a fresh attempt. A restored draft seeds the field only when it mounts, so revealing a hidden page preserves local edits.
- Hiding the page under `<Activity>` aborts an unfinished analysis. A completed stream can still advance to saving on reveal. The confirmation settles through the `mutateAsync` promise even while the bar is hidden. The saving ticker takes precedence over analysis frames. The sidebar dims through `body[data-meal-streaming]` in `app/globals.css`.
- Success clears the draft and shows one Undo action. The toast lives outside the page's query provider. Its action uses the same query client and binds deletion to the saved meal and original day, even after midnight.

## Consequences

The bar keeps a failed confirmation while the original save can still succeed. If the server reports that the estimate is gone, the bar forgets the stale confirmation and keeps the original analysis request. Recovery is local to the mounted bar. A full reload discards this state.
