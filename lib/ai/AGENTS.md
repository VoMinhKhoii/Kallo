# AGENTS.md: the AI meal pipeline (`lib/ai`)

Read this before changing anything under `lib/ai/`. The root `AGENTS.md` still applies. What each folder and file does is in `docs/ARCHITECTURE.md` under "`lib/ai/`". Before touching `analyzeMealV2`, the matching cascade or the Gemini wrapper, also read `docs/superpowers/specs/2026-05-08-pipeline-latency-budget.md`. Reviewers: `docs/REVIEW_RULES.md` separates code bugs from food judgment.

## The run, in order

The route resolves `meal_pipeline_v3` once via `lib/flags/flags.ts` and shares the result with telemetry and `pipeline/precise-analysis.ts`. Enrolled users get **the single call** (`pipeline/single-call/`, [ADR 0040](../../docs/adr/0040-one-opus-call-reads-the-meal.md)): one Opus call returns dishes, each part’s grams and macros, and adjustment marks; the answer is put in Call 1’s shape and held to the text by the same text checks. Up to eight candidates per part are filtered and ranked for parallel Haiku identity checks on one fixed five-verdict schema. An accepted row that agrees on calories and all three macros prices the part; an accepted row outside the band supplies micronutrients and alcohol only, without a source link; no accepted row leaves the model’s macros and null micronutrients. See ADR 0040 for the measured three-tier revision. Steps 1 to 7 below are the grounded pipeline, which runs when the switch is off.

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
- `CANDIDATE_SELECTOR_ENABLED=false` turns the selector off.
- `DISH_RESCUE_ENABLED=false` turns the dish rescue off.

Timeouts, chunk sizes and tolerances live beside the code that uses them (`grounded/call-two/modes.ts`, `estimator/chunk-policy.ts`, `grounded/rescue/`, `plain-read/hold.ts`). Read them there; a number copied here would go stale.
