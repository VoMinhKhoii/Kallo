# 0037. One Opus call reads the meal, with identity-checked three-tier pricing

Status: Accepted (2026-12-07), revised 2026-12-13
Code: `lib/ai/pipeline/single-call/` (`analyzeMealSingleCall`, `SINGLE_CALL_SYSTEM_PROMPT`, `singleCallAnswerSchema`, `readTypedAmount`, `holdAnswerToText`, `chooseRow`, `assembleSingleCall`, `createSingleCallStream`), `lib/ai/pipeline/precise-analysis.ts` (`runPreciseAnalysis`), `lib/ai/pipeline/config/single-call-flag.ts` (`isSingleCallPipelineEnabled`), `lib/ai/provider/claude/routing.ts` (`claudeCalls`), `lib/ai/provider/claude/structured-output.ts` (`leastThinking`)

## Revision: identity and incomplete rows (2026-12-13)

Haiku can reject every candidate. It checks the animal behind a stock and the base of a drink against the meal, even for a generically named part. In a replay of three meals it rejected fish broth for crab broth, beef stock for pork broth and milk coffee for matcha. Tier 1 links went from 43 to 42 in a separate sample of 48 tuning parts.

Rows without energy cannot enter the calorie ranking. A missing protein, carbohydrate or fat value limits an accepted row to Tier 2, behind rows with complete macros. A measured zero remains eligible for Tier 1. Precise request traces identify this path with version `single` and profile `opus`.

## Revision: identity checks and three tiers (2026-12-09)

The validated T2b design supersedes the original row-selection and macro-allocation decisions below. The existing feature switch still bypasses the single-call path entirely.

- Opus returns each part’s own `g/k/p/c/f` and a dish/part `adj` mark. Part numbers are finite without sign constraints; negatives are clamped after parsing so they do not trigger a second attempt. Frying oil is a separate part and home-mixed sauces split into base foods.
- Matching keeps the card index's eight candidates per part (the validation run asked for ten and received eight). Rows within 2× of the part’s calories (or within 10 kcal) are pre-ranked by their position in the filtered retrieval list plus a calorie-distance penalty. Haiku 5.5 checks the first five in parallel across all parts, with thinking disabled by the existing provider adapter. Every call uses the same five yes/no/absent slots.
- Tier 1 chooses the closest identity-accepted row agreeing on calories, protein, carbs and fat within 1.5×, with 10 kcal / 3 g slack. An adjusted part uses 1.15× and 10 kcal / 2 g. Macros, micronutrients and alcohol are row × grams, and the part is linked.
- Tier 2 keeps the closest accepted row as a micronutrient and alcohol base; the part keeps Opus’s macros and has no source id. Tier 3 keeps Opus’s macros, null micronutrients and no id, and is logged as unmatched.
- Dish totals sum their parts. Typed weights rescale each part’s numbers with its grams. Typed calories and the existing cut/bulk low-mid-high band remain authoritative exceptions.
- Identity calls use the nutrition timeout and stop by 45 seconds from run start, leaving time under the route’s 60-second limit. Failed or timed-out checks supply no rows; their flat ingredient indices and errors are recorded as run anomalies.
- The shared vessel resolver only assigns cups to liquids. When final grams are available, an unspecified size shows the nearest tier; an explicit size remains authoritative. Rice tiers scale the country’s bowl by 1 / 1.5 / 2.5 / 3.5; small and large rice bowls use the country band’s low and high endpoint as their base. Piece dominance excludes separate oil and coating parts.

The supplied sealed validation measured 342 meals: calorie miss 9.9%, protein 15.4%, carbs 10.3%, fat 15.4%; tier shares 86% / 9% / 5%, median total time 5.6 seconds and $10.15 per 1,000 meals. These are reference-study results, not a new production run. Tier-2 micronutrients remain approximate, and some preparation pairs remain erased or reversed by model variation.

The original rationale follows as historical context; its grams-only parts, energy-only selection and redistribution are superseded.

## Original context

A two-night study on 688 meals with official calories and macros (US survey meals, world dishes, chain orders) compared the grounded pipeline with single model reads. Tables are in the pull request that added this record.

- The grounded pipeline without its check missed calories by 16.1% on a typical meal. One plain Haiku call missed by the same 16.1%. The Sonnet check brought the shown number to 14.7%.
- One Opus 5.5 call at low effort that returns dishes, parts, grams and macros missed by 9.2% on the tuning half and 10.3% on the sealed half, against 14.9% and 14.6% for the pipeline with its check. Protein, carbs and fat improved by 6 to 9 points.
- Two runs of the same text landed more than 10% apart on 11% of meals, against 32% before. For protein it was 18% against 59%.
- Median time fell from 7.0 s to 3.7 s. Cost rose from about $5 to $7.64 per 1,000 meals.
- Turning the candidate selector or the dish rescue off made no measurable difference.

