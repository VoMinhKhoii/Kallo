# 0017. The default logging mode follows the user's entitlements until they pick one

Status: Accepted (2026-12-02)
Code: `hooks/meals/feed/use-logging-mode.ts` (`useLoggingMode`)

## Context

The composer has three logging modes: Instant (`normal`), Manual and Cheat meal. Instant needs AI analysis. For a free user under enforcement, Instant would only send them to /pricing on their first submit. The entitlement query may still be in flight on the first render, and while it is, `locked` returns false.

## Decision

Until the user picks a mode, the mode is derived on every render: Instant for anyone who has AI analysis, Manual for a free user whose `ai_analysis` is locked. It is derived rather than seeded into state so it follows the entitlement query as it lands. An explicit pick then wins for the rest of the session, even if entitlements change underneath it.

## Consequences

Seeding state from the first render would freeze a free user on Instant, because `locked` is false while the query is in flight, and their first submit would open the paywall. `hooks/meals/feed/__tests__/use-logging-mode.test.ts` covers the late-landing entitlements and the pick that stands.
