import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  decimal,
  foreignKey,
  halfvec,
  index,
  integer,
  jsonb,
  numeric,
  pgSchema,
  pgTable,
  primaryKey,
  real,
  serial,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  vector,
} from 'drizzle-orm/pg-core';

// Reference to Supabase auth schema
const authSchema = pgSchema('auth');
const authUsers = authSchema.table('users', {
  id: uuid('id').primaryKey(),
});

export const userProfiles = pgTable(
  'user_profiles',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => authUsers.id, { onDelete: 'cascade' }),

    // Screen 2: Body Metrics
    weightKg: decimal('weight_kg', { precision: 5, scale: 2 }),
    heightCm: smallint('height_cm'),
    age: smallint('age'),
    biologicalSex: text('biological_sex'),
    activityLevel: text('activity_level'),
    tdeeKcal: smallint('tdee_kcal'),

    // Screen 2: Goal & Targets
    goal: text('goal'),
    aggression: decimal('aggression', { precision: 2, scale: 1 }),
    calorieTarget: smallint('calorie_target'),
    proteinTargetG: smallint('protein_target_g'),
    carbsTargetG: smallint('carbs_target_g'),
    fatTargetG: smallint('fat_target_g'),
    carbSplit: text('carb_split'),

    // Screen 1: Origin & Language
    countryOfOrigin: text('country_of_origin'),
    countryOfResidence: text('country_of_residence'),
    preferredLocale: text('preferred_locale').default('en'),
    weekStartsOn: smallint('week_starts_on'),
    // Off by default: a new account's meals stay private until the user turns
    // Circle auto-share on in Settings (KALLO-03). auto_share_updated_at is the
    // consent record — set on every change through setAutoShareToCircle, NULL
    // for an account that never touched the preference.
    autoShareToCircle: boolean('auto_share_to_circle').notNull().default(false),
    autoShareUpdatedAt: timestamp('auto_share_updated_at', {
      withTimezone: true,
    }),
    // App Store 5.1.2(i) consent to send meal text and label photos to the
    // third-party AI (Gemini on Vertex AI). NULL = never agreed or withdrawn:
    // every AI entry point refuses with `ai_consent_required` until the user
    // agrees through the one-time sheet (PUT /api/v1/profile/ai-consent).
    aiProcessingConsentedAt: timestamp('ai_processing_consented_at', {
      withTimezone: true,
    }),
    voiceReviewEpoch: uuid('voice_review_epoch'),
    // Meal reminders (docs/NOTIFICATIONS.md → "Reminders"): on by default, one
    // switch in Settings. `time_zone` is the IANA zone the mobile app reports with
    // its push registration — the reminder tick reads the user's local clock
    // from it, DST included. NULL until a device reports one, and a user with
    // no zone gets no reminders.
    mealRemindersEnabled: boolean('meal_reminders_enabled')
      .notNull()
      .default(true),
    timeZone: text('time_zone'),

    // Screen 3: Cooking Habits
    oilUsage: text('oil_usage'),
    defaultRicePortion: text('default_rice_portion'),
    // DEPRECATED: the sugar-in-braised-dishes preference was removed; no
    // code reads or writes this. The column and its CHECK stay until a
    // follow-up PR drops them, because the prod workflow applies
    // migrations before promoting the new revision — dropping it in the
    // same release would break the still-serving revision's SELECT.
    sugarBraised: text('sugar_braised'),
    defaultProteinPortion: text('default_protein_portion'),
    brothConsumption: text('broth_consumption'),

    // Portion defaults & onboarding progress
    onboardingStep: smallint('onboarding_step').notNull().default(0),
    onboardingCompletedAt: timestamp('onboarding_completed_at', {
      withTimezone: true,
    }),
    // When the user dismisses the onboarding nudge to its minimized pill
    // form. NULL = full nudge shown. Set = minimized pill shown.
    // Cleared (back to NULL) when the user clicks the pill to resume,
    // or implicitly when onboarding completes (the nudge unmounts anyway).
    onboardingMinimizedAt: timestamp('onboarding_minimized_at', {
      withTimezone: true,
    }),

    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Domain A: Application data shape constraints — Drizzle is source of truth
    check(
      'user_profiles_biological_sex_check',
      sql`${table.biologicalSex} IN ('male', 'female')`
    ),
    check(
      'user_profiles_activity_level_check',
      sql`${table.activityLevel} IN ('sedentary', 'light', 'moderate', 'very_active')`
    ),
    check(
      'user_profiles_goal_check',
      sql`${table.goal} IN ('cutting', 'bulking', 'maintaining')`
    ),
    check(
      'user_profiles_aggression_check',
      sql`${table.aggression} >= 0.1 AND ${table.aggression} <= 0.8`
    ),
    check(
      'user_profiles_onboarding_step_check',
      sql`${table.onboardingStep} >= 0 AND ${table.onboardingStep} <= 3`
    ),
    check(
      'user_profiles_oil_usage_check',
      sql`${table.oilUsage} IN ('minimal', 'normal', 'heavy')`
    ),
    check(
      'user_profiles_default_rice_portion_check',
      sql`${table.defaultRicePortion} IN ('small', 'medium', 'large')`
    ),
    check(
      'user_profiles_sugar_braised_check',
      sql`${table.sugarBraised} IN ('low', 'medium', 'high')`
    ),
    check(
      'user_profiles_carb_split_check',
      sql`${table.carbSplit} IN ('moderate_carb', 'lower_carb', 'higher_carb')`
    ),
    check(
      'user_profiles_default_protein_portion_check',
      sql`${table.defaultProteinPortion} IN ('small', 'medium', 'large')`
    ),
    check(
      'user_profiles_broth_consumption_check',
      sql`${table.brothConsumption} IN ('leave_it', 'some', 'finish_it')`
    ),
    check(
      'user_profiles_preferred_locale_check',
      sql`${table.preferredLocale} IN ('en', 'vi')`
    ),
    check(
      'user_profiles_week_starts_on_check',
      sql`${table.weekStartsOn} IN (0, 1, 6)`
    ),
  ]
);

export const voiceReviewSamples = pgTable(
  'voice_review_samples',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => userProfiles.userId, { onDelete: 'cascade' }),
    sampleId: uuid('sample_id').notNull(),
    consentVersion: text('consent_version').notNull(),
    consentedAt: timestamp('consented_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true })
      .default(sql`now() + interval '167 hours'`)
      .notNull(),
    wavBase64: text('wav_base64'),
    transcript: text('transcript'),
  },
  (table) => [
    index('voice_review_samples_expiry_idx').on(table.expiresAt),
    check(
      'voice_review_samples_bounded',
      sql`
      (${table.wavBase64} IS NULL) = (${table.transcript} IS NULL)
      AND length(${table.wavBase64}) BETWEEN 1 AND 853392
      AND length(${table.transcript}) BETWEEN 1 AND 2000
      AND ${table.expiresAt} <= ${table.consentedAt} + interval '167 hours'
    `
    ),
  ]
);

// ---------------------------------------------------------------------------
// Ingredient Sources (reference table for food composition data origins)
// ---------------------------------------------------------------------------

export const ingredientSources = pgTable('ingredient_sources', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
});

// ---------------------------------------------------------------------------
// Vietnamese Food Composition (FAO + USDA ingredient data)
// ---------------------------------------------------------------------------

