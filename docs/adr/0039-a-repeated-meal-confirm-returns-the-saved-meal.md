# 0039. A repeated meal confirm returns the saved meal

Status: Accepted (2026-12-11)
Code: `lib/actions/meals/confirm-and-save.ts` (`confirmAndSaveMealAction`), `lib/actions/meals/persisted-meal-loader/persisted-meal-loader.ts` (`loadOwnMeal`, `hydrateMeals`), `lib/domain/meals/confirm-staged.ts` (`confirmStagedMeal`)

## Context

The client mints the meal id before it confirms, so the optimistic card and the saved row share one id (ADR 0013). A confirm can commit while its answer is lost: the tab is hidden, the phone drops the connection. The client then retries with the same meal id.

Before this record the server gave three different answers to that retry. The AI confirm had already consumed its staged analysis, so it failed with "already saved or missing". The barcode, label and scan saves stage a fresh analysis per try, hit the primary key on insert, and a wrapper turned that conflict into `MEAL_ALREADY_SAVED` when the caller owned the meal. A direct caller with a staged row still present got a plain `CONFLICT`. Clients had to know which answer meant "it is saved".

## Decision

One rule, inside the action. Right after the staged analysis is consumed, when the request names a meal id and the caller already owns a meal with that id, the action returns that meal in the shape a first confirm returns. It does this whether or not a staged analysis was still there. Everything else is unchanged: no meal id, an unknown id or no staged analysis fails as before, and an id that belongs to another account still ends in `CONFLICT` from the insert, which says nothing more about other accounts than it did.

The lookup uses the transaction's own handle. The connection pool is small, and a second connection inside an open transaction can deadlock it.

The day loader and the replay share one loader (`hydrateMeals`), so a replayed meal cannot drift from what the day shows.

Two tries that overlap can both pass that check before either commits; the loser then hits the primary key. `confirmStagedMeal`, which wraps the one-shot saves that retry this way, answers that lost insert with the same saved meal when the caller owns it. It still discards the staged analysis when a confirm fails. The `MEAL_ALREADY_SAVED` code stays in the error catalogue because shipped iPhone builds check for it; the server no longer sends it, and a success answer is what those builds do with it anyway.

## Consequences

A retry of a save that landed is a success, on every save path, and inserts nothing. Bringing the conflict translation back gives the same event two answers again. Tying a replay to its analysis id is not possible today: a meal does not record the staged analysis it came from, so the rule is "same meal id, same owner".

A first confirm that sends a meal id pays one primary-key read.
