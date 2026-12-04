# 0033. Transient results reset when an Activity-hidden page is shown again, not when it hides

Status: Accepted (2026-12-02)
Code: `hooks/ui/use-reset-on-reveal.ts` (`useResetOnReveal`)

## Context

With Cache Components, a page the user navigated away from stays mounted under React `<Activity>` and is hidden. A hide cleanup runs once, as the page is hidden. A submission still in flight at that moment can settle afterwards and set its "sent", "Saved" or error state while the page is hidden, and nothing clears it before the user comes back.

Activity re-runs effect setups when a hidden tree becomes visible again (React 19.2 `reappearLayoutEffects`, also in the canary Next bundles), and a layout-effect setup runs before paint.

## Decision

- `useResetOnReveal` runs `reset` in a layout effect on every reveal and skips the first mount, so stale results never paint.
- A first layout effect refreshes `latestReset` on every render. Layout effects run in order, so on a reveal the refresh lands before the reset effect reads it, and `reset` always sees the latest render's values.
- `reset` should clear transient results only, such as confirmations and errors, and leave drafts alone. In React Strict Mode's development double-mount it also runs once on mount; the transient state is empty then, so that is harmless.

## Consequences

Resetting on hide misses results that settle while the page is hidden, and the user comes back to a stale "Saved" or error. Using `useEffect` instead of `useLayoutEffect` shows the stale state for a frame before it clears.
