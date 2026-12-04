# 0005. Dashboard quick capture saves on its own, offers Undo, and retries under the same attempt id

Status: Accepted (2026-12-02)
Code: `hooks/dashboard/use-dashboard-meal-log.tsx` (`useDashboardMealLog`), `hooks/dashboard/use-dashboard-autosave.tsx` (`useDashboardAutoSave`), `components/dashboard/today/meal-trigger.tsx`, `app/globals.css` (`body[data-meal-streaming]`)

## Context

The dashboard input bar, and the Circle meal bar that reuses it, logs a meal without a confirm step. The bar streams the AI analysis, shows a one-line ticker, and saves the meal when the stream resolves. The user's way back is an Undo toast that deletes the meal.

A run can fail on the client after the server has already persisted its staging row, for example when the watchdog fires between the insert and `analysis_complete`. The confirm call upserts by `analysisId`, and the same `attemptId` produces the same `analysisId`.

## Decision

- `useDashboardMealLog` mints `attemptIdRef` on a fresh submit and reuses it on `onRetry`, so a retry upserts the row the first try persisted instead of orphaning it. A save that succeeds, a dismiss and a declined AI consent clear the id; an error leaves the id and the submitted text in place for the retry.
- `useDashboardAutoSave` saves once per `analysisId`. `onSaved` runs, and the stream resets, only after a successful save, so a failed save keeps the draft. `onError` releases the once-per-analysis guard so the retry can trigger the auto-save again.
- The Undo toast uses a custom `action` node rather than sonner's `{label, onClick}` form, so the button carries the `Undo2` icon and its hover style. Undo deletes the meal and dismisses the toast by hand.
- `restoredDraft` is an object (`{ text }`), and every restore makes a new one. The input restores on identity change, so handing back the same text twice still works.
- The saving frame of the ticker is set in `useDashboardMealLog` and outranks every other frame. `deriveStreamTicker` cannot produce it, because the analysis stream has already finished by the time the save runs.
- While a run is live the hook sets `data-meal-streaming` on `<body>`. The app sidebar lives outside the dashboard tree, and `app/globals.css` dims it from that attribute.

## Consequences

Minting a new attempt id on retry leaves orphaned staging rows. Clearing the draft or resetting the stream on a failed save loses the user's text, and keeping the guard after an error makes the retry silently do nothing. Passing `restoredDraft` as a plain string stops a second identical restore from reaching the input. Moving the saving frame into `deriveStreamTicker` has no effect, because that function never sees it.
