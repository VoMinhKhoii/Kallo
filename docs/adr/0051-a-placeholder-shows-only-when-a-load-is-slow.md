# 0051. A loading placeholder shows only when a load is slow

Status: Accepted (2026-12-31)
Code: `apps/mobile-flutter/lib/shared/widgets/feedback/loading/` (`LoadGate`, `LoadSwap`, `AsyncLoad.swap`), `apps/mobile-flutter/lib/theme/kallo_motion.dart` (`loadWait`, `loadKeep`), `components/shared/placeholder/` (`useLoadGate`, `LoadSwap`, `Bone`), `app/globals.css` (`.late-bone`)

## Context

Production answers a day in 92 ms at p50 and 285 ms at p95 (Cloud Run, app user agent, 7 days to 2026-12-29). A placeholder drawn on the first frame was therefore on screen for a few frames and gone, on almost every load. The owner tried both versions side by side and picked this one.

## Decision

- Grey marks appear after 0.4 s. Once they appear they stay for at least 0.4 s, so they never flash. Text that is known from the start still shows at once ([ADR 0050](0050-placeholders-are-built-from-the-real-screen.md)).
- Switching days answers the tap at once, on Home and on Log. The new day's title and its dials at zero are the answer. The dials run when the numbers arrive, and the grey marks follow the same 0.4 s wait.
- When the user switches groups on the app's Circle, what was on screen stays for those 0.4 s.
- Home no longer fades its day in, on either platform.
- In the app a placeholder that was seen dissolves over 0.2 s. On the web it is replaced.
- Buttons that are saving, the "Searching…" lines and the AI analysis are not loads of this kind. They answer the tap at once.

## Consequences

Home and Log first kept the old day on screen for up to 0.4 s, like Circle. On a phone the owner felt that as a tap that did not register (2026-12-31).

A new loading state goes through `AsyncLoad.swap` or `LoadSwap` in the app, and `LoadSwap` or `useLoadGate` on the web. A web `Bone` waits by itself, in CSS, so route `loading.tsx` files and `<Suspense>` fallbacks follow the wait without JavaScript. They cannot follow the 0.4 s minimum, because React decides when a fallback leaves.

When one web placeholder replaces another (the route's, then the page's own), the second reads how long marks have been on screen and continues from there. A dialog's own load passes `alone`, because the marks on screen belong to the page behind it. Without that the marks blink out for another 0.4 s.