export const vietnameseFoodComposition = pgTable(
  'vietnamese_food_composition',
  {
    id: text('id').primaryKey(),
    namePrimary: text('name_primary').notNull(),
    nameAlt: text('name_alt').array(),
    nameEn: text('name_en').notNull(),
    typeVn: text('type_vn').notNull(),
    typeEn: text('type_en').notNull(),
    sourceId: integer('source_id')
      .notNull()
      .default(1)
      .references(() => ingredientSources.id),
    state: text('state').notNull(),
    inediblePortionPct: numeric('inedible_portion_pct'),

    // Packaged-product sizing (Open Food Facts): grams per serving and grams
    // in the whole package. Nullable — most non-packaged rows have neither.
    servingSizeG: numeric('serving_size_g'),
    packageSizeG: numeric('package_size_g'),
    // The unit those sizes and the per-100 nutrition are in: 'ml' for drinks
    // labelled per 100ml, 'g' otherwise. Null on rows cached before barcode
    // enrichment, read as 'g'.
    amountUnit: text('amount_unit'),
    // The provider's front-of-pack photo. Server-only: clients get our proxy
    // path (`/api/v1/barcode/image/<code>`), never this URL.
    imageUrl: text('image_url'),
    // The barcode parser version that wrote the row. Null predates versioning;
    // a row older than `BARCODE_DATA_VERSION` is re-fetched on its next scan.
    barcodeDataVersion: smallint('barcode_data_version'),

    // Macros
    caloriesKcal: numeric('calories_kcal'),
    proteinG: numeric('protein_g'),
    carbohydrateG: numeric('carbohydrate_g'),
    fatG: numeric('fat_g'),
    fiberG: numeric('fiber_g'),

    // Minerals
    sodiumMg: numeric('sodium_mg'),
    calciumMg: numeric('calcium_mg'),
    ironMg: numeric('iron_mg'),
    magnesiumMg: numeric('magnesium_mg'),
    phosphorusMg: numeric('phosphorus_mg'),
    potassiumMg: numeric('potassium_mg'),
    zincMg: numeric('zinc_mg'),
    copperMcg: numeric('copper_mcg'),
    manganeseMg: numeric('manganese_mg'),

    // Fat-soluble vitamins
    betaCaroteneMcg: numeric('beta_carotene_mcg'),
    vitaminAMcg: numeric('vitamin_a_mcg'),
    vitaminDMcg: numeric('vitamin_d_mcg'),
    vitaminEMg: numeric('vitamin_e_mg'),
    vitaminKMcg: numeric('vitamin_k_mcg'),

    // Water-soluble vitamins
    vitaminCMg: numeric('vitamin_c_mg'),
    vitaminB1Mg: numeric('vitamin_b1_mg'),
    vitaminB2Mg: numeric('vitamin_b2_mg'),
    vitaminPpMg: numeric('vitamin_pp_mg'),
    vitaminB5Mg: numeric('vitamin_b5_mg'),
    vitaminB6Mg: numeric('vitamin_b6_mg'),
    vitaminB9Mcg: numeric('vitamin_b9_mcg'),
    vitaminB12Mcg: numeric('vitamin_b12_mcg'),
    vitaminHMcg: numeric('vitamin_h_mcg'),

    lastVerified: date('last_verified'),

    // Search infrastructure (populated by triggers/scripts, not app code)
    searchText: text('search_text'),
    searchTextAscii: text('search_text_ascii'),
    embedding: vector('embedding', { dimensions: 768 }),
  },
  (table) => [
    check(
      'vietnamese_food_composition_state_check',
      sql`${table.state} IN ('raw', 'cooked')`
    ),
    check(
      'vietnamese_food_composition_amount_unit_check',
      sql`${table.amountUnit} IN ('g', 'ml')`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Food cards — a curated description of each composition row, the unit
// ingredient matching retrieves and Call 2 reads (lib/ai/matching/cards/).
// Seeded by a generated data migration from data/food-cards/cards.jsonl.
// ---------------------------------------------------------------------------

export const foodCards = pgTable('food_cards', {
  foodCompositionId: text('food_composition_id')
    .primaryKey()
    .references(() => vietnameseFoodComposition.id, { onDelete: 'cascade' }),
  /** The food as a user would name it, e.g. "beef brisket, flat half, raw". */
  food: text('food').notNull(),
  aliasesEn: text('aliases_en')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  /** Vietnamese names with diacritics; the first is the display name. */
  namesVi: text('names_vi')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  partCut: text('part_cut'),
  formProcessing: text('form_processing'),
  cookingMethod: text('cooking_method'),
  fatLevel: text('fat_level'),
  brand: text('brand'),
  /**
   * How the row is eaten: 'dish' (a whole prepared dish, e.g. a filled
   * dumpling), 'drink', 'snack' or 'ingredient'. Matching keeps a dish's own
   * parts off a whole-dish row (`grounded/part-vs-dish.ts`).
   */
  eatenState: text('eaten_state').notNull().default('ingredient'),
  /** One-sentence description embedded alongside the names. */
  card: text('card').notNull(),
});

/**
 * Every distinct string that names a card (row names, card food/sentence,
 * aliases, Vietnamese names), one vector each — a string shared by many rows
 * ("thịt đùi bò" on dozens of beef cuts) is stored and searched once.
 * `embedding` is filled by scripts/db/backfill_card_embeddings.ts after a card
 * migration adds the string.
 */
export const foodCardTexts = pgTable(
  'food_card_texts',
  {
    id: serial('id').primaryKey(),
    text: text('text').notNull().unique(),
    // Half precision: match_food_card_texts searches a 256-dim prefix and
    // rescores with all 768.
    embedding: halfvec('embedding', { dimensions: 768 }),
  },
  (table) => [
    // The catalog's readiness check ("any string not embedded yet?") and the
    // backfill read only these rows; outside a backfill the index is empty, so
    // the check never scans the inline vectors (a full scan took 6.6 s on prod).
    index('food_card_texts_unembedded_idx')
      .on(table.id)
      .where(sql`${table.embedding} IS NULL`),
  ]
);

/** Which rows each card string names. Retrieval scores a row by its best string (max-sim). */
export const foodCardTextRows = pgTable(
  'food_card_text_rows',
  {
    textId: integer('text_id')
      .notNull()
      .references(() => foodCardTexts.id, { onDelete: 'cascade' }),
    foodCompositionId: text('food_composition_id')
      .notNull()
      .references(() => vietnameseFoodComposition.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.textId, table.foodCompositionId] }),
    index('food_card_text_rows_row_idx').on(table.foodCompositionId),
  ]
);

// ---------------------------------------------------------------------------
// Meals
// ---------------------------------------------------------------------------

export const meals = pgTable(
  'meals',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    rawInput: text('raw_input').notNull(),
    // Nullable for legacy, manual, barcode, OCR, and relog rows. AI confirms
    // copy the originating pipeline request id for request-to-meal joins.
    pipelineRequestId: uuid('pipeline_request_id').references(
      () => pipelineRequests.id,
      { onDelete: 'set null' }
    ),
    mealSlot: text('meal_slot'),
    slotOverride: boolean('slot_override').default(false),
    confidenceOverall: text('confidence_overall'),
    loggedAt: timestamp('logged_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Logged for a day that had already passed in the user's own timezone
    // (`stampLoggedAt`), so the Circle feed hides its share time. A copy of the
    // same eating event keeps its source's flag; rows from before the column
    // read false and fall back to the feed's loggedAt/sharedAt gap.
    isBackfilled: boolean('is_backfilled').notNull().default(false),

    // Cheat-meal logging (entry_mode='cheat'): a slider-based occasion estimate
    // that bypasses ingredient decomposition. 'precise' is the default pipeline.
    entryMode: text('entry_mode').notNull().default('precise'),
    // Alcohol (ethanol) grams — the one calorie source P/C/F can't hold
    // (~7 kcal/g; already inside caloriesKcal). Nullable. Cheat meals: from the
    // drinks slider. Precise meals: the sum of their items' alcohol_g.
    alcoholG: numeric('alcohol_g', { mode: 'number' }),
    // Slider spec + the user's chosen levels, so a cheat meal can be re-edited
    // or repeated. Shape: { spec: CheatSliderSpec, levels: CheatSliderLevels }.
    cheatSliders: jsonb('cheat_sliders'),
    // ≤280-char "we get the occasion" line shown on the cheat-meal card.
    estimateRationale: text('estimate_rationale'),
    // Fraction of the "natural full portion" this logged meal represents. 1 for
    // a normal meal or a full copy; <1 for a split (sender's share, or a
    // recipient's accepted split copy). Powers the "½ portion" chip and blocks
    // re-splitting an already-fractional meal (which would compound the shrink)
    // and NL-refine (which would re-estimate the full portion, silently undoing
    // the split).
    portionFactor: numeric('portion_factor', { mode: 'number' })
      .notNull()
      .default(1),

    // Persisted nutrition — one numeric value per nutrient
    caloriesKcal: numeric('calories_kcal', { mode: 'number' }),
    proteinG: numeric('protein_g', { mode: 'number' }),
    carbohydrateG: numeric('carbohydrate_g', { mode: 'number' }),
    fatG: numeric('fat_g', { mode: 'number' }),
    fiberG: numeric('fiber_g', { mode: 'number' }),
    sodiumMg: numeric('sodium_mg', { mode: 'number' }),
    calciumMg: numeric('calcium_mg', { mode: 'number' }),
    ironMg: numeric('iron_mg', { mode: 'number' }),
    magnesiumMg: numeric('magnesium_mg', { mode: 'number' }),
    phosphorusMg: numeric('phosphorus_mg', { mode: 'number' }),
    potassiumMg: numeric('potassium_mg', { mode: 'number' }),
    zincMg: numeric('zinc_mg', { mode: 'number' }),
    copperMcg: numeric('copper_mcg', { mode: 'number' }),
    manganeseMg: numeric('manganese_mg', { mode: 'number' }),
    betaCaroteneMcg: numeric('beta_carotene_mcg', { mode: 'number' }),
    vitaminAMcg: numeric('vitamin_a_mcg', { mode: 'number' }),
    vitaminDMcg: numeric('vitamin_d_mcg', { mode: 'number' }),
    vitaminEMg: numeric('vitamin_e_mg', { mode: 'number' }),
    vitaminKMcg: numeric('vitamin_k_mcg', { mode: 'number' }),
    vitaminCMg: numeric('vitamin_c_mg', { mode: 'number' }),
    vitaminB1Mg: numeric('vitamin_b1_mg', { mode: 'number' }),
    vitaminB2Mg: numeric('vitamin_b2_mg', { mode: 'number' }),
    vitaminPpMg: numeric('vitamin_pp_mg', { mode: 'number' }),
    vitaminB5Mg: numeric('vitamin_b5_mg', { mode: 'number' }),
    vitaminB6Mg: numeric('vitamin_b6_mg', { mode: 'number' }),
    vitaminB9Mcg: numeric('vitamin_b9_mcg', { mode: 'number' }),
    vitaminB12Mcg: numeric('vitamin_b12_mcg', { mode: 'number' }),
    vitaminHMcg: numeric('vitamin_h_mcg', { mode: 'number' }),

    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'meals_meal_slot_check',
      sql`${table.mealSlot} IN ('breakfast', 'brunch', 'lunch', 'dinner', 'snack')`
    ),
    check(
      'meals_confidence_overall_check',
      sql`${table.confidenceOverall} IN ('high', 'medium', 'low')`
    ),
    check(
      'meals_entry_mode_check',
      sql`${table.entryMode} IN ('precise', 'cheat')`
    ),
    // Defense-in-depth: the app only ever derives alcohol from non-negative
    // slider anchors, but guard the column so a bypassed path can't corrupt
    // nutrition aggregates with a negative value.
    check(
      'meals_alcohol_g_non_negative_check',
      sql`${table.alcoholG} IS NULL OR ${table.alcoholG} >= 0`
    ),
    index('meals_user_logged_at_idx').on(table.userId, table.loggedAt),
  ]
);

// ---------------------------------------------------------------------------
// Meal Items
// ---------------------------------------------------------------------------

export const mealItems = pgTable(
  'meal_items',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    mealId: uuid('meal_id')
      .notNull()
      .references(() => meals.id, { onDelete: 'cascade' }),
    foodCompositionId: text('food_composition_id').references(
      () => vietnameseFoodComposition.id,
      { onDelete: 'set null' }
    ),
    ingredientName: text('ingredient_name').notNull(),
    mealItemName: text('meal_item_name').notNull(),
    mealItemOrder: integer('meal_item_order').notNull().default(0),
    estimatedGrams: real('estimated_grams'),
    userFacingUnit: text('user_facing_unit'),
    cookingMethod: text('cooking_method'),
    matchConfidence: real('match_confidence'),

    // Persisted nutrition — one numeric value per nutrient
    caloriesKcal: numeric('calories_kcal', { mode: 'number' }),
    proteinG: numeric('protein_g', { mode: 'number' }),
    carbohydrateG: numeric('carbohydrate_g', { mode: 'number' }),
    fatG: numeric('fat_g', { mode: 'number' }),
    fiberG: numeric('fiber_g', { mode: 'number' }),
    sodiumMg: numeric('sodium_mg', { mode: 'number' }),
    calciumMg: numeric('calcium_mg', { mode: 'number' }),
    ironMg: numeric('iron_mg', { mode: 'number' }),
    magnesiumMg: numeric('magnesium_mg', { mode: 'number' }),
    phosphorusMg: numeric('phosphorus_mg', { mode: 'number' }),
    potassiumMg: numeric('potassium_mg', { mode: 'number' }),
    zincMg: numeric('zinc_mg', { mode: 'number' }),
    copperMcg: numeric('copper_mcg', { mode: 'number' }),
    manganeseMg: numeric('manganese_mg', { mode: 'number' }),
    betaCaroteneMcg: numeric('beta_carotene_mcg', { mode: 'number' }),
    vitaminAMcg: numeric('vitamin_a_mcg', { mode: 'number' }),
    vitaminDMcg: numeric('vitamin_d_mcg', { mode: 'number' }),
    vitaminEMg: numeric('vitamin_e_mg', { mode: 'number' }),
    vitaminKMcg: numeric('vitamin_k_mcg', { mode: 'number' }),
    vitaminCMg: numeric('vitamin_c_mg', { mode: 'number' }),
    vitaminB1Mg: numeric('vitamin_b1_mg', { mode: 'number' }),
    vitaminB2Mg: numeric('vitamin_b2_mg', { mode: 'number' }),
    vitaminPpMg: numeric('vitamin_pp_mg', { mode: 'number' }),
    vitaminB5Mg: numeric('vitamin_b5_mg', { mode: 'number' }),
    vitaminB6Mg: numeric('vitamin_b6_mg', { mode: 'number' }),
    vitaminB9Mcg: numeric('vitamin_b9_mcg', { mode: 'number' }),
    vitaminB12Mcg: numeric('vitamin_b12_mcg', { mode: 'number' }),
    vitaminHMcg: numeric('vitamin_h_mcg', { mode: 'number' }),
    // Ethanol grams from an alcoholic food row (energy already inside
    // caloriesKcal). Kept per item so edits, removals, relogs and copies can
    // re-sum `meals.alcohol_g` exactly. Null for every non-alcoholic item.
    alcoholG: numeric('alcohol_g', { mode: 'number' }),

    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('meal_items_meal_order_idx').on(table.mealId, table.mealItemOrder),
    check(
      'meal_items_alcohol_g_non_negative_check',
      sql`${table.alcoholG} IS NULL OR ${table.alcoholG} >= 0`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Body Weight Log
// ---------------------------------------------------------------------------

export const bodyWeightLog = pgTable(
  'body_weight_log',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    loggedDate: date('logged_date').notNull(),
    weightKg: numeric('weight_kg', { precision: 5, scale: 2 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique('body_weight_log_user_date_uniq').on(table.userId, table.loggedDate),
  ]
);

// ---------------------------------------------------------------------------
// Day Completion Marks
// ---------------------------------------------------------------------------

/**
 * Days the user explicitly attested were fully logged ("Mình ăn đủ rồi").
 *
 * A day under `PARTIAL_DAY_FRACTION` of its calorie target is classified
 * `partial` and held out of trends, because a forgotten snack is
 * indistinguishable from a genuinely light day. This table is the user saying
 * "no, that IS everything I ate" — the day then rejoins trends at its real
 * logged calories, never at a fabricated target.
 *
 * Append-only by design: the mark is one-way, so there is no delete path and
 * the row's existence IS the flag. Shaped after `bodyWeightLog` — the repo's
 * other per-local-date table — so the (user, date) uniqueness is enforced by
 * the same constraint pattern rather than by application code.
 */
export const dayCompletionMarks = pgTable(
  'day_completion_marks',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    // The user's LOCAL date, resolved from their tz offset at write time — the
    // same day key the heatmap and nutrition aggregates group by.
    localDate: date('local_date').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique('day_completion_marks_user_date_uniq').on(
      table.userId,
      table.localDate
    ),
  ]
);

export const daySkips = pgTable(
  'day_skips',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    localDate: date('local_date').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.localDate] })]
);

// ---------------------------------------------------------------------------
// Meal reminders (lib/domain/reminders/)
//
// One row per reminder checkpoint the tick DECIDED for a user on a local day:
// either sent, or skipped by a gate. The primary key is the claim — the tick
// inserts before it sends, so two overlapping ticks can never push the same
// checkpoint twice — and a decided checkpoint is never re-evaluated. A
// checkpoint held back by another recent push writes nothing until it is
// sent or its window passes. Server-only (RLS on, no policies); reaped after
// 14 days. ≤4 rows per user per day.
// ---------------------------------------------------------------------------

