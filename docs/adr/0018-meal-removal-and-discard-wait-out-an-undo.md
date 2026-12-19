# 0018. Removing a meal or discarding a staged card waits out a 5-second undo, and "Log again" copies the meal

Status: Accepted (2026-12-02). [0041](0041-saved-meal-recovery.md) supersedes the saved-meal cache and retry behavior. The five-second Undo window and staged discard still apply.
Code: `hooks/meals/feed/use-meal-card-actions.ts` (`handleDeleteMeal`, `handleLogAgain`), `hooks/meals/mutations/use-discard-pending.ts` (`useDiscardPending`), `hooks/meals/mutations/use-duplicate-meal.ts` (`useDuplicateMeal`)

## Context

Mis-logged meals used to be permanent once removed: there was no way back from a wrong tap. A staged card the user discards can be one they were halfway through editing. Logging a meal again by re-typing its text would re-run the AI pipeline and give fresh, drifted numbers, and it would lose any manual edits the user made to the original.

## Decision

`handleDeleteMeal` drops the meal from the day cache at once, so the calorie ring and macro bars heal on screen, and shows a toast with an undo action for 5 seconds (`duration: 5000`). The server delete waits until the toast closes (`onAutoClose`, `onDismiss`). Undo only restores the cache snapshot, so nothing has to be inserted again. A failed server delete restores the snapshot and shows the error.

`useDiscardPending` gives an unsaved (staged) card the same 5-second undo. The card is hidden by analysis id (`hiddenAnalysisIds`) instead of being cut out of the message list, so undo just un-hides it and the local card keeps its in-progress edits. The server DELETE runs once when the toast closes; `onAutoClose` and `onDismiss` can both fire, so the commit guards itself. After the DELETE it drops both the local card and the server-pending twin, so neither comes back when the hide is lifted.

- `not_found` from the server means the card expired or was already saved, and either way it is gone, so it stays gone without an error. It may have been saved on another device or tab, so the day refetches at once (`refetchType: 'active'`) instead of on the next focus. After an ordinary discard the cache already shows the truth and nothing refetches.
- Only a thrown action error puts the card back, with `discardError`.
- `mealShareInvitesKeys.all` is invalidated after every discard: a card staged from a friend's cheat offer hands that offer back, and only the server knows whether this card was one.

"Log again" (`handleLogAgain`, `useDuplicateMeal`) asks the server for a deterministic copy of the meal's item rows on the viewed day, with no AI re-analysis, and reconciles it like a confirm. The optimistic card is a clone of the source under the new id. It checks `requirePremium('relog')` before the optimistic paint, so a refused relog leaves the feed untouched instead of flashing a card the server will reject. The clone's `share` is null: a re-log is a brand-new meal, not a carry-over of the source's share state, and it stays private until the save response says auto-share (off by default, a server-side preference) shared it.

## Consequences

Deleting on the server right away would mean undo has to insert the meal again. Cutting a discarded card out of the message list would lose its edits on undo. Treating `not_found` as a failure would bring back a card that no longer exists on the server.

Running "Log again" through the analysis would change the numbers of a meal the user already trusted. Checking the entitlement after the optimistic write shows a card that disappears a moment later. Copying the source's `share` would show the new meal as shared when it is not.
