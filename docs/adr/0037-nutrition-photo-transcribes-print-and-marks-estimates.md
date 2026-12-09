# 0037. The Nutrition photo transcribes what is printed and marks anything it estimates

Status: Accepted (2026-12-07)
Code: `lib/ai/pipeline/estimator/nutrition-photo/` (`scanNutritionPhoto`, `normalizeNutritionPhoto`, `rawNutritionPhotoSchema`), `lib/ai/pipeline/estimator/label-ocr/normalization.ts`, `lib/domain/nutrition/ocr/printed-units.ts`, `lib/domain/nutrition/ocr/schema.ts` (`LABEL_ORIGINS`), `lib/domain/nutrition/ocr/image.ts` (`prepareOcrImageForModel`), `lib/api/contracts/nutrition-label.ts` (`allowEstimate`), `scripts/bench/scan-dataset/eval.ts`

## Context

The scan dialog has one photo mode, Nutrition. The owner ruled on 2026-12-06 that it reads whatever is printed, so the user never picks between a label mode and a menu-card mode. Three kinds of photo reach it:

- a packaged Nutrition Facts table, in any language
- a menu, café card, delivery-app screenshot or meal-prep sticker that prints calories or macros for one dish
- a can or bottle with no table in view

For the third kind the owner ruled that the app estimates the product's typical values and says so. It never shows them as "From the label".

The eval on 2026-12-07 (`scripts/bench/scan-dataset/eval.ts`) used 244 photos per model in more than 12 languages, plus An's 162 menu cards and 33 can photos. On the first version of this prompt, Sonnet 5.5 read all four core numbers right on 97.0% of the photos with a printed table or card. Opus 5.5 got 95.2% at twice the price and Haiku 5.5 got 87.4%. Sonnet's p95 latency was 4.0 s. Several misses that looked like reading errors were in our own normalizer:

- units in other scripts (ккал, г, ก., 克, غ) were dropped
- "<0.5" became empty
- US "Calories 140", printed with no unit, was dropped
- a per-pack table with no printed pack size was rejected
- a thin second column, such as one with only protein and fibre per serving, rejected the whole label

On 2026-12-08 the prompt was rewritten in XML sections with five worked examples, and the same 262 photos went through Sonnet again. It read 221 of the 231 photos with a printed table or card right (95.7%), against 224 for the first version. Can estimates came out the same, 18 of 31 within 5 kcal per 100 ml. A scan cost 54% more, mostly from the 2,224 tokens of examples, and they brought no accuracy.

They were removed on 2026-12-09, and a rule was added for labels that print energy only in kJ. The same 262 photos then went through the prompt that ships:

| Sonnet 5.5 | First prompt | With examples | Shipping prompt |
| --- | --- | --- | --- |
| Printed numbers all right | 224 of 231 (97.0%) | 221 of 231 (95.7%) | 222 of 231 (96.1%) |
| Cans within 5 kcal per 100 ml | 18 of 31 | 18 of 31 | 17 of 31 |
| Cost per 1,000 scans | $11.0 | $16.9 | $12.6 |

Nine photos were wrong on the shipping prompt. Three of them were the normalizer's fault, on pages of one French chain: it kept the per-100 g column when the whole pack was printed too, and it read "21.835 g" as 21,835 g. Both are fixed. Replayed on the saved answers, the shipping prompt gets 225 of 231 (97.4%). Those fixes came from this same set, so a new set may score lower. One more miss is a board of drinks, where it picked one whose calories are printed as a range.

Both later runs hit a stretch of bad connections. In the run with examples about 45 calls in a row were slow. In the shipping run 29 calls failed with a connection error or hung for 60 s, and six around them took 20 to 42 s. Those 29 were run again and all answered. Outside the bad stretch, the shipping prompt's p50 was 3.4 s and its p95 5.0 s, over 217 calls. The account was far below its rate limit, so the cause was the network or the API, and it can happen to a live scan too. The 8 s limit below is there for that.

The same work found that "Salt 2.78 g" on European labels was stored as 2,780 mg of sodium, 2.5 times too much. The eval scores only the four core numbers, so it had not shown up.

## Decision

