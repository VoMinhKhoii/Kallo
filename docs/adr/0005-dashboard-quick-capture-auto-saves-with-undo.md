# 0005. Dashboard quick capture saves on its own, offers Undo, and retries under the same attempt id

Status: Accepted (2026-12-02)
Code: `lib/domain/dashboard/quick-log.ts` (`stepQuickLog`), `hooks/dashboard/use-dashboard-meal-log.tsx` (`useDashboardMealLog`), `hooks/dashboard/use-dashboard-autosave.tsx` (`useDashboardAutoSave`), `components/dashboard/today/meal-trigger.tsx`, `app/globals.css` (`body[data-meal-streaming]`)

## Context

The dashboard input bar, and the Circle meal bar that reuses it, logs a meal without a confirm step. The bar streams the AI analysis, shows a one-line ticker, and saves the meal when the stream resolves. The user's way back is an Undo toast that deletes the meal.

A run can fail on the client after the server has already persisted its staging row, for example when the watchdog fires between the insert and `analysis_complete`. The confirm call upserts by `analysisId`, and the same `attemptId` produces the same `analysisId`.

## Decision

- The bar is one state machine, `QuickLog` in `lib/domain/dashboard/quick-log.ts`, with four phases: `idle`, `analyzing`, `saving` and `failed`. Every phase after a submit carries the typed text and the attempt id, so neither lives in a ref beside it. `stepQuickLog` is pure, and an event a phase does not expect leaves the state as it was. `useDashboardMealLog` holds it with `useReducer`.
- A fresh submit mints a new attempt id. `retried` moves `failed` back to `analyzing` with the same text and the same id, so a retry upserts the row the first try persisted instead of orphaning it. A save that succeeds ends in `idle` with nothing handed back. A dismiss, a declined AI consent and a locked user (the analyze endpoint answered 402, which also opens the paywall) end in `idle` with the text handed back to the input.
- An analysis error and a failed save both end in `failed`, which keeps the text and the id for the retry. A failed save shows one dashboard string, because a server action's message can be masked in production and the shared mutation already toasts it.
- `useDashboardAutoSave` saves only while the phase is `analyzing` and the stream is done, and its first step moves the phase to `saving`. That phase is the once-per-analysis guard, so a re-render cannot save twice, and a retry after a failed save reaches `analyzing` again and saves again.
- The dashboard stays alive under `<Activity>`, and hiding it aborts a running analysis. `useStreamAnalysis` reports that abort as the outcome `aborted` when it happens, unless the inactivity watchdog fired or `analysis_complete` had already arrived, and the hook then sends `interrupted`. That moves `analyzing` to `idle` with the text and its attempt id handed back; no other phase reacts to it. The update lands while the page is hidden, so the bar is already idle when the user comes back. A run whose `analysis_complete` arrived before the abort stays in `analyzing`, and the auto-save saves it on reveal. Resubmitting the handed-back text unedited reuses that attempt id (`attemptIdForSubmit`), so the server upserts the row the cut-off run may have staged instead of leaving an extra card; an edited text gets a fresh id. The save settles from the `mutateAsync` promise rather than from per-call `mutate` callbacks, because those are dropped while the page is hidden and the bar would stay in `saving`.
- The Undo toast uses a custom `action` node rather than sonner's `{label, onClick}` form, so the button carries the `Undo2` icon and its hover style. Undo deletes the meal and dismisses the toast by hand.
- `restoredDraft` is an object (`{ text }`) carried by the `idle` phase, and every restore makes a new one. The input restores on identity change, so handing back the same text twice still works.
- The saving frame of the ticker is set in `useDashboardMealLog` from the `saving` phase and outranks every other frame. `deriveStreamTicker` cannot produce it, because the analysis stream has already finished by the time the save runs.
- While a run is live the hook sets `data-meal-streaming` on `<body>`. The app sidebar lives outside the dashboard tree, and `app/globals.css` dims it from that attribute.

## Consequences

Minting a new attempt id on retry leaves orphaned staging rows. Leaving `failed` for `idle` without handing the text back loses the user's text. Guarding the save with a ref instead of the phase brings back the bug where a failed save left no error row and no retry. Passing `restoredDraft` as a plain string stops a second identical restore from reaching the input. Moving the saving frame into `deriveStreamTicker` has no effect, because that function never sees it.
