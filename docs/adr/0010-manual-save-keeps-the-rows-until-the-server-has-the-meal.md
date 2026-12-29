# 0010. A manual save keeps the user's rows until the server has the meal, with one toast either way

Status: Accepted (2026-12-02)
Code: `hooks/meals/entry/use-manual-submit.ts` (`useManualSave`, `useManualSubmit`), `hooks/meals/mutations/use-save-manual-meal.ts` (`useSaveManualMeal`)

## Context

A manual (Cronometer-style) meal is ingredient ids and grams that go straight to the save endpoint. The save is deterministic: no streaming analysis and no AI call. It runs through the optimistic save, so the card is in the feed before the server answers, and the mutation's `onError` (`rollbackOptimisticMeal`) takes the card back and toasts the failure. The phone sheets call `useManualSave` directly, and the md+ composer's rows go through `useManualSubmit`.

## Decision

`useManualSave` resolves once the server has the meal and then shows the success toast. On failure it rejects untouched, without its own error toast, because the rollback has already said why. The user sees one toast either way, and the caller can keep what the user built.

`useManualSubmit` sends only the complete rows (`completeItems`) and clears the composer only after the save lands. Its rejection handler is empty on purpose: the reason was already shown, and the rows stay for another try.

A blank name is sent as no name (`name.trim() || undefined`), because the save contract rejects an empty string.

## Consequences

Clearing the composer before the save resolves leaves the user with an empty composer and nothing to recover when the save fails. Adding an error toast in `useManualSave` shows two toasts for one failure; `hooks/meals/entry/__tests__/use-manual-submit.test.tsx` checks there is no second one. Sending `''` for an unnamed meal makes the save fail validation.
