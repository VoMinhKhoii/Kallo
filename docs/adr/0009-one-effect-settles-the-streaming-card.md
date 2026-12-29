# 0009. One effect settles the streaming card, and its one-shot guards are written before any state update

Status: Accepted (2026-12-02)
Code: `hooks/meals/analysis/use-streaming-terminal-effects.ts` (`deriveTerminal`, `Terminal`, `useStreamingTerminalEffects`), `hooks/meals/feed/use-feed-controller.ts` (`handlePaymentRequired`)

## Context

An analysis stream settles in one of four ways:

- `meal`: a precise `result` with a durable `analysisId`.
- `cheat`: a full cheat `cheatSpec` with a durable `analysisId`.
- `cheat-clarify`: a cheat spec carrying a `clarifyingQuestion` and no `analysisId`. This is the vague-input fallback, and the client has to ask again.
- `error`: a fatal `error`.

Three racing effects used to finalize the streaming card. React strict mode re-runs an effect with the same committed state, so each settle needs a guard that fires once.

## Decision

`deriveTerminal` is a pure classifier. It takes the settled stream and the guard state and returns one `Terminal` descriptor, or null when nothing should fire. It writes no refs and has no side effects, so the four branches stay exclusive and can be traced by hand. One effect then runs the shared epilogue exactly once per transition: clear `streamingMsgId`, patch the card with the descriptor's `patch`, reset the stream, scroll.

The guards:

- `meal` and `cheat` are deduped on `analysisId` through `lastAnalysisIdRef`, and only they call `onAnalysisComplete`.
- `error` is deduped on the error string through `lastErrorRef`. Callers clear that ref before the next `analyze()` (`useClarifyHandlers` and `useConfirmHandlers` do), which re-arms it for a retry.
- `cheat-clarify` has no id. Its one-shot is the null `streamingMsgId` and the `reset()` the epilogue applies.

The effect writes both refs synchronously, before any state update, so a strict-mode re-run sees the guard and bails.

The finished card takes the server's `loggedAt` as its timestamp, not the browser clock the card was opened with. On a past day the server puts the meal after that day's latest meal, and a save builds the optimistic meal from this time. The test case: logged at 12:46 for an earlier day whose last meal was 16:05, the server stamps 16:06, and the card follows.

On a pre-stream 402 (`paymentRequired`) a second effect drops the streaming bubble without an error toast and opens the paywall. The paywall is a page, not a dialog over the feed, and the composer was cleared on submit. So the feed controller's `handlePaymentRequired` takes the whole unanswered exchange off the feed (`retractExchange`) and puts its words back into the composer, whose draft storage keeps them while the user is on pricing. The effect calls `onPaymentRequired` with the bubble's id before it drops the bubble, so the controller's update queues while the bubble is still in the feed.

## Consequences

Splitting the settle back into several effects, or writing a ref after the state update, lets a strict-mode re-run toast an error twice or call `onAnalysisComplete` twice.

Using the browser clock puts a meal logged for a past day at today's time of day, out of order with that day's meals, and the saved meal inherits the wrong time.

Dropping the bubble before `onPaymentRequired` runs leaves `retractExchange` looking for a bubble that is already gone, and the user's words are lost on the way to pricing. `hooks/meals/analysis/__tests__/use-streaming-terminal-effects.test.ts` pins the order ("hands the paywall the streaming id before dropping the bubble") and the server stamp.
