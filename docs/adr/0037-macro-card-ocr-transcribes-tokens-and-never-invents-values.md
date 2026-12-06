# 0037. Macro-card OCR transcribes printed tokens and never invents a value

Status: Accepted (2026-12-06)
Code: `lib/ai/pipeline/estimator/macro-card-ocr/macro-card-ocr.ts` (`scanMacroCardWithGemini`), `lib/ai/pipeline/estimator/macro-card-ocr/raw-schema.ts`, `lib/ai/pipeline/estimator/macro-card-ocr/normalization.ts`, `lib/domain/nutrition/ocr/schema.ts` (`macroCardScanSchema`), `lib/domain/nutrition/ocr/image.ts` (`prepareOcrImageForModel`), `scripts/bench/macro-card-ocr/scoring.ts`

## Context

The Menu card scan mode reads the calorie and macro callout printed for one dish or drink: Soumaki, FitFood and café menus, meal-prep badges. These cards differ from a packaged Nutrition Facts table. Many print energy only (`137 kcal`, `1650 kJ`) with no protein, carbs or fat. Some print all three macros and no calories.

The call runs `claude-haiku-5-5` first through `createPipelineLlm`'s waterfall: Anthropic API, then Vertex AI Claude, then `gemini-3.1-flash-lite` at `MINIMAL` thinking. All three providers have to accept the same JSON Schema.

## Decision

- `raw-schema.ts` is one flat root object with no top-level `anyOf`, so Claude structured outputs and Gemini both accept it. The model returns transcribed string tokens (value and unit), never a computed number. The deterministic normalizer resolves units.
- `normalization.ts` keeps an unprinted nutrient `null`, never `0`. An empty unit means `kcal` for calories and `g` for a macro. A card counts as a usable scan only when it prints calories or all three macros. Anything else throws `NutritionLabelOcrError('no_label_detected')`. Calories are derived with 4/4/9 only when calories are unprinted and all three macros are printed.
- `macroCardScanSchema` accepts energy-only cards and macro-only cards. The packaged Nutrition Facts schema stays as strict as it was.
- `prepareOcrImageForModel` bakes the EXIF orientation into the pixels, drops EXIF and GPS metadata, and caps the longest edge at 1280px without enlarging small cards. It writes JPEG at q85. It does no grayscale or binarization, because both hurt multimodal model accuracy.
- `scanMacroCardWithGemini` reports the model that actually answered through `onModelResolved`, so `nutrition_label_images.model` names the fallback when the fallback answered.
- Benchmark fixtures store normalized ground truth, including 4/4/9-derived calories for macro-only cards, the same way `scripts/bench/macro-card-ocr/scoring.ts` scores them. A `0` returned for an unprinted nutrient fails both `allMatch` and `nullPreserved`.

## Consequences

A model that does its own arithmetic, or a normalizer that fills a gap with `0`, logs nutrients the card never printed, and the user cannot tell them from real ones. A root `anyOf` breaks one provider's structured output, so the waterfall's fallback fails too. Requiring all four values rejects every energy-only menu card, which is a large share of real cards.
