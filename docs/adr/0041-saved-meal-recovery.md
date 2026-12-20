# 0041. Keep a meal hidden during Undo and verify uncertain writes by ID

Status: Accepted (2026-12-17)

Code: `hooks/meals/feed/use-meal-card-actions.ts`, `lib/domain/meals/save/meal-presence.ts`, `apps/mobile-flutter/lib/features/logging/logic/feed/meal_actions.dart`, `apps/mobile-flutter/lib/features/logging/data/mutations/persisted_meal_mutations.dart`

## Context

A day refresh can return a meal while the five-second Undo timer is still running. Restoring an old snapshot can also undo unrelated edits. A lost response to Log again can lead to a second copy if a retry uses a new ID.

## Decision

Filter held meals out of the Logging list and totals until Undo or a confirmed removal. Undo releases the hold without a delete. After a successful delete, web cancels stale reads and removes the row from the cache. Flutter refreshes the day before releasing the hold. If removal is uncertain, read the intended day to check whether the meal remains.

Log again uses one active attempt per account, day and source meal. After a lost response, check the server for the exact new ID. A conflict alone cannot confirm a save. A manual retry of an unresolved attempt reuses its ID. After success, a new tap creates a new copy.

The edit dialog keeps the draft until the response identifies the requested meal and reflects the requested gram changes and removals. Formatting the dish title leaves the stored name alone.

## Consequences

An uncertain write can require another read. The user can keep editing other meals while that check runs. Rolling back a failed copy must preserve those newer edits. The protection for an unresolved copy lasts while its in-memory attempt is available.