export const mealReminders = pgTable(
  'meal_reminders',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    // The user's LOCAL date the reminder was decided on (the 08:00 reminder is
    // ABOUT the day before, but belongs to the day it was sent).
    localDate: date('local_date').notNull(),
    // 8 (about yesterday), 10, 15 or 21 — the local hour of the checkpoint.
    checkpointHour: smallint('checkpoint_hour').notNull(),
    outcome: text('outcome').notNull(),
    // Which gate skipped it; NULL when sent.
    reason: text('reason'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({
      columns: [table.userId, table.localDate, table.checkpointHour],
    }),
    check(
      'meal_reminders_checkpoint_hour_check',
      sql`${table.checkpointHour} IN (8, 10, 15, 21)`
    ),
    check(
      'meal_reminders_outcome_check',
      sql`${table.outcome} IN ('sent', 'skipped')`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Unmatched Ingredients
// ---------------------------------------------------------------------------

export const unmatchedIngredients = pgTable(
  'unmatched_ingredients',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id').references(() => authUsers.id, {
      onDelete: 'cascade',
    }),
    mealId: uuid('meal_id').references(() => meals.id, {
      onDelete: 'set null',
    }),
    queryText: text('query_text').notNull(),
    mealContext: text('meal_context'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  // The account export reads every row by owner; Postgres does not index FKs.
  (table) => [
    index('unmatched_ingredients_user_idx').on(table.userId),
    index('unmatched_ingredients_created_idx').on(table.createdAt),
  ]
);

// ---------------------------------------------------------------------------
// Precomputed query embeddings cache
// ---------------------------------------------------------------------------

export const ingredientQueryEmbeddings = pgTable(
  'ingredient_query_embeddings',
  {
    nameVi: text('name_vi').primaryKey(),
    nameEn: text('name_en'),
    embedding: vector('embedding', { dimensions: 768 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  }
);

// ---------------------------------------------------------------------------
// Synonym candidates (written by background jobs + async cache-miss logging)
// ---------------------------------------------------------------------------

export const synonymCandidates = pgTable(
  'synonym_candidates',
  {
    id: serial('id').primaryKey(),
    queriedVi: text('queried_vi').notNull(),
    matchedEn: text('matched_en').notNull(),
    matchedVi: text('matched_vi').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    reviewed: boolean('reviewed').notNull().default(false),
  },
  (table) => [index('synonym_candidates_created_idx').on(table.createdAt)]
);

// ---------------------------------------------------------------------------
// Pipeline requests — observability table for AI pipeline runs
// ---------------------------------------------------------------------------

export const pipelineRequests = pgTable(
  'pipeline_requests',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    rawInput: text('raw_input').notNull(),
    userContextJson: jsonb('user_context_json'),
    mealName: text('meal_name'),
    modelProfile: text('model_profile'),
    models: text('models').array(),
    caloriesKcal: numeric('calories_kcal', { mode: 'number' }),
    proteinG: numeric('protein_g', { mode: 'number' }),
    carbohydrateG: numeric('carbohydrate_g', { mode: 'number' }),
    fatG: numeric('fat_g', { mode: 'number' }),
    itemCount: integer('item_count'),
    errorCode: text('error_code'),
    traceLogged: boolean('trace_logged'),
    status: text('status').notNull().default('pending'),
    durationMs: integer('duration_ms'),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    promptVersionsUsed: jsonb('prompt_versions_used'),
    replayOfRequestId: uuid('replay_of_request_id'),
    dryRun: boolean('dry_run').notNull().default(false),
  },
  (table) => [
    check(
      'pipeline_requests_status_check',
      sql`${table.status} IN ('pending', 'success', 'error')`
    ),
    index('pipeline_requests_user_created_idx').on(
      table.userId,
      table.createdAt
    ),
    index('pipeline_requests_created_id_idx').on(
      table.createdAt.desc(),
      table.id.desc()
    ),
    foreignKey({
      columns: [table.replayOfRequestId],
      foreignColumns: [table.id],
      name: 'pipeline_requests_replay_of_fk',
    }).onDelete('set null'),
  ]
);

export const pipelineRequestReplayAuditLogs = pgTable(
  'pipeline_request_replay_audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    adminUserIdHash: text('admin_user_id_hash').notNull(),
    originalRequestId: uuid('original_request_id').notNull(),
    replayRequestId: uuid('replay_request_id').notNull(),
    dryRun: boolean('dry_run').notNull().default(false),
  },
  (table) => [
    index('pipeline_replay_audit_original_idx').on(table.originalRequestId),
    index('pipeline_replay_audit_replay_idx').on(table.replayRequestId),
    index('pipeline_replay_audit_created_idx').on(table.createdAt),
    index('pipeline_replay_audit_admin_created_idx').on(
      table.adminUserIdHash,
      table.createdAt
    ),
  ]
);

export const analysisModelBudgetEvents = pgTable(
  'analysis_model_budget_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    requestId: text('request_id'),
    route: text('route').notNull(),
    workKind: text('work_kind').notNull(),
    provider: text('provider').notNull(),
    model: text('model'),
    requestCount: integer('request_count').notNull().default(1),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    // Cost inputs (see lib/ai/cost/pricing.ts): cached is a subset of input
    // billed at the cached rate; thought is billed as output on top of it.
    cachedTokens: integer('cached_tokens').notNull().default(0),
    thoughtTokens: integer('thought_tokens').notNull().default(0),
    // Subset of input written to Claude's cache, billed above input (see
    // pricing.ts). Rows before 2026-10-15 carry 0: the count was not kept then.
    cacheWriteTokens: integer('cache_write_tokens').notNull().default(0),
    // USD for an attempt row, priced at write time from pricing.ts. NULL for
    // the reservation row, an attempt with no usage, or an unpriced model.
    costUsd: numeric('cost_usd', { precision: 12, scale: 8, mode: 'number' }),
    // Wall time of one attempt. NULL on reservation rows and before 2026-10-15.
    latencyMs: integer('latency_ms'),
    // On a Gemini attempt re-running a failed Claude call: the Claude model.
    fallbackFrom: text('fallback_from'),
    errorCategory: text('error_category'),
  },
  (table) => [
    index('analysis_model_budget_events_created_idx').on(table.createdAt),
    index('analysis_model_budget_events_work_created_idx').on(
      table.workKind,
      table.createdAt
    ),
    index('analysis_model_budget_events_provider_error_idx').on(
      table.provider,
      table.errorCategory,
      table.createdAt
    ),
    check(
      'analysis_model_budget_events_work_kind_check',
      sql`${table.workKind} IN ('primary', 'shadow', 'nonessential')`
    ),
    check(
      'analysis_model_budget_events_request_count_check',
      sql`${table.requestCount} >= 0`
    ),
    check(
      'analysis_model_budget_events_input_tokens_check',
      sql`${table.inputTokens} >= 0`
    ),
    check(
      'analysis_model_budget_events_output_tokens_check',
      sql`${table.outputTokens} >= 0`
    ),
    check(
      'analysis_model_budget_events_cache_write_tokens_check',
      sql`${table.cacheWriteTokens} >= 0`
    ),
    check(
      'analysis_model_budget_events_cost_usd_check',
      sql`${table.costUsd} IS NULL OR ${table.costUsd} >= 0`
    ),
    check(
      'analysis_model_budget_events_latency_ms_check',
      sql`${table.latencyMs} IS NULL OR ${table.latencyMs} >= 0`
    ),
    check(
      'analysis_model_budget_events_error_category_check',
      sql`${table.errorCategory} IS NULL OR ${table.errorCategory} IN ('rate_limit', 'quota', 'server_error', 'timeout', 'network', 'unknown')`
    ),
  ]
);

export const pendingAnalyses = pgTable(
  'pending_analyses',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    pipelineResult: jsonb('pipeline_result').notNull(),
    rawInput: text('raw_input').notNull(),
    // Stable per-logging-attempt id from the client. Re-analyzing the same card
    // (cheat-clarify, retry) reuses it, so the insert upserts the SAME row
    // instead of leaving an orphan pending row behind (which would render as a
    // duplicate "unsaved" card). Nullable: legacy rows and non-analyze staging
    // paths (barcode, cheat-repeat) have none, and PG treats NULLs as distinct
    // in the unique index below, so they never collide.
    attemptId: uuid('attempt_id'),
    // Only the AI stream sets this; non-AI staging paths leave it NULL.
    pipelineRequestId: uuid('pipeline_request_id').references(
      () => pipelineRequests.id,
      { onDelete: 'set null' }
    ),
    // The meal-share invite this card was staged from, if any — set only by
    // stageCheatInviteAction. Taking a cheat offer SPENDS it (the invite flips
    // to 'accepted' at stage time, because confirm is the generic save path and
    // knows nothing about invites), so without this link discarding the card
    // left the offer consumed with no meal to show for it and the sender
    // permanently unable to re-send. Discard and the reaper read it back and
    // hand the offer to the recipient again.
    sourceInviteId: uuid('source_invite_id').references(
      () => mealShareInvites.id,
      { onDelete: 'set null' }
    ),
    // Mirrors meals.entry_mode so confirmAndSaveMealAction can branch without
    // unpacking the JSONB. 'precise' is the default pipeline.
    entryMode: text('entry_mode').notNull().default('precise'),
    loggedAt: timestamp('logged_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Copied onto meals.is_backfilled at confirm.
    isBackfilled: boolean('is_backfilled').notNull().default(false),
    expiresAt: timestamp('expires_at', { withTimezone: true })
      .notNull()
      .default(sql`now() + interval '30 minutes'`),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'pending_analyses_entry_mode_check',
      sql`${table.entryMode} IN ('precise', 'cheat')`
    ),
    index('pending_analyses_expires_idx').on(table.expiresAt),
    index('pending_analyses_user_logged_at_idx').on(
      table.userId,
      table.loggedAt
    ),
    // Read on every discard and on the reaper's sweep, both of which resolve a
    // row back to the offer that produced it.
    index('pending_analyses_source_invite_idx').on(table.sourceInviteId),
    // One live staging row per (user, attempt): the analyze insert upserts on
    // this so a re-analysis supersedes its predecessor rather than orphaning it.
    uniqueIndex('pending_analyses_user_attempt_key').on(
      table.userId,
      table.attemptId
    ),
  ]
);

// ---------------------------------------------------------------------------
// First-party product telemetry
// ---------------------------------------------------------------------------

/**
 * Client events accepted by POST /api/v1/telemetry. The API contract is the
 * primary shape guard; these checks protect the table from future writers that
 * bypass that route. No raw meal text, email, IP, or user-agent is stored.
 */
export const productTelemetryEvents = pgTable(
  'product_telemetry_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => authUsers.id, {
      onDelete: 'cascade',
    }),
    eventId: uuid('event_id').notNull(),
    schemaVersion: smallint('schema_version').notNull(),
    eventName: text('event_name').notNull(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    platform: text('platform').notNull(),
    appVersion: text('app_version'),
    anonymousId: text('anonymous_id'),
    sessionId: text('session_id'),
    consent: boolean('consent').notNull(),
    locale: text('locale'),
    pipelineRequestId: uuid('pipeline_request_id').references(
      () => pipelineRequests.id,
      { onDelete: 'set null' }
    ),
    mealId: uuid('meal_id').references(() => meals.id, {
      onDelete: 'set null',
    }),
    // Properties are already constrained by lib/api/contracts/telemetry/events.ts.
    properties: jsonb('properties')
      .$type<Record<string, boolean | number | string>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    receivedAt: timestamp('received_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique('product_telemetry_events_event_id_key').on(table.eventId),
    check(
      'product_telemetry_events_identity_check',
      sql`${table.userId} IS NOT NULL OR (${table.anonymousId} IS NOT NULL AND ${table.consent} = true)`
    ),
    check(
      'product_telemetry_events_schema_version_check',
      sql`${table.schemaVersion} = 1`
    ),
    check(
      'product_telemetry_events_name_check',
      sql`${table.eventName} IN ('app_opened', 'screen_viewed', 'signup_started', 'signup_completed', 'meal_analysis_started', 'meal_analysis_completed', 'meal_analysis_failed', 'meal_saved', 'meal_discarded', 'meal_edited', 'onboarding_step_viewed', 'onboarding_step_completed', 'onboarding_completed', 'feature_viewed', 'feature_used', 'feature_adopted', 'feedback_submitted', 'api_request_failed', 'app_crashed', 'performance_measured', 'health_check_failed')`
    ),
    check(
      'product_telemetry_events_platform_check',
      sql`${table.platform} IN ('web', 'ios', 'android')`
    ),
    index('product_telemetry_events_occurred_at_idx').on(table.occurredAt),
    index('product_telemetry_events_name_occurred_at_idx').on(
      table.eventName,
      table.occurredAt
    ),
    // The account export reads a user's events; Postgres does not index FKs.
    index('product_telemetry_events_user_occurred_at_idx').on(
      table.userId,
      table.occurredAt
    ),
  ]
);

