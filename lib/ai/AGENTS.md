# AGENTS.md: the AI meal pipeline (`lib/ai`)

Read this before changing anything under `lib/ai/`. The root `AGENTS.md` still applies. What each folder and file does is in `docs/ARCHITECTURE.md` under "`lib/ai/`". Before touching `analyzeMealV2`, the matching cascade or the Gemini wrapper, also read `docs/superpowers/specs/2026-05-08-pipeline-latency-budget.md`. Reviewers: `docs/REVIEW_RULES.md` separates code bugs from food judgment.

## The run, in order

Every typed text, cheat meals included, is screened beside the reader (`pipeline/input-screen/`): Gemini Decision 2, a model that returns probabilities and writes no text, scores whether it attacks the software or holds no food, and a high score on either ends the run as "not a meal". When it fails, Haiku answers instead, and when both fail the meal is refused with "try again". Nothing is staged before the verdict. New prompts take typed text only through `wrapUserMealTextAsData`, in the user message, never in the system prompt (the cheat estimator still has to move). [ADR 0043](../../docs/adr/0043-typed-text-is-screened-and-never-trusted.md) holds the red-team results; run the red-team eval ("AI evals" on the team's Google Drive) after a prompt change.

The route resolves `meal_pipeline_v3` once through `lib/flags/flags.ts`. Enrolled users get the single call (`pipeline/single-call/`): one call to the configured reader (Opus by default) reads the whole meal, then Haiku checks which food rows really match. [ADR 0040](../../docs/adr/0040-one-opus-call-reads-the-meal.md) holds the pricing tiers and the measurements. Everyone else gets the grounded pipeline, steps 1 to 7:

1. `runPreciseAnalysis` in `pipeline/precise-analysis.ts` starts the plain read and calls `analyzeMealV2` in `pipeline/grounded/orchestrator.ts` directly. Provider fallback happens within a call in `provider/claude/routing.ts`. To roll back the analyzer, restore the previous Cloud Run revision (`docs/GOOGLE_CLOUD_RUN.md`).
2. **Call 1** decomposes the meal text into items and ingredients, with no grams. `pipeline/grounded/text-checks/` then holds its answer to the text: a weight, a calorie figure or a count stays only when the user typed it.
3. **Matching** (`matching/`) starts per meal item while Call 1 still streams (`matching/streamed-matching.ts`). Card vector search runs in the container from the search artifact the deploy builds (`matching/cards/search-index/`), degrading to the in-memory lexical card index when unavailable.
4. **Portions** (`portion/`) pin grams only from a weight the user typed for one food, scaled to their share when shared, or from a package size. Every other portion is Call 2's estimate.
5. **Call 2** sits behind the provider-agnostic `GroundedEstimator` seam (`pipeline/estimator/`). It gives a verdict per ingredient and bounded macros. Beside it, the candidate selector (`pipeline/grounded/call-two/selector/`) re-ranks the same candidates against the user's words, and `call-two/fill-omitted.ts` asks once more for foods Call 2 left out.
6. **Review and rescue.** `pipeline/grounded/review.ts` checks Call 2's picks. `pipeline/grounded/rescue/` re-runs a rejected ingredient, or a mixed dish logged as one ingredient, as its own mini-meal and replaces it with the single foods it splits into.
7. **Typed facts end the run** (`text-checks/typed-facts.ts`). The precise path then holds the meal near a plain read of the text (`pipeline/precise-analysis.ts`, `pipeline/plain-read/`).

## Rules an edit must keep

- A weight typed for a whole mixed dish is never pinned on one part. Call 1 writes it on the dish as `servedMassG`, and that dish's free parts are scaled to add up to it as the last review step (`pipeline/resolve/served-mass.ts`).
- Typed parts never move, in the served-mass step or in the plain-read hold. A dish gets the calories the user typed for it; its grams stay.
- A count of the whole dish ("2 tô phở", "nửa dĩa cơm chiên") is the dish's `dishCount`, and its parts describe one unit. A part keeps a count only for an amount typed for that part.
- The selector overrides Call 2's pick only on the same raw or cooked state.
- `runPreciseAnalysis` is the one entry shared by the streaming route and the offline page captures, so a captured number is the app's number. Do not add a second path.
- The single call’s answer schema has no optional field and no vessel field. Parts carry finite signed `g/k/p/c/f` values that are clamped to zero after parsing, plus `adj`; internally the mark is `adjusted`. Typed weights scale each part’s numbers with its grams. Only identity-accepted tier-1 rows price macros and carry a source id; tier 2 keeps model macros with row micronutrients, and tier 3 is unmatched. Typed calories and the goal band still apply last.
- The plain read counts only the person's share of shared food, and is told their country's bowl of rice only when the text names rice (`plain-read/mentions-rice.ts`).
- Call 2 chunks run against a wall-clock deadline and degrade to unresolved. A failed chunk is retried as two halves. A rescue mini-meal is waited for only briefly past Call 2.
- An instance's database pool is small (2 by default, 8 in prod on the transaction-mode pooler), so matching sends one batched query at a time while Call 1 streams and flushes the queue when Call 1 ends.
- `pipeline/grounded/call-two/fast-path.ts` (fully grounded simple meals skip Call 2) is unwired on purpose and tracked separately. Do not delete it.

## Switches

- `SINGLE_CALL_PIPELINE_ENABLED=false` turns the single call off and sends typed meals through the grounded pipeline, the plain read and the hold. Otherwise the rollout controls enrollment. Offline captures and missing or unreadable settings use the environment default (on). The single call needs `ANTHROPIC_API_KEY`.

- `PIPELINE_MODEL_PROFILE=haiku`: both calls run on Claude Haiku 5.5, falling back per call to Haiku on Vertex, then Gemini (`createPipelineLlm` in `provider/provider.ts`; setup in `docs/GOOGLE_CLOUD_RUN.md`). Gemini is the default.
- `INPUT_SCREEN_ENABLED=false` turns the input screen off.
- `CANDIDATE_SELECTOR_ENABLED=false` turns the selector off.
- `DISH_RESCUE_ENABLED=false` turns the dish rescue off.

Timeouts, chunk sizes and tolerances live beside the code that uses them (`grounded/call-two/modes.ts`, `estimator/chunk-policy.ts`, `grounded/rescue/`, `plain-read/hold.ts`). Read them there; a number copied here would go stale.