Three measurements shaped the answer format:

- Opus writes about 139 tokens a second and a JSON field costs about 8 tokens, so each field per dish adds about 60 ms. Call 1's schema with numbers added would have been slower than the old pipeline.
- The same answer written as plain lines was 0.4 s faster but unstable: 20 of 1,077 dish lines did not parse and repeat runs drifted more.
- A schema with four optional fields took 2.1 s longer on first use. With none it took 0.4 s.

With no model picking a row, the first-ranked food row is more than 2x off the model's calories for about 6% of foods (a drink powder for a drink, dry noodles for cooked). On typed-weight foods the model's calories missed truth by 6.7%; the first-ranked row times the typed grams missed by 14.7%, and keeping the row unless it was over 35% from the model missed by 11.9%.

## Original decision

`runPreciseAnalysis` runs one call when `SINGLE_CALL_PIPELINE_ENABLED` is not `false`. The grounded pipeline, the plain read and the hold stay in the code and run when the switch is off.

The call:

- Model `claude-opus-5-5` at `effort: 'low'`. Opus 5.5 rejects disabled thinking, so the Claude wrapper sends adaptive thinking for it. A failed call moves to Vertex, then to `claude-sonnet-5-5` on the same schema, then to Gemini.
- The answer schema has no optional and no nullable field apart from `mealSlot`. A dish carries the plain read's own working fields (`pieces`, `gramsEach`, `grams`, then protein, carbs, fat, calories), an English row query, a cooking method, and `amt`: the amount the person typed, copied word for word. Parts carry a name, a row query and grams only.
- The user message carries the rice-bowl line when the text names rice, and a scoped oil or broth line only for a non-default setting. It carries no country lines, because no measured prompt had them. An unscoped oil line raised grilled chicken with steamed broccoli by 21%.

What code owns:

- `readTypedAmount` reads `amt` with the readers the text checks already use. The answer is put in Call 1's shape and the existing text checks run on it unchanged, so a weight, a count or calories stay only when the person typed them.
- A typed weight locks the grams; the model's macros are scaled to it. Typed calories lock the dish's calories through the existing typed-facts step.
- A container comes from the typed word. A named soup, or a dish with a broth part, gets a bowl when no container was typed. The model has no vessel field: one that named the usual container produced 418 vessels where the old pipeline produced 118.
- `chooseRow` gives a single food the first candidate row whose energy at the model's grams is within 1.5x of the model's calories, or no row. For a mixed dish it checks the sum of its parts' first rows against the dish, then tries moving one part to a lower-ranked row, then one part without a row, then no rows.
- `assembleSingleCall` gives each part row x grams (a part without a row takes the dish's own density), then scales each nutrient so the parts add up to the model's dish numbers. Micronutrients, the source id and alcohol come only from parts that kept a row.
- Low and high values are a fixed band: fat plus or minus 10%, protein and carbs flat, calories following fat. That matches the old pipeline's median band (calories 1.037, fat 1.106), so the goal adjustment moves a number as far as it did before.
- A meal that matched without vector search logs `[single-call] matching ran without vector search`. The old pipeline did this silently.

`runPreciseAnalysis` still returns a hold. With the single call the meal is its own read, so the hold reports `within_band` with a factor of 1, or `no_calories`.

## Original consequences

Turning the switch off, or removing the Anthropic key, returns every meal to the grounded pipeline numbers above. The deploy workflow mounts the key whenever the switch is on.

Adding an optional field, a per-part macro or a vessel field to the schema costs latency on every meal (about 60 ms per field per dish) and, for optional fields, seconds on the first call after a deploy.

Letting the row price a typed-weight food again raises the typical miss on those foods from about 7% to 12% or more unless a model picks the row.

Widening the fixed band makes cut and bulk adjustments move shown numbers further than users have seen.

Known gaps at the time of writing: the sealed half ran before the typed-zero sentence was added to the prompt (the tuning half with it was unchanged at 9.2%); Vietnamese home meals show fewer portion pickers than the old pipeline, which sometimes added a container nobody typed; drinks typed in ounces lock about 4% low, as before; micronutrient accuracy was not measured, because the truth sets carry none.