// ---------------------------------------------------------------------------
// Admin pipeline dashboard — trace tables (Chunk 1)
// ---------------------------------------------------------------------------

export const promptVersions = pgTable(
  'prompt_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    codeHash: text('code_hash').notNull(),
    templateSample: text('template_sample').notNull(),
    model: text('model').notNull(),
    gitSha: text('git_sha'),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique('prompt_versions_name_hash_uq').on(t.name, t.codeHash),
    index('prompt_versions_name_first_seen_idx').on(
      t.name,
      sql`${t.firstSeenAt} DESC`
    ),
  ]
);

export const pipelineStageLogs = pgTable(
  'pipeline_stage_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    requestId: uuid('request_id')
      .notNull()
      .references(() => pipelineRequests.id, { onDelete: 'cascade' }),
    stage: text('stage').notNull(),
    stageIndex: integer('stage_index').notNull(),
    inputJson: jsonb('input_json'),
    outputJson: jsonb('output_json'),
    status: text('status').notNull(),
    error: text('error'),
    durationMs: integer('duration_ms').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      'pipeline_stage_logs_stage_chk',
      sql`${t.stage} IN ('decomposition','matching','nutrition','assembly')`
    ),
    check(
      'pipeline_stage_logs_status_chk',
      sql`${t.status} IN ('success','error','skipped')`
    ),
    index('pipeline_stage_logs_req_idx').on(t.requestId, t.stageIndex),
  ]
);

export const pipelineLlmCalls = pgTable(
  'pipeline_llm_calls',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    requestId: uuid('request_id')
      .notNull()
      .references(() => pipelineRequests.id, { onDelete: 'cascade' }),
    stageLogId: uuid('stage_log_id').notNull(), // intentionally NOT a FK; see spec §5.3
    promptVersionId: uuid('prompt_version_id')
      .notNull()
      .references(() => promptVersions.id),
    model: text('model').notNull(),
    promptRendered: text('prompt_rendered'),
    responseRaw: text('response_raw'),
    inputTokens: integer('input_tokens'),
    outputTokens: integer('output_tokens'),
    latencyMs: integer('latency_ms').notNull(),
    attempt: integer('attempt').notNull().default(1),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('pipeline_llm_calls_req_idx').on(t.requestId),
    index('pipeline_llm_calls_pv_idx').on(t.promptVersionId),
    index('pipeline_llm_calls_stage_log_idx').on(t.stageLogId),
  ]
);

