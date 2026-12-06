# 0022. Relog picks are resolved without the AI, through one normal-mode submit

Status: Accepted (2026-12-02)
Code: `hooks/meals/relog/use-relog-submit.ts` (`useRelogSubmit`, `selectionKey`), `hooks/meals/relog/use-relog-composer.ts` (`useRelogComposer`), `hooks/meals/feed/use-feed-controller.ts`

## Context

In normal (Instant) mode the user can type `/` in the composer and pick a dish or meal they logged before. The picked dishes live as tinted mention runs inside the composer text, so what the user typed around them is whatever survives `stripMentions`. A pick already has known nutrition, and re-analyzing it would cost an AI call and drift its numbers. Manual and cheat mode own the composer's slots themselves.

## Decision

`useRelogSubmit` is the one submit for normal mode, and every shape produces one review card that the user edits before saving:

- Text only, no picks: the ordinary AI analysis (`handleSubmit` from `useFeedSubmit`).
- Picks only, no free text: `stageRelogAnalysisAction` stages a deterministic relog analysis and the review card appears. There is no AI call and no spend, and nothing is written as a meal until the user confirms.
- Free text and picks: the free text alone is analyzed, with the picks as `refs`. The server merges the copied dishes into the result, so relogged items are never re-analyzed.

Relog is normal-mode only, because a third payload in manual or cheat mode would make submit ambiguous. The submit checks `enabled` itself as well as at the call site, because staged entries survive a mode switch (only their UI is hidden) and a caller that forgot the gate would relog dishes out of cheat mode. Outside normal mode it delegates to the plain submit, so the composer keeps one submit entry point. `useRelogComposer` gates `hasStagedRelog` and `isRelogEnabled` on the mode too: `hasStagedRelog` arms submit, and `MealInput` renders its `aboveSlot` in every non-manual mode, so an ungated staged list would show over the cheat composer. The draft is hidden, never cleared, so switching back to normal mode restores it.

When the plan does not include relog, picking is refused in `onSelect`: it opens the paywall and returns null, the picker's own "pick rejected" path, so the `/` token stays as typed.

### The combined submit

`handleSubmit` clears the textarea synchronously to show the streaming card, and that clear bypasses the textarea's change event. The picks are therefore consumed at the same moment as the text (`staged.consume('')`), or the staged list and the mirror would keep painting a sentence already sent. The composer text and the picks are snapshotted first. `handleSubmit` resolves to whether the analysis durably staged; on any failure (invalid text, an error, or a precise clarify that stages nothing) the composer comes back verbatim with its picks for a retry.

The restore replaces anything typed while the analysis was in flight, because the snapshot predates the submit. That is a chosen trade. A reference cannot be retyped (the picker has to be reopened and the dish found again), a sentence can, and the window is one failed analysis long. The Flutter composer restores the same way, so the two platforms lose the same keystrokes.

The label is the composer's own sentence in the order it was typed (`capRawInput(snapshot)`), and it rides the submit, so the streaming card, the review card and the saved meal carry one string. Rebuilding it as `[freeText, ...pickNames]` appended the picks, which reordered the sentence whenever a pick was not last.

### The pick-only submit

The attempt id is stable across retries of the same selection: `attemptIdFor` keys it by the sorted stage ids (`selectionKey`), and it is released once staging succeeds. The server upserts on `(user_id, attempt_id)`. Without the stable id, a stage that commits but loses its response leaves the composer untouched, the user resubmits, and one meal arrives as two cards to confirm. The ids live in a ref, not state: nothing renders from them, and they must not be stale inside an in-flight handler. Changing the selection mints a new id. `isStagingRelog` guards against a double fire.

`displayText` uses the same derivation as the combined label, so a submit is labelled the same way whether or not free text rode along. Without it the server joins the resolved names, which reorders the sentence. It is omitted, not sent empty, when the composer is somehow blank, because the contract requires a real sentence and the name join is the fallback.

Only after staging lands does the submit consume the picks, and only the ones it sent (`staged.consume(getText(), stageIds)`). Text the user typed around the picks stays theirs. On failure nothing is touched, so a dead reference can be dropped and retried without losing every pick.

## Consequences

Running picks through the AI path costs a call and changes numbers the user already trusted. Dropping the mode gate in the submit lets a leftover draft hijack a cheat-mode submit and relog dishes instead of running the cheat estimate.

Without the snapshot and restore, a failed combined submit loses the user's picks behind a submit that produced no card. A fresh attempt id per retry turns one lost response into a duplicate pending card.
