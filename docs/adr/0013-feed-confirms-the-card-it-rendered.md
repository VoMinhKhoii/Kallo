# 0013. The feed confirms the card it rendered, and a live local card hides its server-pending twin

Status: Accepted (2026-12-02)
Code: `hooks/meals/feed/use-confirm-handlers.ts` (`handleConfirmMeal`, `handleConfirmCheatMeal`), `hooks/meals/feed/use-feed-messages.ts` (`useFeedMessages`), `hooks/meals/feed/use-clarify-handlers.ts` (`handleCheatClarify`)

## Context

A pending card on the feed comes from one of two places. A card streamed in this session lives in the controller's `messages` array. A card staged earlier, and loaded back from the server's `pendingConfirmations`, is rendered by `useFeedMessages` and never enters `messages`. The same analysis can exist in both forms at once: after a background refetch, the server returns the pending row for a card the user is still editing locally, and that local card holds slider levels and quantity edits in component state.

## Decision

`useFeedMessages` renders an analysis from its local streamed message while that card is alive, and hides the server-pending twin until the local card is confirmed or dismissed.

The confirm handlers take the message the card rendered and build the optimistic meal straight from it. They never look it up again in `messages`. Each handler guards first: without `parsedMeal` and `analysisId` (or `cheatSpec` for a cheat card) there is nothing to confirm. It then drops any local copy before calling `confirmMeal.mutate`, so the optimistic cache update in `useConfirmMeal` does not briefly show it as an unsaved card. For a server-loaded card that filter does nothing.

The meal id is minted on the client (`crypto.randomUUID()`). It is the saved row's primary key and an idempotency key, so the optimistic card and the refetched row share one React key and the card does not remount or fade in again after the save.

A cheat meal has no `ParsedMeal`. Its confirm sends an empty placeholder `parsedMeal`, and the optimistic card is built from the spec and the slider levels.

`handleCheatClarify` upserts the card it re-runs: it maps over `messages` when the card is there and appends it otherwise, because the clarify may come from a server pending row.

## Consequences

Rendering the server twin in place of the live card mounts a different React element and resets the user's slider levels or quantity edits mid-edit.

Looking the card up in `messages` misses every server-loaded pending card and silently drops its save. Filtering before the guard, with an `undefined` `analysisId`, would drop every message that does have one. A server-minted meal id makes the card remount and fade in again when the save lands.
