import { z } from 'zod';
import { graphemePrefix } from '@/lib/core/text/grapheme-prefix';
import {
  explicitMassSchema,
  sizeModifierSchema,
  stateHintSchema,
} from './portion-evidence';

/**
 * What Call 1 writes into the card-retrieval query fields. The one definition:
 * the field descriptions below and the decomposition prompt both read it (the
 * provider's slim schema strips descriptions, so the prompt copy is the one
 * the model sees).
 */
export const CARD_QUERY_RULES = {
  queryEn:
    'Plain English description of the exact food as eaten, keeping every specific the text states (brand, variety, cut or part, skin, fat level, processing such as canned/dried/smoked/pickled/powder/juice, sweetened or not, cooked state and method) and adding only what the dish clearly implies (e.g. the beef in "phở tái" is thin-sliced lean raw beef). Do not invent other details. 3–15 words.',
  nameVi:
    'The natural Vietnamese name of that food with diacritics (restore them if the user typed without).',
} as const;

const LONGEST_NAME = 200;

const nameText = () =>
  z
    .string()
    .min(1)
    .overwrite((value) => graphemePrefix(value, LONGEST_NAME));

/**
 * V2 Call 1 ingredient — pure decomposition. Notably absent: `grams`,
 * `weightBasis`, `expectedState`. Those move to Call 2 where the LLM sees
 * the matched DB row and can reason with full context (eliminates the
 * Call-1-grams-ambiguity that forced the convertCookedToRaw fudge in v1).
 *
 * `cookingMethod` defaults from the dish. Mixed-method dishes must use the
 * per-ingredient override on `decomposedIngredientV2Schema.cookingMethod`.
 */
export const decomposedIngredientV2Schema = z
  .object({
    rawName: nameText().describe(
      'Ingredient name in the user\'s language as written or inferred from the user input (e.g., "ức gà", "chicken breast", "nước dùng").'
    ),
    canonicalName: nameText().describe(
      'Disambiguated food-composition vocabulary name used for DB matching.'
    ),
    // Card-retrieval query strings (lib/ai/matching/cards/). Placed right after
    // the names so they stream early enough for the embedding prewarm.
    // Optional in the stored shape (fixtures, cached decompositions predate
    // them); `mealDecompositionV2CallSchema` makes Call 1 always emit them.
    queryEn: nameText().optional().describe(CARD_QUERY_RULES.queryEn),
    nameVi: nameText().optional().describe(CARD_QUERY_RULES.nameVi),
    cookingMethod: nameText()
      .optional()
      .describe(
        'Actual cooking method for this ingredient when it differs from the dish default. Use this override for every differing ingredient in a mixed-method dish (for example: boiled noodles, fried tofu, raw herbs). Otherwise omit it and inherit the dish method.'
      ),
    stateHint: stateHintSchema
      .optional()
      .describe(
        'Hint extracted from the user\'s text. "raw_weight" when the user explicitly said the weight was measured before cooking ("cân sống", "raw weight", "before cooking"); "cooked_weight" when they pinned to as-eaten ("đã nấu xong cân", "after cooking"); "unspecified" or omit when neither — Call 2 infers from cooking method.'
      ),
    // Legacy: kept so stored decompositions still parse. Call 1 no longer
    // writes it (see `mealDecompositionV2CallSchema`).
    stateNote: z.string().max(80).optional(),
    // ---- Structured quantity evidence (Phase 3, NLP-shaped) --------------
    // Extraction ONLY. The LLM never computes grams here — the server-side
    // portion resolver turns (count × unitToken × sizeModifier) into a grams
    // band scoped to a food concept + locale. Omit every field the user did
    // not actually express.
    count: z
      .number()
      .nonnegative()
      .finite()
      .optional()
      .describe(
        'Numeric count the user gave for this item/ingredient (e.g. 2 for "2 bánh bao", 3 for "3 lát"). 0 is VALID and meaningful — extract it verbatim when the user typed zero ("0 fried chicken"); the server clarifies. Omit only when no count was stated.'
      ),
    unitToken: z
      .string()
      .min(1)
      .max(24)
      .optional()
      .describe(
        'Verbatim unit/counter word the count applied to, in the user\'s language ("bánh bao", "cái", "lát", "slice", "cup", "tô", "xiên"). Omit when no unit word was used.'
      ),
    sizeModifier: sizeModifierSchema
      .optional()
      .describe(
        'Size cue the user typed for the unit ("nhỏ"→small, "vừa"→medium, "lớn"→large, "small"/"large"). Omit when unspecified.'
      ),
    explicitMass: explicitMassSchema
      .optional()
      .describe(
        'Set ONLY when the user typed an explicit weight for this one food — never a weight typed for a whole dish split into several ingredients. `basis` is the physical mass basis: gross_as_served for a named bone-in/shell-on object, edible for a boneless/peeled/fillet form, otherwise unknown. Cooking state belongs in stateHint. Never invent a mass.'
      ),
    statedKcal: z
      .number()
      .positive()
      .finite()
      .optional()
      .describe(
        'Calories the user typed for this one food of a dish with several. Set by the server from the meal text (`grounded/text-checks`), never by Call 1.'
      ),
    prepNotes: z
      .array(z.string().min(1).max(60))
      .max(6)
      .optional()
      .describe(
        'Short verbatim user-typed preparation modifiers that change macro density for the SAME food (NOT identity changes, NOT quantity, NOT weight basis, NOT ingredient removals). Examples: ["bỏ da", "bỏ mỡ"], ["nước trong"], ["không dầu"], ["extra oil"]. Omit when there is nothing to add.'
      ),
  })
  .strict();

