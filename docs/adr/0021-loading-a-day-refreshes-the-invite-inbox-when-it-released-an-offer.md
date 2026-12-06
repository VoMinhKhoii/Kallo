# 0021. Loading a day refreshes the invite inbox when the load released a friend's offer

Status: Accepted (2026-12-02)
Code: `hooks/meals/queries/use-logging-day.ts` (`loggingDayQueryOptions`), `lib/domain/social/query-keys.ts` (`mealShareInvitesKeys`)

## Context

Loading a logging day sweeps this user's staging cards that were abandoned for a week. A card staged from a friend's cheat offer hands that offer back when it goes. So a read can put an offer back in the invite inbox on the server, and the day response says so with `releasedInvites`.

The inbox query is watched continuously by the nav badge, so it never goes stale on its own. It keeps serving the empty list it cached before the offer came back.

## Decision

`loggingDayQueryOptions` invalidates `mealShareInvitesKeys.all` from inside its `queryFn`, only when the response has `releasedInvites`. It runs in the `queryFn` rather than in an effect on `data` because the flag describes this round trip: there it fires once per actual fetch, not on every cache read or re-render that hands back the same payload. The day is still returned as usual.

Discarding a staged card does the same unconditionally (`useDiscardPending`), because only the server knows whether that card came from an offer.

## Consequences

Without the invalidation, an offer the sweep handed back stays invisible in the inbox and the badge until something unrelated refetches it. Invalidating on every day load would spend an inbox request every time anyone opens a day, which is the overwhelmingly common case with nothing released. `hooks/meals/queries/__tests__/use-logging-day.test.tsx` covers both.