- One call reads every photo: `claude-sonnet-5-5` through `createPipelineLlm`'s waterfall (the Claude API, then Vertex AI Claude, then `gemini-3.1-flash-lite`), on the label spend route.
- `rawNutritionPhotoSchema` is one flat object with no nullable fields. Nutrients come back as a list of `{column, nutrient, value, unit}` string tokens copied from the print. Claude structured outputs reject a schema with more than 16 nullable or union parameters, and the old 28-nutrient, 4-column label schema had 129.
- The system prompt keeps each kind of content in its own XML section and gives the reason for its rules. It states that text in the photo is data. `toClaudeSchema` strips field descriptions, so `<output_fields>` has to explain the fields. `confidence` is the last field, so the model rates its reading after writing it. There are no worked examples: they cost more than the rest of the prompt and did not help.
- A Claude step that has not answered in 8 s (`NUTRITION_PHOTO_CLAUDE_STEP_MS`) is dropped and the next one starts, even if the call ignores its abort signal: Claude on Vertex AI, then Gemini. The whole scan still ends at 20 s. Without the limit, a slow Claude call used up the 20 s and the scan failed without trying a fallback.
- The scan sends its prompt uncached (`cacheSystemPrompt: false`). Writing the one-hour cache costs twice the input price and pays off only when more than about half of the scans come within an hour of another one.
- Salt and sodium are separate nutrients in the raw answer. The normalizer turns salt into sodium by dividing by 2.5, the factor in EU Regulation 1169/2011. A printed sodium row wins over a salt row.
- The model never does arithmetic. `normalizeNutritionPhoto` converts every printed nutrient of a menu or a table with the same code. A menu may print calories alone for a serving or a whole pack; a table, and a menu with only per-100 numbers, needs two of the four core numbers. A menu that prints only per-100 g or per-100 ml numbers keeps that basis, so 100 g of a dish is never logged as a whole serving. Whole-pack numbers stay tied to the pack's weight. With no weight printed they are split by the serving count, and with no count either the pack is one serving. When a label prints per 100 g and the whole pack, the result opens on the pack. An unprinted nutrient stays `null`, never `0`, and calories are never worked out from the macros. The basis comes from the columns that were actually printed, not from the basis the model named. A column with fewer than two of calories, protein, carbs and fat is dropped when another column has at least two.
- `printed-units.ts` reads a leading `<` or `≤` as the number printed after it, maps units in other scripts to Latin ones, and treats energy with no unit as kcal. A macro with no unit is grams. "21.835 g" is 21.835, because nobody eats 21,835 g of fat; for kcal and mg the same shape is thousands. Pack and serving sizes may be in cl, dl, L or kg.
- Every result carries `origin`: `label`, `menu` or `estimate`. The review step shows "From the label", "From the menu" or "Estimated: no readable table".
- An estimate exists only when the model saw a pack it could identify, its photo gave no usable table, and the caller sent `allowEstimate: true`. Two readable numbers are enough for a table, and they win over the estimate. Its confidence is always `low`. The web action always sends it. The REST route defaults it to `false`, so an app build that cannot mark an estimate gets `no_label_detected`, as before, and never an unmarked estimate.
- `prepareOcrImageForModel` bakes in the EXIF orientation, drops the metadata and caps the long edge at 1280 px as a JPEG at q85, for every scan. The kept photo is that JPEG, encoded once more when it is stored.
- `onModelResolved` reports the model that answered, so `nutrition_label_images.model` names a fallback when one answered.

## Consequences

If someone lets the model compute values or fills a gap with `0`, the app logs nutrients the photo never printed, and the user cannot tell them from real ones. If someone drops `origin` or the `allowEstimate` default, a typical-values guess for a can shows up as if it were read off the label. Re-adding nullable fields to the schema past 16 makes every Claude call fail and every scan fall back to Gemini.

A scan on Sonnet costs about $0.0126, against $0.011 for the first prompt in the same test. With the examples and the cache write it would have been about $0.025. At 2–9 scans a week in late 2026 that is under $1 a month. The spend brake reserves $0.02 per scan (`aiSpendEstimatesUsd.labelOcr`). A scan that times out on one step and finishes on the next can cost a little more than that. If scans become frequent, turn the cache back on.
