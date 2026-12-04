# 0007. The AI transports ask for consent themselves, and a decline hands the feed back to the caller

Status: Accepted (2026-12-02)
Code: `hooks/meals/analysis/use-stream-analysis.ts` (`useStreamAnalysis`, `send`, `analyze`), `hooks/meals/analysis/use-streaming-terminal-effects.ts` (`useStreamingTerminalEffects`), `hooks/meals/feed/use-feed-submit.ts` (`handleSubmit`), `hooks/meals/feed/use-confirm-handlers.ts` (`handleRefineMeal`), `hooks/meals/feed/use-clarify-handlers.ts` (`handleCheatClarify`), `hooks/meals/entry/use-nutrition-ocr.ts` (`useNutritionOcr`, `scanLabel`)

## Context

App Store guideline 5.1.2(i) requires the user's consent before their data goes to a third-party AI provider. Two web transports send user data there. Every meal analysis is one POST to `/api/analyze-meal`, whether it starts from a submit, a refine, a clarify or the dashboard bar (`hooks/dashboard/use-dashboard-meal-log.tsx`). Every label photo goes through `scanNutritionLabelAction`.

The server refuses with `ai_consent_required` when it has no consent on record. That can happen after the browser already saw consent, when the user withdrew it on another device or the page was stale.

## Decision

Each transport is the one place that asks on its own behalf, through the `AiConsentGate` it receives. Every caller goes through `analyze()` or `scanLabel()`, so no entry point reaches the provider without the gate.

### Meal analysis

`analyze()` calls `aiConsent.ensure()` before every request. It reads `aiConsent.consented` first: when consent was not on record, a `true` from `ensure()` means the user tapped "Continue" just now (`askedNow`).

When the server refuses for consent, `send()` returns `consentRequired` and commits nothing to state, because the caller may re-ask and re-send. `analyze()` asks once more with `aiConsent.onRequired()`. "Continue" re-sends the same request, and "Not now" ends the run without asking again.

Once consent was granted during this attempt (`consentGranted`: the re-send, or a first send where `askedNow` is true), a consent refusal is an ordinary error with a toast. Asking again could loop, and settling it as "Not now" would drop the meal silently. That is why the `resent === 'consentRequired'` branch at the end of `analyze()` never runs.

"Not now" sets the stream status to `consentRequired` and resolves `consentDeclined`. Nothing was sent. The caller that started the run (a submit, a refine or a clarify) takes back exactly what it added to the feed. On `consentRequired`, `useStreamingTerminalEffects` only clears `streamingMsgId` and resets the stream. It deletes no card, opens no paywall and shows no toast.

The feed callers each take back only what they added:

- A submit (`useFeedSubmit`) removes its own user message and streaming card and puts the words back in the composer. An earlier, answered exchange stays.
- A refine (`handleRefineMeal`) removes only the correction card it added. The meal it would have replaced, and every other card, stay as they were.
- A clarify (`handleCheatClarify`) puts the card back exactly as it was rendered, asking its question again. It never removes the card, because the card is the user's existing one and the clarify did not add it.

### Label scans

`scanLabel` asks with `aiConsent.ensure()` first and resolves null on "Not now", sending nothing. A refusal carrying the action's typed `ai_consent_required` code asks again with `aiConsent.onRequired()`, and "Continue" re-sends the same photo once.

## Consequences

A second path to `/api/analyze-meal` or `scanNutritionLabelAction` that skips these hooks could send a meal or a photo to the AI provider without consent.

If the terminal effect deleted the streaming bubble by id on `consentRequired`, a declined clarify would take the clarify's existing cheat card with it. If a refusal after "Continue" resolved as `consentDeclined`, the meal would leave the screen as if the user had said "Not now". Resolving `notStaged` with an error keeps the meal on screen, with the toast.

The cases are pinned in `hooks/meals/feed/__tests__/consent-decline.test.ts`, `hooks/meals/feed/__tests__/use-feed-submit.test.ts`, `hooks/meals/analysis/__tests__/use-stream-analysis.test.ts` ("never loops", "a refusal right after the first Continue") and in the `consentRequired` block of `hooks/meals/analysis/__tests__/use-streaming-terminal-effects.test.ts`.
