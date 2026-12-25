# 0014. A natural-language refine supersedes the meal it corrects

Status: Accepted (2026-12-02)
Code: `hooks/meals/feed/use-confirm-handlers.ts` (`handleRefineMeal`, `handleConfirmMeal`, `replacedMealByMsgIdRef`), `hooks/meals/feed/use-meal-card-actions.ts` (`replaceOldMeal`)

## Context

A user can correct a saved meal in plain words ("it was a small bowl"). The correction runs the analysis again, and the result has to replace the saved meal. Two saved meals for one eaten meal would double the day's totals.

## Decision

`handleRefineMeal` reuses the streaming surface: a fresh pending card streams in exactly like a new log. The analysis reads the whole meal again, so the message is the meal's text with the correction as a same-line aside, `${base} (${correction})`, and decomposition keeps the dish context. The server caps messages at `MEAL_TEXT_MAX_LENGTH`. When the original text, the correction and the 3 joining characters would exceed it, the original is truncated so the analysis is never rejected. The request carries `inheritLoggedAt: meal.loggedAt`, which keeps the corrected meal at the original's instant and slot.

`replacedMealByMsgIdRef` maps the refine's streaming-message id to the saved meal it replaces. When that card is confirmed, `handleConfirmMeal` calls `replaceOldMeal` on the old meal so the correction supersedes it.

`replaceOldMeal` is a silent delete with no undo toast. The corrected meal has already saved, and the correction is the user's intent, so an "undo" there would confuse. It drops the meal from the day cache and calls the server only when the meal was still in the cache; a meal a racing delete already removed would only produce a spurious error toast. On a server failure it stays silent when the message says the meal does not exist (`'không tồn tại'`), because another path already deleted it and the data is correct. Any other failure really left a duplicate, so it shows `deleteError` and refetches the day so the original resurfaces and the user can remove it by hand.

## Consequences

Without the bookkeeping, confirming a correction stacks a second meal on the day. With an undo toast, a user who taps it ends up with both meals.

Sending the full text plus correction without the length budget makes long meals fail validation when corrected. Dropping `inheritLoggedAt` moves the corrected meal to the current time.

The not-found check matches the Vietnamese server message text. A change to that message turns a harmless race into an error toast and a refetch.
