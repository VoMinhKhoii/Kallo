# 0035. Logging or deleting a weight refreshes the nutrition queries

Status: Accepted (2026-12-02)
Code: `hooks/weight/use-weight-mutations.ts` (`useLogWeight`, `useDeleteWeightLog`), `lib/domain/nutrition/catalog/reference-targets.ts` (`applyBodyWeight`)

## Context

Some micronutrient targets scale with body weight. `applyBodyWeight` in `reference-targets.ts` adjusts a target by a per-kilogram rule, and the iron target follows the latest weigh-in.

## Decision

`useLogWeight` (on settle) and `useDeleteWeightLog` (on success) invalidate `nutritionKeys.all` as well as `weightSummaryKeys.all`.

## Consequences

Dropping the nutrition invalidation as unrelated to weight leaves the nutrition page showing an iron target computed from the previous weight until its cache goes stale.
