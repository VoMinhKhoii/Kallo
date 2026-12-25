# 0005. Dashboard quick capture saves automatically and retries the failed step

Status: Accepted (2026-12-02), amended 2026-12-13

## Context

The dashboard and Circle use the same meal bar. It analyzes the description, saves the staged meal and offers Undo. An analysis can fail after the server has staged a row. A confirmation can fail on the client after the server has already saved the meal. Starting another analysis in the second case can incur another charge and create another meal.

## Decision

`createQuickLog` in `lib/domain/dashboard/quick-log.ts` owns one snapshot per bar. `useDashboardMealLog` in `hooks/dashboard/use-dashboard-meal-log.tsx` subscribes to it. Each handler, stream effect and promise advances only the snapshot it started from. The transition happens synchronously before a request starts. This prevents a second tap or a replayed effect from starting the same work twice, even before React renders. A retry creates a fresh snapshot so a late callback from the previous run cannot settle it.

- A submission captures the text, attempt ID, day and time. An analysis failure keeps that request for Retry. The attempt ID lets the server reuse any pending row.
- Once the stream supplies a result and analysis ID, the bar constructs the confirmation once. It includes a new meal UUID, the original day, the parsed meal, the text and the staged timestamp, falling back to submission time if the stream omits it. Retry after a save failure sends that exact confirmation again. The shared mutation forwards the analysis ID and meal UUID to the server. Recovery after a lost reply depends on the server returning the owner's saved meal for that UUID when the pending row has already been consumed.
- Dismissal, declined consent, a payment lock and an interrupted analysis return the draft. A payment lock also opens the paywall. Unchanged text resumes the previous step. Edited text starts a fresh attempt. In `components/dashboard/today/meal-trigger.tsx`, the restored text is a fallback for the locally edited value, so revealing a hidden page cannot overwrite edits.
- Hiding the page under `<Activity>` aborts an unfinished analysis. A completed stream can still advance to saving on reveal. The confirmation settles through the `mutateAsync` promise even while the bar is hidden. The saving ticker takes precedence over analysis frames. The sidebar dims through `body[data-meal-streaming]` in `app/globals.css`.
- Success clears the draft and shows one Undo action. The toast lives outside the page's query provider. Its action uses the same query client and binds deletion to the saved meal and original day, even after midnight.

## Consequences

The bar retains a failed confirmation until the user saves it or submits different text. Recovery is local to the mounted bar. A full reload discards this state.