export const pipelineLlmCallMetadata = pgTable('pipeline_llm_call_metadata', {
  llmCallId: uuid('llm_call_id')
    .primaryKey()
    .references(() => pipelineLlmCalls.id, { onDelete: 'cascade' }),
  provider: text('provider'),
  region: text('region'),
  cacheStatus: text('cache_status'),
  inputTokens: integer('input_tokens'),
  outputTokens: integer('output_tokens'),
  cachedTokens: integer('cached_tokens'),
  thoughtTokens: integer('thought_tokens'),
  promptChars: integer('prompt_chars'),
  schemaChars: integer('schema_chars'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// pipeline_runs — durable structured telemetry for KPI rollups (§5.1) and
// shadow A/B comparison (§5.2). user_id_hash only, never raw user id.
// Prompt/schema versions are NOT stored here — they live in
// pipeline_requests.prompt_versions_used (jsonb), owned by the admin worktree.
// Per-stage timing is in pipeline_stage_logs.duration_ms (admin worktree);
// only the end-to-end total is mirrored here for fast percentile rollups.
export const pipelineRuns = pgTable(
  'pipeline_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    userIdHash: text('user_id_hash').notNull(),
    requestId: text('request_id'),
    pipelineVersion: text('pipeline_version').notNull(),
    modelCall1: text('model_call1').notNull(),
    modelCall2: text('model_call2').notNull(),
    escalated: boolean('escalated').notNull().default(false),
    cacheHitL4: boolean('cache_hit_l4').notNull().default(false),
    retryCount: smallint('retry_count').notNull().default(0),
    totalMs: integer('total_ms').notNull().default(0),
    ingredientCount: smallint('ingredient_count').notNull().default(0),
    matchedCount: smallint('matched_count').notNull().default(0),
    unmatchedCount: smallint('unmatched_count').notNull().default(0),
    anomalyTypes: text('anomaly_types')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    ambiguityFlagCounts: jsonb('ambiguity_flag_counts')
      .$type<Record<string, number>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    rrfSampled: boolean('rrf_sampled').notNull().default(false),
    rrfDisagreementCount: smallint('rrf_disagreement_count'),
    rrfIngredientsObserved: smallint('rrf_ingredients_observed'),
    rrfMeasurementLatencyMs: integer('rrf_measurement_latency_ms'),
    preMatchAliasHits: smallint('pre_match_alias_hits').notNull().default(0),
    cookedToRawFactorFires: smallint('cooked_to_raw_factor_fires')
      .notNull()
      .default(0),
    densityEnvelopeFires: smallint('density_envelope_fires')
      .notNull()
      .default(0),
    macroInconsistentFires: smallint('macro_inconsistent_fires')
      .notNull()
      .default(0),
    dbStateUnknownFires: smallint('db_state_unknown_fires')
      .notNull()
      .default(0),
    retryStep2Count: smallint('retry_step2_count').notNull().default(0),
    languageGuardMisfire: boolean('language_guard_misfire')
      .notNull()
      .default(false),
    languageRetryCount: smallint('language_retry_count').notNull().default(0),
    aliasFallbackFired: boolean('alias_fallback_fired')
      .notNull()
      .default(false),
    promptPersonalizationFields: text('prompt_personalization_fields')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    // Phase 4 (D2) — v2 anomaly cause breakdown ({wrong_row, wrong_state,
    // implausible_grams, macro_inconsistent, unmatched_high_uncertainty,
    // legit_prep_adjustment} → count). Migration
    // 20260719143129_add_pipeline_version_and_v2_anomaly_causes.sql is intentionally UNAPPLIED this
    // phase; writePipelineRun tolerates the column's absence (undefined_column
    // → strip + retry) so runs still persist on a pre-migration DB.
    v2AnomalyCauses: jsonb('v2_anomaly_causes').$type<Record<string, number>>(),
  },
  (table) => [
    index('pipeline_runs_language_guard_misfire_idx')
      .on(table.languageGuardMisfire)
      .where(sql`language_guard_misfire = true`),
    index('pipeline_runs_alias_fallback_fired_idx')
      .on(table.aliasFallbackFired)
      .where(sql`alias_fallback_fired = true`),
  ]
);

export const pipelineShadowRuns = pgTable(
  'pipeline_shadow_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Joins back to pipeline_runs.request_id to recover input context.
    requestId: text('request_id').notNull(),
    // The primary run that this shadow was paired against.
    primaryRunId: uuid('primary_run_id').references(() => pipelineRuns.id, {
      onDelete: 'set null',
    }),
    candidatePromptLabel: text('candidate_prompt_label').notNull(),
    candidateModel: text('candidate_model').notNull(),
    primaryOutput: jsonb('primary_output').notNull(),
    candidateOutput: jsonb('candidate_output'),
    divergence: jsonb('divergence').notNull(),
    outcome: text('outcome').notNull(),
    candidateMs: integer('candidate_ms').notNull().default(0),
  },
  (table) => [
    index('pipeline_shadow_runs_primary_run_idx').on(table.primaryRunId),
  ]
);

// ---------------------------------------------------------------------------
// Group Tracking — Public Profiles
// ---------------------------------------------------------------------------
// Identity projection table. Holds ONLY the cross-user-visible social fields
// (handle, display name, avatar seed) so that reading another user's social
// identity never touches user_profiles, which co-locates weight_kg/tdee_kcal/
// calorie_target under an owner-only SELECT policy. user_profiles is left
// entirely untouched.
//
// `handle` is modeled as lowercased text + a unique index (not extensions.citext)
// to keep this Drizzle-generated migration free of any dependency on a
// hand-authored CREATE EXTENSION migration; case-insensitivity is enforced in
// the app layer (lowercase on write, exact-match lookup on read).

export const publicProfiles = pgTable(
  'public_profiles',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    handle: text('handle').notNull(),
    displayName: text('display_name'),
    avatarSeed: text('avatar_seed'),
    // The person's Google/Gmail picture URL, refreshed from auth metadata on
    // sign-in. Null until captured (or for non-OAuth accounts) — the UI falls
    // back to a letter disc.
    avatarUrl: text('avatar_url'),
    // Storage object path of a user-UPLOADED photo in the public `avatars`
    // bucket ({user_id}/{uuid}.{ext}). Takes precedence over avatar_url in
    // the projected identity; null = fall back to the OAuth picture/initials.
    avatarPath: text('avatar_path'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [unique('public_profiles_handle_uniq').on(table.handle)]
);

// ---------------------------------------------------------------------------
// Friends feed — read marker
// ---------------------------------------------------------------------------
// The combined "all friends" thread isn't a real chat_groups row, so it has
// nowhere to hang a lastReadAt column the way group/direct chats do — this is
// its own table. Deliberately NOT a column on public_profiles: that table's
// RLS lets accepted friends read each other's rows (for names/avatars), and
// this is a private "when did you last check your feed" marker that must
// stay owner-only (see its own RLS migration).

export const friendsFeedReadMarkers = pgTable('friends_feed_read_markers', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => authUsers.id, { onDelete: 'cascade' }),
  lastReadAt: timestamp('last_read_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ---------------------------------------------------------------------------
// Group Tracking — Friendships
// ---------------------------------------------------------------------------
// Symmetric, canonical-ordered friendship edge. The user_low < user_high check
// plus the composite unique structurally forbids duplicate or asymmetric rows.
// status CHECK is pre-widened with every reserved value to satisfy the
// append-only invariant.

export const friendships = pgTable(
  'friendships',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userLow: uuid('user_low')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    userHigh: uuid('user_high')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('pending'),
    requestedBy: uuid('requested_by')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    // When the edge became 'accepted'. A friend sees only shares made at or
    // after this instant (shared_at >= accepted_at) — never the backlog from
    // before they connected. NULL until accepted. Written only by the
    // friendships_set_accepted_at trigger (clock_timestamp() at the status
    // flip — see 20260923051230 for why that clock); the app never sets it.
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
  },
  (table) => [
    unique('friendships_user_low_high_uniq').on(table.userLow, table.userHigh),
    // The composite unique covers the user_low-leading half of the pair lookup;
    // this indexes the user_high = actor branch of the OR in listCircle and the
    // 30s feed poll, which would otherwise seq-scan the whole friend graph.
    index('friendships_user_high_idx').on(table.userHigh),
    check(
      'friendships_user_order_check',
      sql`${table.userLow} < ${table.userHigh}`
    ),
    // 'blocked' is retired — blocks live in user_blocks since 20260925125100,
    // which converted and deleted every blocked edge. It stays in the CHECK on
    // purpose: prod migrations apply before the new revision is promoted, and
    // the revision still serving in that window writes 'blocked'; dropping the
    // value would turn its block endpoint into a 500 until the promote lands.
    // The convert_legacy_friendship_block trigger (same migration) turns each
    // such write into a user_blocks row and deletes the edge. App code treats
    // a stray 'blocked' row as a dead edge (never 'accepted'). Retiring the
    // value, the trigger and those guards is a follow-up: docs/DATABASE.md,
    // "Retiring friendships.status = 'blocked'".
    check(
      'friendships_status_check',
      sql`${table.status} IN ('pending', 'accepted', 'blocked')`
    ),
  ]
);

// ---------------------------------------------------------------------------
// User blocks — one DIRECTED row per blocker → blocked person
// ---------------------------------------------------------------------------
// Directional, so A-blocks-B and B-blocks-A are two rows and lifting one
// leaves the other in force. The READ rule is symmetric: any row in either
// direction hides both people from each other everywhere
// (lib/domain/social/moderation/blocks.ts). Blocking also deletes the pair's
// friendships row in the same transaction (lib/actions/moderation/blocks.ts).
// The primary key serves "who did I block"; the blocked_id index serves the
// reverse direction of the symmetric check.

export const userBlocks = pgTable(
  'user_blocks',
  {
    blockerId: uuid('blocker_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    blockedId: uuid('blocked_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.blockerId, table.blockedId] }),
    index('user_blocks_blocked_id_idx').on(table.blockedId),
    check(
      'user_blocks_not_self_check',
      sql`${table.blockerId} <> ${table.blockedId}`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Friend removals — one DIRECTED row per remover → removed person
// ---------------------------------------------------------------------------
// Removing a friend withdraws the remover's consent to be connected: the
// removed person's acceptInvite on the remover's link is refused while the row
// exists. Only fresh consent from the remover clears it — the remover
// accepting the removed person's link (lib/actions/groups/friendship.ts).
// Written under the pair lock with the edge delete. Server-only (no client
// grants, 20261102191900). The primary key serves the accept check and the
// export; the removed_id index serves the account-delete cascade.

export const friendRemovals = pgTable(
  'friend_removals',
  {
    removerId: uuid('remover_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    removedId: uuid('removed_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.removerId, table.removedId] }),
    index('friend_removals_removed_id_idx').on(table.removedId),
    check(
      'friend_removals_not_self_check',
      sql`${table.removerId} <> ${table.removedId}`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Released handles — a handle stays with the person who gave it up
// ---------------------------------------------------------------------------
// The handle is the invite link, so a released handle reissued to someone else
// would connect visitors of the old link to a stranger. A handle given up by a
// rename, a slug edit or account deletion is recorded here and never issued to
// anyone else; its previous owner may take it back, which deletes the row.
// Both the record and the refusal live in the public_profiles_reserve_handle
// trigger (20261102191900), so every write path is covered. `user_id` has NO
// foreign key on purpose: the reservation must outlive the account. Same
// normalization as public_profiles.handle (it is copied from that column).

export const releasedHandles = pgTable(
  'released_handles',
  {
    handle: text('handle').primaryKey(),
    userId: uuid('user_id').notNull(),
    releasedAt: timestamp('released_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('released_handles_user_id_idx').on(table.userId)]
);

// ---------------------------------------------------------------------------
// Group Tracking — Meal Shares
// ---------------------------------------------------------------------------
// At most one row per meal (unique on meal_id). A meal with no row, or a
// 'private' row, is invisible to friends. A 'circle' row is written either by
// the per-meal share toggle or, on every meal save, by insertDefaultCircleShare
// when the owner has turned user_profiles.auto_share_to_circle on (off by
// default). An accepted friend sees a 'circle' row only when shared_at is at or
// after friendships.accepted_at; see share-visibility.ts.

export const mealShares = pgTable(
  'meal_shares',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    mealId: uuid('meal_id')
      .notNull()
      .references(() => meals.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    visibility: text('visibility').notNull().default('private'),
    sharedAt: timestamp('shared_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    // When the shared meal was EATEN: a copy of meals.logged_at, so the feeds
    // filter, sort and page on this table's own index instead of sorting a join
    // (see meal-feed.ts). The app never writes it — the meal_shares_copy_eaten_at
    // trigger fills it on every insert/update and meals_sync_share_eaten_at
    // follows a change to the meal (20260928170000_meal_shares_eaten_at_sync).
    // Nullable only because a trigger, not a column default, supplies it.
    eatenAt: timestamp('eaten_at', { withTimezone: true }),
  },
  (table) => [
    unique('meal_shares_meal_id_uniq').on(table.mealId),
    // The eaten-order feeds: the Friends thread walks the first, the circle
    // wall and group feeds (scoped to a set of actors) the second.
    index('meal_shares_eaten_at_id_idx')
      .on(sql`${table.eatenAt} DESC`, sql`${table.id} DESC`)
      .where(sql`visibility <> 'private'`),
    index('meal_shares_actor_eaten_at_id_idx')
      .on(table.actorId, sql`${table.eatenAt} DESC`, sql`${table.id} DESC`)
      .where(sql`visibility <> 'private'`),
    // Feed driving scan filters shared_at within the day, only non-private rows.
    // The partial predicate keeps the index small (most rows stay private).
    index('meal_shares_shared_at_idx')
      .on(sql`${table.sharedAt} DESC`)
      .where(sql`visibility <> 'private'`),
    // The RLS SELECT policy and feed join filter by actor_id.
    index('meal_shares_actor_idx').on(table.actorId),
    index('meal_shares_actor_shared_at_id_idx')
      .on(table.actorId, sql`${table.sharedAt} DESC`, sql`${table.id} DESC`)
      .where(sql`visibility <> 'private'`),
    check(
      'meal_shares_visibility_check',
      sql`${table.visibility} IN ('private', 'circle', 'public')`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Group Tracking — Meal Share Reactions
// ---------------------------------------------------------------------------
// Reactions belong to the broadcast share, not the private meal row. The
// one-per-user constraint makes the v1 heart a true toggle while the widened
// kind CHECK leaves room for richer reactions without another table rewrite.

export const mealShareReactions = pgTable(
  'meal_share_reactions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    shareId: uuid('share_id')
      .notNull()
      .references(() => mealShares.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull().default('yum'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique('meal_share_reactions_share_user_uniq').on(
      table.shareId,
      table.userId
    ),
    // The unique leads with share_id; the account export reads by user.
    index('meal_share_reactions_user_idx').on(table.userId),
    check(
      'meal_share_reactions_kind_check',
      sql`${table.kind} IN ('yum', 'cheer', 'strong', 'wow', 'heart')`
    ),
  ]
);

// Replies are lightweight text comments on a broadcast share — the stage-1
// conversation unit in a group (a meal is the thread root; there is no
// universal group chat). Like reactions, they are read and written only
// through server actions on the Drizzle owner connection (RLS enabled, no
// client policies), so canViewShare() is the sole visibility gate. Multiple
// replies per user, ordered by created_at.
export const mealShareReplies = pgTable(
  'meal_share_replies',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    shareId: uuid('share_id')
      .notNull()
      .references(() => mealShares.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('meal_share_replies_share_created_id_idx').on(
      table.shareId,
      table.createdAt,
      table.id
    ),
    // The account export reads every reply a user wrote.
    index('meal_share_replies_user_idx').on(table.userId),
  ]
);

// ---------------------------------------------------------------------------
// Group Tracking — Coach Assignments (schema-only, UI dark)
// ---------------------------------------------------------------------------
// Directed coach -> client relationship. Reserved for a later coach console;
// no writes are wired in the MVP. audience_id is the reserved cohort-container
// seam (NULL until coaching-as-business is greenlit). rank/status CHECK lists
// are pre-widened with reserved values for the append-only invariant. The
// partial unique enforces one active primary coach per client.

export const coachAssignments = pgTable(
  'coach_assignments',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    coachId: uuid('coach_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    clientId: uuid('client_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    rank: text('rank').notNull().default('primary'),
    status: text('status').notNull().default('pending'),
    audienceId: uuid('audience_id'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'coach_assignments_rank_check',
      sql`${table.rank} IN ('primary', 'secondary')`
    ),
    check(
      'coach_assignments_status_check',
      sql`${table.status} IN ('pending', 'active', 'revoked')`
    ),
    uniqueIndex('coach_assignments_one_active_primary_idx')
      .on(table.clientId)
      .where(sql`rank = 'primary' AND status = 'active'`),
    // The account export reads assignments on either side in any status (the
    // partial index above cannot serve that), and both FKs cascade on account
    // deletion. Assignments change rarely, so the write cost is negligible.
    index('coach_assignments_coach_idx').on(table.coachId),
    index('coach_assignments_client_idx').on(table.clientId),
  ]
);

// ---------------------------------------------------------------------------
// Group Tracking — Circle Events
// ---------------------------------------------------------------------------
// Append-only event spine consumed via TanStack refetchInterval polling
// (Realtime deferred). `audience` is the reserved group_id slot (NULL today).
// The type CHECK list is pre-widened with every reserved event type so future
// event kinds need no ALTER.

export const circleEvents = pgTable(
  'circle_events',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    audience: uuid('audience'),
    type: text('type').notNull(),
    refId: uuid('ref_id'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'circle_events_type_check',
      sql`${table.type} IN ('meal_shared', 'friend_request', 'friend_accepted', 'coach_nudge', 'streak_milestone', 'recap_ready')`
    ),
    index('circle_events_audience_created_idx').on(
      table.audience,
      sql`${table.createdAt} DESC`
    ),
    index('circle_events_actor_created_idx').on(
      table.actorId,
      sql`${table.createdAt} DESC`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Group Tracking — Meal Share Invites (copy / split between friends)
// ---------------------------------------------------------------------------
// A directed, actionable offer distinct from meal_shares (broadcast visibility):
// friend A shares one of their own meals with a specific friend B, either as a
// full copy or as a split fraction. B one-tap-accepts to materialize a scaled
// copy in their own diary (accepted_meal_id) or dismisses it. This drives the
// Circle inbox. Isolation is the from_user_id / to_user_id filters (Drizzle
// bypasses RLS); invite acceptance is a deliberate cross-user meal read,
// authorized solely by a pending invite row addressed to the reader. The other
// deliberate read starts from meal_shares and is gated by canViewShare.

export const mealShareInvites = pgTable(
  'meal_share_invites',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    sourceMealId: uuid('source_meal_id')
      .notNull()
      .references(() => meals.id, { onDelete: 'cascade' }),
    fromUserId: uuid('from_user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    toUserId: uuid('to_user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    mode: text('mode').notNull(),
    // Fraction of the ORIGINAL meal the recipient receives: 1 for a full copy,
    // parts/20 for a split. Display only — the inbox labels "35%" from this.
    portionFactor: numeric('portion_factor').notNull().default('1'),
    // What accept multiplies the SOURCE meal by. The sender's meal is already
    // scaled to their own run by the time an invite exists, so this is a ratio
    // between two runs, not a fraction of the dish — and the two differ the
    // moment a split is uneven.
    //
    // Default 1 is compatibility, not a placeholder: an even split yields
    // exactly 1, which is the verbatim copy the shipped accept path performs.
    // Every pre-existing row is correct unchanged; there is no backfill.
    copyFactor: numeric('copy_factor', { mode: 'number' }).notNull().default(1),
    status: text('status').notNull().default('pending'),
    // The meal materialized in the recipient's diary once accepted (NULL until).
    acceptedMealId: uuid('accepted_meal_id').references(() => meals.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
  },
  (table) => [
    // One offer per (meal, recipient): re-sharing upserts instead of piling up
    // duplicate invites.
    unique('meal_share_invites_meal_recipient_uniq').on(
      table.sourceMealId,
      table.toUserId
    ),
    // The inbox query: pending invites addressed to the viewer, newest first.
    index('meal_share_invites_recipient_status_idx')
      .on(table.toUserId, sql`${table.createdAt} DESC`)
      .where(sql`status = 'pending'`),
    // The account export reads sent OR received invites in any status; the
    // partial inbox index above cannot serve that, so each side gets its own.
    index('meal_share_invites_from_user_idx').on(table.fromUserId),
    index('meal_share_invites_to_user_idx').on(table.toUserId),
    check(
      'meal_share_invites_mode_check',
      sql`${table.mode} IN ('copy', 'split')`
    ),
    // A factor of zero or below is not a share, it is a deletion.
    check('meal_share_invites_copy_factor_check', sql`${table.copyFactor} > 0`),
    check(
      'meal_share_invites_status_check',
      sql`${table.status} IN ('pending', 'accepted', 'dismissed')`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Chat Groups — unified 1:1 + group messaging
// ---------------------------------------------------------------------------
// One chat concept, N >= 2 members — no separate 1:1 code path. `kind`
// distinguishes an auto-created 2-person chat ('direct', one per accepted
// friendship — created by acceptInvite) from a user-created named chat
// ('group', membership drawn from the creator's existing accepted friends
// only). direct_user_low/high use the SAME canonical-ordering convention as
// friendships.user_low/high (orderedPair()), and are NULL for 'group' rows;
// the unique index on that pair makes direct-chat creation idempotent per
// friend pair (Postgres does not treat NULL = NULL, so 'group' rows with
// both columns NULL never collide with each other).

export const chatGroups = pgTable(
  'chat_groups',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    kind: text('kind').notNull(),
    name: text('name'),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    directUserLow: uuid('direct_user_low').references(() => authUsers.id, {
      onDelete: 'cascade',
    }),
    directUserHigh: uuid('direct_user_high').references(() => authUsers.id, {
      onDelete: 'cascade',
    }),
    avatarSeed: text('avatar_seed'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique('chat_groups_direct_pair_uniq').on(
      table.directUserLow,
      table.directUserHigh
    ),
    // The account export reads every group a user created.
    index('chat_groups_created_by_idx').on(table.createdBy),
    check('chat_groups_kind_check', sql`${table.kind} IN ('direct', 'group')`),
    check(
      'chat_groups_direct_shape_check',
      sql`(${table.kind} = 'direct' AND ${table.directUserLow} IS NOT NULL AND ${table.directUserHigh} IS NOT NULL AND ${table.directUserLow} < ${table.directUserHigh})
          OR (${table.kind} = 'group' AND ${table.directUserLow} IS NULL AND ${table.directUserHigh} IS NULL)`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Chat Groups — Members
// ---------------------------------------------------------------------------

export const chatGroupMembers = pgTable(
  'chat_group_members',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    groupId: uuid('group_id')
      .notNull()
      .references(() => chatGroups.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    role: text('role').notNull().default('member'),
    joinedAt: timestamp('joined_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Bumped whenever this member opens messages or the meal feed. Activity
    // after this instant is unread; the default prevents a fresh-join backlog.
    lastReadAt: timestamp('last_read_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique('chat_group_members_group_user_uniq').on(
      table.groupId,
      table.userId
    ),
    index('chat_group_members_user_idx').on(table.userId),
    check(
      'chat_group_members_role_check',
      sql`${table.role} IN ('owner', 'member')`
    ),
  ]
);

export const inviteLinks = pgTable(
  'invite_links',
  {
    code: text('code').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    groupId: uuid('group_id').unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true })
      .notNull()
      .default(sql`clock_timestamp() + interval '7 days'`),
  },
  (table) => [
    unique('invite_links_owner_group_uniq')
      .on(table.ownerId, table.groupId)
      .nullsNotDistinct(),
    foreignKey({
      columns: [table.groupId, table.ownerId],
      foreignColumns: [chatGroupMembers.groupId, chatGroupMembers.userId],
      name: 'invite_links_group_owner_fk',
    }).onDelete('cascade'),
    check(
      'invite_links_code_check',
      sql`${table.code} ~ '^[2-9bcdfghjkmnpqrstvwxyz]{10}$'`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Chat Groups — Messages
// ---------------------------------------------------------------------------

export const chatGroupMessages = pgTable(
  'chat_group_messages',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    groupId: uuid('group_id')
      .notNull()
      .references(() => chatGroups.id, { onDelete: 'cascade' }),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('chat_group_messages_group_created_idx').on(
      table.groupId,
      sql`${table.createdAt} DESC`
    ),
    // The account export reads every message a user sent.
    index('chat_group_messages_sender_idx').on(table.senderId),
  ]
);

// ---------------------------------------------------------------------------
// User feedback — in-app bug reports, ingredient requests, and ideas.
// Submitted from web + mobile; triaged by admins on admin.kallo.fit.
// ---------------------------------------------------------------------------

export const userFeedback = pgTable(
  'user_feedback',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    // 'bug' | 'ingredient' | 'idea'
    type: text('type').notNull(),
    message: text('message').notNull(),
    // Storage object path in the private `feedback-screenshots` bucket.
    screenshotPath: text('screenshot_path'),
    // Context captured client-side at submit time.
    appVersion: text('app_version'),
    // 'web' | 'ios' | 'android' | null (not captured). NULL passes the CHECK
    // (Postgres CHECK only fails on FALSE), so the column stays nullable.
    platform: text('platform'),
    locale: text('locale'),
    route: text('route'),
    metadata: jsonb('metadata'),
    // Admin triage: 'open' | 'triaged' | 'resolved' | 'wontfix'
    status: text('status').notNull().default('open'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'user_feedback_type_check',
      sql`${table.type} IN ('bug', 'ingredient', 'idea')`
    ),
    check(
      'user_feedback_platform_check',
      sql`${table.platform} IN ('web', 'ios', 'android')`
    ),
    check(
      'user_feedback_status_check',
      sql`${table.status} IN ('open', 'triaged', 'resolved', 'wontfix')`
    ),
    index('user_feedback_status_created_idx').on(
      table.status,
      sql`${table.createdAt} DESC`
    ),
    index('user_feedback_type_created_idx').on(
      table.type,
      sql`${table.createdAt} DESC`
    ),
    index('user_feedback_user_created_idx').on(
      table.userId,
      sql`${table.createdAt} DESC`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Content reports — a user flags someone else's circle content (App Store 1.2).
// Written by POST /api/v1/reports after the target is resolved server-side;
// every admin in ADMIN_EMAILS is emailed on insert. One row per reporter per
// target (the unique index makes a retried report idempotent). No client
// update/delete: triage status is set by admins only.
// ---------------------------------------------------------------------------

export const contentReports = pgTable(
  'content_reports',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    // The person whose content was reported, derived from the target on the
    // server. SET NULL so the report outlives the reported account.
    targetUserId: uuid('target_user_id').references(() => authUsers.id, {
      onDelete: 'set null',
    }),
    targetKind: text('target_kind').notNull(),
    // Every current target kind is keyed by a uuid (a profile by its user id).
    targetId: uuid('target_id').notNull(),
    reason: text('reason').notNull(),
    note: text('note'),
    status: text('status').notNull().default('open'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (table) => [
    unique('content_reports_reporter_target_uniq').on(
      table.reporterId,
      table.targetKind,
      table.targetId
    ),
    index('content_reports_status_created_idx').on(
      table.status,
      sql`${table.createdAt} DESC`
    ),
    check(
      'content_reports_target_kind_check',
      sql`${table.targetKind} IN ('share', 'reply', 'chat_message', 'profile', 'chat_group')`
    ),
    check(
      'content_reports_reason_check',
      sql`${table.reason} IN ('spam', 'harassment', 'hate', 'sexual', 'violence', 'self_harm', 'other')`
    ),
    check(
      'content_reports_status_check',
      sql`${table.status} IN ('open', 'actioned', 'dismissed')`
    ),
    check(
      'content_reports_note_length_check',
      sql`char_length(${table.note}) <= 500`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Nutrition-label scans
//
// One row per scan whose photo was kept: the photo sits in the PRIVATE
// `nutrition-labels` bucket at `{user_id}/{id}.{ext}`, next to what the model
// made of it — the extraction returned to the client (`result`) or the failure
// (`error_code`) — and, once the scan is logged, what the user actually saved
// (`reviewed_result`). Together they are the OCR eval dataset. Readers: the
// owner (their own photo via a signed URL) and the team through the service
// role. Retained until the account is deleted: account deletion purges the
// objects, and the auth cascade removes these rows. Written only by the server
// (`lib/domain/nutrition/label-images/`); the owner may SELECT their own rows.
// ---------------------------------------------------------------------------

export const nutritionLabelImages = pgTable(
  'nutrition_label_images',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    storagePath: text('storage_path').notNull().unique(),
    mimeType: text('mime_type').notNull(),
    byteSize: integer('byte_size').notNull(),
    // 'succeeded' | 'failed' — how the model call ended.
    status: text('status').notNull(),
    // The parsed label exactly as returned to the client (succeeded only).
    result: jsonb('result'),
    // The scan-path failure code (failed only), e.g. 'no_label_detected'.
    errorCode: text('error_code'),
    // The vision model the scan called, and how long the call took.
    model: text('model'),
    latencyMs: integer('latency_ms'),
    // Set when the scan is logged; a scan the user abandoned stays unlinked.
    mealId: uuid('meal_id').references(() => meals.id, {
      onDelete: 'set null',
    }),
    // The user's correction of `result` for that meal: product, serving and
    // nutrients (not the diary day, timezone or model confidence).
    reviewedResult: jsonb('reviewed_result'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'nutrition_label_images_status_check',
      sql`${table.status} IN ('succeeded', 'failed')`
    ),
    index('nutrition_label_images_user_created_idx').on(
      table.userId,
      sql`${table.createdAt} DESC`
    ),
    // Backs the ON DELETE SET NULL when a meal is deleted.
    index('nutrition_label_images_meal_idx').on(table.mealId),
  ]
);

// ---------------------------------------------------------------------------
// Billing & Entitlements
//
// Source of truth for premium access. Rows are written ONLY by the
// RevenueCat webhook (RC manages all three purchase platforms: Apple IAP,
// Google Play Billing, and Paddle-powered web checkout) and admin/promo
// tooling — never from client input. The source CHECKs deliberately allow
// values for rails we may bolt on later (e.g. a VietQR gateway) so adding
// one is a new webhook writer, not a constraint migration.
// Server-side gating (lib/billing/entitlement/) reads exclusively from these
// tables; clients get a derived view via GET /api/v1/account/entitlements.
// ---------------------------------------------------------------------------

export const entitlementGrants = pgTable(
  'entitlement_grants',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    // Tier key ('premium'). New tiers = new keys; no schema change needed.
    entitlementKey: text('entitlement_key').notNull(),
    source: text('source').notNull(),
    // The purchase environment is part of the grant's trust boundary. Prod and
    // non-prod temporarily share one database, so every read/write must isolate
    // PRODUCTION from SANDBOX rows.
    environment: text('environment').notNull(),
    // RC's event.store lowercased (app_store, play_store, mac_app_store,
    // rc_billing, paddle, stripe, promotional, ...). NO check constraint — RC
    // adds stores over time. Used to route the "manage subscription" deep link
    // on the settings screen; NOT a gating input.
    store: text('store'),
    // Store product identifier (App Store / Play / Paddle product id as
    // reported by RC) — for support/debugging, not for gating decisions.
    productId: text('product_id'),
    startsAt: timestamp('starts_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    // NULL = lifetime (never expires).
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    status: text('status').notNull().default('active'),
    // Auto-renewing subscription that will renew at expiresAt. Always false
    // for lifetime grants. A canceled-but-not-expired sub is
    // status='active' + willRenew=false (access runs to period end).
    willRenew: boolean('will_renew').notNull().default(false),
    // Stable id at the source (RC original transaction / subscription id) —
    // upsert key so webhook retries and renewals update one row instead of
    // stacking duplicates.
    externalRef: text('external_ref').notNull(),
    // RevenueCat's request_date_ms for the canonical snapshot that produced
    // this row. Webhook deliveries may race or arrive out of order, so writers
    // only replace a row when this timestamp is at least as new.
    providerSyncedAt: timestamp('provider_synced_at', { withTimezone: true }),
    // Provider-owned subscription management URL. RevenueCat chooses the
    // correct App Store / Play / Paddle portal, including cross-platform cases.
    managementUrl: text('management_url'),
    // Set when an admin.kallo.fit Premium "end" canceled this grant: the audit row's
    // id, so undoing that action can restore exactly these grants.
    canceledByAction: uuid('canceled_by_action'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'entitlement_grants_source_check',
      sql`${table.source} IN ('revenuecat', 'polar', 'payos', 'promo')`
    ),
    check(
      'entitlement_grants_environment_check',
      sql`${table.environment} IN ('production', 'sandbox')`
    ),
    check(
      'entitlement_grants_status_check',
      sql`${table.status} IN ('active', 'canceled', 'expired', 'refunded')`
    ),
    unique('entitlement_grants_source_external_ref_unique').on(
      table.source,
      table.externalRef,
      table.environment
    ),
    index('entitlement_grants_user_status_idx').on(table.userId, table.status),
  ]
);

// One monotonic watermark per customer/provider. Grant-row timestamps are not
// sufficient by themselves: an older snapshot could otherwise insert a grant
// that did not exist when a newer empty snapshot was applied first.
export const billingProviderSyncs = pgTable(
  'billing_provider_syncs',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    source: text('source').notNull(),
    environment: text('environment').notNull(),
    providerSyncedAt: timestamp('provider_synced_at', {
      withTimezone: true,
    }).notNull(),
    // RevenueCat TRANSFER and other provider events have their own ordering
    // clock. Keep it separate from CustomerInfo.request_date so a delayed
    // ownership event can never override a newer transfer-back.
    ownershipEventAt: timestamp('ownership_event_at', {
      withTimezone: true,
    }),
    // Provider event id + semantic priority deterministically break equal-ms
    // ties. TRANSFER outranks paired lifecycle/redemption events; event id is
    // the final convergence key for equal-time events of the same class.
    ownershipEventId: text('ownership_event_id'),
    ownershipEventPriority: integer('ownership_event_priority')
      .notNull()
      .default(0),
    // True after the latest accepted ownership event transferred the receipt
    // away from this App User ID. Background CustomerInfo reads may advance
    // their own watermark, but cannot revive grants while this is set.
    ownershipRevoked: boolean('ownership_revoked').notNull().default(false),
    // Persistent safety latch set when RevenueCat's get-or-create endpoint
    // creates an empty customer for an account that still has active grants.
    // Follow-up 200/empty responses remain non-destructive until a valid
    // non-empty snapshot clears this timestamp.
    customerMissingSince: timestamp('customer_missing_since', {
      withTimezone: true,
    }),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'billing_provider_syncs_source_check',
      sql`${table.source} IN ('revenuecat', 'polar', 'payos')`
    ),
    check(
      'billing_provider_syncs_environment_check',
      sql`${table.environment} IN ('production', 'sandbox')`
    ),
    unique('billing_provider_syncs_user_source_unique').on(
      table.userId,
      table.source,
      table.environment
    ),
  ]
);

export const billingWebhookEvents = pgTable(
  'billing_webhook_events',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    source: text('source').notNull(),
    // Provider event id; together with source + deploymentEnvironment this is
    // the idempotency barrier. A redelivery to the same deployment inserts
    // nothing and is skipped before any grant mutation.
    externalEventId: text('external_event_id').notNull(),
    eventType: text('event_type').notNull(),
    // Nullable, deliberately no FK: events can reference users we cannot
    // resolve (deleted accounts, transfers) and must still be recorded.
    userId: uuid('user_id'),
    rawPayload: jsonb('raw_payload').notNull(),
    // NULL until the handler finished applying the event to grants.
    processedAt: timestamp('processed_at', { withTimezone: true }),
    processingError: text('processing_error'),
    // Provider metadata used for ordering, environment isolation, and
    // operations. These are columns (not only raw JSON) so pending/retryable
    // events can be inspected without parsing payloads.
    eventTimestamp: timestamp('event_timestamp', { withTimezone: true }),
    environment: text('environment'),
    // The Kallo deployment that processed this delivery. RevenueCat can send
    // one event to more than one configured webhook, while prod and non-prod
    // temporarily share a database, so this is part of the idempotency key.
    deploymentEnvironment: text('deployment_environment').notNull(),
    providerAppId: text('provider_app_id'),
    attemptCount: integer('attempt_count').notNull().default(0),
    lastAttemptAt: timestamp('last_attempt_at', { withTimezone: true }),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }),
    deadLetteredAt: timestamp('dead_lettered_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'billing_webhook_events_source_check',
      sql`${table.source} IN ('revenuecat', 'polar', 'payos')`
    ),
    check(
      'billing_webhook_events_deployment_environment_check',
      sql`${table.deploymentEnvironment} IN ('production', 'sandbox')`
    ),
    unique('billing_webhook_events_source_event_unique').on(
      table.source,
      table.externalEventId,
      table.deploymentEnvironment
    ),
    index('billing_webhook_events_user_idx').on(table.userId),
    index('billing_webhook_events_created_idx').on(
      sql`${table.createdAt} DESC`
    ),
    index('billing_webhook_events_pending_idx')
      .on(
        table.source,
        table.deploymentEnvironment,
        table.nextAttemptAt,
        table.createdAt
      )
      .where(
        sql`${table.processedAt} IS NULL AND ${table.deadLetteredAt} IS NULL`
      ),
  ]
);

// Every change made from admin.kallo.fit Premium: grants, ends, welcome-offer edits
// and undos, with who did it and why. Grants themselves are ordinary
// `entitlement_grants` rows (source 'promo', external_ref
// 'admin:<this id>:<user id>'); grants an 'end' cancels carry this id in
// `entitlement_grants.canceled_by_action`, which is what makes every action
// reversible. Server-only: RLS on, no policies, revoked from the client roles.
// `admin_user_id` is deliberately not a FK so the trail outlives the admin.
export const premiumGrantAudit = pgTable(
  'premium_grant_audit',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    adminUserId: uuid('admin_user_id').notNull(),
    adminEmail: text('admin_email').notNull(),
    // grant | end | offer | undo
    action: text('action').notNull().default('grant'),
    // users | group | everyone | offer
    scope: text('scope').notNull(),
    // grant only: extend (on top of free time left) | restart (from now)
    mode: text('mode'),
    // grant only; NULL for end / offer / undo.
    days: integer('days'),
    // Accounts changed by this action (resolved server-side at the time).
    userCount: integer('user_count').notNull(),
    // The targeted account ids for scope 'users'; NULL otherwise.
    targetUserIds: uuid('target_user_ids').array(),
    // grant only: the latest end date any account received.
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    reason: text('reason'),
    // Action-specific facts: the group filter, the offer before/after, the
    // undone action's id.
    details: jsonb('details'),
    undoneAt: timestamp('undone_at', { withTimezone: true }),
    undoneByEmail: text('undone_by_email'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'premium_grant_audit_action_check',
      sql`${table.action} IN ('grant', 'end', 'offer', 'undo')`
    ),
    check(
      'premium_grant_audit_scope_check',
      sql`${table.scope} IN ('users', 'group', 'everyone', 'offer')`
    ),
    check(
      'premium_grant_audit_mode_check',
      sql`${table.mode} IS NULL OR ${table.mode} IN ('extend', 'restart')`
    ),
    check(
      'premium_grant_audit_days_check',
      sql`${table.days} IS NULL OR ${table.days} BETWEEN 1 AND 365`
    ),
    index('premium_grant_audit_created_at_idx').on(table.createdAt),
  ]
);

// The welcome offer new signups get, edited from admin.kallo.fit Premium. One row
// (id = 1, seeded by the creating migration); the signup trigger reads it, so
// switching the offer off or changing its length needs no deploy. Changing it
// never touches grants that already exist.
export const premiumSettings = pgTable(
  'premium_settings',
  {
    id: smallint('id').primaryKey(),
    welcomeEnabled: boolean('welcome_enabled').notNull().default(true),
    welcomeDays: integer('welcome_days').notNull().default(14),
    // Optional: the offer stops on its own from this moment.
    welcomeAutoOffAt: timestamp('welcome_auto_off_at', { withTimezone: true }),
    launchStartsAt: timestamp('launch_starts_at', { withTimezone: true }),
    launchJoinEndsAt: timestamp('launch_join_ends_at', { withTimezone: true }),
    waitlistBonusDays: integer('waitlist_bonus_days').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedByEmail: text('updated_by_email'),
  },
  (table) => [
    check('premium_settings_singleton_check', sql`${table.id} = 1`),
    check(
      'premium_settings_welcome_days_check',
      sql`${table.welcomeDays} BETWEEN 1 AND 365`
    ),
    check(
      'premium_settings_waitlist_bonus_days_check',
      sql`${table.waitlistBonusDays} BETWEEN 0 AND 365`
    ),
  ]
);

export const featureFlags = pgTable(
  'feature_flags',
  {
    key: text('key').primaryKey(),
    label: text('label').notNull(),
    description: text('description').notNull().default(''),
    enabled: boolean('enabled').notNull().default(false),
    rolloutPct: integer('rollout_pct').notNull().default(0),
    readerConfig: jsonb('reader_config'),
    allowUserIds: uuid('allow_user_ids')
      .array()
      .notNull()
      .default(sql`'{}'::uuid[]`),
    denyUserIds: uuid('deny_user_ids')
      .array()
      .notNull()
      .default(sql`'{}'::uuid[]`),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedByEmail: text('updated_by_email'),
  },
  (table) => [
    check(
      'feature_flags_rollout_pct_check',
      sql`${table.rolloutPct} BETWEEN 0 AND 100`
    ),
  ]
);

export const featureFlagAudit = pgTable(
  'feature_flag_audit',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    flagKey: text('flag_key')
      .notNull()
      .references(() => featureFlags.key, { onDelete: 'cascade' }),
    adminUserId: uuid('admin_user_id').notNull(),
    adminEmail: text('admin_email').notNull(),
    action: text('action').notNull(),
    reason: text('reason').notNull(),
    beforeState: jsonb('before_state').notNull(),
    afterState: jsonb('after_state').notNull(),
    undoneAt: timestamp('undone_at', { withTimezone: true }),
    undoneByEmail: text('undone_by_email'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'feature_flag_audit_action_check',
      sql`${table.action} IN ('update', 'undo')`
    ),
    index('feature_flag_audit_flag_key_created_at_idx').on(
      table.flagKey,
      table.createdAt
    ),
  ]
);

export const emailTemplates = pgTable(
  'email_templates',
  {
    key: text('key').notNull(),
    locale: text('locale').notNull(),
    description: text('description').notNull(),
    variables: jsonb('variables').notNull(),
    defaultSubject: text('default_subject').notNull(),
    defaultHtml: text('default_html').notNull(),
    defaultText: text('default_text').notNull(),
    defaultsSyncedAt: timestamp('defaults_synced_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    overrideEnabled: boolean('override_enabled').notNull().default(false),
    overrideSubject: text('override_subject'),
    overrideHtml: text('override_html'),
    overrideText: text('override_text'),
    overrideUpdatedAt: timestamp('override_updated_at', { withTimezone: true }),
    overrideUpdatedByEmail: text('override_updated_by_email'),
  },
  (table) => [
    primaryKey({ columns: [table.key, table.locale] }),
    check('email_templates_locale_check', sql`${table.locale} IN ('en', 'vi')`),
  ]
);

export const launchParticipants = pgTable(
  'launch_participants',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    luckyNumber: smallint('lucky_number').notNull(),
    fromWaitlist: boolean('from_waitlist').notNull().default(false),
    enrolledAt: timestamp('enrolled_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    welcomeEmailSentAt: timestamp('welcome_email_sent_at', {
      withTimezone: true,
    }),
    prizeGrantedAt: timestamp('prize_granted_at', { withTimezone: true }),
    prizeGrantedByEmail: text('prize_granted_by_email'),
    prizeEmailSentAt: timestamp('prize_email_sent_at', { withTimezone: true }),
  },
  (table) => [
    index('launch_participants_lucky_number_idx').on(table.luckyNumber),
    check(
      'launch_participants_lucky_number_check',
      sql`${table.luckyNumber} BETWEEN 1 AND 999`
    ),
  ]
);

export const launchMissions = pgTable(
  'launch_missions',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    status: text('status').notNull().default('pending'),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    reminderEmailSentAt: timestamp('reminder_email_sent_at', {
      withTimezone: true,
    }),
    completionEmailSentAt: timestamp('completion_email_sent_at', {
      withTimezone: true,
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('launch_missions_user_kind_key').on(table.userId, table.kind),
    index('launch_missions_pending_ends_idx')
      .on(table.endsAt)
      .where(sql`${table.status} = 'pending'`),
    check(
      'launch_missions_kind_check',
      sql`${table.kind} IN ('log_meals', 'invite_friends')`
    ),
    check(
      'launch_missions_status_check',
      sql`${table.status} IN ('pending', 'completed', 'failed')`
    ),
    check(
      'launch_missions_window_check',
      sql`${table.endsAt} > ${table.startsAt}`
    ),
  ]
);

/**
 * Landing-page waitlist, with double opt-in.
 *
 * A row is created unconfirmed and only counts once the emailed link is
 * followed. Deliberately has no `user_id`: the whole point is capturing people
 * who have not signed up. Written exclusively server-side (see the companion
 * RLS migration — anon and authenticated get nothing at all), because every
 * column here is either PII or a bearer credential.
 */
export const waitlistSignups = pgTable(
  'waitlist_signups',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    // Lowercased + NFC-normalised before insert; unique so a re-submit updates
    // the pending row instead of creating a second one.
    email: text('email').notNull(),
    locale: text('locale').notNull().default('en'),
    // Where the signup came from, e.g. 'hero'. Free-form but length-capped.
    source: text('source'),
    // SHA-256 of the confirmation token — the plaintext only ever exists in the
    // email, so a database leak can't be used to confirm addresses.
    confirmationTokenHash: text('confirmation_token_hash'),
    confirmationSentAt: timestamp('confirmation_sent_at', {
      withTimezone: true,
    }),
    confirmationExpiresAt: timestamp('confirmation_expires_at', {
      withTimezone: true,
    }),
    // Null until the emailed link is followed. This is the real membership flag.
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    // HMAC of the submitter's IP (same pepper as the analysis guards), used for
    // rate limiting. Never the raw address.
    ipHash: text('ip_hash'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('waitlist_signups_email_key').on(table.email),
    uniqueIndex('waitlist_signups_token_key').on(table.confirmationTokenHash),
    // Per-IP rate-limit lookup: "how many signups from this IP since T".
    index('waitlist_signups_ip_created_idx').on(
      table.ipHash,
      sql`${table.createdAt} DESC`
    ),
    check(
      'waitlist_signups_locale_check',
      sql`${table.locale} IN ('en', 'vi')`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Notifications — per-recipient activity rows
// ---------------------------------------------------------------------------
// The per-recipient layer that circle_events (actor-scoped spine) deliberately
// is not: one row per (person who should be told, thing that happened), written
// fan-out-on-write inside the producing transaction. Read and mutated only by
// server actions on the Drizzle owner connection (RLS enabled, no policies —
// see the companion RLS migration), so recipient_id in every WHERE is the
// primary authorization control.
//
// Tri-state read model (Instagram): seen_at drives the badge (count where
// NULL), read_at only dims the row, dismissed_at hides it. The partial unique
// index on (recipient_id, group_key) WHERE the row is still open is the
// aggregation target: ten people reacting to one meal upsert into ONE row
// ("X and 2 others"), and once a row is read the index no longer matches it, so
// later activity starts a fresh row instead of rewriting history.
//
// The type CHECK is pre-widened with the reserved coach/streak/recap types so
// future producers need no ALTER, matching circle_events.

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    recipientId: uuid('recipient_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    // The aggregate's FULL membership, newest actor first — audiences are
    // bounded (≤10 friends, ≤50 group members), so nobody ages out to be
    // re-counted as new or to become unretractable. The UI renders the first
    // two faces; actor_count (= cardinality of this array) carries the rest.
    actorIds: uuid('actor_ids')
      .array()
      .notNull()
      .default(sql`'{}'::uuid[]`),
    actorCount: integer('actor_count').notNull().default(1),
    // What happened (the invite / friendship row), versus where tapping goes
    // (the chat group). Both are free-form + nullable: a notification never
    // owns domain state, it points at it and the reader joins live.
    objectType: text('object_type'),
    objectId: uuid('object_id'),
    targetType: text('target_type'),
    targetId: uuid('target_id'),
    // '<type>:<id>' — the aggregation identity (see lib/domain/notifications).
    groupKey: text('group_key').notNull(),
    data: jsonb('data'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    seenAt: timestamp('seen_at', { withTimezone: true }),
    readAt: timestamp('read_at', { withTimezone: true }),
    dismissedAt: timestamp('dismissed_at', { withTimezone: true }),
    // Transient per-upsert classification, meaningful ONLY in the statement's
    // own RETURNING: the aggregation upsert sets it from the OLD row's seen_at
    // inside the ON CONFLICT branch, so notify() can tell a seen→unseen
    // re-badge (push) from a refresh of a still-unseen row (silent) without a
    // second statement. Nothing reads it between statements; it is stored only
    // because RETURNING can only return columns.
    rebadged: boolean('rebadged').notNull().default(false),
  },
  (table) => [
    // The feed page: one recipient's visible rows, newest first, tuple cursor.
    index('notifications_recipient_created_idx')
      .on(
        table.recipientId,
        sql`${table.createdAt} DESC`,
        sql`${table.id} DESC`
      )
      .where(sql`dismissed_at IS NULL`),
    // The 30s badge poll: count of unseen rows.
    index('notifications_recipient_unseen_idx')
      .on(table.recipientId)
      .where(sql`seen_at IS NULL AND dismissed_at IS NULL`),
    // One OPEN aggregate per (recipient, groupKey) — the upsert conflict
    // target. Read/dismissed rows fall out of the index by design.
    uniqueIndex('notifications_open_aggregate_idx')
      .on(table.recipientId, table.groupKey)
      .where(sql`read_at IS NULL AND dismissed_at IS NULL`),
    // Every row a recipient has, dismissed or not: the account export. The
    // partial indexes above only serve queries that repeat their predicate.
    index('notifications_recipient_idx').on(table.recipientId),
    check(
      'notifications_type_check',
      sql`${table.type} IN ('friend.joined', 'group.added', 'group.joined', 'share.invite', 'share.invite_accepted', 'share.reaction', 'share.reply', 'share.logged', 'chat.message', 'coach.nudge', 'streak.milestone', 'recap.ready')`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Push tokens — device registrations for native (APNs, FCM) delivery
// ---------------------------------------------------------------------------
// One row per device, keyed by the APNs or FCM device token. The token — not
// (user, device) — is unique because a token is reassigned by the OS
// when a different account signs in on the same handset: the POST upsert moves
// it to the new owner rather than fanning one device's push to two people.
//
// last_seen_at is refreshed on every registration ping; the retention cron
// reaps rows idle past 270 days so an uninstalled app stops costing sends.
// Dead tokens are also pruned inline whenever APNs or FCM calls them unregistered.
// The platform CHECK stays wider than the API contract (no `web`) on purpose:
// narrowing an accepted value is an edge concern, not a migration.

export const pushTokens = pgTable(
  'push_tokens',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    platform: text('platform').notNull(),
    // Refreshed by every registration POST, which the app sends on launch and
    // on each return to the foreground — so it doubles as "last opened Kallo"
    // for the reminder gates.
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    // When APNs or FCM last accepted a push for this device. The reminder tick holds a
    // reminder back while another push landed in the last 30 minutes.
    lastPushedAt: timestamp('last_pushed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // The send path's only lookup: every token for a set of recipients.
    index('push_tokens_user_idx').on(table.userId),
    check(
      'push_tokens_platform_check',
      sql`${table.platform} IN ('ios', 'android', 'web')`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Sign in with Apple refresh tokens (lib/domain/apple-sign-in/)
//
// One row per user who signed in with Apple on iOS: the refresh token Apple
// issued for their authorization code, held ONLY so account deletion can
// revoke it (Apple's account-deletion requirement). Sealed with AES-256-GCM
// under APPLE_TOKEN_ENCRYPTION_KEY — a DB read alone never yields a usable
// token. Server-only: RLS on, no client policies.
// ---------------------------------------------------------------------------
export const appleAuthTokens = pgTable('apple_auth_tokens', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => authUsers.id, { onDelete: 'cascade' }),
  refreshTokenCiphertext: text('refresh_token_ciphertext').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ---------------------------------------------------------------------------
// Sign in with Apple revocation outbox (lib/domain/apple-sign-in/)
//
// Written just before account deletion removes the auth user, so `user_id` is
// deliberately NOT a foreign key: the row must outlive the cascade that takes
// `apple_auth_tokens` with it. Its own table (not the RevenueCat outbox) so a
// permanently failing revocation can never hold up billing erasure: each
// pending row retries hourly up to an attempt cap, then parks as `dead`.
// `last_attempt_at` is the claim fence; `next_attempt_at` doubles as the
// processing lease. The sealed token is wiped (NULL) on completion.
// ---------------------------------------------------------------------------
export const appleTokenRevocations = pgTable(
  'apple_token_revocations',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid('user_id').notNull(),
    refreshTokenCiphertext: text('refresh_token_ciphertext'),
    status: text('status').notNull().default('pending'),
    attemptCount: integer('attempt_count').notNull().default(0),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastAttemptAt: timestamp('last_attempt_at', { withTimezone: true }),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [
    // One live revocation per user; a re-queue refreshes it in place.
    uniqueIndex('apple_token_revocations_pending_user_idx')
      .on(table.userId)
      .where(sql`status = 'pending'`),
    // The retry worker's scan: due pending rows only.
    index('apple_token_revocations_due_idx')
      .on(table.nextAttemptAt)
      .where(sql`status = 'pending'`),
    check(
      'apple_token_revocations_status_check',
      sql`${table.status} IN ('pending', 'completed', 'dead')`
    ),
  ]
);

// ---------------------------------------------------------------------------
// Generic rate limiter (lib/infra/rate-limit/limiter/)
//
// `rate_limit_counters` holds ONE row per (key_kind, key_hash, route) carrying
// all three windows, so a consume is a single INSERT … ON CONFLICT statement
// instead of the three-row upsert the analysis guard uses. The row is soft
// state: a later Domain B migration sets the table UNLOGGED and the rows are
// pruned nightly, so nothing here is a durable record.
//
// Deliberately no secondary index: the only reader is the primary key, and an
// index on `updated_at` would be written on every consume just to serve one
// nightly batched reaper.
// ---------------------------------------------------------------------------

export const rateLimitCounters = pgTable(
  'rate_limit_counters',
  {
    keyKind: text('key_kind').notNull(),
    keyHash: text('key_hash').notNull(),
    route: text('route').notNull(),
    minuteStart: timestamp('minute_start', { withTimezone: true }).notNull(),
    minuteCount: integer('minute_count').notNull().default(0),
    hourStart: timestamp('hour_start', { withTimezone: true }).notNull(),
    hourCount: integer('hour_count').notNull().default(0),
    dayStart: timestamp('day_start', { withTimezone: true }).notNull(),
    dayCount: integer('day_count').notNull().default(0),
    /**
     * One expiry per request holding a one-at-a-time slot on this key. An
     * entry past its time is a request that crashed or never released, and
     * reads as free; each holder's lifetime is its own, so later holders
     * never extend a leaked one. (It replaced one count with one shared
     * expiry, which every new holder pushed forward, so a leaked slot never
     * freed while its owner kept trying.)
     */
    slotExpiries: timestamp('slot_expiries', { withTimezone: true })
      .array()
      .notNull()
      .default(sql`'{}'::timestamptz[]`),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Named explicitly because `rate_limit_consume` targets the arbiter by name
    // (`ON CONFLICT ON CONSTRAINT`) rather than by column list.
    primaryKey({
      name: 'rate_limit_counters_pkey',
      columns: [table.keyKind, table.keyHash, table.route],
    }),
    check(
      'rate_limit_counters_key_kind_check',
      sql`${table.keyKind} IN ('user', 'ip', 'account', 'recipient', 'global')`
    ),
    check(
      'rate_limit_counters_minute_count_check',
      sql`${table.minuteCount} >= 0`
    ),
    check('rate_limit_counters_hour_count_check', sql`${table.hourCount} >= 0`),
    check('rate_limit_counters_day_count_check', sql`${table.dayCount} >= 0`),
  ]
);

// The app-wide AI spend brake: one row per UTC day holding what every paid AI
// call that day has reserved or cost, in micro-USD. `rate_limit_consume`
// reserves an estimate before a call and `rate_limit_release` swaps it for
// the real cost afterwards. LOGGED, unlike the counters: this is money, and a
// crash must not hand an attacker a fresh budget. One row a day, so it is
// never reaped.
export const aiSpendDays = pgTable(
  'ai_spend_days',
  {
    day: date('day').primaryKey(),
    spentMicroUsd: bigint('spent_micro_usd', { mode: 'number' })
      .notNull()
      .default(0),
    /** The first call the brake refused that day; null if it never tripped. */
    firstBlockedAt: timestamp('first_blocked_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check('ai_spend_days_spent_check', sql`${table.spentMicroUsd} >= 0`),
  ]
);

// Audit trail for every block (and every limiter outage). LOGGED on purpose —
// unlike the counters this is the attack-visibility signal, so it has to
// survive a crash. Hashed keys only; never a raw IP or email.
//
// One row is an AGGREGATE, not a single block: the writer coalesces identical
// (route, key, reason, source) tuples in memory and writes `hits` with the
// first/last timestamps, so a flood costs one row per five seconds instead of
// one write per blocked request on the same 2-connection pool the limiter is
// protecting. Read counts as `sum(hits)`, never `count(*)`.
export const rateLimitEvents = pgTable(
  'rate_limit_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** When the FIRST block in this aggregate happened. */
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    route: text('route').notNull(),
    reason: text('reason').notNull(),
    source: text('source').notNull(),
    keyKind: text('key_kind').notNull(),
    keyHash: text('key_hash').notNull(),
    retryAfterSeconds: integer('retry_after_seconds'),
    /** Blocks folded into this row. */
    hits: integer('hits').notNull().default(1),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Triage reads are always "what happened on this route lately".
    index('rate_limit_events_route_created_idx').on(
      table.route,
      table.createdAt
    ),
    // The retention reaper's batch predicate is created_at ALONE, and the
    // composite above leads with `route` so it cannot serve one. Shipped in
    // 20260901194712 and required by 20260901194715's batched delete; it went
    // missing from this file at some point, so every `db:generate` since has
    // wanted to DROP it out from under the reaper. Restored, not re-created.
    index('rate_limit_events_created_idx').on(table.createdAt),
  ]
);