const dishCountSchema = z
  .object({
    count: z.number().nonnegative().finite(),
    unitToken: z.string().min(1).max(24),
  })
  .strict()
  .nullable()
  .describe(
    'How many of this WHOLE dish the user ate, when the dish splits into several foods: "2 burgers" → count 2, unitToken "burger"; "2 tô phở" → 2, "tô"; "nửa dĩa cơm chiên" → 0.5, "dĩa". Its ingredients then describe ONE unit of the dish. null when no count was typed for the whole dish, and for a dish of one food, whose count stays on the food.'
  );

/**
 * The dish and meal shapes are built from the ingredient shape, so the stored
 * schema and the schema Call 1 fills (`mealDecompositionV2CallSchema`) differ
 * only where their ingredient schemas do, and in `dishCount`: Call 1 must
 * write it (null when absent), a stored meal may lack it.
 */
function dishSchemaOf<I extends z.ZodType, C extends z.ZodType>(
  ingredient: I,
  dishCount: C
) {
  return z
    .object({
      name: nameText().describe(
        'User-facing dish name (e.g., "bún bò Huế", "cơm", "thịt kho").'
      ),
      cookingMethod: nameText().describe(
        "Free-form default cooking method for the dish in the user's language. It applies only to ingredients without their own cookingMethod override."
      ),
      // Legacy: kept so stored decompositions still parse. Call 1 no longer
      // writes it (see `mealDecompositionV2CallSchema`).
      cuisineNote: z.string().optional(),
      vesselToken: z
        .string()
        .min(1)
        .max(16)
        .optional()
        .describe(
          'Verbatim vessel/container word the WHOLE dish was served in ("tô", "chén", "dĩa", "ly", "bowl", "plate", "cup", "mug"). Set only when the user quantified the DISH by a vessel; never invent.'
        ),
      vesselSize: sizeModifierSchema
        .optional()
        .describe(
          'Size cue attached to the dish vessel word ("tô nhỏ"→small). Omit when unspecified.'
        ),
      dishCount,
      servedMassG: z
        .number()
        .positive()
        .finite()
        .optional()
        .describe(
          'Grams of this WHOLE dish as served that THIS user ate, when the user typed a weight for the whole dish (their share of it when they shared it: "a third of a 900g tray" → 300). Omit when no weight was typed for the whole dish.'
        ),
      statedKcal: z
        .number()
        .positive()
        .finite()
        .optional()
        .describe(
          'Calories the user typed for this whole dish, from a label or a menu ("160kcal sữa chua" → 160; their share when they ate part of it). Omit when the user typed no calories for it. Never estimate calories.'
        ),
      ingredients: z
        .array(ingredient)
        .min(1)
        .describe('Internal ingredient breakdown for DB matching'),
    })
    .strict();
}

function mealSchemaOf<D extends z.ZodType>(dish: D) {
  return z.object({
    isFood: z
      .boolean()
      .describe(
        'Whether the input describes recognizable food or meal items. false for gibberish, non-food, or unrelated text.'
      ),
    mealItems: z
      .array(dish)
      .describe(
        'Meal decomposed into user-facing items with ingredient breakdown. Empty array when isFood is false.'
      ),
    mealSlot: z
      .enum(['breakfast', 'brunch', 'lunch', 'dinner', 'snack'])
      .nullable()
      .describe(
        'Classified meal slot if confident (Sáng→breakfast, Trưa→lunch, Tối→dinner, Bữa phụ→snack, Brunch→brunch), null if uncertain'
      ),
  });
}

export const decomposedDishV2Schema = dishSchemaOf(
  decomposedIngredientV2Schema,
  dishCountSchema.optional()
);
export const mealDecompositionV2Schema = mealSchemaOf(decomposedDishV2Schema);

export type StateHint = z.infer<typeof stateHintSchema>;
export type SizeModifier = z.infer<typeof sizeModifierSchema>;
export type ExplicitMass = z.infer<typeof explicitMassSchema>;
export type DecomposedIngredientV2 = z.infer<
  typeof decomposedIngredientV2Schema
>;
export type DecomposedDishV2 = z.infer<typeof decomposedDishV2Schema>;
export type DishCount = NonNullable<DecomposedDishV2['dishCount']>;
export type MealDecompositionV2 = z.infer<typeof mealDecompositionV2Schema>;

/**
 * The schema Call 1 is asked to fill: the stored shape with the card-retrieval
 * query strings required, so the model always writes them. Its output is a
 * valid `MealDecompositionV2`.
 *
 * It leaves out the two free-text notes. Each optional field slows Claude's
 * first compile of a new schema: with both notes it took 125 s cold, without
 * them 25 s. `stateNote` only echoed the user's words, which Call 2 reads in
 * the meal text itself; `cuisineNote` was read by nothing downstream. For the
 * same reason `dishCount` is required and nullable here, not optional.
 */
export const mealDecompositionV2CallSchema = mealSchemaOf(
  dishSchemaOf(
    decomposedIngredientV2Schema
      .omit({ statedKcal: true, stateNote: true })
      .required({ queryEn: true, nameVi: true }),
    dishCountSchema
  ).omit({ cuisineNote: true })
);

/**
 * What Call 1 returns: a `plan` written first — each dish and the single foods
 * it is made of, implied ones included — then the decomposition. The plan is
 * reasoning only; the decomposition stage drops it.
 */
export const decompositionCallSchema = z.object({
  plan: z
    .string()
    .describe(
      'One short line per dish or drink: the dish, then the single foods it is made of, including implied ones.'
    ),
  ...mealDecompositionV2CallSchema.shape,
});
