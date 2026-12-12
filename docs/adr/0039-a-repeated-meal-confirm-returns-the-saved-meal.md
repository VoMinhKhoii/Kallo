# 0039. Recover a saved meal when a confirm response is lost

Status: Proposed (2026-12-12)

## Context

The client can send a meal ID with a confirmation (ADR 0013). If the transaction commits and the response is lost, a retry finds no staged analysis. The saved meal may still exist.

## Decision

In `lib/actions/meals/confirm-and-save.ts`, try recovery only when the owner-scoped delete returned no staged analysis. Require a client meal ID and a saved row owned by the caller. Otherwise keep the existing validation error. Apply the same viewer permissions as on the first response.

In `lib/actions/meals/persisted-meal-loader/persisted-meal-loader.ts`, read that row under a shared lock in the confirmation transaction. A delete and reuse of the ID must wait until the item and share reads finish. The day view uses the same row mapper in a read-only repeatable-read transaction. This gives all three reads one snapshot without locking every meal on the day.

A live analysis still goes through the normal insert. If the ID collides, the transaction rolls back and preserves the pending card and any invitation. Barcode, label and web scan retries stage fresh rows. Their existing one-shot wrapper cleans up that temporary row and signals `MEAL_ALREADY_SAVED` for an owned conflict. Returning an ordinary success here could attach a different label image to the old meal.

## Consequences

First saves need no extra lookup. Day reads now pay for a transaction and reserve one connection through hydration. A replay returns the current saved meal, including subsequent edits. Meals do not record the originating analysis ID, so a missing analysis and an owned meal ID establish ownership only. Clients must reuse the original ID to recover a lost response.
