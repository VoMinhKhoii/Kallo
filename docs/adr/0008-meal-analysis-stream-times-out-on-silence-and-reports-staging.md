# 0008. The meal-analysis stream times out on silence and reports whether it staged

Status: Accepted (2026-12-02)
Code: `hooks/meals/analysis/use-stream-analysis.ts` (`INACTIVITY_MS`, `StreamAnalyzeInput`, `send`), `hooks/meals/feed/use-feed-submit.ts` (`handleSubmit`), `hooks/meals/feed/use-clarify-handlers.ts` (`handleCheatClarify`)

## Context

A meal analysis streams server-sent events from `/api/analyze-meal`. A wedged socket or proxy can leave that stream open with no frames and no close, and the card would spin forever. A slow LLM step is different: it still emits stage and item frames while it works.

Callers also need to know whether the analysis left a pending row on the server. A combined relog submit (free text plus staged picks) may only consume its picks once that row exists.

## Decision

`INACTIVITY_MS = 45_000` is a client-side backstop. When no frame arrives for 45 seconds and no terminal event has arrived yet, the watchdog aborts the request and the hook fails with "Analysis timed out", which the user can retry. Every frame re-arms it. Once a terminal event has arrived the watchdog is retired: the server only has to close the stream, and a slow close must not turn a finished analysis into a timeout. A user's `cancel()` aborts the same way but leaves `timedOut` false, so it stays silent.

`send()` returns `staged` only when an `analysis_complete` event arrived. An error, a clarifying question or an unexpected end returns `notStaged`. `useFeedSubmit.handleSubmit` passes that on as a boolean, which is also false for empty or invalid input and when a request is already in flight. In every false case the caller must not clear its staged relog picks, or they vanish behind a submit that produced no card to confirm.

A pre-stream 402 sets the status to `paymentRequired` instead of `error`, so the logging surface opens the paywall instead of a generic error toast.

Four request fields in `StreamAnalyzeInput` carry server contracts:

- `attemptId` stays the same across re-analyses of one card, so the server upserts the same staging row instead of orphaning the one before it. A submit mints it with the card (`useFeedSubmit`), and a clarify re-run reuses the card's id (`handleCheatClarify`). A clarifying-question spec stages no row, so there is nothing to supersede there, but a double-fired clarify would stage twice without a guard, and the shared id collapses that to one row. A refine is a fresh logging attempt with its own correction card, so it mints its own id (`handleRefineMeal`).
- `inheritLoggedAt` is the original meal's ISO timestamp on a natural-language refine, so the corrected meal keeps its timeline position and slot instead of being re-stamped to "now".
- `refs` are picks staged beside free text: a past dish, a past meal or a scanned product. Only `message` runs the AI pipeline. The server resolves the refs deterministically and merges them into the result before staging, so picked items are never re-analyzed.
- `displayText` is the composer's own sentence, which becomes the saved meal's label (`meals.raw_input`). `message` is that sentence with the picks cut out, so without `displayText` the server rebuilds the label by appending the picks, which reorders it. `useFeedSubmit` takes it as `label` and also uses it for the user message and the streaming card, so the card the user watches and the meal that is saved carry one label. A submit without picks uses the analyzed text.

## Consequences

Without the watchdog a dead connection spins forever. A much shorter window would trip on a slow step that is still making progress.

Counting any clean end as `staged` would let a clarify or an error consume the user's picks with no pending row to show for them.

A fresh `attemptId` per re-analysis leaves orphaned staging rows. Dropping `inheritLoggedAt` moves a refined meal to the current time, and dropping `displayText` reorders the label of every combined relog.
